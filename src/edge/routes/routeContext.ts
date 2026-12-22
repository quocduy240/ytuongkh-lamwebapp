/**
 * Shared Edge Route Context & Platform-Agnostic Helpers
 * Single source of truth imported by all Edge sub-routers and the Facade Dispatcher
 * (src/edge/router.ts) — zero circular dependencies, 100% Web Standards.
 */

import type { AiOrchestrationConfig } from '../../types/ideaForm.ts';
import type {
  CoreCmsMediaItem,
  CoreGlobalVariable,
} from '../../types/corePlatform.ts';
import {
  type CloudflareDbEngineMode,
  createCloudflareD1RestAdapter,
  type D1DatabaseLike,
  getCorePluginsD1,
  listCmsMediaD1,
  listCoreCmsPostsD1,
  listCoreProductsD1,
  listGlobalVariablesD1,
} from '../cloudflareDb.ts';
import {
  toPortfolioSnapshotItems,
  type PortfolioSnapshotItem,
} from '../cmsTokenResolver.ts';
import { getSiteConfigD1 } from '../siteDataDb.ts';
import {
  buildSecurityHeaders,
  verifyFirebaseAdminBearer,
} from '../security.ts';
import { DEFAULT_COMPLETED_PROJECTS } from '../portfolioScraperEngine.ts';
import type {
  EdgeExecutionContextLike,
  R2BucketLike,
} from '../../services/agent/agentClient.ts';

export interface EdgeEnv {
  GEMINI_API_KEY?: string;
  ENCRYPTION_MASTER_KEY?: string;
  WEBHOOK_URL?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  TURNSTILE_SECRET_KEY?: string;
  CRON_SECRET?: string;
  RESEND_API_KEY?: string;
  GITHUB_TOKEN?: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_ZONE_ID?: string;
  CLOUDFLARE_D1_DATABASE_ID?: string;
  VERIFY_SIGNING_SECRET?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  LEMONSQUEEZY_API_KEY?: string;
  LEMONSQUEEZY_WEBHOOK_SECRET?: string;
  LEMONSQUEEZY_STORE_ID?: string;
  LEMONSQUEEZY_VARIANT_ID?: string;
  PAYPAL_CLIENT_ID?: string;
  PAYPAL_CLIENT_SECRET?: string;
  PAYPAL_MODE?: 'sandbox' | 'live';
  VIETQR_WEBHOOK_SECRET?: string;
  VIETQR_BANK_CODE?: string;
  VIETQR_ACCOUNT_NUMBER?: string;
  VIETQR_ACCOUNT_NAME?: string;
  FIREBASE_PROJECT_ID?: string;
  APP_URL?: string;
  RUNTIME_NAME?: 'cloudflare-worker' | 'node-express';
  CORE_DB?: D1DatabaseLike;
  DB?: D1DatabaseLike;
  CORE_DB_MODE?: CloudflareDbEngineMode;
  CORE_CACHE_KV?: {
    get: (key: string) => Promise<string | null>;
    put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>;
    delete?: (key: string) => Promise<void>;
  };
  KV?: {
    get: (key: string) => Promise<string | null>;
    put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>;
    delete?: (key: string) => Promise<void>;
  };
  R2?: R2BucketLike;
}

export interface RouteDispatchContext {
  request: Request;
  url: URL;
  pathname: string;
  method: string;
  env: EdgeEnv;
  ctx?: EdgeExecutionContextLike;
  corsHeaders: Record<string, string>;
  publicWidgetCors: Record<string, string>;
  clientIp: string;
  projectId: string;
}

export type SubRouterHandler = (c: RouteDispatchContext) => Promise<Response | null>;

export const LOCAL_R2_FILE_CACHE = new Map<
  string,
  { bytes: Uint8Array; contentType: string; etag?: string }
>();
export const MAX_R2_UPLOAD_BYTES = 2 * 1024 * 1024; // 2MB strict ceiling
export const SAFE_R2_FILE_KEY_REGEX = /^intake\/[a-zA-Z0-9._-]+$/;
export const CORE_GLOBAL_VARS_KV_KEY = 'core:v1:global-vars';
export const CORE_PORTFOLIO_SNAPSHOT_KV_KEY = 'core:v1:portfolio-snapshot';
export const CORE_FEED_KV_KEY = 'core:v1:public-feed';
export const EDGE_SSR_KV_TTL_SECONDS = 900; // 15 minutes

export interface EdgeCoreFeedCacheEntry {
  version: string;
  syncedAt: string;
  posts: unknown[];
  products: unknown[];
  plugins: unknown[];
}

export const edgeMemCaches: {
  globalVars: { items: CoreGlobalVariable[]; expiresAt: number } | null;
  portfolio: { items: PortfolioSnapshotItem[]; expiresAt: number } | null;
  coreFeed: { entry: EdgeCoreFeedCacheEntry; expiresAt: number } | null;
} = {
  globalVars: null,
  portfolio: null,
  coreFeed: null,
};

export function detectValidatedImageMagicBytes(
  bytes: Uint8Array
): { ext: 'jpg' | 'png' | 'webp'; contentType: string } | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', contentType: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: 'png', contentType: 'image/png' };
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: 'webp', contentType: 'image/webp' };
  }
  return null;
}

export function decodeBase64DataUrlToBytes(dataUrl: string): Uint8Array | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    const raw = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    const clean = raw.replace(/\s+/g, '');
    if (!clean || clean.length > 3_100_000) return null;
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function generateSecurePortalToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return `trk_${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')}`;
}

// Lightweight fallback keeps Cloudflare Worker bundle free of frontend catalog/playbook text
export const DEFAULT_EDGE_AI_CONFIG: AiOrchestrationConfig = {
  masterEnabled: true,
  budget: {
    enabled: true,
    dailyTokenLimit: 120000,
    monthlyTokenLimit: 2500000,
    autoDowngradeThresholdPct: 80,
    pauseLowPriorityOnCap: true,
    enableHashCache: true,
    cacheTtlHours: 72,
    ecoModel: 'gemini-3.1-flash-lite',
    standardModel: 'gemini-4-hydrogen',
    deepModel: 'gemini-4-hydrogen',
  },
  cron: {
    enabled: true,
    cronExpression: '0 1 * * *',
    timezone: 'Asia/Ho_Chi_Minh',
    runDigestOnCron: true,
    runBackgroundTriageOnCron: true,
    maxItemsPerCycle: 10,
  },
  agents: [],
};

export interface EdgeWebhookDeliveryLog {
  id: string;
  timestamp: string;
  taskType: 'prd_generation' | 'prd_test_ping' | 'demo_factory_alert';
  requestCode: string;
  brandName: string;
  provider: 'google_apps_script' | 'make_com' | 'server_secret' | 'custom_webhook';
  targetHost: string;
  deliveryMode: 'edge_proxy' | 'edge_secret';
  status: 'success' | 'error';
  httpStatus?: number;
  latencyMs: number;
  prdChars?: number;
  errorMessage?: string;
  source: 'edge_server';
}

export const EDGE_WEBHOOK_LOGS: EdgeWebhookDeliveryLog[] = [];
const MAX_EDGE_WEBHOOK_LOGS = 60;

export function resolveCoreD1(env: EdgeEnv): {
  db: D1DatabaseLike | null;
  mode: CloudflareDbEngineMode;
} {
  const boundDb = env.CORE_DB || env.DB;
  if (boundDb) {
    return {
      db: boundDb,
      mode:
        env.CORE_DB_MODE ||
        (env.RUNTIME_NAME === 'cloudflare-worker' ? 'cloudflare-d1-binding' : 'local-d1-sqlite'),
    };
  }
  const accountId = (env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (env.CLOUDFLARE_API_TOKEN || '').trim();
  const dbId = (env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
  if (accountId && apiToken && dbId) {
    return {
      db: createCloudflareD1RestAdapter(accountId, apiToken, dbId),
      mode: 'cloudflare-d1-rest',
    };
  }
  return { db: null, mode: 'cloudflare-d1-binding' };
}

export function resolveCoreKv(env: EdgeEnv): EdgeEnv['CORE_CACHE_KV'] | null {
  return env.CORE_CACHE_KV || env.KV || null;
}

export async function verifyAdminOrReject(
  c: RouteDispatchContext
): Promise<{ ok: true; email?: string } | { ok: false; response: Response }> {
  const auth = await verifyFirebaseAdminBearer(
    c.request.headers.get('authorization'),
    c.projectId,
    resolveCoreKv(c.env)
  );
  if (!auth.ok) {
    return {
      ok: false,
      response: jsonResponse(
        { error: auth.error || 'Admin access required.' },
        401,
        c.corsHeaders
      ),
    };
  }
  return { ok: true, email: auth.admin.email };
}

export async function rebuildAndCachePublicFeedFromD1(
  db: D1DatabaseLike,
  env: EdgeEnv
): Promise<{ entry: EdgeCoreFeedCacheEntry; kvPersisted: boolean }> {
  const [posts, products, plugins] = await Promise.all([
    listCoreCmsPostsD1(db, false),
    listCoreProductsD1(db, false),
    getCorePluginsD1(db),
  ]);
  const entry: EdgeCoreFeedCacheEntry = {
    version: `cf-d1-${Date.now()}`,
    syncedAt: new Date().toISOString(),
    posts,
    products,
    plugins: plugins || [],
  };
  edgeMemCaches.coreFeed = {
    entry,
    expiresAt: Date.now() + 10 * 60 * 1000,
  };
  let kvPersisted = false;
  const kv = resolveCoreKv(env);
  if (kv) {
    try {
      await kv.put(CORE_FEED_KV_KEY, JSON.stringify(entry), {
        expirationTtl: 600,
      });
      kvPersisted = true;
    } catch {
      kvPersisted = false;
    }
  }
  return { entry, kvPersisted };
}

export async function loadGlobalVariablesCached(
  db: D1DatabaseLike,
  env: EdgeEnv
): Promise<CoreGlobalVariable[]> {
  if (edgeMemCaches.globalVars && edgeMemCaches.globalVars.expiresAt > Date.now()) {
    return edgeMemCaches.globalVars.items;
  }
  const kv = resolveCoreKv(env);
  if (kv) {
    try {
      const raw = await kv.get(CORE_GLOBAL_VARS_KV_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CoreGlobalVariable[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          edgeMemCaches.globalVars = { items: parsed, expiresAt: Date.now() + 120_000 };
          return parsed;
        }
      }
    } catch {
      // Fallback to D1
    }
  }
  const items = await listGlobalVariablesD1(db);
  edgeMemCaches.globalVars = { items, expiresAt: Date.now() + 120_000 };
  if (kv) {
    try {
      await kv.put(CORE_GLOBAL_VARS_KV_KEY, JSON.stringify(items), { expirationTtl: 600 });
    } catch {
      // Non-fatal
    }
  }
  return items;
}

export async function loadPortfolioSnapshotCached(
  db: D1DatabaseLike,
  env: EdgeEnv
): Promise<PortfolioSnapshotItem[]> {
  if (edgeMemCaches.portfolio && edgeMemCaches.portfolio.expiresAt > Date.now()) {
    return edgeMemCaches.portfolio.items;
  }
  const kv = resolveCoreKv(env);
  if (kv) {
    try {
      const raw = await kv.get(CORE_PORTFOLIO_SNAPSHOT_KV_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PortfolioSnapshotItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          edgeMemCaches.portfolio = { items: parsed, expiresAt: Date.now() + 120_000 };
          return parsed;
        }
      }
    } catch {
      // Fallback to D1 site_settings
    }
  }
  try {
    const siteCfg = await getSiteConfigD1<{ completedProjects?: unknown }>(db, 'site_settings');
    if (
      Array.isArray(siteCfg?.payload?.completedProjects) &&
      siteCfg.payload.completedProjects.length > 0
    ) {
      const items = toPortfolioSnapshotItems(
        siteCfg.payload.completedProjects as Parameters<typeof toPortfolioSnapshotItems>[0]
      );
      edgeMemCaches.portfolio = { items, expiresAt: Date.now() + 120_000 };
      return items;
    }
  } catch {
    // Fallback to defaults
  }
  const fallback = toPortfolioSnapshotItems(DEFAULT_COMPLETED_PROJECTS);
  edgeMemCaches.portfolio = { items: fallback, expiresAt: Date.now() + 120_000 };
  return fallback;
}

export type EdgeSsrCacheStatus = 'kv-hit' | 'd1-fresh' | 'fallback';

export function buildHomeSsrCacheKey(lang: 'vi' | 'en'): string {
  return `edge:ssr:home:${lang === 'en' ? 'en' : 'vi'}:v1`;
}

export function buildArticleSsrCacheKey(slug: string, lang: 'vi' | 'en'): string {
  const safeSlug = String(slug || '').trim().toLowerCase().slice(0, 140);
  return `edge:ssr:article:${safeSlug}:${lang === 'en' ? 'en' : 'vi'}:v1`;
}

export function buildDemoSsrCacheKey(slug: string, lang: 'vi' | 'en'): string {
  const safeSlug = String(slug || '').trim().toLowerCase().slice(0, 80);
  return `edge:ssr:demo:${safeSlug}:${lang === 'en' ? 'en' : 'vi'}:v1`;
}

export interface EdgeSsrInvalidationTargets {
  home?: boolean;
  articleSlugs?: string[];
  demoSlugs?: string[];
  llmsTxt?: boolean;
}

/**
 * Proactively invalidates Edge SSR KV keys (both vi & en) and /llms.txt cache when content changes.
 * Never throws if KV is unbound or delete is unavailable.
 */
export async function invalidateEdgeSsrCache(
  env: EdgeEnv,
  targets: EdgeSsrInvalidationTargets
): Promise<void> {
  const kv = resolveCoreKv(env);
  if (!kv || typeof kv.delete !== 'function') return;

  const keySet = new Set<string>();
  const langs: Array<'vi' | 'en'> = ['vi', 'en'];

  if (targets.home) {
    for (const lang of langs) {
      keySet.add(buildHomeSsrCacheKey(lang));
    }
  }

  if (Array.isArray(targets.articleSlugs)) {
    for (const rawSlug of targets.articleSlugs) {
      const clean = String(rawSlug || '').trim();
      if (!clean) continue;
      for (const lang of langs) {
        keySet.add(buildArticleSsrCacheKey(clean, lang));
      }
    }
  }

  if (Array.isArray(targets.demoSlugs)) {
    for (const rawSlug of targets.demoSlugs) {
      const clean = String(rawSlug || '').trim();
      if (!clean) continue;
      for (const lang of langs) {
        keySet.add(buildDemoSsrCacheKey(clean, lang));
      }
    }
  }

  if (
    targets.llmsTxt ||
    (targets.articleSlugs && targets.articleSlugs.length > 0) ||
    (targets.demoSlugs && targets.demoSlugs.length > 0)
  ) {
    keySet.add('site:llms_txt:v1');
  }

  if (keySet.size === 0) return;

  await Promise.allSettled(Array.from(keySet).map((key) => kv.delete!(key)));
}

export async function invalidateCoreCaches(
  db: D1DatabaseLike,
  env: EdgeEnv,
  ssrTargets?: EdgeSsrInvalidationTargets
): Promise<{ kvPersisted: boolean }> {
  edgeMemCaches.globalVars = null;
  edgeMemCaches.portfolio = null;
  const kv = resolveCoreKv(env);
  const { kvPersisted } = await rebuildAndCachePublicFeedFromD1(db, env);
  if (kv) {
    try {
      await kv.delete?.('cms:posts:published:v1');
    } catch {
      // Non-fatal
    }
    try {
      const vars = await listGlobalVariablesD1(db);
      edgeMemCaches.globalVars = { items: vars, expiresAt: Date.now() + 120_000 };
      await kv.put(CORE_GLOBAL_VARS_KV_KEY, JSON.stringify(vars), { expirationTtl: 600 });
    } catch {
      // Non-fatal
    }
  }
  await invalidateEdgeSsrCache(env, {
    home: true,
    llmsTxt: true,
    ...ssrTargets,
  });
  return { kvPersisted };
}

export async function buildResolverContextFromD1(
  db: D1DatabaseLike,
  env: EdgeEnv,
  lang: 'vi' | 'en',
  adminPreview: boolean
) {
  const [varsList, products, projects, mediaList, commerceCfg] = await Promise.all([
    loadGlobalVariablesCached(db, env),
    listCoreProductsD1(db, false),
    loadPortfolioSnapshotCached(db, env),
    listCmsMediaD1(db),
    getSiteConfigD1<{
      packages?: Array<{
        id: string;
        code: string;
        name?: { vi?: string; en?: string };
        tagline?: { vi?: string; en?: string };
        priceVnd?: number;
        priceUsd?: number;
        deliveryDays?: string;
        features?: Array<{ vi?: string; en?: string }>;
        enabled?: boolean;
      }>;
    }>(db, 'agency_commerce').catch(() => null),
  ]);

  const variables: Record<string, CoreGlobalVariable> = {};
  for (const v of varsList) variables[v.varKey] = v;

  const mediaByKey: Record<string, CoreCmsMediaItem> = {};
  for (const m of mediaList) mediaByKey[m.r2Key] = m;

  const packages = (commerceCfg?.payload?.packages || []).map((p) => ({
    id: p.id,
    code: p.code,
    nameVi: p.name?.vi || p.code,
    nameEn: p.name?.en || p.name?.vi || p.code,
    taglineVi: p.tagline?.vi || '',
    taglineEn: p.tagline?.en || p.tagline?.vi || '',
    priceVnd: Number(p.priceVnd || 0),
    priceUsd: Number(p.priceUsd || 0),
    deliveryDays: p.deliveryDays || '5–7 ngày',
    featuresVi: (p.features || []).map((f) => f.vi || '').filter(Boolean),
    featuresEn: (p.features || []).map((f) => f.en || f.vi || '').filter(Boolean),
    enabled: p.enabled !== false,
  }));

  return {
    lang,
    adminPreview,
    variables,
    products,
    packages,
    projects,
    mediaByKey,
    varsList,
    mediaList,
  };
}

export interface EdgeSandboxSessionRecord {
  visitorId: string;
  firstSeenAt: string;
  lastActiveAt: string;
  visitCount: number;
  segment: 'anonymous' | 'potential' | 'returning' | 'registered';
  demosExplored: string[];
  activeTemplateId: string;
  themeModeUsed: 'light' | 'dark' | 'brand';
  totalEdits: number;
  customBrandPreview: string;
  draftModulesEnabled: number;
  articlesCount: number;
  videosCount: number;
  eventsLog: Array<{
    id: string;
    type: string;
    templateId: string;
    detail: string;
    timestamp: string;
  }>;
  lead?: {
    fullName: string;
    email?: string;
    zalo?: string;
    messenger?: string;
    phone?: string;
    brandGoal?: string;
    registeredAt: string;
  };
  source: 'edge_server';
}

export const EDGE_SANDBOX_SESSIONS: EdgeSandboxSessionRecord[] = [];
const MAX_EDGE_SANDBOX_SESSIONS = 120;

export function upsertEdgeSandboxSession(entry: EdgeSandboxSessionRecord): void {
  const existingIdx = EDGE_SANDBOX_SESSIONS.findIndex((s) => s.visitorId === entry.visitorId);
  if (existingIdx >= 0) {
    const prev = EDGE_SANDBOX_SESSIONS[existingIdx];
    EDGE_SANDBOX_SESSIONS.splice(existingIdx, 1);
    EDGE_SANDBOX_SESSIONS.unshift({
      ...prev,
      ...entry,
      lead: entry.lead || prev.lead,
    });
  } else {
    EDGE_SANDBOX_SESSIONS.unshift(entry);
  }
  if (EDGE_SANDBOX_SESSIONS.length > MAX_EDGE_SANDBOX_SESSIONS) {
    EDGE_SANDBOX_SESSIONS.length = MAX_EDGE_SANDBOX_SESSIONS;
  }
}

export function recordEdgeWebhookLog(entry: EdgeWebhookDeliveryLog): void {
  EDGE_WEBHOOK_LOGS.unshift(entry);
  if (EDGE_WEBHOOK_LOGS.length > MAX_EDGE_WEBHOOK_LOGS) {
    EDGE_WEBHOOK_LOGS.length = MAX_EDGE_WEBHOOK_LOGS;
  }
}

export function classifyEdgeWebhookProvider(
  hostname: string,
  useServerWebhook?: boolean
): EdgeWebhookDeliveryLog['provider'] {
  const lower = hostname.toLowerCase();
  if (lower.includes('script.google.com') || lower.includes('script.googleusercontent.com')) {
    return 'google_apps_script';
  }
  if (lower.includes('make.com') || lower.includes('integromat.com')) {
    return 'make_com';
  }
  return useServerWebhook ? 'server_secret' : 'custom_webhook';
}

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...buildSecurityHeaders(true),
      ...(extraHeaders || {}),
    },
  });
}

export async function safeReadJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}
