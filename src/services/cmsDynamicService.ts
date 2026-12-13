import { auth } from '../lib/firebase';
import type {
  CmsBatchImportReport,
  CmsIntegrityAuditReport,
  CmsResolvedPostResponse,
  CoreCmsMediaItem,
  CoreCmsMediaRole,
  CoreCmsPost,
  CoreGlobalVariable,
} from '../types/corePlatform';
import type { CompletedWebProject, Language } from '../types/ideaForm';

export interface GlobalVariableWithUsage extends CoreGlobalVariable {
  usageCount?: number;
}

export interface UploadCmsMediaPayload {
  dataUrl: string;
  postSlug: string;
  phase: 0 | 1 | 2 | 3;
  role: CoreCmsMediaRole;
  altText: string;
  caption?: string;
  width: number;
  height: number;
  watermarked?: boolean;
  watermarkLabel?: string;
  sha256Hash?: string;
}

export interface UploadCmsMediaResult {
  ok: boolean;
  storage?: 'r2' | 'memory-cache';
  media?: CoreCmsMediaItem;
  url?: string;
  shortcode?: string;
  error?: string;
  code?: string;
  existing?: CoreCmsMediaItem;
  status: number;
}

export interface ReplaceCmsMediaPayload {
  dataUrl: string;
  altText?: string;
  caption?: string;
  width?: number;
  height?: number;
  sha256Hash?: string;
}

export interface DeleteCmsMediaResult {
  ok: boolean;
  deletedId?: string;
  deletedKey?: string;
  code?: string;
  error?: string;
  referencingSlugs?: string[];
  status: number;
}

async function getAdminHeaders(includeJson = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (includeJson) headers['Content-Type'] = 'application/json';
  const currentUser = auth.currentUser;
  if (currentUser) {
    try {
      const token = await currentUser.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      // Proceed without token
    }
  }
  return headers;
}

export async function fetchGlobalVariables(includeAuth = false): Promise<GlobalVariableWithUsage[]> {
  const headers = includeAuth ? await getAdminHeaders(false) : { Accept: 'application/json' };
  const res = await fetch('/api/core/variables', { method: 'GET', headers });
  const data = (await res.json().catch(() => ({}))) as {
    variables?: GlobalVariableWithUsage[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Không thể tải biến toàn cục (${res.status})`);
  }
  return Array.isArray(data.variables) ? data.variables : [];
}

export async function saveGlobalVariables(
  variables: Array<Partial<CoreGlobalVariable> & { varKey: string }>,
): Promise<{ variables: CoreGlobalVariable[]; kvPersisted: boolean }> {
  const headers = await getAdminHeaders(true);
  const res = await fetch('/api/core/variables', {
    method: 'PUT',
    headers,
    body: JSON.stringify({ variables }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    variables?: CoreGlobalVariable[];
    kvPersisted?: boolean;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Không thể lưu biến toàn cục (${res.status})`);
  }
  return {
    variables: Array.isArray(data.variables) ? data.variables : [],
    kvPersisted: Boolean(data.kvPersisted),
  };
}

export async function syncPortfolioSnapshotToEdge(
  projects: CompletedWebProject[],
): Promise<{ ok: boolean; count: number; kvPersisted: boolean }> {
  const headers = await getAdminHeaders(true);
  const res = await fetch('/api/core/portfolio-snapshot/sync', {
    method: 'POST',
    headers,
    body: JSON.stringify({ projects }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    count?: number;
    kvPersisted?: boolean;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Không thể đồng bộ snapshot dự án (${res.status})`);
  }
  return {
    ok: Boolean(data.ok),
    count: Number(data.count || 0),
    kvPersisted: Boolean(data.kvPersisted),
  };
}

export async function fetchCmsMediaList(filters?: {
  phase?: number;
  postSlug?: string;
  role?: string;
  search?: string;
}): Promise<CoreCmsMediaItem[]> {
  const headers = await getAdminHeaders(false);
  const params = new URLSearchParams();
  if (filters?.phase !== undefined) params.set('phase', String(filters.phase));
  if (filters?.postSlug) params.set('post_slug', filters.postSlug);
  if (filters?.role) params.set('role', filters.role);
  if (filters?.search) params.set('search', filters.search);
  const qs = params.toString();
  const res = await fetch(`/api/core/media${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers,
  });
  const data = (await res.json().catch(() => ({}))) as {
    media?: CoreCmsMediaItem[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Không thể tải thư viện ảnh R2 (${res.status})`);
  }
  return Array.isArray(data.media) ? data.media : [];
}

export async function uploadCmsMediaToR2(
  payload: UploadCmsMediaPayload,
): Promise<UploadCmsMediaResult> {
  const headers = await getAdminHeaders(true);
  const res = await fetch('/api/core/media/upload', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<UploadCmsMediaResult>;
  return {
    ok: res.ok && Boolean(data.ok),
    storage: data.storage,
    media: data.media,
    url: data.url,
    shortcode: data.shortcode,
    error: data.error,
    code: data.code,
    existing: data.existing,
    status: res.status,
  };
}

export async function replaceCmsMediaInPlace(
  mediaId: string,
  payload: ReplaceCmsMediaPayload,
): Promise<UploadCmsMediaResult> {
  const headers = await getAdminHeaders(true);
  const res = await fetch(`/api/core/media/${encodeURIComponent(mediaId)}/replace`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<UploadCmsMediaResult>;
  return {
    ok: res.ok && Boolean(data.ok),
    media: data.media,
    url: data.url,
    error: data.error,
    code: data.code,
    existing: data.existing,
    status: res.status,
  };
}

export async function deleteCmsMediaFromR2(
  mediaId: string,
  force = false,
): Promise<DeleteCmsMediaResult> {
  const headers = await getAdminHeaders(false);
  const res = await fetch(
    `/api/core/media/${encodeURIComponent(mediaId)}${force ? '?force=true' : ''}`,
    {
      method: 'DELETE',
      headers,
    },
  );
  const data = (await res.json().catch(() => ({}))) as Partial<DeleteCmsMediaResult>;
  return {
    ok: res.ok && Boolean(data.ok),
    deletedId: data.deletedId,
    deletedKey: data.deletedKey,
    code: data.code,
    error: data.error,
    referencingSlugs: data.referencingSlugs,
    status: res.status,
  };
}

export async function batchImportCmsPosts(
  posts: ReadonlyArray<Partial<CoreCmsPost> | Record<string, unknown>>,
  mediaManifest?: ReadonlyArray<Record<string, unknown>>,
): Promise<CmsBatchImportReport & { mediaManifestCount?: number }> {
  const headers = await getAdminHeaders(true);
  const res = await fetch('/api/core/cms/batch-import', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      posts,
      ...(mediaManifest ? { media_manifest: mediaManifest } : {}),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as CmsBatchImportReport & {
    mediaManifestCount?: number;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Import hàng loạt thất bại (${res.status})`);
  }
  return data;
}

export async function runCmsIntegrityAuditApi(): Promise<CmsIntegrityAuditReport> {
  const headers = await getAdminHeaders(true);
  const res = await fetch('/api/core/cms/audit-integrity', {
    method: 'POST',
    headers,
  });
  const data = (await res.json().catch(() => ({}))) as {
    audit?: CmsIntegrityAuditReport;
    error?: string;
  };
  if (!res.ok || !data.audit) {
    throw new Error(data.error || `Không thể chạy kiểm định bài viết (${res.status})`);
  }
  return data.audit;
}

export async function fetchResolvedCmsPostBySlug(
  slug: string,
  options?: { lang?: Language; preview?: boolean },
): Promise<CmsResolvedPostResponse> {
  const lang = options?.lang || 'vi';
  const preview = Boolean(options?.preview);
  const headers = preview ? await getAdminHeaders(false) : { Accept: 'application/json' };
  const params = new URLSearchParams({ lang });
  if (preview) params.set('preview', '1');

  const res = await fetch(
    `/api/core/cms/by-slug/${encodeURIComponent(slug)}?${params.toString()}`,
    { method: 'GET', headers },
  );
  const raw = (await res.json().catch(() => ({}))) as {
    data?: CmsResolvedPostResponse;
    post?: CoreCmsPost;
    error?: string;
  };
  const resolvedPayload = raw.data || (raw.post ? (raw as unknown as CmsResolvedPostResponse) : null);
  if (!res.ok || !resolvedPayload?.post) {
    throw new Error(raw.error || `Không tìm thấy bài viết "${slug}" (${res.status})`);
  }
  return resolvedPayload;
}

export interface SeedCms60MatrixResult {
  ok: boolean;
  seedMode: 'drip_25_days' | 'publish_all_now';
  total: number;
  imported: number;
  updated: number;
  skipped: number;
  publishedCount: number;
  scheduledCount: number;
  kvPersisted?: boolean;
}

export async function seedCms60MatrixApi(options?: {
  mode?: 'drip_25_days' | 'publish_all_now';
  overwriteExisting?: boolean;
}): Promise<SeedCms60MatrixResult> {
  const headers = await getAdminHeaders(true);
  const res = await fetch('/api/core/cms/seed-60-matrix', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      mode: options?.mode || 'drip_25_days',
      overwriteExisting: Boolean(options?.overwriteExisting),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as SeedCms60MatrixResult & { error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Nạp ma trận 60 bài thất bại (${res.status})`);
  }
  return data;
}

export interface SyncCmsMediaManifestResult {
  ok: boolean;
  synced: number;
  coversUpdated: number;
  skipped: number;
  errors: Array<{ index: number; r2_key?: string; error: string }>;
  dbMode?: string;
}

export async function syncCmsMediaManifestApi(
  media: ReadonlyArray<Record<string, unknown>>,
): Promise<SyncCmsMediaManifestResult> {
  const headers = await getAdminHeaders(true);
  const res = await fetch('/api/admin/cms/media/sync-manifest', {
    method: 'POST',
    headers,
    body: JSON.stringify({ media }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<SyncCmsMediaManifestResult> & {
    error?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Đồng bộ manifest media thất bại (${res.status})`);
  }
  return {
    ok: true,
    synced: Number(data.synced || 0),
    coversUpdated: Number(data.coversUpdated || 0),
    skipped: Number(data.skipped || 0),
    errors: Array.isArray(data.errors) ? data.errors : [],
    dbMode: data.dbMode,
  };
}


