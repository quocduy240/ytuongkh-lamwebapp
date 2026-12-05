/**
 * 100% Pure Web Standard Cloudflare Infrastructure Provisioner (Zero Node built-ins, Zero LLM)
 *
 * Replaces manual terminal `init-cf-project.sh <slug>` with an authenticated, idempotent
 * server-side Cloudflare REST API v4 provisioner running inside the Edge Worker:
 *   1. Creates (or reuses existing) Cloudflare D1 Database (`<slug>-db`)
 *   2. Creates (or reuses existing) Cloudflare KV Namespace (`<slug>-kv`)
 *   3. Creates (or reuses existing) Cloudflare R2 Bucket (`<slug>-r2`)
 *   4. Optionally creates Cloudflare Queue (`<slug>-jobs`) with graceful Free-plan fallback
 *   5. Generates a 32-char cryptographic hex `ADMIN_TOKEN` via Web Crypto (`crypto.getRandomValues`)
 *
 * Security boundaries:
 * - `CLOUDFLARE_API_TOKEN` is read exclusively from server-side secrets, never returned to client.
 * - All resource names are strictly validated against lowercase alphanumeric + hyphen rules.
 * - Outbound URLs target strictly `https://api.cloudflare.com/client/v4/accounts/<32-hex>/...`.
 */

export type CfResourceProvisionState = 'created' | 'reused' | 'skipped' | 'failed';

export interface CfResourceProvisionDetail {
  name: string;
  id?: string;
  state: CfResourceProvisionState;
  message?: string;
}

export interface ProvisionCloudflareDemoResult {
  ok: boolean;
  mode: 'live' | 'missing_credentials' | 'partial_error';
  projectSlug: string;
  d1Name: string;
  d1Id: string;
  kvTitle: string;
  kvId: string;
  r2Bucket: string;
  adminToken: string;
  resources: {
    d1: CfResourceProvisionDetail;
    kv: CfResourceProvisionDetail;
    r2: CfResourceProvisionDetail;
    queue?: CfResourceProvisionDetail;
  };
  error?: string;
  hintVi?: string;
  provisionedAt: string;
}

interface CfApiEnvelope<T> {
  success?: boolean;
  result?: T;
  errors?: Array<{ code?: number; message?: string }>;
}

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,31}$/;
const ACCOUNT_ID_REGEX = /^[a-f0-9]{32}$/i;

export function sanitizeStrictProjectSlug(raw: string): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '');
  return cleaned;
}

function generateSecureHexToken(byteLen = 16): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function callCloudflareApi<T>(params: {
  accountId: string;
  apiToken: string;
  path: string;
  method?: 'GET' | 'POST';
  body?: unknown;
  timeoutMs?: number;
}): Promise<{ status: number; ok: boolean; data: CfApiEnvelope<T> }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 12000);
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(params.accountId)}${params.path}`;

  try {
    const resp = await fetch(url, {
      method: params.method || 'GET',
      headers: {
        Authorization: `Bearer ${params.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: params.body !== undefined ? JSON.stringify(params.body) : undefined,
      signal: controller.signal,
    });
    const parsed = (await resp.json().catch(() => ({}))) as CfApiEnvelope<T>;
    return {
      status: resp.status,
      ok: resp.ok && Boolean(parsed.success),
      data: parsed,
    };
  } catch (err) {
    return {
      status: 0,
      ok: false,
      data: {
        success: false,
        errors: [
          {
            code: 0,
            message: err instanceof Error ? err.message : 'Cloudflare API request failed',
          },
        ],
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

function formatCfErrors(data: CfApiEnvelope<unknown>): string {
  const list = data.errors || [];
  if (list.length === 0) return 'Cloudflare API trả về lỗi không xác định.';
  return list
    .map((e) => (e.code ? `[${e.code}] ${e.message || ''}` : e.message || ''))
    .filter(Boolean)
    .join('; ');
}

function isAlreadyExistsError(status: number, data: CfApiEnvelope<unknown>): boolean {
  if (status === 409) return true;
  const codes = new Set((data.errors || []).map((e) => e.code));
  // 7406: D1 already exists, 10014: KV title already exists, 10004/10007: R2 bucket already exists, 11009: Queue exists
  if (codes.has(7406) || codes.has(10014) || codes.has(10004) || codes.has(10007) || codes.has(11009)) {
    return true;
  }
  const msg = formatCfErrors(data).toLowerCase();
  return msg.includes('already exists') || msg.includes('duplicate');
}

async function ensureD1Database(
  accountId: string,
  apiToken: string,
  d1Name: string
): Promise<CfResourceProvisionDetail> {
  const created = await callCloudflareApi<{ uuid?: string; name?: string }>({
    accountId,
    apiToken,
    path: '/d1/database',
    method: 'POST',
    body: { name: d1Name },
  });

  if (created.ok && created.data.result?.uuid) {
    return {
      name: d1Name,
      id: created.data.result.uuid,
      state: 'created',
      message: 'Đã tạo mới D1 Database trên Cloudflare.',
    };
  }

  if (isAlreadyExistsError(created.status, created.data)) {
    const listed = await callCloudflareApi<Array<{ uuid?: string; name?: string }>>({
      accountId,
      apiToken,
      path: `/d1/database?name=${encodeURIComponent(d1Name)}`,
      method: 'GET',
    });
    const matched = (listed.data.result || []).find((db) => db.name === d1Name && db.uuid);
    if (matched?.uuid) {
      return {
        name: d1Name,
        id: matched.uuid,
        state: 'reused',
        message: 'Đã tái sử dụng D1 Database hiện có.',
      };
    }
  }

  return {
    name: d1Name,
    state: 'failed',
    message: formatCfErrors(created.data),
  };
}

async function ensureKvNamespace(
  accountId: string,
  apiToken: string,
  kvTitle: string
): Promise<CfResourceProvisionDetail> {
  const created = await callCloudflareApi<{ id?: string; title?: string }>({
    accountId,
    apiToken,
    path: '/storage/kv/namespaces',
    method: 'POST',
    body: { title: kvTitle },
  });

  if (created.ok && created.data.result?.id) {
    return {
      name: kvTitle,
      id: created.data.result.id,
      state: 'created',
      message: 'Đã tạo mới KV Namespace trên Cloudflare.',
    };
  }

  if (isAlreadyExistsError(created.status, created.data)) {
    for (let page = 1; page <= 5; page += 1) {
      const listed = await callCloudflareApi<Array<{ id?: string; title?: string }>>({
        accountId,
        apiToken,
        path: `/storage/kv/namespaces?per_page=100&page=${page}`,
        method: 'GET',
      });
      const rows = listed.data.result || [];
      const matched = rows.find((ns) => ns.title === kvTitle && ns.id);
      if (matched?.id) {
        return {
          name: kvTitle,
          id: matched.id,
          state: 'reused',
          message: 'Đã tái sử dụng KV Namespace hiện có.',
        };
      }
      if (rows.length < 100) break;
    }
  }

  return {
    name: kvTitle,
    state: 'failed',
    message: formatCfErrors(created.data),
  };
}

async function ensureR2Bucket(
  accountId: string,
  apiToken: string,
  r2Bucket: string
): Promise<CfResourceProvisionDetail> {
  const created = await callCloudflareApi<{ name?: string }>({
    accountId,
    apiToken,
    path: '/r2/buckets',
    method: 'POST',
    body: { name: r2Bucket },
  });

  if (created.ok) {
    return {
      name: r2Bucket,
      id: r2Bucket,
      state: 'created',
      message: 'Đã tạo mới R2 Bucket trên Cloudflare.',
    };
  }

  if (isAlreadyExistsError(created.status, created.data)) {
    return {
      name: r2Bucket,
      id: r2Bucket,
      state: 'reused',
      message: 'Đã tái sử dụng R2 Bucket hiện có.',
    };
  }

  return {
    name: r2Bucket,
    state: 'failed',
    message: formatCfErrors(created.data),
  };
}

async function ensureOptionalQueue(
  accountId: string,
  apiToken: string,
  queueName: string
): Promise<CfResourceProvisionDetail> {
  const created = await callCloudflareApi<{ queue_id?: string; queue_name?: string }>({
    accountId,
    apiToken,
    path: '/queues',
    method: 'POST',
    body: { queue_name: queueName },
  });

  if (created.ok) {
    return {
      name: queueName,
      id: created.data.result?.queue_id || queueName,
      state: 'created',
      message: 'Đã tạo mới Cloudflare Queue.',
    };
  }

  if (isAlreadyExistsError(created.status, created.data)) {
    return {
      name: queueName,
      id: queueName,
      state: 'reused',
      message: 'Đã tái sử dụng Cloudflare Queue hiện có.',
    };
  }

  // Graceful fallback on Cloudflare Free plan where Queues is paid-only
  return {
    name: queueName,
    state: 'skipped',
    message: 'Bỏ qua Queue (gói Free dùng ctx.waitUntil + D1 job_logs dự phòng an toàn).',
  };
}

export async function provisionCloudflareDemoInfra(params: {
  apiToken?: string;
  accountId?: string;
  projectSlug: string;
  includeQueue?: boolean;
}): Promise<ProvisionCloudflareDemoResult> {
  const nowIso = new Date().toISOString();
  const cleanSlug = sanitizeStrictProjectSlug(params.projectSlug);
  const d1Name = `${cleanSlug}-db`;
  const kvTitle = `${cleanSlug}-kv`;
  const r2Bucket = `${cleanSlug}-r2`;
  const adminToken = generateSecureHexToken(16);

  if (!SLUG_REGEX.test(cleanSlug)) {
    return {
      ok: false,
      mode: 'partial_error',
      projectSlug: cleanSlug,
      d1Name,
      d1Id: '',
      kvTitle,
      kvId: '',
      r2Bucket,
      adminToken: '',
      resources: {
        d1: { name: d1Name, state: 'failed', message: 'Tên slug dự án không hợp lệ.' },
        kv: { name: kvTitle, state: 'failed' },
        r2: { name: r2Bucket, state: 'failed' },
      },
      error: 'Slug dự án phải gồm 2–32 ký tự chữ thường, số hoặc dấu gạch ngang.',
      provisionedAt: nowIso,
    };
  }

  const token = (params.apiToken || '').trim();
  const accountId = (params.accountId || '').trim();

  if (!token || token.length < 10 || !ACCOUNT_ID_REGEX.test(accountId)) {
    return {
      ok: false,
      mode: 'missing_credentials',
      projectSlug: cleanSlug,
      d1Name,
      d1Id: '',
      kvTitle,
      kvId: '',
      r2Bucket,
      adminToken,
      resources: {
        d1: { name: d1Name, state: 'skipped', message: 'Chưa cấu hình CLOUDFLARE_API_TOKEN / ACCOUNT_ID.' },
        kv: { name: kvTitle, state: 'skipped' },
        r2: { name: r2Bucket, state: 'skipped' },
      },
      error: 'Server chưa gắn CLOUDFLARE_API_TOKEN hoặc CLOUDFLARE_ACCOUNT_ID (32 ký tự hex).',
      hintVi:
        'Nạp secret trên Cloudflare Workers (wrangler secret put CLOUDFLARE_API_TOKEN với quyền D1/KV/R2 Edit) hoặc dùng lệnh dự phòng init-cf-project.sh ở Bước 02.',
      provisionedAt: nowIso,
    };
  }

  const [d1Res, kvRes, r2Res, queueRes] = await Promise.all([
    ensureD1Database(accountId, token, d1Name),
    ensureKvNamespace(accountId, token, kvTitle),
    ensureR2Bucket(accountId, token, r2Bucket),
    params.includeQueue
      ? ensureOptionalQueue(accountId, token, `${cleanSlug}-jobs`)
      : Promise.resolve(undefined),
  ]);

  const coreOk =
    (d1Res.state === 'created' || d1Res.state === 'reused') &&
    (kvRes.state === 'created' || kvRes.state === 'reused') &&
    (r2Res.state === 'created' || r2Res.state === 'reused');

  const failedParts = [
    d1Res.state === 'failed' ? `D1 (${d1Res.message})` : null,
    kvRes.state === 'failed' ? `KV (${kvRes.message})` : null,
    r2Res.state === 'failed' ? `R2 (${r2Res.message})` : null,
  ].filter(Boolean);

  return {
    ok: coreOk,
    mode: coreOk ? 'live' : 'partial_error',
    projectSlug: cleanSlug,
    d1Name,
    d1Id: d1Res.id || '',
    kvTitle,
    kvId: kvRes.id || '',
    r2Bucket,
    adminToken,
    resources: {
      d1: d1Res,
      kv: kvRes,
      r2: r2Res,
      ...(queueRes ? { queue: queueRes } : {}),
    },
    ...(failedParts.length > 0
      ? {
          error: `Một số tài nguyên chưa tạo được: ${failedParts.join(' · ')}`,
          hintVi:
            'Kiểm tra quyền CLOUDFLARE_API_TOKEN gồm: Account D1 Edit, Workers KV Storage Edit, Workers R2 Storage Edit.',
        }
      : {}),
    provisionedAt: nowIso,
  };
}
