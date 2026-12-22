/**
 * Cloudflare D1 Live Data Store for Site Configs, Frontend CMS, Submissions & Agency/Demo Records.
 * 100% Web-Standard pure TypeScript — strictly parameterized SQL (`?` bindings).
 * Works seamlessly across:
 *   1. Cloudflare Workers Native D1 Binding (`env.CORE_DB`)
 *   2. Remote Cloudflare D1 HTTP API
 *   3. Local Node 22 SQLite D1 Adapter
 */

import type { D1DatabaseLike } from './cloudflareDb.ts';

export const ALLOWED_PUBLIC_CONFIG_KEYS = [
  'site_settings',
  'catalog',
  'playbook',
  'agency_commerce',
] as const;

export const ALLOWED_ALL_CONFIG_KEYS = [
  ...ALLOWED_PUBLIC_CONFIG_KEYS,
  'admin_settings',
  'core_bootstrap_meta',
  'starter_kit_config',
] as const;

export type CfSiteConfigKey = (typeof ALLOWED_ALL_CONFIG_KEYS)[number];

export const ALLOWED_RECORD_COLLECTIONS = [
  'ai_runs',
  'demo_sites',
  'demo_feedback',
  'agency_clients',
  'agency_contracts',
  'agency_invoices',
  'agency_referrals',
  'client_portals',
  'analytics_events',
] as const;

export type CfRecordCollection = (typeof ALLOWED_RECORD_COLLECTIONS)[number];

export function isValidConfigKey(key: string): key is CfSiteConfigKey {
  return (ALLOWED_ALL_CONFIG_KEYS as readonly string[]).includes(key);
}

export function isPublicConfigKey(key: string): boolean {
  return (ALLOWED_PUBLIC_CONFIG_KEYS as readonly string[]).includes(key);
}

export function isValidRecordCollection(col: string): col is CfRecordCollection {
  return (ALLOWED_RECORD_COLLECTIONS as readonly string[]).includes(col);
}

const INITIALIZED_SITE_DBS = new WeakSet<D1DatabaseLike>();

const SITE_DATA_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS cf_site_configs (
    config_key TEXT PRIMARY KEY NOT NULL,
    payload_json TEXT NOT NULL DEFAULT '{}',
    updated_by TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS cf_submissions (
    id TEXT PRIMARY KEY NOT NULL,
    request_code TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    brand_name TEXT NOT NULL DEFAULT '',
    intake_mode TEXT NOT NULL DEFAULT 'full',
    last_step INTEGER,
    payload_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_cf_submissions_created ON cf_submissions (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_cf_submissions_status ON cf_submissions (status, updated_at DESC)`,
  `CREATE TABLE IF NOT EXISTS cf_app_records (
    collection_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT '',
    lookup_token TEXT NOT NULL DEFAULT '',
    payload_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (collection_name, record_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_cf_app_records_col_updated ON cf_app_records (collection_name, updated_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_cf_app_records_col_token ON cf_app_records (collection_name, lookup_token)`,
];

const SITE_DATA_APPEND_MIGRATIONS: string[] = [
  `ALTER TABLE cf_submissions ADD COLUMN intake_mode TEXT DEFAULT 'full'`,
  `ALTER TABLE cf_submissions ADD COLUMN last_step INTEGER`,
  `CREATE INDEX IF NOT EXISTS idx_cf_submissions_intake_mode ON cf_submissions (intake_mode, created_at DESC)`,
];

function sanitizeIntakeMode(raw: unknown): 'quick' | 'partial' | 'full' {
  if (raw === 'quick' || raw === 'partial' || raw === 'full') return raw;
  return 'full';
}

function sanitizeLastStep(raw: unknown): 1 | 2 | 3 | null {
  if (typeof raw === 'number' && Number.isInteger(raw) && (raw === 1 || raw === 2 || raw === 3)) {
    return raw;
  }
  return null;
}

export async function ensureSiteDataD1Schema(db: D1DatabaseLike): Promise<void> {
  if (INITIALIZED_SITE_DBS.has(db)) return;
  for (const sql of SITE_DATA_SCHEMA_STATEMENTS) {
    await db.prepare(sql).run();
  }
  for (const sql of SITE_DATA_APPEND_MIGRATIONS) {
    try {
      await db.prepare(sql).run();
    } catch {
      // Column or index already exists on upgraded databases — safe to ignore
    }
  }
  INITIALIZED_SITE_DBS.add(db);
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const clean = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 96);
  return clean || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

// ============================================================================
// 1. SITE CONFIGS (site_settings, catalog, playbook, agency_commerce, admin_settings)
// ============================================================================

export async function getSiteConfigD1<T = Record<string, unknown>>(
  db: D1DatabaseLike,
  configKey: CfSiteConfigKey
): Promise<{ payload: T; updatedAt: string; updatedBy: string } | null> {
  await ensureSiteDataD1Schema(db);
  const row = await db
    .prepare(`SELECT payload_json, updated_at, updated_by FROM cf_site_configs WHERE config_key = ?`)
    .bind(configKey)
    .first<Record<string, unknown>>();
  if (!row) return null;
  const payload = safeParseJson<T | null>(row.payload_json, null);
  if (!payload) return null;
  return {
    payload,
    updatedAt: String(row.updated_at || new Date().toISOString()),
    updatedBy: String(row.updated_by || ''),
  };
}

export async function getPublicSiteConfigsD1(
  db: D1DatabaseLike
): Promise<Record<string, unknown>> {
  await ensureSiteDataD1Schema(db);
  const res = await db
    .prepare(
      `SELECT config_key, payload_json FROM cf_site_configs WHERE config_key IN (?, ?, ?, ?)`
    )
    .bind('site_settings', 'catalog', 'playbook', 'agency_commerce')
    .all<Record<string, unknown>>();

  const out: Record<string, unknown> = {};
  for (const row of res.results) {
    const k = String(row.config_key || '');
    if (isPublicConfigKey(k)) {
      const parsed = safeParseJson<unknown>(row.payload_json, null);
      if (parsed && typeof parsed === 'object') {
        out[k] = parsed;
      }
    }
  }
  return out;
}

export async function upsertSiteConfigD1(
  db: D1DatabaseLike,
  configKey: CfSiteConfigKey,
  payload: unknown,
  updatedBy: string
): Promise<{ configKey: CfSiteConfigKey; updatedAt: string }> {
  await ensureSiteDataD1Schema(db);
  const now = new Date().toISOString();
  const serialized = JSON.stringify(payload ?? {});
  await db
    .prepare(
      `INSERT INTO cf_site_configs (config_key, payload_json, updated_by, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(config_key) DO UPDATE SET
         payload_json = excluded.payload_json,
         updated_by = excluded.updated_by,
         updated_at = excluded.updated_at`
    )
    .bind(configKey, serialized, String(updatedBy || '').slice(0, 128), now)
    .run();
  return { configKey, updatedAt: now };
}

// ============================================================================
// 2. SUBMISSIONS (cf_submissions)
// ============================================================================

export async function listSubmissionsD1(
  db: D1DatabaseLike,
  limitRows = 200
): Promise<Record<string, unknown>[]> {
  await ensureSiteDataD1Schema(db);
  const safeLimit = Math.max(1, Math.min(300, Math.round(limitRows)));
  const res = await db
    .prepare(
      `SELECT id, request_code, status, brand_name, intake_mode, last_step, payload_json, created_at, updated_at FROM cf_submissions ORDER BY created_at DESC LIMIT ?`
    )
    .bind(safeLimit)
    .all<Record<string, unknown>>();

  return res.results.map((row) => {
    const parsed = safeParseJson<Record<string, unknown>>(row.payload_json, {});
    const intakeMode = sanitizeIntakeMode(row.intake_mode ?? parsed.intakeMode);
    const lastStep = sanitizeLastStep(
      row.last_step !== null && row.last_step !== undefined ? Number(row.last_step) : parsed.lastStep
    );
    return {
      ...parsed,
      id: String(row.id || parsed.id || ''),
      requestCode: String(row.request_code || parsed.requestCode || ''),
      status: String(row.status || parsed.status || 'new'),
      brandName: String(row.brand_name || parsed.brandName || ''),
      intakeMode,
      ...(lastStep ? { lastStep } : {}),
      createdAt: String(row.created_at || parsed.createdAt || new Date().toISOString()),
      updatedAt: String(row.updated_at || parsed.updatedAt || new Date().toISOString()),
      source: 'live',
    };
  });
}

export async function upsertSubmissionD1(
  db: D1DatabaseLike,
  record: Record<string, unknown>
): Promise<Record<string, unknown>> {
  await ensureSiteDataD1Schema(db);
  const now = new Date().toISOString();
  const id = sanitizeId(String(record.id || ''), 'sub');
  const requestCode = String(record.requestCode || `DVW-${Date.now().toString(36).toUpperCase()}`)
    .trim()
    .slice(0, 48);
  const status = ['new', 'demo_sent', 'in_progress', 'completed'].includes(String(record.status))
    ? String(record.status)
    : 'new';
  const brandName = String(record.brandName || '').trim().slice(0, 180);
  const intakeMode = sanitizeIntakeMode(record.intakeMode);
  const lastStep = sanitizeLastStep(record.lastStep);
  const createdAt = String(record.createdAt || now).slice(0, 40);
  const cleanRecord: Record<string, unknown> = {
    ...record,
    id,
    requestCode,
    status,
    brandName,
    intakeMode,
    ...(lastStep ? { lastStep } : {}),
    createdAt,
    updatedAt: now,
    source: 'live',
  };
  if (!lastStep) {
    delete cleanRecord.lastStep;
  }

  await db
    .prepare(
      `INSERT INTO cf_submissions (id, request_code, status, brand_name, intake_mode, last_step, payload_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         request_code = excluded.request_code,
         status = excluded.status,
         brand_name = excluded.brand_name,
         intake_mode = excluded.intake_mode,
         last_step = excluded.last_step,
         payload_json = excluded.payload_json,
         updated_at = excluded.updated_at`
    )
    .bind(
      id,
      requestCode,
      status,
      brandName,
      intakeMode,
      lastStep,
      JSON.stringify(cleanRecord),
      createdAt,
      now
    )
    .run();

  return cleanRecord;
}

export async function patchSubmissionD1(
  db: D1DatabaseLike,
  id: string,
  patch: Record<string, unknown>
): Promise<Record<string, unknown> | null> {
  await ensureSiteDataD1Schema(db);
  const cleanId = sanitizeId(id, 'sub');
  const existing = await db
    .prepare(`SELECT id, request_code, status, brand_name, payload_json, created_at FROM cf_submissions WHERE id = ?`)
    .bind(cleanId)
    .first<Record<string, unknown>>();
  if (!existing) return null;

  const current = safeParseJson<Record<string, unknown>>(existing.payload_json, {});
  const now = new Date().toISOString();
  const merged: Record<string, unknown> = {
    ...current,
    ...patch,
    id: cleanId,
    requestCode: String(patch.requestCode || current.requestCode || existing.request_code || ''),
    createdAt: String(existing.created_at || current.createdAt || now),
    updatedAt: now,
    source: 'live',
  };
  const nextStatus = ['new', 'demo_sent', 'in_progress', 'completed'].includes(String(merged.status))
    ? String(merged.status)
    : String(existing.status || 'new');
  merged.status = nextStatus;
  const nextBrand = String(merged.brandName || existing.brand_name || '').slice(0, 180);

  await db
    .prepare(
      `UPDATE cf_submissions SET status = ?, brand_name = ?, payload_json = ?, updated_at = ? WHERE id = ?`
    )
    .bind(nextStatus, nextBrand, JSON.stringify(merged), now, cleanId)
    .run();

  return merged;
}

export async function deleteSubmissionD1(db: D1DatabaseLike, id: string): Promise<void> {
  await ensureSiteDataD1Schema(db);
  await db.prepare(`DELETE FROM cf_submissions WHERE id = ?`).bind(sanitizeId(id, 'sub')).run();
}

// ============================================================================
// 3. GENERIC APP RECORDS (agency_*, demo_*, ai_runs, client_portals, analytics_events)
// ============================================================================

export async function listAppRecordsD1(
  db: D1DatabaseLike,
  collectionName: CfRecordCollection,
  limitRows = 250
): Promise<Record<string, unknown>[]> {
  await ensureSiteDataD1Schema(db);
  const safeLimit = Math.max(1, Math.min(500, Math.round(limitRows)));
  const res = await db
    .prepare(
      `SELECT record_id, status, lookup_token, payload_json, created_at, updated_at
       FROM cf_app_records
       WHERE collection_name = ?
       ORDER BY updated_at DESC
       LIMIT ?`
    )
    .bind(collectionName, safeLimit)
    .all<Record<string, unknown>>();

  return res.results.map((row) => {
    const parsed = safeParseJson<Record<string, unknown>>(row.payload_json, {});
    return {
      ...parsed,
      id: String(parsed.id || row.record_id || ''),
      createdAt: String(parsed.createdAt || row.created_at || new Date().toISOString()),
      updatedAt: String(parsed.updatedAt || row.updated_at || new Date().toISOString()),
    };
  });
}

export async function getAppRecordByIdD1(
  db: D1DatabaseLike,
  collectionName: CfRecordCollection,
  recordId: string
): Promise<Record<string, unknown> | null> {
  await ensureSiteDataD1Schema(db);
  const cleanId = sanitizeId(recordId, 'rec');
  const row = await db
    .prepare(
      `SELECT record_id, payload_json, created_at, updated_at
       FROM cf_app_records
       WHERE collection_name = ? AND (record_id = ? OR lookup_token = ?)
       LIMIT 1`
    )
    .bind(collectionName, cleanId, String(recordId || '').trim().slice(0, 128))
    .first<Record<string, unknown>>();
  if (!row) return null;
  const parsed = safeParseJson<Record<string, unknown>>(row.payload_json, {});
  return {
    ...parsed,
    id: String(parsed.id || row.record_id || cleanId),
    createdAt: String(parsed.createdAt || row.created_at || new Date().toISOString()),
    updatedAt: String(parsed.updatedAt || row.updated_at || new Date().toISOString()),
  };
}

export async function upsertAppRecordD1(
  db: D1DatabaseLike,
  collectionName: CfRecordCollection,
  recordId: string,
  payload: Record<string, unknown>,
  options?: { status?: string; lookupToken?: string }
): Promise<Record<string, unknown>> {
  await ensureSiteDataD1Schema(db);
  const now = new Date().toISOString();
  const cleanId = sanitizeId(recordId, collectionName.slice(0, 4));
  const status = String(options?.status ?? payload.status ?? '').slice(0, 40);
  const lookupToken = String(
    options?.lookupToken ?? payload.portalToken ?? payload.demoId ?? ''
  )
    .trim()
    .slice(0, 128);
  const createdAt = String(payload.createdAt || now).slice(0, 40);
  const cleanPayload: Record<string, unknown> = {
    ...payload,
    id: String(payload.id || cleanId),
    createdAt,
    updatedAt: now,
  };

  await db
    .prepare(
      `INSERT INTO cf_app_records (
        collection_name, record_id, status, lookup_token, payload_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(collection_name, record_id) DO UPDATE SET
        status = excluded.status,
        lookup_token = excluded.lookup_token,
        payload_json = excluded.payload_json,
        updated_at = excluded.updated_at`
    )
    .bind(
      collectionName,
      cleanId,
      status,
      lookupToken,
      JSON.stringify(cleanPayload),
      createdAt,
      now
    )
    .run();

  return cleanPayload;
}

export async function deleteAppRecordD1(
  db: D1DatabaseLike,
  collectionName: CfRecordCollection,
  recordId: string
): Promise<void> {
  await ensureSiteDataD1Schema(db);
  await db
    .prepare(`DELETE FROM cf_app_records WHERE collection_name = ? AND record_id = ?`)
    .bind(collectionName, sanitizeId(recordId, 'rec'))
    .run();
}

export async function getSiteDataStatsD1(db: D1DatabaseLike): Promise<{
  configsCount: number;
  submissionsCount: number;
  recordsByCollection: Record<string, number>;
}> {
  await ensureSiteDataD1Schema(db);
  const [cfgRow, subRow, colRes] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS cnt FROM cf_site_configs`).first<{ cnt?: number }>(),
    db.prepare(`SELECT COUNT(*) AS cnt FROM cf_submissions`).first<{ cnt?: number }>(),
    db
      .prepare(`SELECT collection_name, COUNT(*) AS cnt FROM cf_app_records GROUP BY collection_name`)
      .all<{ collection_name?: string; cnt?: number }>(),
  ]);

  const recordsByCollection: Record<string, number> = {};
  for (const row of colRes.results) {
    if (row.collection_name) {
      recordsByCollection[String(row.collection_name)] = Number(row.cnt || 0);
    }
  }
  return {
    configsCount: Number(cfgRow?.cnt || 0),
    submissionsCount: Number(subRow?.cnt || 0),
    recordsByCollection,
  };
}
