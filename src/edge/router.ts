/**
 * Platform-Agnostic Edge API Router (Web Standards Request/Response)
 * Shared by Cloudflare Workers (src/worker/index.ts) and Local Express (server.ts)
 * so there is ZERO duplication or file fragmentation between Preview and Edge Production.
 */

import { GoogleGenAI, Type } from '@google/genai';
import type {
  AiAgentId,
  AiOrchestrationConfig,
  CustomDemoBlueprint,
  DomainAdvancedFeature,
  EdgeRuntimeStatus,
  EmailProviderMode,
  IdeaFormData,
  Language,
  StudioMasterPack,
} from '../types/ideaForm.ts';
import { runModularAiAgent } from './aiOrchestrator.ts';
import { syncMediaManifestToD1 } from './adminCmsMediaSync.ts';
import {
  buildCmsMediaMapFromItems,
  buildR2ImageUrl,
  type MediaManifestEntry,
} from '../utils/resolveCmsMedia.ts';
import {
  decryptSensitiveValue,
  encryptSensitiveValue,
  maskEmailForStorage,
  maskPhoneForStorage,
  sha256Hex,
  verifyHmacSha256Signature,
} from './crypto.ts';
import { provisionCloudflareDemoInfra } from './cfProvisioner.ts';
import {
  buildSafeProjectIdentity,
  deployDemoWorkerToCloudflare,
  dispatchEmailNotification,
  generateCustomDemoBlueprintWithGemini,
  generateStudioMasterPackWithGemini,
  issueEmailVerificationChallenge,
  pushDemoBranchToGitHub,
  refineStudioMasterPackWithGemini,
  scoreLeadWithGemini,
  verifyEmailVerificationChallenge,
} from './demoFactory.ts';
import {
  appendEdgeAuditSectionToRpd,
  fetchEdgeAuditCatalogDirect,
  syncEdgeAuditDirectFromUpstream,
} from '../services/edgeAuditGmailBridge.ts';
import type {
  CmsBatchImportReport,
  CmsResolvedPostResponse,
  CoreCmsMediaItem,
  CoreCmsMediaRole,
  CoreCmsPost,
  CoreGlobalVariable,
  CoreOrder,
  CoreOrderStatus,
  CorePluginDescriptor,
  CoreProduct,
  MemberWorkspace,
} from '../types/corePlatform.ts';
import {
  type CloudflareDbEngineMode,
  createCloudflareD1RestAdapter,
  type D1DatabaseLike,
  deleteCmsMediaD1,
  deleteCoreCmsPostD1,
  deleteCoreProductD1,
  getCmsMediaByIdD1,
  getCmsMediaByKeyD1,
  getCmsMediaBySha256D1,
  getCoreCmsPostBySlugD1,
  getCoreDbStatsD1,
  getCorePluginsD1,
  getMemberWorkspaceD1,
  insertCoreOrderD1,
  listCmsMediaD1,
  listCoreCmsPostsD1,
  listCoreOrdersD1,
  listCoreProductsD1,
  listGlobalVariablesD1,
  publishDueScheduledPostsD1,
  saveCorePluginsD1,
  updateCoreOrderStatusD1,
  upsertCmsMediaD1,
  upsertCoreCmsPostD1,
  upsertCoreProductD1,
  upsertGlobalVariablesD1,
  upsertMemberWorkspaceD1,
} from './cloudflareDb.ts';
import {
  extractTokensAndBlocks,
  resolveCmsPostDynamic,
  toPortfolioSnapshotItems,
  type PortfolioSnapshotItem,
} from './cmsTokenResolver.ts';
import {
  buildCanonicalCmsR2Key,
  computeSha256Hex,
  detectImageMagicBytes,
  MAX_CMS_MEDIA_BYTES,
  runCmsIntegrityAudit,
  SAFE_CMS_R2_KEY_REGEX,
} from './cmsMediaEngine.ts';
import {
  buildAll60CmsArticles,
  CMS_TOPIC_CLUSTERS,
  lookupCms210MediaBlueprint,
  type CmsTopicClusterId,
} from '../data/cms60ArticlesMatrix.ts';
import { renderCmsBlueprintSvg } from './cmsMediaBlueprintSvg.ts';
import {
  deleteAppRecordD1,
  deleteSubmissionD1,
  getAppRecordByIdD1,
  getPublicSiteConfigsD1,
  getSiteConfigD1,
  getSiteDataStatsD1,
  isPublicConfigKey,
  isValidConfigKey,
  isValidRecordCollection,
  listAppRecordsD1,
  listSubmissionsD1,
  patchSubmissionD1,
  upsertAppRecordD1,
  upsertSiteConfigD1,
  upsertSubmissionD1,
} from './siteDataDb.ts';
import type { ArchitectBlueprintConfig, TechRadarSettings } from '../types/architectStudio.ts';
import {
  createPosOrderD1,
  exportArchitectSnapshotD1,
  getArchitectBlueprintD1,
  getTechRadarSettingsD1,
  listPosInventoryD1,
  listPosOrdersD1,
  listTechRadarInsightsD1,
  restoreArchitectSnapshotD1,
  saveArchitectBlueprintD1,
  saveTechRadarSettingsD1,
  setTechRadarAdoptedD1,
  upsertPosInventoryItemD1,
} from './architectDb.ts';
import { buildArchitectDnaMarkdown, runTechRadarScan } from './techRadarEngine.ts';
import { runPreflightDemoQa } from './preflightQaEngine.ts';
import type {
  DealRoomQaComparison,
  DealRoomStatus,
  DealTelemetryEventType,
} from '../types/dealRoom.ts';
import {
  getDealRoomByTokenD1,
  listDealRoomsD1,
  listPublicCaseStudiesD1,
  listRecentDealTelemetryD1,
  recordDealTelemetryD1,
  updateDealRoomClientActionD1,
  updateDealRoomQaComparisonD1,
  upsertDealRoomD1,
} from './dealRoomDb.ts';
import type {
  ProjectCrmQuickFilter,
  ProjectCrmUpsertPayload,
  ProjectEventCreatePayload,
  ProjectEventPatchPayload,
} from '../types/projectCrm.ts';
import {
  addCrmProjectEventD1,
  applyVietQrDepositReconciliationD1,
  deleteCrmProjectD1,
  deleteCrmProjectEventD1,
  getCrmProjectDetailD1,
  getPublicCrmProgressByTokenD1,
  listCareDueCrmProjectsD1,
  listCrmProjectsD1,
  updateCrmProjectEventD1,
  upsertCrmProjectD1,
} from './projectCrmDb.ts';
import {
  addRefinementFeedbackPinD1,
  deleteRefinementFeedbackPinD1,
  ensureRefinementProjectD1,
  flushRefinementBatchNowD1,
  getActiveCollectingBatchD1,
  getRefinementBatchByIdD1,
  getRefinementProjectD1,
  getRefinementSettingsD1,
  listRefinementBatchesD1,
  listRefinementProjectsD1,
  markBatchWebhookNotifiedD1,
  sanitizeProjectKey,
  saveRefinementSettingsD1,
  sweepMaturedRefinementBatchesD1,
  updateRefinementBatchStateD1,
  upsertRefinementProjectD1,
} from './refinementDb.ts';
import {
  compileAiStudioRefinementPrompt,
  dispatchRefinementWebhook,
  generateEmbeddableFeedbackWidgetScript,
  runAiIntakeAutofillWithGemini,
} from './refinementEngine.ts';
import type {
  AiIntakeAutofillRequest,
  RefinementBatchStatus,
  RefinementFeedbackCategory,
  RefinementPriority,
  RefinementSettings,
  RefinementViewportType,
} from '../types/refinement.ts';
import {
  buildCorsHeaders,
  buildSecurityHeaders,
  checkSlidingWindowRateLimit,
  checkSubmissionCooldown,
  DEFAULT_ALLOWED_WEBHOOK_HOSTS,
  detectAiScraperOrBot,
  extractClientIp,
  loadDynamicAdminEmails,
  recordSubmissionCooldown,
  saveDynamicAdminEmails,
  validateSafeWebhookUrl,
  verifyFirebaseAdminBearer,
  verifyFirebaseUserBearer,
  verifyTurnstileToken,
} from './security.ts';
import {
  loadSeasonConfigAtEdge,
  resolveActiveSeason,
  saveSeasonConfigAtEdge,
} from './seasonEngine.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  loadSeoConfigAtEdge,
  runDeterministicSeoAudit,
  saveSeoConfigAtEdge,
  type SitemapCmsPost,
} from './seoEngine.ts';
import {
  DEFAULT_COMPLETED_PROJECTS,
  fetchLivePreviewHtmlPureCode,
  scrapePublicWebsitePureCode,
} from './portfolioScraperEngine.ts';
import {
  createEdgeAgentSseStream,
  type EdgeExecutionContextLike,
  executeEdgeAgent,
  type R2BucketLike,
  runEdgeAgentSelfTestSuite,
} from '../services/agent/agentClient.ts';
import { getAiUsageTelemetrySummaryD1 } from '../services/agent/guardrails.ts';
import {
  AGENT_CAPABILITY_MATRIX,
  type EdgeAgentExecuteRequest,
  isValidTaskId,
} from '../services/agent/schemas.ts';
import {
  deleteDemoPackD1,
  getDemoPackEdge,
  listDemoPacksEdge,
  upsertDemoPackD1,
} from './demoPacksDb.ts';
import {
  analyzeWebsiteXray,
  buildXrayReportKvKey,
  type WebsiteXrayReport,
  XRAY_AUDIT_ID_REGEX,
  XRAY_KV_TTL_SECONDS,
} from './websiteXrayEngine.ts';
import {
  createDemoSketchD1,
  getDemoSketchByTokenD1,
  isValidSketchToken,
  listDemoSketchesAdminD1,
  updateDemoSketchThemeD1,
  validateCreateSketchPayload,
} from './demoSketchesDb.ts';
import {
  isDemoThemeId,
  isValidDemoSlug,
  pickLocalizedText,
  validateIndustryPack,
} from '../types/demoEngine.ts';
import type { PublicSeoConfig, SeasonalThemeConfig } from '../types/ideaForm.ts';
import {
  renderArticleSsrHtml,
  renderDemoPackSsrHtml,
  renderHomeSsrHtml,
  sanitizePreloadImageUrl,
  type HomeSsrPostSummary,
} from './edgeSsrRenderer.ts';

export interface EdgeEnv {
  GEMINI_API_KEY?: string;
  ENCRYPTION_MASTER_KEY?: string;
  WEBHOOK_URL?: string;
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
  VIETQR_WEBHOOK_SECRET?: string;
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

const LOCAL_R2_FILE_CACHE = new Map<string, { bytes: Uint8Array; contentType: string; etag?: string }>();
const MAX_R2_UPLOAD_BYTES = 2 * 1024 * 1024; // 2MB strict ceiling
const SAFE_R2_FILE_KEY_REGEX = /^intake\/[a-zA-Z0-9._-]+$/;
const CORE_GLOBAL_VARS_KV_KEY = 'core:v1:global-vars';
const CORE_PORTFOLIO_SNAPSHOT_KV_KEY = 'core:v1:portfolio-snapshot';
let EDGE_GLOBAL_VARS_MEM_CACHE: { items: CoreGlobalVariable[]; expiresAt: number } | null = null;
let EDGE_PORTFOLIO_MEM_CACHE: { items: PortfolioSnapshotItem[]; expiresAt: number } | null = null;

function detectValidatedImageMagicBytes(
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

function decodeBase64DataUrlToBytes(dataUrl: string): Uint8Array | null {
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

function generateSecurePortalToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return `trk_${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')}`;
}

// Lightweight fallback keeps Cloudflare Worker bundle free of frontend catalog/playbook text
const DEFAULT_EDGE_AI_CONFIG: AiOrchestrationConfig = {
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

interface EdgeWebhookDeliveryLog {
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

const EDGE_WEBHOOK_LOGS: EdgeWebhookDeliveryLog[] = [];
const MAX_EDGE_WEBHOOK_LOGS = 60;

interface EdgeCoreFeedCacheEntry {
  version: string;
  syncedAt: string;
  posts: unknown[];
  products: unknown[];
  plugins: unknown[];
}

const CORE_FEED_KV_KEY = 'core:v1:public-feed';
let EDGE_CORE_FEED_MEM_CACHE: { entry: EdgeCoreFeedCacheEntry; expiresAt: number } | null = null;

function resolveCoreD1(env: EdgeEnv): {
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

function resolveCoreKv(env: EdgeEnv): EdgeEnv['CORE_CACHE_KV'] | null {
  return env.CORE_CACHE_KV || env.KV || null;
}

async function rebuildAndCachePublicFeedFromD1(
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
  EDGE_CORE_FEED_MEM_CACHE = {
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

async function loadGlobalVariablesCached(
  db: D1DatabaseLike,
  env: EdgeEnv
): Promise<CoreGlobalVariable[]> {
  if (EDGE_GLOBAL_VARS_MEM_CACHE && EDGE_GLOBAL_VARS_MEM_CACHE.expiresAt > Date.now()) {
    return EDGE_GLOBAL_VARS_MEM_CACHE.items;
  }
  const kv = resolveCoreKv(env);
  if (kv) {
    try {
      const raw = await kv.get(CORE_GLOBAL_VARS_KV_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CoreGlobalVariable[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          EDGE_GLOBAL_VARS_MEM_CACHE = { items: parsed, expiresAt: Date.now() + 120_000 };
          return parsed;
        }
      }
    } catch {
      // Fallback to D1
    }
  }
  const items = await listGlobalVariablesD1(db);
  EDGE_GLOBAL_VARS_MEM_CACHE = { items, expiresAt: Date.now() + 120_000 };
  if (kv) {
    try {
      await kv.put(CORE_GLOBAL_VARS_KV_KEY, JSON.stringify(items), { expirationTtl: 600 });
    } catch {
      // Non-fatal
    }
  }
  return items;
}

async function loadPortfolioSnapshotCached(
  db: D1DatabaseLike,
  env: EdgeEnv
): Promise<PortfolioSnapshotItem[]> {
  if (EDGE_PORTFOLIO_MEM_CACHE && EDGE_PORTFOLIO_MEM_CACHE.expiresAt > Date.now()) {
    return EDGE_PORTFOLIO_MEM_CACHE.items;
  }
  const kv = resolveCoreKv(env);
  if (kv) {
    try {
      const raw = await kv.get(CORE_PORTFOLIO_SNAPSHOT_KV_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PortfolioSnapshotItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          EDGE_PORTFOLIO_MEM_CACHE = { items: parsed, expiresAt: Date.now() + 120_000 };
          return parsed;
        }
      }
    } catch {
      // Fallback to D1 site_settings
    }
  }
  try {
    const siteCfg = await getSiteConfigD1<{ completedProjects?: unknown }>(db, 'site_settings');
    if (Array.isArray(siteCfg?.payload?.completedProjects) && siteCfg.payload.completedProjects.length > 0) {
      const items = toPortfolioSnapshotItems(
        siteCfg.payload.completedProjects as Parameters<typeof toPortfolioSnapshotItems>[0]
      );
      EDGE_PORTFOLIO_MEM_CACHE = { items, expiresAt: Date.now() + 120_000 };
      return items;
    }
  } catch {
    // Fallback to defaults
  }
  const fallback = toPortfolioSnapshotItems(DEFAULT_COMPLETED_PROJECTS);
  EDGE_PORTFOLIO_MEM_CACHE = { items: fallback, expiresAt: Date.now() + 120_000 };
  return fallback;
}

export type EdgeSsrCacheStatus = 'kv-hit' | 'd1-fresh' | 'fallback';

const EDGE_SSR_KV_TTL_SECONDS = 900; // 15 minutes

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

  await Promise.allSettled(
    Array.from(keySet).map((key) => kv.delete!(key))
  );
}

async function invalidateCoreCaches(
  db: D1DatabaseLike,
  env: EdgeEnv,
  ssrTargets?: EdgeSsrInvalidationTargets
): Promise<{ kvPersisted: boolean }> {
  EDGE_GLOBAL_VARS_MEM_CACHE = null;
  EDGE_PORTFOLIO_MEM_CACHE = null;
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
      EDGE_GLOBAL_VARS_MEM_CACHE = { items: vars, expiresAt: Date.now() + 120_000 };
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

async function buildResolverContextFromD1(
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

interface EdgeSandboxSessionRecord {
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

const EDGE_SANDBOX_SESSIONS: EdgeSandboxSessionRecord[] = [];
const MAX_EDGE_SANDBOX_SESSIONS = 120;

function upsertEdgeSandboxSession(entry: EdgeSandboxSessionRecord): void {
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

function recordEdgeWebhookLog(entry: EdgeWebhookDeliveryLog): void {
  EDGE_WEBHOOK_LOGS.unshift(entry);
  if (EDGE_WEBHOOK_LOGS.length > MAX_EDGE_WEBHOOK_LOGS) {
    EDGE_WEBHOOK_LOGS.length = MAX_EDGE_WEBHOOK_LOGS;
  }
}

function classifyEdgeWebhookProvider(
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

function jsonResponse(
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

async function safeReadJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

export async function handleEdgeApiRequest(
  request: Request,
  env: EdgeEnv,
  ctx?: EdgeExecutionContextLike
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();
  const corsHeaders = buildCorsHeaders(request, env.APP_URL);

  const isPublicWidgetRoute =
    pathname.startsWith('/api/refinement/public/') || pathname === '/api/refinement/widget.js';
  const publicWidgetCors: Record<string, string> = {
    'Access-Control-Allow-Origin': request.headers.get('origin') || '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };

  // Handle CORS preflight cleanly for allowlisted origins (and public token-scoped widget routes)
  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        ...buildSecurityHeaders(true),
        ...(isPublicWidgetRoute ? publicWidgetCors : corsHeaders),
      },
    });
  }

  // Layer 1: Anti-AI-Scraper check on API endpoints (keep /api/health open for uptime probes)
  if (pathname !== '/api/health') {
    const isMutatingMethod = method !== 'GET' && method !== 'HEAD';
    const botCheck = detectAiScraperOrBot(request.headers.get('user-agent'), {
      blockAiSearchBots: isMutatingMethod,
    });
    if (botCheck.blocked) {
      return jsonResponse(
        {
          error: 'Automated scraper or unauthorized bot signature blocked.',
          code: 'ANTI_SCRAPER_BLOCKED',
        },
        403,
        corsHeaders
      );
    }
  }

  // Layer 2: Edge Rate Limiting
  const clientIp = extractClientIp(request);
  const rateLimit = checkSlidingWindowRateLimit(`${clientIp}:${pathname}`, 30);
  if (!rateLimit.allowed) {
    return jsonResponse(
      {
        error: 'Too many requests. Please slow down and try again shortly.',
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      429,
      { ...corsHeaders, 'Retry-After': String(rateLimit.retryAfterSeconds) }
    );
  }

  const projectId = env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853';

  // Route 1: GET/HEAD /api/health — Edge readiness probe
  // Public callers receive minimal status only; full *Configured secret flags require verified Admin Bearer token.
  if (pathname === '/api/health' && (method === 'GET' || method === 'HEAD')) {
    if (method === 'HEAD') {
      return new Response(null, {
        status: 200,
        headers: { ...buildSecurityHeaders(true), ...corsHeaders },
      });
    }

    const runtimeName: EdgeRuntimeStatus['runtime'] =
      env.RUNTIME_NAME === 'node-express' ? 'node-express' : 'cloudflare-worker';
    const authHeader = request.headers.get('authorization');

    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
      const adminAuth = await verifyFirebaseAdminBearer(
        authHeader,
        projectId,
        resolveCoreKv(env)
      );
      if (adminAuth.ok) {
        const adminStatus: EdgeRuntimeStatus = {
          online: true,
          runtime: runtimeName,
          encryptionKeyConfigured: Boolean(
            env.ENCRYPTION_MASTER_KEY && env.ENCRYPTION_MASTER_KEY.trim().length >= 8
          ),
          geminiKeyConfigured: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 10),
          turnstileSecretConfigured: Boolean(
            env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SECRET_KEY.trim().length > 5
          ),
          webhookSecretConfigured: Boolean(
            env.WEBHOOK_URL && env.WEBHOOK_URL.trim().startsWith('https://')
          ),
          resendKeyConfigured: Boolean(env.RESEND_API_KEY && env.RESEND_API_KEY.trim().length > 8),
          githubTokenConfigured: Boolean(env.GITHUB_TOKEN && env.GITHUB_TOKEN.trim().length > 8),
          cloudflareTokenConfigured: Boolean(
            env.CLOUDFLARE_API_TOKEN && env.CLOUDFLARE_API_TOKEN.trim().length > 10
          ),
          cloudflareAccountConfigured: Boolean(
            env.CLOUDFLARE_ACCOUNT_ID && /^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID.trim())
          ),
          cloudflareZoneConfigured: Boolean(
            env.CLOUDFLARE_ZONE_ID && /^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_ZONE_ID.trim())
          ),
          antiScraperActive: true,
        };
        return jsonResponse(adminStatus, 200, {
          ...corsHeaders,
          'Cache-Control': 'no-store',
        });
      }
    }

    return jsonResponse(
      {
        online: true,
        runtime: runtimeName,
        antiScraperActive: true,
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
      }
    );
  }

  // Route 1B: GET /api/edge/season-state — Cloudflare Edge Clock + KV-cached 4-Season state
  if (pathname === '/api/edge/season-state' && (method === 'GET' || method === 'HEAD')) {
    const startMs = Date.now();
    const kvBinding = env.CORE_CACHE_KV || env.KV;
    const { config, kvBacked } = await loadSeasonConfigAtEdge(kvBinding);

    // Inspect Cloudflare request.cf metadata when running at Cloudflare Edge
    const cfMeta = (request as Request & { cf?: { colo?: string; timezone?: string } }).cf;
    const edgeColo = typeof cfMeta?.colo === 'string' ? cfMeta.colo : undefined;
    const edgeTimezone = typeof cfMeta?.timezone === 'string' ? cfMeta.timezone : undefined;

    const resolved = resolveActiveSeason(config, Date.now());
    const durMs = Math.max(0, Date.now() - startMs);

    const extraHeaders: Record<string, string> = {
      ...corsHeaders,
      'Cache-Control': 'public, max-age=5, stale-while-revalidate=30',
      'X-CF-Season': resolved.season,
      'Server-Timing': `cf-season;dur=${durMs};desc="${resolved.season}"`,
    };

    if (method === 'HEAD') {
      return new Response(null, {
        status: 200,
        headers: { ...buildSecurityHeaders(true), ...extraHeaders },
      });
    }

    return jsonResponse(
      {
        ...resolved,
        edgeColo: edgeColo || (env.RUNTIME_NAME === 'cloudflare-worker' ? 'EDGE' : 'LOCAL'),
        edgeTimezone: edgeTimezone || resolved.edgeTimezone,
        kvBacked,
        runtime: env.RUNTIME_NAME || 'cloudflare-worker',
      },
      200,
      extraHeaders
    );
  }

  // Route 1C: POST /api/edge/season-config — Admin-verified Cloudflare KV sync for 4-Season schedule
  if (pathname === '/api/edge/season-config' && method === 'POST') {
    const adminCheck = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!adminCheck.ok) {
      return jsonResponse({ error: adminCheck.error || 'Admin access required.' }, 403, corsHeaders);
    }

    const body = await safeReadJson<{ seasonalTheme?: Partial<SeasonalThemeConfig> }>(request);
    if (!body || !body.seasonalTheme || typeof body.seasonalTheme !== 'object') {
      return jsonResponse({ error: 'Invalid seasonalTheme configuration payload.' }, 400, corsHeaders);
    }

    const kvBinding = env.CORE_CACHE_KV || env.KV;
    const { config, kvBacked } = await saveSeasonConfigAtEdge(body.seasonalTheme, kvBinding);
    const resolved = resolveActiveSeason(config, Date.now());

    return jsonResponse(
      {
        ok: true,
        kvBacked,
        runtime: env.RUNTIME_NAME || 'cloudflare-worker',
        ...resolved,
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
        'X-CF-Season': resolved.season,
      }
    );
  }

  // Route 1D: GET /api/edge/seo-config — Public read-only Edge SEO config + deterministic audit
  if (pathname === '/api/edge/seo-config' && (method === 'GET' || method === 'HEAD')) {
    const kvBinding = env.CORE_CACHE_KV || env.KV;
    const { config, kvBacked } = await loadSeoConfigAtEdge(kvBinding);
    const audit = runDeterministicSeoAudit(config);
    const extraHeaders: Record<string, string> = {
      ...corsHeaders,
      'Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
    };
    if (method === 'HEAD') {
      return new Response(null, {
        status: 200,
        headers: { ...buildSecurityHeaders(true), ...extraHeaders },
      });
    }
    return jsonResponse(
      {
        config,
        audit,
        kvBacked,
        runtime: env.RUNTIME_NAME || 'cloudflare-worker',
      },
      200,
      extraHeaders
    );
  }

  // Route 1E: POST /api/edge/seo-config — Admin-verified Cloudflare KV sync for SEO Studio
  if (pathname === '/api/edge/seo-config' && method === 'POST') {
    const adminCheck = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!adminCheck.ok) {
      return jsonResponse({ error: adminCheck.error || 'Admin access required.' }, 403, corsHeaders);
    }

    const body = await safeReadJson<{ seo?: Partial<PublicSeoConfig> }>(request);
    if (!body || !body.seo || typeof body.seo !== 'object') {
      return jsonResponse({ error: 'Invalid SEO configuration payload.' }, 400, corsHeaders);
    }

    const kvBinding = env.CORE_CACHE_KV || env.KV;
    const { config, kvBacked } = await saveSeoConfigAtEdge(body.seo, kvBinding);
    await invalidateEdgeSsrCache(env, { home: true, llmsTxt: true });
    const audit = runDeterministicSeoAudit(config);

    return jsonResponse(
      {
        ok: true,
        config,
        audit,
        kvBacked,
        runtime: env.RUNTIME_NAME || 'cloudflare-worker',
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
      }
    );
  }

  // Route 1F: GET /api/edge/robots.txt & /api/edge/sitemap.xml — Preview/diagnostics aliases
  if (pathname === '/api/edge/robots.txt' && (method === 'GET' || method === 'HEAD')) {
    return serveDynamicRobotsTxt(request, env);
  }
  if (pathname === '/api/edge/sitemap.xml' && (method === 'GET' || method === 'HEAD')) {
    return serveDynamicSitemapXml(request, env);
  }

  // Route 1G: POST /api/edge/portfolio-scrape — Admin-only 100% Pure-Code URL Extractor Plugin
  if (pathname === '/api/edge/portfolio-scrape' && method === 'POST') {
    const adminCheck = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!adminCheck.ok) {
      return jsonResponse({ error: adminCheck.error || 'Admin access required.' }, 403, corsHeaders);
    }

    const body = await safeReadJson<{ url?: string }>(request);
    if (!body || typeof body.url !== 'string' || !body.url.trim()) {
      return jsonResponse({ error: 'Vui lòng cung cấp đường dẫn URL hợp lệ.' }, 400, corsHeaders);
    }

    const scraped = await scrapePublicWebsitePureCode(body.url);
    if (!scraped.ok) {
      return jsonResponse({ error: scraped.error }, 422, corsHeaders);
    }

    return jsonResponse(
      {
        ok: true,
        project: scraped.data.project,
        diagnostics: scraped.data.diagnostics,
        runtime: env.RUNTIME_NAME || 'cloudflare-worker',
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
      }
    );
  }

  // Route 1G1: GET /api/edge/portfolio-live-preview?url=... — 100% Pure-Code Sandboxed Live Preview Proxy
  // Allows Device Frame preview even for external sites enforcing X-Frame-Options/CSP frame-ancestors,
  // strictly isolated via opaque-origin CSP sandbox (cannot access our origin's cookies/storage/APIs).
  if (pathname === '/api/edge/portfolio-live-preview' && method === 'GET') {
    const rl = checkSlidingWindowRateLimit(`preview_proxy:${clientIp}`, 40);
    if (!rl.allowed) {
      return new Response('Quá nhiều yêu cầu tải khung xem trước. Vui lòng thử lại sau ít giây.', {
        status: 429,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Retry-After': String(rl.retryAfterSeconds),
        },
      });
    }

    const rawTarget = url.searchParams.get('url') || '';
    const previewRes = await fetchLivePreviewHtmlPureCode(rawTarget);
    if (!previewRes.ok) {
      const safeErr = previewRes.error.replace(/[<>&"]/g, '');
      return new Response(
        `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0b192c;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center}.card{max-width:420px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:24px}h2{margin:0 0 8px;font-size:16px}p{margin:0;font-size:13px;color:#475569;line-height:1.5}</style></head><body><div class="card"><h2>Không thể tải bản xem trước qua Proxy</h2><p>${safeErr}</p></div></body></html>`,
        {
          status: previewRes.status || 422,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'X-Robots-Tag': 'noindex, nofollow, noarchive',
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    return new Response(previewRes.html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
        'Cache-Control': 'private, max-age=60',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        // Opaque-origin sandbox guarantees third-party scripts CANNOT access Admin cookies/localStorage
        'Content-Security-Policy':
          'sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation',
      },
    });
  }

  // Route 1G2: POST /api/edge/cf-provision-demo — Admin-only 1-Click Cloudflare D1 + KV + R2 Provisioner
  // Replaces manual `init-cf-project.sh <slug>` CLI using server-side CLOUDFLARE_API_TOKEN.
  if (pathname === '/api/edge/cf-provision-demo' && method === 'POST') {
    const adminCheck = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!adminCheck.ok) {
      return jsonResponse({ error: adminCheck.error || 'Admin access required.' }, 403, corsHeaders);
    }

    const ip = extractClientIp(request);
    const rate = checkSlidingWindowRateLimit(`cf_provision:${adminCheck.admin.email || ip}`, 12);
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'Thao tác khởi tạo Cloudflare quá nhanh. Vui lòng đợi vài giây rồi thử lại.' },
        429,
        corsHeaders
      );
    }

    const body = await safeReadJson<{
      projectSlug?: string;
      accountId?: string;
      includeQueue?: boolean;
    }>(request);

    if (!body || typeof body.projectSlug !== 'string' || !body.projectSlug.trim()) {
      return jsonResponse({ error: 'Thiếu tên slug dự án (projectSlug) hợp lệ.' }, 400, corsHeaders);
    }

    const result = await provisionCloudflareDemoInfra({
      apiToken: env.CLOUDFLARE_API_TOKEN,
      accountId: (body.accountId || '').trim() || env.CLOUDFLARE_ACCOUNT_ID,
      projectSlug: body.projectSlug,
      includeQueue: Boolean(body.includeQueue),
    });

    return jsonResponse(
      {
        ...result,
        runtime: env.RUNTIME_NAME || 'cloudflare-worker',
      },
      result.mode === 'missing_credentials' ? 200 : result.ok ? 200 : 422,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
      }
    );
  }

  // Route 1H: POST /api/agent/execute — Isolated Edge AI Agent (3000ms Guard, SSE, Graceful Fallback)
  if (pathname === '/api/agent/execute' && method === 'POST') {
    const adminCheck = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!adminCheck.ok) {
      return jsonResponse({ error: adminCheck.error || 'Admin access required.' }, 403, corsHeaders);
    }

    const body = await safeReadJson<Partial<EdgeAgentExecuteRequest>>(request);
    if (!body || !isValidTaskId(body.taskId) || typeof body.prompt !== 'string') {
      return jsonResponse(
        {
          error:
            'Payload không hợp lệ. Yêu cầu taskId thuộc danh sách cho phép và chuỗi prompt.',
          allowedTasks: AGENT_CAPABILITY_MATRIX.entries.map((e) => e.id),
        },
        400,
        corsHeaders
      );
    }

    const { db } = resolveCoreD1(env);
    const kv = resolveCoreKv(env) || undefined;
    const callerEmail = adminCheck.admin.email || 'admin';
    const deps = {
      apiKey: env.GEMINI_API_KEY,
      db: db || undefined,
      kv,
      r2: env.R2,
      callerRole: 'admin' as const,
      callerId: callerEmail,
      callerEmail,
      ctx,
    };

    const agentReq: EdgeAgentExecuteRequest = {
      taskId: body.taskId,
      prompt: body.prompt,
      context:
        body.context && typeof body.context === 'object' && !Array.isArray(body.context)
          ? body.context
          : undefined,
      lang: body.lang === 'en' ? 'en' : 'vi',
      stream: Boolean(body.stream),
      bypassCache: Boolean(body.bypassCache),
      timeoutMs: typeof body.timeoutMs === 'number' ? body.timeoutMs : undefined,
      simulateFailure:
        body.simulateFailure === 'timeout' ||
        body.simulateFailure === 'upstream_500' ||
        body.simulateFailure === 'invalid_schema'
          ? body.simulateFailure
          : null,
    };

    const wantsSse =
      agentReq.stream || (request.headers.get('accept') || '').includes('text/event-stream');

    if (wantsSse) {
      const stream = createEdgeAgentSseStream(agentReq, deps);
      return new Response(stream, {
        status: 200,
        headers: {
          ...buildSecurityHeaders(true),
          ...corsHeaders,
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-store',
          Connection: 'keep-alive',
        },
      });
    }

    const result = await executeEdgeAgent(agentReq, deps);
    const httpStatus = !result.ok && result.blockedReason ? 422 : 200;
    return jsonResponse(result, httpStatus, {
      ...corsHeaders,
      'Cache-Control': 'no-store',
      'X-Edge-Agent-Degraded': String(result.degradedMode),
      'X-Edge-Agent-Latency-Ms': String(result.latencyMs),
    });
  }

  // Route 1I: GET /api/agent/telemetry — D1 ai_usage_logs summary + Balanced Code-vs-AI Matrix
  if (pathname === '/api/agent/telemetry' && method === 'GET') {
    const adminCheck = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!adminCheck.ok) {
      return jsonResponse({ error: adminCheck.error || 'Admin access required.' }, 403, corsHeaders);
    }

    const { db, mode } = resolveCoreD1(env);
    const kv = resolveCoreKv(env);
    const telemetry = await getAiUsageTelemetrySummaryD1(db || undefined);

    return jsonResponse(
      {
        ok: true,
        matrix: AGENT_CAPABILITY_MATRIX,
        telemetry,
        bindings: {
          runtime: env.RUNTIME_NAME || 'cloudflare-worker',
          d1Active: Boolean(db),
          d1Mode: mode,
          kvActive: Boolean(kv),
          r2Active: Boolean(env.R2),
          geminiKeyConfigured: Boolean((env.GEMINI_API_KEY || '').trim()),
        },
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
      }
    );
  }

  // Route 1J: POST /api/agent/self-test — Automated 3-Case Verification (Happy Path / Fallback / Prompt Injection)
  if (pathname === '/api/agent/self-test' && method === 'POST') {
    const adminCheck = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!adminCheck.ok) {
      return jsonResponse({ error: adminCheck.error || 'Admin access required.' }, 403, corsHeaders);
    }

    const { db } = resolveCoreD1(env);
    const kv = resolveCoreKv(env) || undefined;
    const callerEmail = adminCheck.admin.email || 'admin';
    const report = await runEdgeAgentSelfTestSuite({
      apiKey: env.GEMINI_API_KEY,
      db: db || undefined,
      kv,
      r2: env.R2,
      callerRole: 'admin',
      callerId: callerEmail,
      callerEmail,
      ctx,
    });

    return jsonResponse(report, 200, {
      ...corsHeaders,
      'Cache-Control': 'no-store',
    });
  }

  // Route 2: POST /api/security/prepare-submission
  // Verifies Honeypot, Time-Trap, optional Turnstile, Layer-2 Anti-Spam Cooldown (Admin exempt),
  // and optionally seals PII via AES-256-GCM.
  if (pathname === '/api/security/prepare-submission' && method === 'POST') {
    const body = await safeReadJson<{
      phoneZalo?: string;
      email?: string;
      enablePiiEncryption?: boolean;
      honeypotValue?: string;
      elapsedSeconds?: number;
      minFormSeconds?: number;
      enableTimeTrap?: boolean;
      enableTurnstile?: boolean;
      turnstileToken?: string;
      cooldownHours?: number;
      intakeBrief?: {
        requestCode?: string;
        fullName?: string;
        brandName?: string;
        industry?: string;
        websiteType?: string;
        contactChannel?: string;
        packageScope?: string;
        contractValueVnd?: number;
        clientVisionSummary?: string;
        existingDomain?: string;
      };
    }>(request);

    if (!body) {
      return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
    }

    if (body.honeypotValue && body.honeypotValue.trim().length > 0) {
      return jsonResponse(
        { error: 'Bot submission rejected.', code: 'HONEYPOT_TRIGGERED' },
        403,
        corsHeaders
      );
    }

    if (body.enableTimeTrap) {
      const minSec = Math.max(1, Math.min(60, Number(body.minFormSeconds) || 4));
      if (typeof body.elapsedSeconds === 'number' && body.elapsedSeconds < minSec) {
        return jsonResponse(
          {
            error: 'Form submitted unusually fast. Please review and try again.',
            code: 'TIME_TRAP',
          },
          429,
          corsHeaders
        );
      }
    }

    if (body.enableTurnstile && env.TURNSTILE_SECRET_KEY) {
      const tsCheck = await verifyTurnstileToken(
        body.turnstileToken || '',
        env.TURNSTILE_SECRET_KEY,
        clientIp
      );
      if (!tsCheck.success) {
        return jsonResponse(
          { error: 'Turnstile human verification failed.', code: 'TURNSTILE_FAILED' },
          403,
          corsHeaders
        );
      }
    }

    const phone = String(body.phoneZalo || '').trim();
    const email = String(body.email || '').trim();

    // Layer 2 Anti-Spam Cooldown (IP + SHA-256 email hash), automatically exempted for verified Admin
    const rawCooldownHours =
      typeof body.cooldownHours === 'number' && Number.isFinite(body.cooldownHours)
        ? Math.max(0, Math.min(168, body.cooldownHours))
        : 24;

    let isVerifiedAdmin = false;
    const authHeader = request.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const adminCheck = await verifyFirebaseAdminBearer(authHeader, projectId);
      isVerifiedAdmin = adminCheck.ok;
    }

    const cooldownKeys: string[] = [];
    if (!isVerifiedAdmin && rawCooldownHours > 0) {
      cooldownKeys.push(`ip:${clientIp}`);
      if (email) {
        const emailHash = (await sha256Hex(email.toLowerCase())).slice(0, 24);
        cooldownKeys.push(`email:${emailHash}`);
      }
      const cooldownStatus = checkSubmissionCooldown(cooldownKeys, rawCooldownHours);
      if (!cooldownStatus.allowed) {
        return jsonResponse(
          {
            error:
              'Bạn vừa gửi yêu cầu gần đây. Vui lòng đợi hết thời gian chờ trước khi gửi yêu cầu mới.',
            code: 'SUBMISSION_COOLDOWN',
            retryAfterSeconds: cooldownStatus.retryAfterSeconds,
          },
          429,
          { ...corsHeaders, 'Retry-After': String(cooldownStatus.retryAfterSeconds) }
        );
      }
    }

    // Automatically persist verified client brief into D1 Project CRM 360° (graceful non-blocking fallback)
    let crmSynced = false;
    let crmProjectId: string | undefined;
    const brief = body.intakeBrief;
    if (brief && typeof brief === 'object' && brief.requestCode && (brief.fullName || brief.brandName)) {
      const { db } = resolveCoreD1(env);
      if (db) {
        try {
          const cleanCode = String(brief.requestCode).trim().slice(0, 48);
          const cleanClient = String(brief.fullName || '').trim().slice(0, 120);
          const cleanBrand = String(brief.brandName || cleanClient).trim().slice(0, 140);
          const cleanIndustry = String(brief.industry || '').trim().slice(0, 120);
          const cleanChannel = String(brief.contactChannel || 'zalo').trim().slice(0, 32);
          const cleanDomain = String(brief.existingDomain || '').trim().slice(0, 180);
          const cleanScope = String(brief.packageScope || '').trim().slice(0, 160);
          const cleanSummary = String(brief.clientVisionSummary || '').trim().slice(0, 2000);
          const estValue =
            typeof brief.contractValueVnd === 'number' &&
            Number.isFinite(brief.contractValueVnd) &&
            brief.contractValueVnd >= 0
              ? Math.min(5_000_000_000, Math.round(brief.contractValueVnd))
              : 0;

          const crmPayload: ProjectCrmUpsertPayload = {
            requestCode: cleanCode,
            clientName: cleanClient || cleanBrand,
            brandName: cleanBrand,
            industry: cleanIndustry,
            phoneZalo: phone.slice(0, 80),
            email: email.slice(0, 140),
            contactChannel: cleanChannel,
            leadSource: 'website_intake_form',
            stage: 'intake',
            domainName: cleanDomain,
            packageScope: cleanScope,
            contractValueVnd: estValue,
            clientVisionSummary: cleanSummary,
            nextAction: 'Liên hệ khách qua ' + cleanChannel + ' & gửi bản Demo phác thảo',
          };

          const saved = await upsertCrmProjectD1(db, crmPayload);
          crmSynced = true;
          crmProjectId = saved.project.id;

          if (saved.created) {
            await addCrmProjectEventD1(db, saved.project.id, {
              category: 'client_idea',
              title: `Khách gửi phiếu ý tưởng mới (${cleanCode})`,
              content:
                cleanSummary ||
                `Thương hiệu ${cleanBrand}${cleanIndustry ? ` · Ngành ${cleanIndustry}` : ''}${cleanScope ? ` · Dự kiến ${cleanScope}` : ''}.`,
              actorName: cleanClient || 'Khách hàng',
            });
          }
        } catch {
          // Graceful degradation: never block submission if D1 is warming or unavailable
          crmSynced = false;
        }
      }
    }

    if (!body.enablePiiEncryption) {
      if (!isVerifiedAdmin && rawCooldownHours > 0) {
        recordSubmissionCooldown(cooldownKeys, rawCooldownHours);
      }
      return jsonResponse(
        {
          verified: true,
          piiEncrypted: false,
          storagePhoneZalo: phone,
          storageEmail: email,
          encryptedPii: {},
          crmSynced,
          ...(crmProjectId ? { crmProjectId } : {}),
        },
        200,
        corsHeaders
      );
    }

    const encryptedPhone = await encryptSensitiveValue(phone, env.ENCRYPTION_MASTER_KEY);
    const encryptedEmail = email
      ? await encryptSensitiveValue(email, env.ENCRYPTION_MASTER_KEY)
      : '';

    if (!isVerifiedAdmin && rawCooldownHours > 0) {
      recordSubmissionCooldown(cooldownKeys, rawCooldownHours);
    }

    return jsonResponse(
      {
        verified: true,
        piiEncrypted: true,
        storagePhoneZalo: maskPhoneForStorage(phone),
        storageEmail: maskEmailForStorage(email),
        encryptedPii: {
          phoneZalo: encryptedPhone,
          email: encryptedEmail,
        },
        crmSynced,
        ...(crmProjectId ? { crmProjectId } : {}),
      },
      200,
      corsHeaders
    );
  }

  // Route 3: POST /api/webhook/proxy — Safe Edge Proxy for Google Apps Script / Make Webhooks
  // Supports server-side WEBHOOK_URL secret (hiding endpoint from public visitors) + strict host allowlist.
  if (pathname === '/api/webhook/proxy' && method === 'POST') {
    const body = await safeReadJson<{
      webhookUrl?: string;
      useServerWebhook?: boolean;
      payload?: unknown;
      allowedHosts?: string[];
      usePlainTextHeader?: boolean;
    }>(request);

    if (!body || !body.payload) {
      return jsonResponse({ error: 'Missing webhook payload.' }, 400, corsHeaders);
    }

    let targetUrl = '';
    let effectiveAllowedHosts = DEFAULT_ALLOWED_WEBHOOK_HOSTS;

    if (body.useServerWebhook) {
      targetUrl = (env.WEBHOOK_URL || '').trim();
      if (!targetUrl) {
        return jsonResponse(
          { ok: false, error: 'Server WEBHOOK_URL secret is not configured.' },
          400,
          corsHeaders
        );
      }
    } else {
      targetUrl = String(body.webhookUrl || '').trim();
      if (!targetUrl) {
        return jsonResponse({ error: 'Missing webhookUrl.' }, 400, corsHeaders);
      }
      // Only allow custom host allowlists when caller is a verified Firebase Admin
      if (Array.isArray(body.allowedHosts) && body.allowedHosts.length > 0) {
        const authCheck = await verifyFirebaseAdminBearer(
          request.headers.get('authorization'),
          projectId
        );
        if (authCheck.ok) {
          effectiveAllowedHosts = body.allowedHosts;
        }
      }
    }

    const urlCheck = validateSafeWebhookUrl(targetUrl, effectiveAllowedHosts);
    if (!urlCheck.valid || !urlCheck.parsedUrl) {
      return jsonResponse(
        { error: urlCheck.reason || 'Disallowed webhook target.' },
        400,
        corsHeaders
      );
    }

    const startedAt = Date.now();
    const safePayload =
      body.payload && typeof body.payload === 'object'
        ? (body.payload as Record<string, unknown>)
        : {};
    const prdMarkdown = typeof safePayload.prdMarkdown === 'string' ? safePayload.prdMarkdown : '';
    const rawBrand =
      typeof safePayload.brandName === 'string'
        ? safePayload.brandName
        : typeof safePayload.name === 'string'
          ? safePayload.name
          : 'PRD Task';
    const rawReqCode =
      typeof safePayload.requestCode === 'string' ? safePayload.requestCode : 'PRD-WEBHOOK';
    const brandName = rawBrand.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 64) || 'PRD Task';
    const requestCode = rawReqCode.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 32) || 'PRD-WEBHOOK';
    const targetHost = urlCheck.parsedUrl.hostname.toLowerCase();
    const provider = classifyEdgeWebhookProvider(targetHost, body.useServerWebhook);
    const deliveryMode: EdgeWebhookDeliveryLog['deliveryMode'] = body.useServerWebhook
      ? 'edge_secret'
      : 'edge_proxy';
    const taskType: EdgeWebhookDeliveryLog['taskType'] =
      requestCode.toUpperCase().includes('TEST') ? 'prd_test_ping' : 'prd_generation';

    try {
      const upstream = await fetch(urlCheck.parsedUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': body.usePlainTextHeader
            ? 'text/plain;charset=utf-8'
            : 'application/json;charset=utf-8',
        },
        body: JSON.stringify(body.payload),
      });

      const latencyMs = Math.max(1, Date.now() - startedAt);

      if (!upstream.ok) {
        const errMsg = `Upstream webhook returned HTTP ${upstream.status}.`;
        recordEdgeWebhookLog({
          id: `ewh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString(),
          taskType,
          requestCode,
          brandName,
          provider,
          targetHost,
          deliveryMode,
          status: 'error',
          httpStatus: upstream.status,
          latencyMs,
          prdChars: prdMarkdown.length,
          errorMessage: errMsg,
          source: 'edge_server',
        });
        return jsonResponse(
          { ok: false, status: upstream.status, error: errMsg },
          502,
          corsHeaders
        );
      }

      recordEdgeWebhookLog({
        id: `ewh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        taskType,
        requestCode,
        brandName,
        provider,
        targetHost,
        deliveryMode,
        status: 'success',
        httpStatus: upstream.status,
        latencyMs,
        prdChars: prdMarkdown.length,
        source: 'edge_server',
      });

      return jsonResponse({ ok: true, status: upstream.status, latencyMs }, 200, corsHeaders);
    } catch {
      const latencyMs = Math.max(1, Date.now() - startedAt);
      const errMsg = 'Failed to reach upstream webhook endpoint.';
      recordEdgeWebhookLog({
        id: `ewh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        taskType,
        requestCode,
        brandName,
        provider,
        targetHost,
        deliveryMode,
        status: 'error',
        latencyMs,
        prdChars: prdMarkdown.length,
        errorMessage: errMsg,
        source: 'edge_server',
      });
      return jsonResponse(
        { ok: false, error: errMsg },
        502,
        corsHeaders
      );
    }
  }

  // Route 3B: GET /api/webhook/logs — Admin-only real-time webhook delivery telemetry
  if (pathname === '/api/webhook/logs' && method === 'GET') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }
    return jsonResponse({ logs: EDGE_WEBHOOK_LOGS }, 200, corsHeaders);
  }

  // =========================================================================
  // ADMIN-ONLY AUTHENTICATED EDGE ROUTES (Require Verified Firebase ID Token)
  // =========================================================================

  // Route 4: POST /api/security/decrypt-batch — Decrypt AES-256-GCM PII envelopes for verified Admin
  if (pathname === '/api/security/decrypt-batch' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      items?: { id: string; phoneZalo?: string; email?: string }[];
    }>(request);

    if (!body || !Array.isArray(body.items)) {
      return jsonResponse({ error: 'Invalid decrypt batch payload.' }, 400, corsHeaders);
    }

    const results: Record<string, { phoneZalo: string; email: string }> = {};
    for (const item of body.items.slice(0, 100)) {
      results[item.id] = {
        phoneZalo: item.phoneZalo
          ? await decryptSensitiveValue(item.phoneZalo, env.ENCRYPTION_MASTER_KEY)
          : '',
        email: item.email
          ? await decryptSensitiveValue(item.email, env.ENCRYPTION_MASTER_KEY)
          : '',
      };
    }

    return jsonResponse({ decrypted: results }, 200, corsHeaders);
  }

  // Route 5: POST /api/ai/run — Execute a Modular AI Agent with 3-tier routing & Token Budget guard
  if (pathname === '/api/ai/run' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      agentId?: AiAgentId;
      lang?: Language;
      requestCode?: string;
      payloadSummary?: string;
      config?: AiOrchestrationConfig;
      dailyTokensUsed?: number;
      monthlyTokensUsed?: number;
      bypassCache?: boolean;
    }>(request);

    const validAgents: AiAgentId[] = [
      'triage_spam',
      'brief_analyzer',
      'executive_digest',
      'architecture_advisor',
    ];
    if (!body || !body.agentId || !validAgents.includes(body.agentId)) {
      return jsonResponse({ error: 'Invalid or unsupported agentId.' }, 400, corsHeaders);
    }

    try {
      const record = await runModularAiAgent({
        agentId: body.agentId,
        lang: body.lang === 'en' ? 'en' : 'vi',
        requestCode: String(body.requestCode || 'PORTFOLIO').slice(0, 40),
        payloadSummary: String(body.payloadSummary || '').slice(0, 6000),
        config: body.config || DEFAULT_EDGE_AI_CONFIG,
        dailyTokensUsed: Number(body.dailyTokensUsed || 0),
        monthlyTokensUsed: Number(body.monthlyTokensUsed || 0),
        bypassCache: Boolean(body.bypassCache),
        geminiApiKey: env.GEMINI_API_KEY,
      });

      return jsonResponse({ run: record }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        {
          error: err instanceof Error ? err.message : 'AI Agent execution failed.',
        },
        500,
        corsHeaders
      );
    }
  }

  // Route 6: POST /api/ai/cron-run — On-demand or Scheduled Cron Cycle execution
  if (pathname === '/api/ai/cron-run' && method === 'POST') {
    const cronHeader = request.headers.get('x-cron-secret');
    const authorizedByCronSecret =
      Boolean(env.CRON_SECRET) && cronHeader === env.CRON_SECRET;

    if (!authorizedByCronSecret) {
      const authResult = await verifyFirebaseAdminBearer(
        request.headers.get('authorization'),
        projectId
      );
      if (!authResult.ok) {
        return jsonResponse({ error: authResult.error }, 401, corsHeaders);
      }
    }

    const body = await safeReadJson<{
      lang?: Language;
      digestSummary?: string;
      config?: AiOrchestrationConfig;
      dailyTokensUsed?: number;
      monthlyTokensUsed?: number;
    }>(request);

    if (!body) {
      return jsonResponse({ error: 'Invalid cron payload.' }, 400, corsHeaders);
    }

    try {
      const record = await runModularAiAgent({
        agentId: 'executive_digest',
        lang: body.lang === 'en' ? 'en' : 'vi',
        requestCode: `CRON-${new Date().toISOString().slice(0, 10)}`,
        payloadSummary: String(body.digestSummary || 'No new submissions in this cycle.').slice(
          0,
          6000
        ),
        config: body.config || DEFAULT_EDGE_AI_CONFIG,
        dailyTokensUsed: Number(body.dailyTokensUsed || 0),
        monthlyTokensUsed: Number(body.monthlyTokensUsed || 0),
        bypassCache: false,
        geminiApiKey: env.GEMINI_API_KEY,
      });
      return jsonResponse({ run: record }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Cron AI cycle failed.' },
        500,
        corsHeaders
      );
    }
  }

  // =========================================================================
  // DEMO FACTORY ROUTES (Email Verification, Lead Scoring, Master Pack, Custom Demo & GitHub)
  // =========================================================================

  // Route 7: POST /api/factory/send-verification (Public, rate-limited)
  if (pathname === '/api/factory/send-verification' && method === 'POST') {
    const body = await safeReadJson<{
      requestCode?: string;
      email?: string;
      fullName?: string;
      brandName?: string;
      lang?: Language;
      emailProvider?: EmailProviderMode;
      senderEmail?: string;
      simulateSandbox?: boolean;
    }>(request);

    const requestCode = String(body?.requestCode || '').trim().toUpperCase().slice(0, 32);
    const email = String(body?.email || '').trim().slice(0, 160);
    if (!requestCode || !email || !email.includes('@')) {
      return jsonResponse({ error: 'Valid requestCode and email are required.' }, 400, corsHeaders);
    }

    const signingSecret = env.VERIFY_SIGNING_SECRET || env.ENCRYPTION_MASTER_KEY;
    const challenge = await issueEmailVerificationChallenge({
      requestCode,
      email,
      signingSecret,
    });

    const isEn = body?.lang === 'en';
    const brand = String(body?.brandName || body?.fullName || 'Client').slice(0, 100);
    const subject = isEn
      ? `[${requestCode}] Verify your email to prioritize your free Demo — Duy Vo Studio`
      : `[${requestCode}] Mã xác nhận 6 số để ưu tiên dựng bản Demo miễn phí — Duy Vo Studio`;
    const textBody = isEn
      ? `Hello ${body?.fullName || brand},\n\nYour 6-digit verification code for brief ${requestCode} is: ${challenge.code}\nThis code expires in 30 minutes.\n\nNo payment or obligation is required.\n— Duy Vo Studio (ytuongkh.duyvo.win)`
      : `Xin chào ${body?.fullName || brand},\n\nMã xác minh 6 chữ số cho hồ sơ ${requestCode} của bạn là: ${challenge.code}\nMã có hiệu lực trong 30 phút.\n\nBản Demo hoàn toàn miễn phí và không phát sinh ràng buộc chi phí.\n— Duy Vo Studio (ytuongkh.duyvo.win)`;
    const htmlBody = `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#0B192C;padding:24px;border:1px solid #E2E8F0;border-radius:12px;">
      <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#64748B;margin:0 0 8px;">Duy Vo Studio · ${requestCode}</p>
      <h2 style="margin:0 0 12px;font-size:20px;">${isEn ? 'Confirm your email address' : 'Xác nhận địa chỉ Email của bạn'}</h2>
      <p style="font-size:14px;line-height:1.6;color:#334155;">${isEn ? 'Enter the 6-digit code below so our team can prioritize building your tailored interactive Demo:' : 'Nhập mã 6 chữ số bên dưới để hệ thống ưu tiên lập kế hoạch và dựng bản Demo tương tác riêng cho bạn:'}</p>
      <div style="margin:20px 0;padding:16px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:10px;text-align:center;font-family:monospace;font-size:28px;font-weight:700;letter-spacing:0.25em;color:#0B192C;">${challenge.code}</div>
      <p style="font-size:12px;color:#64748B;">${isEn ? 'Valid for 30 minutes. 100% complimentary prototype, zero auto-billing.' : 'Mã có hiệu lực 30 phút. Bản Demo hoàn toàn miễn phí, không tự động tính phí.'}</p>
    </div>`;

    const dispatch = body?.simulateSandbox
      ? { delivered: false, channels: ['sandbox'], errors: [] }
      : await dispatchEmailNotification({
          to: email,
          subject,
          htmlBody,
          textBody,
          provider: body?.emailProvider || 'both',
          senderEmail: body?.senderEmail,
          resendApiKey: env.RESEND_API_KEY,
          webhookUrl: env.WEBHOOK_URL,
        });

    const exposePreviewCode = Boolean(body?.simulateSandbox) || !dispatch.delivered;

    return jsonResponse(
      {
        challengeToken: challenge.challengeToken,
        expiresAt: challenge.expiresAt,
        delivered: dispatch.delivered,
        channels: dispatch.channels,
        ...(exposePreviewCode ? { sandboxPreviewCode: challenge.code } : {}),
      },
      200,
      corsHeaders
    );
  }

  // Route 8: POST /api/factory/verify-email (Public, rate-limited)
  if (pathname === '/api/factory/verify-email' && method === 'POST') {
    const body = await safeReadJson<{
      challengeToken?: string;
      code?: string;
      requestCode?: string;
      email?: string;
      phoneZalo?: string;
      fullName?: string;
      brandName?: string;
      formData?: IdeaFormData;
      lang?: Language;
      superAdminEmail?: string;
      emailProvider?: EmailProviderMode;
      senderEmail?: string;
      baseDomain?: string;
      simulateSandbox?: boolean;
    }>(request);

    if (!body?.challengeToken || !body?.code || !body?.requestCode || !body?.email) {
      return jsonResponse({ error: 'Missing required verification fields.' }, 400, corsHeaders);
    }

    const signingSecret = env.VERIFY_SIGNING_SECRET || env.ENCRYPTION_MASTER_KEY;
    const verifyRes = await verifyEmailVerificationChallenge({
      challengeToken: body.challengeToken,
      code: body.code,
      requestCode: body.requestCode,
      email: body.email,
      signingSecret,
    });

    if (!verifyRes.ok) {
      return jsonResponse({ error: verifyRes.error || 'Verification failed.' }, 400, corsHeaders);
    }

    const lang: Language = body.lang === 'en' ? 'en' : 'vi';
    const projectIdentity = await buildSafeProjectIdentity({
      brandOrName: body.brandName || body.fullName || body.requestCode,
      email: body.email,
      phone: body.phoneZalo || '',
      requestCode: body.requestCode,
      baseDomain: body.baseDomain || 'duyvo.win',
    });

    const leadQualification = await scoreLeadWithGemini({
      formData:
        body.formData ||
        ({
          fullName: body.fullName || '',
          contactChannel: 'zalo',
          phoneZalo: body.phoneZalo || '',
          email: body.email || '',
          brandName: body.brandName || '',
          websiteType: '',
          templateReferenceUrl: '',
          industry: '',
          primaryGoal: '',
          primaryGoalDetail: '',
          businessSummary: '',
          timeline: '',
          features: [],
          aiAutomationTasks: [],
          otherFeature: '',
          visualStyle: '',
          brandColors: [],
          referenceLinks: [],
          uploadedAssets: [],
          domainStatus: 'need_advice',
          existingDomain: '',
          designBudget: '',
          maintenanceBudget: '',
          freeformNotes: '',
        } as IdeaFormData),
      requestCode: body.requestCode,
      lang,
      geminiApiKey: body.simulateSandbox ? '' : env.GEMINI_API_KEY,
    });

    const adminEmail = (body.superAdminEmail || 'duyvothucduong@gmail.com').trim();
    const adminSubject = `[${body.requestCode}] Hồ sơ đã xác minh Email (${leadQualification.score}/100) — ${body.brandName || body.fullName}`;
    const adminText = [
      `Khách hàng vừa xác minh Email thành công!`,
      `- Mã hồ sơ: ${body.requestCode}`,
      `- Thương hiệu: ${body.brandName || body.fullName}`,
      `- Điểm nhu cầu AI: ${leadQualification.score}/100 (Hạng ${leadQualification.tier} · Rủi ro spam: ${leadQualification.spamRisk})`,
      `- Định danh an toàn: ${projectIdentity.demoId} | Nhánh Git: ${projectIdentity.gitBranchName}`,
      `- Link duyệt Backend: ${(env.APP_URL || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '')}/?admin=true`,
    ].join('\n');

    const adminEmailRes = await dispatchEmailNotification({
      to: adminEmail,
      subject: adminSubject,
      textBody: adminText,
      htmlBody: `<div style="font-family:sans-serif;max-width:560px;padding:20px;border:1px solid #E2E8F0;border-radius:12px;color:#0B192C;">
        <h2 style="margin:0 0 12px;">Hồ sơ mới đã xác minh Email · ${body.requestCode}</h2>
        <p style="margin:6px 0;"><strong>Thương hiệu:</strong> ${body.brandName || body.fullName}</p>
        <p style="margin:6px 0;"><strong>Điểm chất lượng Lead:</strong> ${leadQualification.score}/100 (Hạng ${leadQualification.tier})</p>
        <p style="margin:6px 0;"><strong>Dự kiến Subdomain:</strong> <code>${projectIdentity.subdomainUrl}</code></p>
        <p style="margin:6px 0;"><strong>Dự kiến nhánh Git:</strong> <code>${projectIdentity.gitBranchName}</code></p>
        <p style="margin:16px 0 0;"><a href="${(env.APP_URL || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '')}/?admin=true" style="display:inline-block;padding:10px 18px;background:#C8102E;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Mở Backend để duyệt & Build Demo</a></p>
      </div>`,
      provider: body.emailProvider || 'both',
      senderEmail: body.senderEmail,
      resendApiKey: env.RESEND_API_KEY,
      webhookUrl: env.WEBHOOK_URL,
    });

    return jsonResponse(
      {
        verified: true,
        verifiedAt: new Date().toISOString(),
        projectIdentity,
        leadQualification,
        adminEmailDelivered: adminEmailRes.delivered,
      },
      200,
      corsHeaders
    );
  }

  // Route 9: POST /api/factory/notify-client-action (Public, rate-limited — triggered on demoweb-<id>.duyvo.win)
  if (pathname === '/api/factory/notify-client-action' && method === 'POST') {
    const body = await safeReadJson<{
      demoId?: string;
      requestCode?: string;
      brandName?: string;
      actionType?: 'request_proposal' | 'request_revision' | 'request_extend';
      contactChannel?: string;
      preferredTime?: string;
      selectedPackage?: string;
      message?: string;
      superAdminEmail?: string;
      emailProvider?: EmailProviderMode;
      senderEmail?: string;
    }>(request);

    if (!body?.demoId || !body?.actionType) {
      return jsonResponse({ error: 'Missing demoId or actionType.' }, 400, corsHeaders);
    }

    const actionLabels: Record<string, string> = {
      request_proposal: 'KHÁCH MUỐN NHẬN LỘ TRÌNH & BÁO GIÁ CHI TIẾT (VIP)',
      request_revision: 'Khách gửi góp ý chỉnh sửa bản Demo',
      request_extend: 'Khách yêu cầu gia hạn bản Demo thêm 7 ngày',
    };

    const label = actionLabels[body.actionType] || body.actionType;
    const adminEmail = (body.superAdminEmail || 'duyvothucduong@gmail.com').trim();
    const subject = `[${body.requestCode || body.demoId}] ${label} — ${body.brandName || body.demoId}`;
    const textBody = [
      `${label}`,
      `- Demo ID: ${body.demoId}`,
      `- Mã hồ sơ: ${body.requestCode || 'N/A'}`,
      `- Thương hiệu: ${body.brandName || 'N/A'}`,
      `- Kênh liên hệ mong muốn: ${body.contactChannel || 'Chưa ghi'}`,
      `- Khung giờ thuận tiện: ${body.preferredTime || 'Linh hoạt'}`,
      `- Gói quan tâm: ${body.selectedPackage || 'Cần tư vấn'}`,
      `- Lời nhắn khách hàng: ${body.message || '(Không có)'}`,
    ].join('\n');

    const res = await dispatchEmailNotification({
      to: adminEmail,
      subject,
      textBody,
      htmlBody: `<div style="font-family:sans-serif;max-width:560px;padding:20px;border:1px solid #E2E8F0;border-radius:12px;color:#0B192C;">
        <p style="font-size:12px;font-weight:700;color:#C8102E;text-transform:uppercase;margin:0 0 8px;">${label}</p>
        <h2 style="margin:0 0 12px;">${body.brandName || body.demoId} (${body.requestCode || body.demoId})</h2>
        <p style="margin:6px 0;"><strong>Kênh liên hệ:</strong> ${body.contactChannel || '—'}</p>
        <p style="margin:6px 0;"><strong>Thời gian thuận tiện:</strong> ${body.preferredTime || '—'}</p>
        <p style="margin:6px 0;"><strong>Gói quan tâm:</strong> ${body.selectedPackage || '—'}</p>
        <p style="margin:12px 0;padding:12px;background:#F8FAFC;border-radius:8px;">${String(body.message || '').replace(/</g, '&lt;')}</p>
        <p><a href="${(env.APP_URL || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '')}/?admin=true" style="display:inline-block;padding:10px 18px;background:#0B192C;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Xem chi tiết trong Backend</a></p>
      </div>`,
      provider: body.emailProvider || 'both',
      senderEmail: body.senderEmail,
      resendApiKey: env.RESEND_API_KEY,
      webhookUrl: env.WEBHOOK_URL,
    });

    return jsonResponse({ notified: true, delivered: res.delivered, channels: res.channels }, 200, corsHeaders);
  }

  // Route 10: POST /api/factory/build-pack (Admin Bearer required)
  if (pathname === '/api/factory/build-pack' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      requestCode?: string;
      formData?: IdeaFormData;
      lang?: Language;
      baseDomain?: string;
    }>(request);

    if (!body?.formData || !body?.requestCode) {
      return jsonResponse({ error: 'Missing requestCode or formData.' }, 400, corsHeaders);
    }

    try {
      const lang: Language = body.lang === 'en' ? 'en' : 'vi';
      const projectIdentity = await buildSafeProjectIdentity({
        brandOrName: body.formData.brandName || body.formData.fullName || body.requestCode,
        email: body.formData.email || '',
        phone: body.formData.phoneZalo || '',
        requestCode: body.requestCode,
        baseDomain: body.baseDomain || 'duyvo.win',
      });
      const leadQualification = await scoreLeadWithGemini({
        formData: body.formData,
        requestCode: body.requestCode,
        lang,
        geminiApiKey: env.GEMINI_API_KEY,
      });
      const studioPack = await generateStudioMasterPackWithGemini({
        formData: body.formData,
        requestCode: body.requestCode,
        identity: projectIdentity,
        leadQualification,
        lang,
        geminiApiKey: env.GEMINI_API_KEY,
      });

      // Synergy Item 5: Auto-sync EdgeAudit technical diagnosis & merge Section 7 into RPD Master Spec
      if (body.formData.email) {
        const edgeAudit = await syncEdgeAuditDirectFromUpstream({
          clientGmail: body.formData.email,
          brandName: body.formData.brandName,
          existingDomain: body.formData.existingDomain,
          templateReferenceUrl: body.formData.templateReferenceUrl,
          timeoutMs: 5500,
        }).catch(() => null);
        if (edgeAudit?.enrichedRpdSectionMarkdown) {
          studioPack.aiStudioMasterSpecMd = appendEdgeAuditSectionToRpd(
            studioPack.aiStudioMasterSpecMd,
            edgeAudit.enrichedRpdSectionMarkdown
          );
        }
      }

      return jsonResponse({ projectIdentity, leadQualification, studioPack }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to build AI Studio Master Pack.' },
        500,
        corsHeaders
      );
    }
  }

  // Route 11: POST /api/factory/build-demo (Admin Bearer required)
  if (pathname === '/api/factory/build-demo' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      requestCode?: string;
      formData?: IdeaFormData;
      lang?: Language;
      baseDomain?: string;
      aiStudioMasterSpecMd?: string;
      superAdminRationaleMd?: string;
      domainAdvancedFeatures?: DomainAdvancedFeature[];
      adminFeedback?: string;
      githubConfig?: { enabled?: boolean; owner?: string; repo?: string; baseBranch?: string };
      cloudflareConfig?: { enabled?: boolean; accountId?: string; zoneId?: string };
      emailConfig?: {
        sendClientEmail?: boolean;
        clientEmail?: string;
        provider?: EmailProviderMode;
        senderEmail?: string;
      };
    }>(request);

    if (!body?.formData || !body?.requestCode) {
      return jsonResponse({ error: 'Missing requestCode or formData.' }, 400, corsHeaders);
    }

    try {
      const lang: Language = body.lang === 'en' ? 'en' : 'vi';
      const baseDomain = body.baseDomain || 'duyvo.win';
      const projectIdentity = await buildSafeProjectIdentity({
        brandOrName: body.formData.brandName || body.formData.fullName || body.requestCode,
        email: body.formData.email || '',
        phone: body.formData.phoneZalo || '',
        requestCode: body.requestCode,
        baseDomain,
      });

      const blueprint = await generateCustomDemoBlueprintWithGemini({
        formData: body.formData,
        requestCode: body.requestCode,
        lang,
        geminiApiKey: env.GEMINI_API_KEY,
        domainAdvancedFeatures: body.domainAdvancedFeatures,
        adminFeedback: body.adminFeedback,
      });

      let githubResult: { ok: boolean; branchUrl?: string; message: string } | undefined;
      if (body.githubConfig?.enabled && body.githubConfig.owner && body.githubConfig.repo) {
        githubResult = await pushDemoBranchToGitHub({
          githubToken: env.GITHUB_TOKEN,
          owner: body.githubConfig.owner,
          repo: body.githubConfig.repo,
          baseBranch: body.githubConfig.baseBranch || 'main',
          targetBranch: projectIdentity.gitBranchName,
          demoId: projectIdentity.demoId,
          requestCode: body.requestCode,
          baseDomain,
          blueprint,
          aiStudioMasterSpecMd: body.aiStudioMasterSpecMd || '',
          superAdminRationaleMd: body.superAdminRationaleMd || '',
        });
      }

      let cloudflareResult:
        | {
            ok: boolean;
            deployment?: StudioMasterPack['cloudflareDeployment'];
            message: string;
          }
        | undefined;
      if (body.cloudflareConfig?.enabled) {
        cloudflareResult = await deployDemoWorkerToCloudflare({
          apiToken: env.CLOUDFLARE_API_TOKEN,
          accountId: body.cloudflareConfig.accountId || env.CLOUDFLARE_ACCOUNT_ID,
          zoneId: body.cloudflareConfig.zoneId || env.CLOUDFLARE_ZONE_ID,
          workerName: projectIdentity.demoId,
          baseDomain,
          requestCode: body.requestCode,
          blueprint,
        });
      }

      let emailResult: { delivered: boolean; channels: string[]; errors: string[] } | undefined;
      const clientEmail = body.emailConfig?.clientEmail || body.formData.email;
      if (body.emailConfig?.sendClientEmail && clientEmail && clientEmail.includes('@')) {
        const isEn = lang === 'en';
        const previewFullUrl = `${(env.APP_URL || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '')}${projectIdentity.fallbackPreviewUrl}`;
        emailResult = await dispatchEmailNotification({
          to: clientEmail,
          subject: isEn
            ? `Your tailored interactive Demo is ready — ${blueprint.brandName}`
            : `Bản Demo tương tác riêng cho ${blueprint.brandName} đã sẵn sàng`,
          textBody: isEn
            ? `Hello ${body.formData.fullName},\n\nYour complimentary interactive prototype for ${blueprint.brandName} is live:\n- Subdomain: ${projectIdentity.subdomainUrl}\n- Direct Preview Link: ${previewFullUrl}\n\nNo payment or obligation required. Open on your phone to test the real experience and let us know what you think.\n— Duy Vo Studio`
            : `Xin chào ${body.formData.fullName},\n\nBản Demo tương tác riêng dành cho ${blueprint.brandName} đã sẵn sàng để bạn trải nghiệm trên điện thoại & máy tính:\n- Tên miền Demo: ${projectIdentity.subdomainUrl}\n- Link truy cập nhanh: ${previewFullUrl}\n\nBản Demo hoàn toàn miễn phí và không ràng buộc. Bạn hãy xem thử và bấm góp ý hoặc yêu cầu lộ trình bất cứ lúc nào thấy phù hợp nhé.\n— Duy Vo Studio`,
          htmlBody: `<div style="font-family:sans-serif;max-width:560px;padding:24px;border:1px solid #E2E8F0;border-radius:12px;color:#0B192C;">
            <p style="font-size:12px;color:#64748B;text-transform:uppercase;margin:0 0 8px;">Duy Vo Studio · ${body.requestCode}</p>
            <h2 style="margin:0 0 12px;">${isEn ? `Your custom Demo for ${blueprint.brandName} is ready` : `Bản Demo riêng cho ${blueprint.brandName} đã sẵn sàng`}</h2>
            <p style="font-size:14px;line-height:1.6;color:#334155;">${isEn ? 'Explore the live interactive experience we crafted directly from your brief. 100% complimentary with zero obligation.' : 'Mời bạn trải nghiệm trực tiếp giao diện tương tác được dựng riêng từ hồ sơ ý tưởng của bạn. Hoàn toàn miễn phí, không ràng buộc.'}</p>
            <p style="margin:20px 0;"><a href="${previewFullUrl}" style="display:inline-block;padding:12px 22px;background:#0B192C;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">${isEn ? 'Open Interactive Demo' : 'Mở xem Bản Demo Tương tác'}</a></p>
            <p style="font-size:12px;color:#64748B;">Subdomain: ${projectIdentity.subdomainUrl}</p>
          </div>`,
          provider: body.emailConfig.provider || 'both',
          senderEmail: body.emailConfig.senderEmail,
          resendApiKey: env.RESEND_API_KEY,
          webhookUrl: env.WEBHOOK_URL,
        });
      }

      return jsonResponse(
        {
          projectIdentity,
          blueprint,
          githubResult,
          cloudflareResult,
          emailResult,
        },
        200,
        corsHeaders
      );
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to build Custom Demo.' },
        500,
        corsHeaders
      );
    }
  }

  // Route 12: POST /api/factory/push-github (Admin Bearer required)
  if (pathname === '/api/factory/push-github' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      owner?: string;
      repo?: string;
      baseBranch?: string;
      targetBranch?: string;
      demoId?: string;
      requestCode?: string;
      blueprint?: CustomDemoBlueprint;
      aiStudioMasterSpecMd?: string;
      superAdminRationaleMd?: string;
    }>(request);

    if (!body?.owner || !body?.repo || !body?.targetBranch || !body?.demoId || !body?.blueprint) {
      return jsonResponse({ error: 'Missing required GitHub push parameters.' }, 400, corsHeaders);
    }

    const result = await pushDemoBranchToGitHub({
      githubToken: env.GITHUB_TOKEN,
      owner: body.owner,
      repo: body.repo,
      baseBranch: body.baseBranch || 'main',
      targetBranch: body.targetBranch,
      demoId: body.demoId,
      requestCode: body.requestCode || body.demoId,
      blueprint: body.blueprint,
      aiStudioMasterSpecMd: body.aiStudioMasterSpecMd || '',
      superAdminRationaleMd: body.superAdminRationaleMd || '',
    });

    return jsonResponse(result, result.ok ? 200 : 400, corsHeaders);
  }

  // Route 13: POST /api/factory/send-email (Admin Bearer required — test email or Demo invite)
  if (pathname === '/api/factory/send-email' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      to?: string;
      subject?: string;
      textBody?: string;
      htmlBody?: string;
      provider?: EmailProviderMode;
      senderEmail?: string;
      webhookUrl?: string;
      allowedWebhookHosts?: string[];
    }>(request);

    if (!body?.to || !body?.subject) {
      return jsonResponse({ error: 'Missing recipient email or subject.' }, 400, corsHeaders);
    }

    const result = await dispatchEmailNotification({
      to: body.to,
      subject: body.subject,
      textBody: body.textBody || body.subject,
      htmlBody:
        body.htmlBody ||
        `<div style="font-family:sans-serif;padding:16px;color:#0B192C;"><p>${String(body.textBody || body.subject).replace(/</g, '&lt;')}</p></div>`,
      provider: body.provider || 'both',
      senderEmail: body.senderEmail,
      resendApiKey: env.RESEND_API_KEY,
      webhookUrl: body.webhookUrl || env.WEBHOOK_URL,
      allowedWebhookHosts: body.allowedWebhookHosts,
    });

    return jsonResponse(result, 200, corsHeaders);
  }

  // Route 14: POST /api/factory/refine-pack (Admin Bearer required — iterative SuperAdmin RPD deepening)
  if (pathname === '/api/factory/refine-pack' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      requestCode?: string;
      formData?: IdeaFormData;
      existingPack?: StudioMasterPack;
      adminFeedback?: string;
      domainAdvancedFeatures?: DomainAdvancedFeature[];
      lang?: Language;
      baseDomain?: string;
    }>(request);

    if (!body?.requestCode || !body?.formData || !body?.existingPack) {
      return jsonResponse(
        { error: 'Missing requestCode, formData, or existingPack.' },
        400,
        corsHeaders
      );
    }

    try {
      const lang: Language = body.lang === 'en' ? 'en' : 'vi';
      const projectIdentity = await buildSafeProjectIdentity({
        brandOrName: body.formData.brandName || body.formData.fullName || body.requestCode,
        email: body.formData.email || '',
        phone: body.formData.phoneZalo || '',
        requestCode: body.requestCode,
        baseDomain: body.baseDomain || 'duyvo.win',
      });

      const studioPack = await refineStudioMasterPackWithGemini({
        formData: body.formData,
        requestCode: body.requestCode,
        identity: projectIdentity,
        existingPack: body.existingPack,
        adminFeedback: body.adminFeedback || '',
        domainAdvancedFeatures:
          body.domainAdvancedFeatures || body.existingPack.domainAdvancedFeatures || [],
        lang,
        geminiApiKey: env.GEMINI_API_KEY,
      });

      // Synergy Item 5: Keep Section 7 EdgeAudit Technical Diagnosis merged idempotently on every refine
      if (body.formData.email) {
        const edgeAudit = await syncEdgeAuditDirectFromUpstream({
          clientGmail: body.formData.email,
          brandName: body.formData.brandName,
          existingDomain: body.formData.existingDomain,
          templateReferenceUrl: body.formData.templateReferenceUrl,
          timeoutMs: 5500,
        }).catch(() => null);
        if (edgeAudit?.enrichedRpdSectionMarkdown) {
          studioPack.aiStudioMasterSpecMd = appendEdgeAuditSectionToRpd(
            studioPack.aiStudioMasterSpecMd,
            edgeAudit.enrichedRpdSectionMarkdown
          );
        }
      }

      return jsonResponse({ projectIdentity, studioPack }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Failed to refine AI Studio RPD Pack.' },
        500,
        corsHeaders
      );
    }
  }

  // Route 15: POST /api/factory/deploy-cloudflare (Admin Bearer required — real Cloudflare Worker + Subdomain API v4)
  if (pathname === '/api/factory/deploy-cloudflare' && method === 'POST') {
    const authResult = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!authResult.ok) {
      return jsonResponse({ error: authResult.error }, 401, corsHeaders);
    }

    const body = await safeReadJson<{
      workerName?: string;
      baseDomain?: string;
      requestCode?: string;
      accountId?: string;
      zoneId?: string;
      blueprint?: CustomDemoBlueprint;
    }>(request);

    if (!body?.workerName || !body?.blueprint) {
      return jsonResponse(
        { error: 'Missing required workerName or blueprint for Cloudflare deployment.' },
        400,
        corsHeaders
      );
    }

    const result = await deployDemoWorkerToCloudflare({
      apiToken: env.CLOUDFLARE_API_TOKEN,
      accountId: body.accountId || env.CLOUDFLARE_ACCOUNT_ID,
      zoneId: body.zoneId || env.CLOUDFLARE_ZONE_ID,
      workerName: body.workerName,
      baseDomain: body.baseDomain || 'duyvo.win',
      requestCode: body.requestCode || body.workerName,
      blueprint: body.blueprint,
    });

    return jsonResponse(result, result.ok ? 200 : 400, corsHeaders);
  }

  // Route 16: POST /api/payments/stripe/create-checkout-session
  // Creates a Stripe Checkout Session supporting Apple Pay, Google Pay, and international cards
  // strictly on the server so STRIPE_SECRET_KEY is never exposed to the browser.
  if (pathname === '/api/payments/stripe/create-checkout-session' && method === 'POST') {
    const ip = extractClientIp(request);
    const rate = checkSlidingWindowRateLimit(`stripe_checkout:${ip}`, 20);
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'Too many checkout requests. Please wait a moment and try again.' },
        429,
        corsHeaders
      );
    }

    const body = await safeReadJson<{
      invoiceId?: string;
      invoiceNumber?: string;
      brandName?: string;
      amountCents?: number;
      currency?: string;
      walletMethod?: string;
      splitMode?: string;
      customerEmail?: string;
      successUrl?: string;
      cancelUrl?: string;
    }>(request);

    if (!body) {
      return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
    }

    const amountCents = Math.round(Number(body.amountCents) || 0);
    if (!Number.isFinite(amountCents) || amountCents < 50 || amountCents > 50_000_000) {
      return jsonResponse(
        { error: 'amountCents must be an integer between 50 ($0.50) and 50,000,000 ($500,000).' },
        400,
        corsHeaders
      );
    }

    const currency = (body.currency || 'usd').trim().toLowerCase();
    if (currency !== 'usd') {
      return jsonResponse(
        { error: 'Only USD is supported for international Stripe Checkout sessions.' },
        400,
        corsHeaders
      );
    }

    const walletMethod =
      body.walletMethod === 'apple_pay' ||
      body.walletMethod === 'google_pay' ||
      body.walletMethod === 'card'
        ? body.walletMethod
        : 'card';
    const splitMode = body.splitMode === 'deposit_50' ? 'deposit_50' : 'full';
    const invoiceId = (body.invoiceId || '').replace(/[^a-zA-Z0-9_\-.]/g, '').slice(0, 64) || 'order';
    const invoiceNumber =
      (body.invoiceNumber || '').replace(/[^a-zA-Z0-9_\-.]/g, '').slice(0, 40) || 'INVOICE';
    const brandName = (body.brandName || 'Digital Project')
      .replace(/[\r\n\t<>]/g, ' ')
      .trim()
      .slice(0, 80);

    // Restrict redirect return URLs strictly to the current origin or configured APP_URL origin
    const allowedOrigins = new Set<string>([url.origin]);
    if (env.APP_URL) {
      try {
        allowedOrigins.add(new URL(env.APP_URL).origin);
      } catch {
        // Ignore malformed APP_URL
      }
    }
    const resolveSafeReturnUrl = (rawUrl: string | undefined, fallback: string): string => {
      if (!rawUrl) return fallback;
      try {
        const parsed = new URL(rawUrl.trim());
        if (
          (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
          allowedOrigins.has(parsed.origin)
        ) {
          return parsed.toString();
        }
      } catch {
        // Fall back to safe origin URL
      }
      return fallback;
    };

    const baseOrigin = url.origin;
    const defaultSuccessUrl = `${baseOrigin}/?payment_status=success&session_id={CHECKOUT_SESSION_ID}&invoice=${encodeURIComponent(invoiceNumber)}&rail=${encodeURIComponent(walletMethod === 'card' ? 'stripe_card' : walletMethod)}`;
    const defaultCancelUrl = `${baseOrigin}/?payment_status=cancelled&invoice=${encodeURIComponent(invoiceNumber)}&rail=${encodeURIComponent(walletMethod === 'card' ? 'stripe_card' : walletMethod)}`;

    const successUrl = resolveSafeReturnUrl(body.successUrl, defaultSuccessUrl);
    const cancelUrl = resolveSafeReturnUrl(body.cancelUrl, defaultCancelUrl);

    const stripeSecretKey = (env.STRIPE_SECRET_KEY || '').trim();
    if (!stripeSecretKey) {
      return jsonResponse(
        {
          configured: false,
          mode: 'stub',
          sessionId: `cs_stub_${invoiceNumber.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}_${Date.now().toString(36)}`,
          checkoutUrl: null,
          walletMethod,
          amountCents,
          currency: 'usd',
          invoiceNumber,
          createdAtIso: new Date().toISOString(),
        },
        200,
        corsHeaders
      );
    }

    try {
      const formBody = new URLSearchParams();
      formBody.set('mode', 'payment');
      // Stripe Checkout with 'card' automatically presents Apple Pay, Google Pay, and international cards
      formBody.set('payment_method_types[0]', 'card');
      formBody.set('client_reference_id', invoiceNumber);
      formBody.set('success_url', successUrl);
      formBody.set('cancel_url', cancelUrl);
      formBody.set('line_items[0][quantity]', '1');
      formBody.set('line_items[0][price_data][currency]', 'usd');
      formBody.set('line_items[0][price_data][unit_amount]', String(amountCents));
      formBody.set(
        'line_items[0][price_data][product_data][name]',
        `${brandName} — ${invoiceNumber}${splitMode === 'deposit_50' ? ' (50% Deposit)' : ''}`
      );
      formBody.set(
        'line_items[0][price_data][product_data][description]',
        `International Checkout (${walletMethod === 'apple_pay' ? 'Apple Pay' : walletMethod === 'google_pay' ? 'Google Pay' : 'Credit Card'})`
      );
      formBody.set('metadata[invoice_id]', invoiceId);
      formBody.set('metadata[invoice_number]', invoiceNumber);
      formBody.set('metadata[brand_name]', brandName);
      formBody.set('metadata[preferred_wallet]', walletMethod);
      formBody.set('metadata[split_mode]', splitMode);

      if (body.customerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.customerEmail.trim())) {
        formBody.set('customer_email', body.customerEmail.trim().slice(0, 120));
      }

      const stripeResp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formBody.toString(),
      });

      const stripeData = (await stripeResp.json().catch(() => ({}))) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };

      if (!stripeResp.ok || !stripeData.id || !stripeData.url) {
        return jsonResponse(
          {
            error:
              stripeData.error?.message ||
              'Stripe Checkout session creation failed. Please verify your Stripe configuration.',
          },
          502,
          corsHeaders
        );
      }

      return jsonResponse(
        {
          configured: true,
          mode: 'checkout_session',
          sessionId: stripeData.id,
          checkoutUrl: stripeData.url,
          walletMethod,
          amountCents,
          currency: 'usd',
          invoiceNumber,
          createdAtIso: new Date().toISOString(),
        },
        200,
        corsHeaders
      );
    } catch {
      return jsonResponse(
        { error: 'Unable to reach Stripe Checkout API. Please try again.' },
        502,
        corsHeaders
      );
    }
  }

  // ROUTE 17A: Lightweight Demo Sandbox Visitor Session & Lead Sync (Public, Rate-Limited)
  if (pathname === '/api/sandbox/sessions' && request.method === 'POST') {
    const rate = checkSlidingWindowRateLimit(`sandbox_session:${clientIp}`, 40);
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'Rate limit exceeded for sandbox session sync.' },
        429,
        corsHeaders
      );
    }

    const body = (await request.json().catch(() => null)) as Partial<EdgeSandboxSessionRecord> | null;
    if (!body || typeof body.visitorId !== 'string' || !body.visitorId.trim()) {
      return jsonResponse({ error: 'Invalid visitorId payload.' }, 400, corsHeaders);
    }

    const safeVisitorId = body.visitorId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    if (safeVisitorId.length < 4) {
      return jsonResponse({ error: 'Invalid visitorId format.' }, 400, corsHeaders);
    }

    const validSegments = new Set(['anonymous', 'potential', 'returning', 'registered']);
    const validThemes = new Set(['light', 'dark', 'brand']);
    const nowIso = new Date().toISOString();

    const safeLead =
      body.lead && typeof body.lead.fullName === 'string' && body.lead.fullName.trim()
        ? {
            fullName: body.lead.fullName.trim().slice(0, 120),
            email:
              typeof body.lead.email === 'string' && body.lead.email.trim()
                ? body.lead.email.trim().slice(0, 120)
                : undefined,
            zalo:
              typeof body.lead.zalo === 'string' && body.lead.zalo.trim()
                ? body.lead.zalo.trim().slice(0, 80)
                : undefined,
            messenger:
              typeof body.lead.messenger === 'string' && body.lead.messenger.trim()
                ? body.lead.messenger.trim().slice(0, 120)
                : undefined,
            phone:
              typeof body.lead.phone === 'string' && body.lead.phone.trim()
                ? body.lead.phone.trim().slice(0, 40)
                : undefined,
            brandGoal:
              typeof body.lead.brandGoal === 'string' && body.lead.brandGoal.trim()
                ? body.lead.brandGoal.trim().slice(0, 160)
                : undefined,
            registeredAt:
              typeof body.lead.registeredAt === 'string' && body.lead.registeredAt.trim()
                ? body.lead.registeredAt.trim().slice(0, 40)
                : nowIso,
          }
        : undefined;

    const record: EdgeSandboxSessionRecord = {
      visitorId: safeVisitorId,
      firstSeenAt:
        typeof body.firstSeenAt === 'string' && body.firstSeenAt.trim()
          ? body.firstSeenAt.trim().slice(0, 40)
          : nowIso,
      lastActiveAt: nowIso,
      visitCount: Math.max(1, Math.min(999, Math.floor(Number(body.visitCount) || 1))),
      segment: safeLead
        ? 'registered'
        : validSegments.has(String(body.segment))
          ? (body.segment as EdgeSandboxSessionRecord['segment'])
          : 'anonymous',
      demosExplored: Array.isArray(body.demosExplored)
        ? body.demosExplored
            .filter((d): d is string => typeof d === 'string')
            .map((d) => d.trim().slice(0, 40))
            .slice(0, 12)
        : [],
      activeTemplateId:
        typeof body.activeTemplateId === 'string'
          ? body.activeTemplateId.trim().slice(0, 40)
          : 'minimal_modern',
      themeModeUsed: validThemes.has(String(body.themeModeUsed))
        ? (body.themeModeUsed as EdgeSandboxSessionRecord['themeModeUsed'])
        : 'light',
      totalEdits: Math.max(0, Math.min(5000, Math.floor(Number(body.totalEdits) || 0))),
      customBrandPreview:
        typeof body.customBrandPreview === 'string'
          ? body.customBrandPreview.trim().slice(0, 120)
          : '',
      draftModulesEnabled: Math.max(
        0,
        Math.min(20, Math.floor(Number(body.draftModulesEnabled) || 0))
      ),
      articlesCount: Math.max(0, Math.min(200, Math.floor(Number(body.articlesCount) || 0))),
      videosCount: Math.max(0, Math.min(200, Math.floor(Number(body.videosCount) || 0))),
      eventsLog: Array.isArray(body.eventsLog)
        ? body.eventsLog.slice(0, 10).map((e, idx) => ({
            id: typeof e?.id === 'string' ? e.id.slice(0, 40) : `evt_${idx}`,
            type: typeof e?.type === 'string' ? e.type.slice(0, 40) : 'view_demo',
            templateId:
              typeof e?.templateId === 'string' ? e.templateId.slice(0, 40) : 'minimal_modern',
            detail: typeof e?.detail === 'string' ? e.detail.slice(0, 140) : '',
            timestamp: typeof e?.timestamp === 'string' ? e.timestamp.slice(0, 40) : nowIso,
          }))
        : [],
      lead: safeLead,
      source: 'edge_server',
    };

    upsertEdgeSandboxSession(record);

    return jsonResponse(
      { ok: true, visitorId: record.visitorId, segment: record.segment, syncedAt: nowIso },
      200,
      corsHeaders
    );
  }

  // ROUTE 17B: Admin-Only Demo Sandbox Visitor Intelligence Feed
  if (pathname === '/api/sandbox/sessions' && request.method === 'GET') {
    const auth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!auth.ok) {
      return jsonResponse({ error: auth.error || 'Unauthorized' }, 401, corsHeaders);
    }
    return jsonResponse(
      {
        sessions: EDGE_SANDBOX_SESSIONS,
        total: EDGE_SANDBOX_SESSIONS.length,
        fetchedAt: new Date().toISOString(),
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 18A: GET /api/core/public-feed — Cloudflare KV -> Edge Mem -> Cloudflare D1 Read Pipeline
  if (pathname === '/api/core/public-feed' && request.method === 'GET') {
    const swrHeaders = {
      ...corsHeaders,
      'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
    };
    const { db, mode } = resolveCoreD1(env);
    const kv = resolveCoreKv(env);
    const kvBound = Boolean(kv);

    // 1. Try Cloudflare KV binding first (sub-10ms edge read)
    if (kv) {
      try {
        const kvRaw = await kv.get(CORE_FEED_KV_KEY);
        if (kvRaw) {
          const parsed = JSON.parse(kvRaw) as EdgeCoreFeedCacheEntry;
          return jsonResponse(
            { ...parsed, cacheStatus: 'HIT-KV', dbMode: mode, kvBound },
            200,
            { ...swrHeaders, 'X-Edge-Cache': 'HIT-KV', 'X-Core-DB': mode }
          );
        }
      } catch {
        // Fall through to memory cache / D1
      }
    }

    // 2. Try Edge/Node in-memory TTL cache
    if (EDGE_CORE_FEED_MEM_CACHE && EDGE_CORE_FEED_MEM_CACHE.expiresAt > Date.now()) {
      return jsonResponse(
        { ...EDGE_CORE_FEED_MEM_CACHE.entry, cacheStatus: 'HIT-MEM', dbMode: mode, kvBound },
        200,
        { ...swrHeaders, 'X-Edge-Cache': 'HIT-MEM', 'X-Core-DB': mode }
      );
    }

    // 3. Query Cloudflare D1 directly and warm KV + Memory cache
    if (db) {
      try {
        const { entry } = await rebuildAndCachePublicFeedFromD1(db, env);
        return jsonResponse(
          { ...entry, cacheStatus: 'D1-LIVE', dbMode: mode, kvBound },
          200,
          { ...swrHeaders, 'X-Edge-Cache': 'D1-LIVE', 'X-Core-DB': mode }
        );
      } catch (err) {
        return jsonResponse(
          {
            error: err instanceof Error ? err.message : 'Unable to query Cloudflare D1.',
            dbMode: mode,
          },
          500,
          corsHeaders
        );
      }
    }

    return jsonResponse(
      {
        version: 'cf-d1-unconfigured',
        syncedAt: new Date().toISOString(),
        cacheStatus: 'MISS',
        dbMode: mode,
        kvBound,
        posts: [],
        products: [],
        plugins: [],
      },
      200,
      { ...swrHeaders, 'X-Edge-Cache': 'MISS', 'X-Core-DB': mode }
    );
  }

  // ROUTE 18B: POST /api/core/public-feed/sync — Admin-only Rebuild D1 -> Cloudflare KV & Edge Cache
  if (pathname === '/api/core/public-feed/sync' && request.method === 'POST') {
    const auth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId
    );
    if (!auth.ok) {
      return jsonResponse({ error: auth.error || 'Unauthorized' }, 401, corsHeaders);
    }

    const { db, mode } = resolveCoreD1(env);
    if (db) {
      const { entry, kvPersisted } = await rebuildAndCachePublicFeedFromD1(db, env);
      return jsonResponse(
        {
          ok: true,
          version: entry.version,
          syncedAt: entry.syncedAt,
          kvPersisted,
          dbMode: mode,
          counts: {
            posts: entry.posts.length,
            products: entry.products.length,
            plugins: entry.plugins.length,
          },
        },
        200,
        corsHeaders
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      posts?: unknown[];
      products?: unknown[];
      plugins?: unknown[];
    };

    const entry: EdgeCoreFeedCacheEntry = {
      version: `cf-kv-${Date.now()}`,
      syncedAt: new Date().toISOString(),
      posts: Array.isArray(body.posts) ? body.posts.slice(0, 60) : [],
      products: Array.isArray(body.products) ? body.products.slice(0, 80) : [],
      plugins: Array.isArray(body.plugins) ? body.plugins.slice(0, 20) : [],
    };

    EDGE_CORE_FEED_MEM_CACHE = {
      entry,
      expiresAt: Date.now() + 10 * 60 * 1000,
    };

    let kvPersisted = false;
    const kvSync = resolveCoreKv(env);
    if (kvSync) {
      try {
        await kvSync.put(CORE_FEED_KV_KEY, JSON.stringify(entry), {
          expirationTtl: 600,
        });
        kvPersisted = true;
      } catch {
        kvPersisted = false;
      }
    }

    return jsonResponse(
      {
        ok: true,
        version: entry.version,
        syncedAt: entry.syncedAt,
        kvPersisted,
        dbMode: mode,
        counts: {
          posts: entry.posts.length,
          products: entry.products.length,
          plugins: entry.plugins.length,
        },
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 18C: GET /api/core/db-status — Cloudflare D1 + KV Health & Row Counts
  if (pathname === '/api/core/db-status' && request.method === 'GET') {
    const { db, mode } = resolveCoreD1(env);
    const kvBound = Boolean(resolveCoreKv(env));
    if (!db) {
      return jsonResponse(
        {
          ok: false,
          dbMode: mode,
          kvBound,
          error: 'Cloudflare D1 binding (CORE_DB / DB) chưa được gắn.',
        },
        503,
        corsHeaders
      );
    }
    const stats = await getCoreDbStatsD1(db);
    return jsonResponse(
      {
        ok: true,
        dbMode: mode,
        kvBound,
        stats,
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 18D: /api/core/cms — Cloudflare D1 CMS Articles (Public Published / Admin Full CRUD)
  if (pathname === '/api/core/cms' && request.method === 'GET') {
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const authHeader = request.headers.get('authorization');
    const adminCheck = authHeader
      ? await verifyFirebaseAdminBearer(authHeader, projectId)
      : { ok: false as const, error: '' };
    const [rawPosts, mediaList] = await Promise.all([
      listCoreCmsPostsD1(db, adminCheck.ok),
      listCmsMediaD1(db),
    ]);
    const mediaMap = buildCmsMediaMapFromItems(mediaList);
    const posts = rawPosts.map((p) => {
      const meta = p.coverMediaKey ? mediaMap[p.coverMediaKey] : undefined;
      return meta?.version_ts ? { ...p, coverVersionTs: meta.version_ts } : p;
    });
    return jsonResponse({ ok: true, dbMode: mode, posts, mediaMap }, 200, corsHeaders);
  }

  if (pathname === '/api/core/cms' && (request.method === 'POST' || request.method === 'PUT')) {
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId);
    if (!auth.ok) return jsonResponse({ error: auth.error }, 401, corsHeaders);
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const body = (await safeReadJson<CoreCmsPost>(request)) || null;
    if (!body || typeof body.title !== 'string' || body.title.trim().length < 2) {
      return jsonResponse({ error: 'Tiêu đề bài viết không hợp lệ.' }, 400, corsHeaders);
    }
    const tokensUsed = extractTokensAndBlocks(body);
    const saved = await upsertCoreCmsPostD1(
      db,
      { ...body, tokensUsed },
      auth.admin.uid
    );
    const articleSlugs = [saved.slug, body.slug].filter(
      (s): s is string => typeof s === 'string' && s.trim().length > 0
    );
    const { kvPersisted } = await invalidateCoreCaches(db, env, {
      home: true,
      articleSlugs,
      llmsTxt: true,
    });
    return jsonResponse({ ok: true, dbMode: mode, kvPersisted, post: saved }, 200, corsHeaders);
  }

  if (pathname.startsWith('/api/core/cms/') && request.method === 'DELETE') {
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId);
    if (!auth.ok) return jsonResponse({ error: auth.error }, 401, corsHeaders);
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const postId = decodeURIComponent(pathname.slice('/api/core/cms/'.length)).trim();
    if (!postId) return jsonResponse({ error: 'Missing post ID.' }, 400, corsHeaders);
    let deletedSlug: string | null = null;
    try {
      const existingRow = await db
        .prepare('SELECT slug FROM core_cms_posts WHERE id = ? OR slug = ? LIMIT 1')
        .bind(postId.slice(0, 96), postId.slice(0, 140))
        .first<{ slug?: string }>();
      if (existingRow?.slug) deletedSlug = String(existingRow.slug);
    } catch {
      // Non-fatal: continue deleting post
    }
    await deleteCoreCmsPostD1(db, postId);
    const { kvPersisted } = await rebuildAndCachePublicFeedFromD1(db, env);
    await invalidateEdgeSsrCache(env, {
      home: true,
      articleSlugs: [deletedSlug, postId].filter((s): s is string => Boolean(s)),
      llmsTxt: true,
    });
    return jsonResponse({ ok: true, dbMode: mode, kvPersisted, deletedId: postId }, 200, corsHeaders);
  }

  // ROUTE 18E: /api/core/products — Cloudflare D1 Storefront Products (Public Active / Admin Full CRUD)
  if (pathname === '/api/core/products' && request.method === 'GET') {
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const authHeader = request.headers.get('authorization');
    const adminCheck = authHeader
      ? await verifyFirebaseAdminBearer(authHeader, projectId)
      : { ok: false as const, error: '' };
    const products = await listCoreProductsD1(db, adminCheck.ok);
    return jsonResponse({ ok: true, dbMode: mode, products }, 200, corsHeaders);
  }

  if (pathname === '/api/core/products' && (request.method === 'POST' || request.method === 'PUT')) {
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId);
    if (!auth.ok) return jsonResponse({ error: auth.error }, 401, corsHeaders);
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const body = (await safeReadJson<CoreProduct>(request)) || null;
    if (!body || typeof body.name !== 'string' || body.name.trim().length < 2) {
      return jsonResponse({ error: 'Tên sản phẩm không hợp lệ.' }, 400, corsHeaders);
    }
    const saved = await upsertCoreProductD1(db, body, auth.admin.uid);
    const { kvPersisted } = await rebuildAndCachePublicFeedFromD1(db, env);
    return jsonResponse({ ok: true, dbMode: mode, kvPersisted, product: saved }, 200, corsHeaders);
  }

  if (pathname.startsWith('/api/core/products/') && request.method === 'DELETE') {
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId);
    if (!auth.ok) return jsonResponse({ error: auth.error }, 401, corsHeaders);
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const productId = decodeURIComponent(pathname.slice('/api/core/products/'.length)).trim();
    if (!productId) return jsonResponse({ error: 'Missing product ID.' }, 400, corsHeaders);
    await deleteCoreProductD1(db, productId);
    const { kvPersisted } = await rebuildAndCachePublicFeedFromD1(db, env);
    return jsonResponse({ ok: true, dbMode: mode, kvPersisted, deletedId: productId }, 200, corsHeaders);
  }

  // ROUTE 18F: /api/core/orders — Cloudflare D1 Orders (3-Role RBAC + Server Total Integrity)
  if (pathname === '/api/core/orders' && request.method === 'GET') {
    const auth = await verifyFirebaseUserBearer(request.headers.get('authorization'), projectId);
    if (!auth.ok) {
      return jsonResponse({ error: 'Đăng nhập Google để xem lịch sử đơn hàng.' }, 401, corsHeaders);
    }
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const orders =
      auth.user.role === 'admin'
        ? await listCoreOrdersD1(db, { role: 'admin' })
        : await listCoreOrdersD1(db, { role: 'member', memberUid: auth.user.uid });
    return jsonResponse({ ok: true, dbMode: mode, role: auth.user.role, orders }, 200, corsHeaders);
  }

  if (pathname === '/api/core/orders' && request.method === 'POST') {
    const ip = extractClientIp(request);
    const limit = checkSlidingWindowRateLimit(`core-order:${ip}`, 15);
    if (!limit.allowed) {
      return jsonResponse({ error: 'Thao tác đặt hàng quá nhanh, vui lòng thử lại sau ít phút.' }, 429, corsHeaders);
    }
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const body = (await safeReadJson<CoreOrder>(request)) || null;
    if (
      !body ||
      typeof body.customerName !== 'string' ||
      body.customerName.trim().length < 2 ||
      typeof body.customerPhone !== 'string' ||
      body.customerPhone.trim().length < 7 ||
      !Array.isArray(body.items) ||
      body.items.length === 0
    ) {
      return jsonResponse({ error: 'Thiếu thông tin khách hàng hoặc giỏ hàng trống.' }, 400, corsHeaders);
    }

    // Never trust client-supplied memberUid — derive strictly from verified Google JWT when present
    const authHeader = request.headers.get('authorization');
    const verifiedUser = authHeader
      ? await verifyFirebaseUserBearer(authHeader, projectId)
      : { ok: false as const, error: '' };
    const authoritativeUid = verifiedUser.ok ? verifiedUser.user.uid : '';

    const savedOrder = await insertCoreOrderD1(db, {
      ...body,
      memberUid: authoritativeUid,
      status: 'pending',
    });
    return jsonResponse({ ok: true, dbMode: mode, order: savedOrder }, 201, corsHeaders);
  }

  if (
    pathname.startsWith('/api/core/orders/') &&
    pathname.endsWith('/status') &&
    (request.method === 'POST' || request.method === 'PUT')
  ) {
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId);
    if (!auth.ok) return jsonResponse({ error: auth.error }, 401, corsHeaders);
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const orderId = decodeURIComponent(
      pathname.slice('/api/core/orders/'.length, -'/status'.length)
    ).trim();
    const body = (await safeReadJson<{ status?: CoreOrderStatus; note?: string }>(request)) || {};
    const validStatuses: CoreOrderStatus[] = [
      'pending',
      'confirmed',
      'shipping',
      'completed',
      'cancelled',
    ];
    if (!orderId || !body.status || !validStatuses.includes(body.status)) {
      return jsonResponse({ error: 'Trạng thái đơn hàng không hợp lệ.' }, 400, corsHeaders);
    }
    const updated = await updateCoreOrderStatusD1(db, orderId, body.status, body.note);
    if (!updated) return jsonResponse({ error: 'Không tìm thấy đơn hàng.' }, 404, corsHeaders);
    return jsonResponse({ ok: true, dbMode: mode, order: updated }, 200, corsHeaders);
  }

  // ROUTE 18G: /api/core/workspace — Authenticated Google Member Workspace on Cloudflare D1
  if (pathname === '/api/core/workspace' && request.method === 'GET') {
    const auth = await verifyFirebaseUserBearer(request.headers.get('authorization'), projectId);
    if (!auth.ok) return jsonResponse({ error: auth.error }, 401, corsHeaders);
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const workspace = await getMemberWorkspaceD1(db, auth.user.uid);
    return jsonResponse({ ok: true, dbMode: mode, workspace }, 200, corsHeaders);
  }

  if (pathname === '/api/core/workspace' && (request.method === 'POST' || request.method === 'PUT')) {
    const auth = await verifyFirebaseUserBearer(request.headers.get('authorization'), projectId);
    if (!auth.ok) return jsonResponse({ error: auth.error }, 401, corsHeaders);
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const body = (await safeReadJson<Partial<MemberWorkspace>>(request)) || {};
    const saved = await upsertMemberWorkspaceD1(db, {
      uid: auth.user.uid,
      displayName: body.displayName || auth.user.displayName,
      email: auth.user.email,
      preferredTheme:
        body.preferredTheme === 'dark' || body.preferredTheme === 'brand'
          ? body.preferredTheme
          : 'light',
      wishlistProductIds: Array.isArray(body.wishlistProductIds) ? body.wishlistProductIds : [],
      recentlyViewedIds: Array.isArray(body.recentlyViewedIds) ? body.recentlyViewedIds : [],
      savedDemoTemplates: Array.isArray(body.savedDemoTemplates) ? body.savedDemoTemplates : [],
      updatedAt: new Date().toISOString(),
    });
    return jsonResponse({ ok: true, dbMode: mode, workspace: saved }, 200, corsHeaders);
  }

  // ROUTE 18H: /api/core/plugins — Cloudflare D1 Plugin Registry
  if (pathname === '/api/core/plugins' && request.method === 'GET') {
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const plugins = await getCorePluginsD1(db);
    return jsonResponse({ ok: true, dbMode: mode, plugins: plugins || [] }, 200, corsHeaders);
  }

  if (pathname === '/api/core/plugins' && (request.method === 'POST' || request.method === 'PUT')) {
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId);
    if (!auth.ok) return jsonResponse({ error: auth.error }, 401, corsHeaders);
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const body = (await safeReadJson<{ plugins?: CorePluginDescriptor[] }>(request)) || {};
    if (!Array.isArray(body.plugins) || body.plugins.length === 0) {
      return jsonResponse({ error: 'Danh sách plugin không hợp lệ.' }, 400, corsHeaders);
    }
    const saved = await saveCorePluginsD1(db, body.plugins, auth.admin.uid);
    const { kvPersisted } = await rebuildAndCachePublicFeedFromD1(db, env);
    return jsonResponse({ ok: true, dbMode: mode, kvPersisted, plugins: saved }, 200, corsHeaders);
  }

  // ROUTE 18I: POST /api/core/seed — Admin-only Idempotent Seed Pack into Cloudflare D1 + KV
  if (pathname === '/api/core/seed' && request.method === 'POST') {
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId);
    if (!auth.ok) return jsonResponse({ error: auth.error }, 401, corsHeaders);
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const body =
      (await safeReadJson<{
        posts?: CoreCmsPost[];
        products?: CoreProduct[];
        orders?: CoreOrder[];
        plugins?: CorePluginDescriptor[];
      }>(request)) || {};

    if (Array.isArray(body.posts)) {
      for (const post of body.posts.slice(0, 20)) {
        await upsertCoreCmsPostD1(db, post, auth.admin.uid);
      }
    }
    if (Array.isArray(body.products)) {
      for (const product of body.products.slice(0, 30)) {
        await upsertCoreProductD1(db, product, auth.admin.uid);
      }
    }
    if (Array.isArray(body.orders)) {
      for (const order of body.orders.slice(0, 20)) {
        await insertCoreOrderD1(db, order);
      }
    }
    if (Array.isArray(body.plugins) && body.plugins.length > 0) {
      await saveCorePluginsD1(db, body.plugins, auth.admin.uid);
    }

    const { entry, kvPersisted } = await rebuildAndCachePublicFeedFromD1(db, env);
    return jsonResponse(
      {
        ok: true,
        dbMode: mode,
        kvPersisted,
        counts: {
          posts: entry.posts.length,
          products: entry.products.length,
          plugins: entry.plugins.length,
        },
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 18J: GET /api/edgeaudit/projects — Live Sanitized Catalog from phantichwebsite.duyvo.win (0% Code)
  if (pathname === '/api/edgeaudit/projects' && method === 'GET') {
    const ip = extractClientIp(request);
    const limitCheck = checkSlidingWindowRateLimit(`edgeaudit-catalog:${ip}`, 30);
    if (!limitCheck.allowed) {
      return jsonResponse({ error: 'Rate limit exceeded.' }, 429, corsHeaders);
    }
    const projects = await fetchEdgeAuditCatalogDirect(6500);
    return jsonResponse(
      { ok: true, projects, containsSourceCode: false },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'public, max-age=120, stale-while-revalidate=300',
      }
    );
  }

  // ROUTE 18K: POST /api/edgeaudit/sync — CORS-Free Dual-Protocol EdgeAudit Diagnostic Bridge (0% Code)
  if (pathname === '/api/edgeaudit/sync' && method === 'POST') {
    const ip = extractClientIp(request);
    const limitCheck = checkSlidingWindowRateLimit(`edgeaudit-sync:${ip}`, 25);
    if (!limitCheck.allowed) {
      return jsonResponse({ error: 'Rate limit exceeded. Please try again shortly.' }, 429, corsHeaders);
    }

    const body = await safeReadJson<{
      clientGmail?: string;
      brandName?: string;
      existingDomain?: string;
      templateReferenceUrl?: string;
      projectId?: string;
    }>(request);

    const clientGmail = String(body?.clientGmail || 'ceo.legacyretail@gmail.com').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientGmail)) {
      return jsonResponse({ error: 'Invalid client Gmail address.' }, 400, corsHeaders);
    }

    const summary = await syncEdgeAuditDirectFromUpstream({
      clientGmail,
      brandName: typeof body?.brandName === 'string' ? body.brandName.slice(0, 140) : undefined,
      existingDomain:
        typeof body?.existingDomain === 'string' ? body.existingDomain.slice(0, 260) : undefined,
      templateReferenceUrl:
        typeof body?.templateReferenceUrl === 'string'
          ? body.templateReferenceUrl.slice(0, 260)
          : undefined,
      projectId: typeof body?.projectId === 'string' ? body.projectId.slice(0, 140) : undefined,
      timeoutMs: 7500,
    });

    return jsonResponse(
      { ok: Boolean(summary), summary, containsSourceCode: false },
      200,
      corsHeaders
    );
  }

  // ROUTE 19: POST /api/ai/quick-assist — Server-Side Contextual Gemini 4 Hydrogen Assistant
  if (pathname === '/api/ai/quick-assist' && request.method === 'POST') {
    const ip = extractClientIp(request);
    const limitCheck = checkSlidingWindowRateLimit(`quick-assist:${ip}`, 18);
    if (!limitCheck.allowed) {
      return jsonResponse(
        { error: 'Bạn thao tác hơi nhanh, vui lòng thử lại sau vài giây.' },
        429,
        corsHeaders
      );
    }

    const apiKey = (env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return jsonResponse(
        {
          error:
            'Trợ lý AI server-side chưa được cấu hình GEMINI_API_KEY trong Settings > Secrets.',
        },
        503,
        corsHeaders
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      question?: string;
      lang?: Language;
      activePage?: string;
      userRole?: string;
      contextSummary?: string;
    };

    const question = typeof body.question === 'string' ? body.question.trim().slice(0, 500) : '';
    if (question.length < 2) {
      return jsonResponse({ error: 'Vui lòng nhập câu hỏi ngắn gọn.' }, 400, corsHeaders);
    }

    const replyLang = body.lang === 'en' ? 'English' : 'Vietnamese';
    const activePage = typeof body.activePage === 'string' ? body.activePage.slice(0, 80) : 'core';
    const userRole = typeof body.userRole === 'string' ? body.userRole.slice(0, 24) : 'guest';
    const contextSummary =
      typeof body.contextSummary === 'string' ? body.contextSummary.slice(0, 1200) : '';

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `User role: ${userRole}\nActive screen: ${activePage}\nContext: ${contextSummary}\nUser question: ${question}`,
        config: {
          systemInstruction: `You are a concise, practical product specialist inside a modular web platform (CMS, Storefront, Order Management, Interactive Demo Sandbox, Cloudflare Edge + Firestore Hybrid). Answer strictly in ${replyLang}, max 4 short sentences, actionable and helpful. Return valid JSON matching the schema with 1-3 short suggestedActions (actionTarget must be one of: commerce, cms, orders, modules, sandbox, intake, google_signin).`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Concise helpful answer tailored to the active screen and catalog context.',
              },
              suggestedActions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    actionTarget: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        reply?: string;
        suggestedActions?: Array<{ label?: string; actionTarget?: string }>;
      };

      const allowedTargets = new Set([
        'commerce',
        'cms',
        'orders',
        'modules',
        'sandbox',
        'intake',
        'google_signin',
      ]);

      const suggestedActions = Array.isArray(parsed.suggestedActions)
        ? parsed.suggestedActions
            .filter(
              (a) =>
                typeof a?.label === 'string' &&
                a.label.trim().length > 0 &&
                typeof a?.actionTarget === 'string' &&
                allowedTargets.has(a.actionTarget)
            )
            .slice(0, 3)
            .map((a) => ({
              label: String(a.label).slice(0, 48),
              actionTarget: String(a.actionTarget),
            }))
        : [];

      return jsonResponse(
        {
          ok: true,
          modelUsed: 'gemini-4-hydrogen',
          reply:
            typeof parsed.reply === 'string' && parsed.reply.trim()
              ? parsed.reply.trim()
              : rawText,
          suggestedActions,
        },
        200,
        corsHeaders
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI service unavailable';
      return jsonResponse({ error: `AI Quick-Assist error: ${msg}` }, 502, corsHeaders);
    }
  }

  // ROUTE 20: POST /api/ai/intake-autofill — Zero-Friction AI Intake (Text + URL + Sample Image)
  if (pathname === '/api/ai/intake-autofill' && method === 'POST') {
    const limitCheck = checkSlidingWindowRateLimit(`intake-autofill:${clientIp}`, 12);
    if (!limitCheck.allowed) {
      return jsonResponse(
        { error: 'Bạn thao tác hơi nhanh, vui lòng thử lại sau vài giây.' },
        429,
        corsHeaders
      );
    }

    const body = await safeReadJson<AiIntakeAutofillRequest>(request);
    if (!body) {
      return jsonResponse({ error: 'Dữ liệu đầu vào không hợp lệ.' }, 400, corsHeaders);
    }

    try {
      const result = await runAiIntakeAutofillWithGemini(body, env.GEMINI_API_KEY);
      return jsonResponse(result, 200, corsHeaders);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI Intake Auto-Fill error';
      return jsonResponse({ error: msg }, 400, corsHeaders);
    }
  }

  // ROUTE 21: GET /api/refinement/widget.js — Shadow-DOM Embeddable Worker Feedback Script
  if (pathname === '/api/refinement/widget.js' && method === 'GET') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return new Response('// Refinement DB unavailable', {
        status: 503,
        headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
      });
    }

    const rawKey = url.searchParams.get('project') || '';
    const token = (url.searchParams.get('token') || '').trim();
    const project = rawKey ? await getRefinementProjectD1(db, rawKey) : null;

    if (!project || !token || project.widgetToken !== token) {
      return new Response('// Invalid project or widget token', {
        status: 403,
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          ...publicWidgetCors,
        },
      });
    }

    const script = generateEmbeddableFeedbackWidgetScript({
      apiOrigin: url.origin,
      projectKey: project.projectKey,
      widgetToken: project.widgetToken,
      projectTitle: project.title,
    });

    return new Response(script, {
      status: 200,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'public, max-age=120',
        ...publicWidgetCors,
      },
    });
  }

  // ROUTE 22: GET /api/refinement/public/project — Fetch Public Project Pin State & Countdown
  if (pathname === '/api/refinement/public/project' && method === 'GET') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, publicWidgetCors);
    }

    const rawKey = url.searchParams.get('projectKey') || '';
    if (!rawKey.trim()) {
      return jsonResponse({ error: 'Missing projectKey.' }, 400, publicWidgetCors);
    }

    const projectKey = sanitizeProjectKey(rawKey);
    const reqOrigin = request.headers.get('origin') || '';
    const isSameOrigin = !reqOrigin || reqOrigin === url.origin;
    const providedToken = (url.searchParams.get('token') || '').trim();

    let project = await getRefinementProjectD1(db, projectKey);
    if (!project && isSameOrigin) {
      project = await ensureRefinementProjectD1(db, {
        projectKey,
        title: (url.searchParams.get('title') || projectKey).slice(0, 140),
        demoUrl: (url.searchParams.get('demoUrl') || '').slice(0, 320),
      });
    }
    if (!project) {
      return jsonResponse({ error: 'Project not found.' }, 404, publicWidgetCors);
    }
    if (!isSameOrigin && (!providedToken || providedToken !== project.widgetToken)) {
      return jsonResponse({ error: 'Invalid widget token.' }, 403, publicWidgetCors);
    }

    const [activeBatch, settings] = await Promise.all([
      getActiveCollectingBatchD1(db, project.projectKey),
      getRefinementSettingsD1(db),
    ]);

    return jsonResponse(
      {
        ok: true,
        project: {
          projectKey: project.projectKey,
          title: project.title,
          currentRound: project.currentRound,
          demoUrl: project.demoUrl,
          cloudflareWorkerUrl: project.cloudflareWorkerUrl,
        },
        activeBatch,
        batchWindowMinutes: settings.defaultBatchWindowMinutes,
        autoTriggerItemCount: settings.autoTriggerItemCount,
      },
      200,
      publicWidgetCors
    );
  }

  // ROUTE 23: POST /api/refinement/public/pin — Submit Visual Pin-to-Comment on Live Demo / Worker
  if (pathname === '/api/refinement/public/pin' && method === 'POST') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, publicWidgetCors);
    }

    const body = await safeReadJson<{
      projectKey?: string;
      widgetToken?: string;
      projectTitle?: string;
      clientName?: string;
      clientEmail?: string;
      demoUrl?: string;
      authorName?: string;
      category?: RefinementFeedbackCategory;
      priority?: RefinementPriority;
      comment?: string;
      pagePath?: string;
      sectionLabel?: string;
      cssSelector?: string;
      coordXPct?: number;
      coordYPct?: number;
      viewportType?: RefinementViewportType;
      viewportWidth?: number;
      viewportHeight?: number;
      screenshotDataUrl?: string;
    }>(request);

    if (!body?.projectKey || !body?.comment || body.comment.trim().length < 2) {
      return jsonResponse(
        { error: 'Vui lòng nhập nội dung góp ý trước khi lưu ghim.' },
        400,
        publicWidgetCors
      );
    }

    const projectKey = sanitizeProjectKey(body.projectKey);
    const reqOrigin = request.headers.get('origin') || '';
    const isSameOrigin = !reqOrigin || reqOrigin === url.origin;
    const existingProject = await getRefinementProjectD1(db, projectKey);

    if (!isSameOrigin) {
      if (
        !existingProject ||
        !body.widgetToken ||
        body.widgetToken.trim() !== existingProject.widgetToken
      ) {
        return jsonResponse(
          { error: 'Unauthorized external widget token.' },
          403,
          publicWidgetCors
        );
      }
    }

    const result = await addRefinementFeedbackPinD1(db, {
      projectKey,
      projectTitle: body.projectTitle,
      clientName: body.clientName,
      clientEmail: body.clientEmail,
      demoUrl: body.demoUrl,
      authorName: body.authorName,
      category: body.category,
      priority: body.priority,
      comment: body.comment,
      pagePath: body.pagePath,
      sectionLabel: body.sectionLabel,
      cssSelector: body.cssSelector,
      coordXPct: body.coordXPct,
      coordYPct: body.coordYPct,
      viewportType: body.viewportType,
      viewportWidth: body.viewportWidth,
      viewportHeight: body.viewportHeight,
      screenshotDataUrl: body.screenshotDataUrl,
    });

    if (result.autoPromotedToReady) {
      const settings = await getRefinementSettingsD1(db);
      const targetHook = settings.webhookUrl || env.WEBHOOK_URL || '';
      if (targetHook) {
        const hookRes = await dispatchRefinementWebhook({
          webhookUrl: targetHook,
          project: result.project,
          batch: result.batch,
          appBaseUrl: env.APP_URL || url.origin,
          event: 'batch_ready',
        });
        if (hookRes.ok) {
          await markBatchWebhookNotifiedD1(db, result.batch.id);
        }
      }
    }

    return jsonResponse(
      {
        ok: true,
        item: result.item,
        batch: result.batch,
        autoPromotedToReady: result.autoPromotedToReady,
      },
      201,
      publicWidgetCors
    );
  }

  // ROUTE 24: DELETE /api/refinement/public/pin/:id — Remove Pin While Still Collecting
  if (pathname.startsWith('/api/refinement/public/pin/') && method === 'DELETE') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, publicWidgetCors);
    }

    const pinId = pathname.replace('/api/refinement/public/pin/', '').trim();
    const projectKey = sanitizeProjectKey(url.searchParams.get('projectKey') || '');
    const token = (url.searchParams.get('token') || '').trim();
    const reqOrigin = request.headers.get('origin') || '';
    const isSameOrigin = !reqOrigin || reqOrigin === url.origin;

    if (!isSameOrigin) {
      const proj = await getRefinementProjectD1(db, projectKey);
      if (!proj || !token || proj.widgetToken !== token) {
        return jsonResponse({ error: 'Unauthorized widget token.' }, 403, publicWidgetCors);
      }
    }

    const updatedBatch = await deleteRefinementFeedbackPinD1(db, pinId, projectKey);
    return jsonResponse({ ok: true, batch: updatedBatch }, 200, publicWidgetCors);
  }

  // ROUTE 25: POST /api/refinement/public/flush — Client Triggers Immediate Handoff to Admin
  if (pathname === '/api/refinement/public/flush' && method === 'POST') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, publicWidgetCors);
    }

    const body = await safeReadJson<{ projectKey?: string; widgetToken?: string }>(request);
    if (!body?.projectKey) {
      return jsonResponse({ error: 'Missing projectKey.' }, 400, publicWidgetCors);
    }
    const projectKey = sanitizeProjectKey(body.projectKey);
    const reqOrigin = request.headers.get('origin') || '';
    const isSameOrigin = !reqOrigin || reqOrigin === url.origin;
    const project = await getRefinementProjectD1(db, projectKey);

    if (!project) {
      return jsonResponse({ error: 'Project not found.' }, 404, publicWidgetCors);
    }
    if (!isSameOrigin && (!body.widgetToken || body.widgetToken.trim() !== project.widgetToken)) {
      return jsonResponse({ error: 'Unauthorized widget token.' }, 403, publicWidgetCors);
    }

    const flushed = await flushRefinementBatchNowD1(db, projectKey);
    if (!flushed) {
      return jsonResponse(
        { error: 'Không có điểm góp ý nào đang chờ chốt đợt.' },
        400,
        publicWidgetCors
      );
    }

    const settings = await getRefinementSettingsD1(db);
    const targetHook = settings.webhookUrl || env.WEBHOOK_URL || '';
    let webhookSent = false;
    if (targetHook && !flushed.webhookNotifiedAt) {
      const hookRes = await dispatchRefinementWebhook({
        webhookUrl: targetHook,
        project,
        batch: flushed,
        appBaseUrl: env.APP_URL || url.origin,
        event: 'batch_ready',
      });
      if (hookRes.ok) {
        webhookSent = true;
        await markBatchWebhookNotifiedD1(db, flushed.id);
      }
    }

    return jsonResponse({ ok: true, batch: flushed, webhookSent }, 200, publicWidgetCors);
  }

  // ROUTE 26: GET /api/refinement/admin/overview — Admin Overview + Auto-Sweep Matured Batches
  if (pathname === '/api/refinement/admin/overview' && method === 'GET') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const sweep = await sweepMaturedRefinementBatchesD1(db);
    const settings = await getRefinementSettingsD1(db);
    const targetHook = settings.webhookUrl || env.WEBHOOK_URL || '';
    let webhookDispatchedCount = 0;

    if (targetHook && sweep.pendingWebhookNotification.length > 0) {
      for (const batch of sweep.pendingWebhookNotification) {
        const proj = await getRefinementProjectD1(db, batch.projectKey);
        if (!proj) continue;
        const hookRes = await dispatchRefinementWebhook({
          webhookUrl: targetHook,
          project: proj,
          batch,
          appBaseUrl: env.APP_URL || url.origin,
          event: 'batch_ready',
        });
        if (hookRes.ok) {
          webhookDispatchedCount += 1;
          await markBatchWebhookNotifiedD1(db, batch.id);
        }
      }
    }

    const [projects, batches] = await Promise.all([
      listRefinementProjectsD1(db),
      listRefinementBatchesD1(db, 80),
    ]);

    const readyCount = batches.filter((b) => b.status === 'ready_for_admin').length;

    return jsonResponse(
      {
        projects,
        batches,
        settings,
        readyCount,
        newlyMaturedCount: sweep.newlyMatured.length,
        webhookDispatchedCount,
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 27: PUT /api/refinement/admin/project — Create/Update Project Workspace Links (GitHub / CF Worker / AI Studio)
  if (pathname === '/api/refinement/admin/project' && method === 'PUT') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      projectKey?: string;
      title?: string;
      clientName?: string;
      clientEmail?: string;
      demoUrl?: string;
      githubRepoUrl?: string;
      cloudflareWorkerUrl?: string;
      aistudioProjectUrl?: string;
    }>(request);

    if (!body?.projectKey) {
      return jsonResponse({ error: 'Missing projectKey.' }, 400, corsHeaders);
    }

    const project = await upsertRefinementProjectD1(db, {
      projectKey: body.projectKey,
      title: body.title,
      clientName: body.clientName,
      clientEmail: body.clientEmail,
      demoUrl: body.demoUrl,
      githubRepoUrl: body.githubRepoUrl,
      cloudflareWorkerUrl: body.cloudflareWorkerUrl,
      aistudioProjectUrl: body.aistudioProjectUrl,
    });

    return jsonResponse({ ok: true, project }, 200, corsHeaders);
  }

  // ROUTE 28: PUT /api/refinement/admin/settings — Save Batch Window Minutes, Trigger Count & Webhook
  if (pathname === '/api/refinement/admin/settings' && method === 'PUT') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<Partial<RefinementSettings> & { testWebhook?: boolean }>(
      request
    );
    if (!body) {
      return jsonResponse({ error: 'Invalid settings payload.' }, 400, corsHeaders);
    }

    const saved = await saveRefinementSettingsD1(db, body);
    let testResult: { ok: boolean; httpStatus?: number; error?: string } | undefined;

    if (body.testWebhook && (saved.webhookUrl || env.WEBHOOK_URL)) {
      const dummyProject = await ensureRefinementProjectD1(db, {
        projectKey: 'studio-webhook-test',
        title: 'Kiểm tra kết nối Webhook Tinh chỉnh',
      });
      testResult = await dispatchRefinementWebhook({
        webhookUrl: saved.webhookUrl || env.WEBHOOK_URL || '',
        project: dummyProject,
        batch: {
          id: 'test-ping',
          projectKey: dummyProject.projectKey,
          roundNumber: 1,
          status: 'ready_for_admin',
          itemCount: 3,
          batchWindowMinutes: saved.defaultBatchWindowMinutes,
          batchReadyAt: new Date().toISOString(),
          consolidatedMarkdown: 'Test ping from Admin Refinement Launchpad.',
          compiledAiPrompt: '',
          webhookNotifiedAt: '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          items: [],
        },
        appBaseUrl: env.APP_URL || url.origin,
        event: 'test_ping',
      });
    }

    return jsonResponse({ ok: true, settings: saved, testResult }, 200, corsHeaders);
  }

  // ROUTE 29: POST /api/refinement/admin/compile-launch — 1-Click Smart Launchpad AI Prompt Compiler
  if (pathname === '/api/refinement/admin/compile-launch' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      batchId?: string;
      extraAdminNote?: string;
      lang?: Language;
    }>(request);

    if (!body?.batchId) {
      return jsonResponse({ error: 'Missing batchId.' }, 400, corsHeaders);
    }

    const batch = await getRefinementBatchByIdD1(db, body.batchId);
    if (!batch) {
      return jsonResponse({ error: 'Refinement batch not found.' }, 404, corsHeaders);
    }

    const project = await ensureRefinementProjectD1(db, { projectKey: batch.projectKey });
    const settings = await getRefinementSettingsD1(db);

    try {
      const compiled = await compileAiStudioRefinementPrompt({
        project,
        batch,
        extraAdminNote: body.extraAdminNote,
        lang: body.lang === 'en' ? 'en' : 'vi',
        geminiApiKey: env.GEMINI_API_KEY,
      });

      const updatedBatch =
        (await updateRefinementBatchStateD1(db, batch.id, {
          status: 'in_progress',
          compiledAiPrompt: compiled.prompt,
        })) || batch;

      const workspaceTabs: Array<{
        key: 'aistudio' | 'github' | 'cloudflare' | 'demo';
        label: string;
        url: string;
      }> = [];

      const aiStudioUrl = project.aistudioProjectUrl || settings.defaultAiStudioUrl;
      if (aiStudioUrl) {
        workspaceTabs.push({ key: 'aistudio', label: 'Google AI Studio', url: aiStudioUrl });
      }
      if (project.githubRepoUrl) {
        workspaceTabs.push({ key: 'github', label: 'GitHub Repo Demo', url: project.githubRepoUrl });
      }
      if (project.cloudflareWorkerUrl) {
        workspaceTabs.push({
          key: 'cloudflare',
          label: 'Cloudflare Worker Live',
          url: project.cloudflareWorkerUrl,
        });
      } else if (project.demoUrl) {
        workspaceTabs.push({ key: 'demo', label: 'Bản Demo Live', url: project.demoUrl });
      }

      return jsonResponse(
        {
          ok: true,
          batch: updatedBatch,
          project,
          compiledAiPrompt: compiled.prompt,
          modelUsed: compiled.modelUsed,
          workspaceTabs,
        },
        200,
        corsHeaders
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to compile AI Studio prompt.';
      return jsonResponse({ error: msg }, 502, corsHeaders);
    }
  }

  // ROUTE 30: POST /api/refinement/admin/batch-status — Transition Batch Round Lifecycle
  if (pathname === '/api/refinement/admin/batch-status' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      batchId?: string;
      status?: RefinementBatchStatus;
      notifyWebhook?: boolean;
    }>(request);

    const validStatuses = new Set<RefinementBatchStatus>([
      'collecting',
      'ready_for_admin',
      'in_progress',
      'deployed_verify',
      'resolved',
    ]);

    if (!body?.batchId || !body.status || !validStatuses.has(body.status)) {
      return jsonResponse({ error: 'Invalid batchId or status.' }, 400, corsHeaders);
    }

    const updated = await updateRefinementBatchStateD1(db, body.batchId, {
      status: body.status,
    });
    if (!updated) {
      return jsonResponse({ error: 'Batch not found.' }, 404, corsHeaders);
    }

    if (body.notifyWebhook && body.status === 'deployed_verify') {
      const [project, settings] = await Promise.all([
        getRefinementProjectD1(db, updated.projectKey),
        getRefinementSettingsD1(db),
      ]);
      const hookUrl = settings.webhookUrl || env.WEBHOOK_URL || '';
      if (project && hookUrl) {
        await dispatchRefinementWebhook({
          webhookUrl: hookUrl,
          project,
          batch: updated,
          appBaseUrl: env.APP_URL || url.origin,
          event: 'deployed_verify',
        });
      }
    }

    return jsonResponse({ ok: true, batch: updated }, 200, corsHeaders);
  }

  // =========================================================================
  // CLEAN ARCHITECTURE STUDIO + POS/VN TAX + IDLE TECH RADAR (ROUTES 31-35)
  // =========================================================================

  // ROUTE 31: GET /api/architect/overview — Blueprint, POS Inventory/Orders, Tech Radar & DNA
  if (pathname === '/api/architect/overview' && method === 'GET') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const langParam = url.searchParams.get('lang') === 'en' ? 'en' : 'vi';
    const [blueprint, inventory, orders, radarSettings, insights] = await Promise.all([
      getArchitectBlueprintD1(db),
      listPosInventoryD1(db),
      listPosOrdersD1(db, 80),
      getTechRadarSettingsD1(db),
      listTechRadarInsightsD1(db, 40),
    ]);
    const dnaMarkdown = buildArchitectDnaMarkdown(blueprint, insights, langParam);

    return jsonResponse(
      {
        ok: true,
        blueprint,
        inventory,
        orders,
        radarSettings,
        insights,
        dnaMarkdown,
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 32: PUT /api/architect/blueprint — Persist Drag-and-Drop Menu, Modules & Free-Tier Stack
  if (pathname === '/api/architect/blueprint' && method === 'PUT') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      blueprint?: Partial<ArchitectBlueprintConfig>;
      lang?: Language;
    }>(request);

    if (!body?.blueprint) {
      return jsonResponse({ error: 'Missing blueprint payload.' }, 400, corsHeaders);
    }

    const blueprint = await saveArchitectBlueprintD1(db, body.blueprint);
    const insights = await listTechRadarInsightsD1(db, 40);
    const dnaMarkdown = buildArchitectDnaMarkdown(
      blueprint,
      insights,
      body.lang === 'en' ? 'en' : 'vi'
    );

    return jsonResponse({ ok: true, blueprint, dnaMarkdown }, 200, corsHeaders);
  }

  // ROUTE 33A: POST /api/architect/pos/inventory — Upsert or Restock SKU Item (0-Token Server Logic)
  if (pathname === '/api/architect/pos/inventory' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      id?: string;
      sku?: string;
      name?: string;
      category?: string;
      unit?: string;
      unitPriceVnd?: number;
      costPriceVnd?: number;
      stockQty?: number;
      minStockQty?: number;
      vatRatePct?: number;
    }>(request);

    if (!body?.name || !body.name.trim()) {
      return jsonResponse({ error: 'Product name is required.' }, 400, corsHeaders);
    }

    const saved = await upsertPosInventoryItemD1(db, {
      id: body.id,
      sku: body.sku || '',
      name: body.name,
      category: body.category,
      unit: body.unit,
      unitPriceVnd: Number(body.unitPriceVnd) || 0,
      costPriceVnd: Number(body.costPriceVnd) || 0,
      stockQty: Number(body.stockQty) || 0,
      minStockQty: Number(body.minStockQty) || 5,
      vatRatePct: body.vatRatePct !== undefined ? Number(body.vatRatePct) : 8,
    });
    const inventory = await listPosInventoryD1(db);

    return jsonResponse({ ok: true, item: saved, inventory }, 200, corsHeaders);
  }

  // ROUTE 33B: POST /api/architect/pos/order — Create POS Order + Atomic Stock Deduction
  if (pathname === '/api/architect/pos/order' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      customerName?: string;
      customerTaxCode?: string;
      paymentMethod?: 'cash' | 'vietqr' | 'card';
      einvoiceStatus?: 'draft' | 'issued_tt78';
      lines?: Array<{ itemId: string; qty: number }>;
    }>(request);

    if (!Array.isArray(body?.lines) || body.lines.length === 0) {
      return jsonResponse({ error: 'Order must contain at least one item line.' }, 400, corsHeaders);
    }

    try {
      const order = await createPosOrderD1(db, {
        customerName: body.customerName,
        customerTaxCode: body.customerTaxCode,
        paymentMethod: body.paymentMethod,
        einvoiceStatus: body.einvoiceStatus,
        lines: body.lines,
      });
      const [inventory, orders] = await Promise.all([
        listPosInventoryD1(db),
        listPosOrdersD1(db, 80),
      ]);
      return jsonResponse({ ok: true, order, inventory, orders }, 201, corsHeaders);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create POS order.';
      return jsonResponse({ error: msg }, 400, corsHeaders);
    }
  }

  // ROUTE 34: POST /api/architect/radar/scan — 0-Token Official RSS Scan + Spare-Token AI Guard
  if (pathname === '/api/architect/radar/scan' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{ forceAiIfSpare?: boolean; lang?: Language }>(request);
    const result = await runTechRadarScan({
      db,
      geminiApiKey: env.GEMINI_API_KEY,
      forceAiIfSpare: Boolean(body?.forceAiIfSpare),
    });
    const blueprint = await getArchitectBlueprintD1(db);
    const dnaMarkdown = buildArchitectDnaMarkdown(
      blueprint,
      result.insights,
      body?.lang === 'en' ? 'en' : 'vi'
    );

    return jsonResponse({ ...result, dnaMarkdown }, 200, corsHeaders);
  }

  // ROUTE 35A: POST /api/architect/radar/adopt — Toggle Tech Radar Insight into Demo Design DNA
  if (pathname === '/api/architect/radar/adopt' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      insightId?: string;
      adoptedInDna?: boolean;
      lang?: Language;
    }>(request);

    if (!body?.insightId) {
      return jsonResponse({ error: 'Missing insightId.' }, 400, corsHeaders);
    }

    const updated = await setTechRadarAdoptedD1(db, body.insightId, Boolean(body.adoptedInDna));
    if (!updated) {
      return jsonResponse({ error: 'Insight not found.' }, 404, corsHeaders);
    }

    const [blueprint, insights] = await Promise.all([
      getArchitectBlueprintD1(db),
      listTechRadarInsightsD1(db, 40),
    ]);
    const dnaMarkdown = buildArchitectDnaMarkdown(
      blueprint,
      insights,
      body.lang === 'en' ? 'en' : 'vi'
    );

    return jsonResponse({ ok: true, insight: updated, insights, dnaMarkdown }, 200, corsHeaders);
  }

  // ROUTE 35B: PUT /api/architect/radar/settings — Update Idle Token Guard & Auto-Scan Policy
  if (pathname === '/api/architect/radar/settings' && method === 'PUT') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<Partial<TechRadarSettings>>(request);
    const settings = await saveTechRadarSettingsD1(db, body || {});

    return jsonResponse({ ok: true, settings }, 200, corsHeaders);
  }

  // ROUTE 36: POST /api/architect/preflight-qa — 0-Token Server-Side Demo QA, SEO & Security Scorecard
  if (pathname === '/api/architect/preflight-qa' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }

    const body = await safeReadJson<{ url?: string }>(request);
    if (!body?.url) {
      return jsonResponse({ error: 'Vui lòng nhập URL bản Demo cần kiểm định.' }, 400, corsHeaders);
    }

    try {
      const report = await runPreflightDemoQa(body.url);
      return jsonResponse({ ok: true, report }, 200, corsHeaders);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Pre-flight QA failed.';
      return jsonResponse({ error: msg }, 400, corsHeaders);
    }
  }

  // ROUTE 37A: GET /api/architect/backup — Zero-Data-Loss D1 Snapshot Export
  if (pathname === '/api/architect/backup' && method === 'GET') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const snapshot = await exportArchitectSnapshotD1(db);
    return jsonResponse({ ok: true, snapshot }, 200, corsHeaders);
  }

  // ROUTE 37B: POST /api/architect/restore — Zero-Data-Loss D1 Snapshot 1-Click Restore
  if (pathname === '/api/architect/restore' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      snapshot?: {
        blueprint?: Partial<ArchitectBlueprintConfig>;
        inventory?: Parameters<typeof restoreArchitectSnapshotD1>[1]['inventory'];
        orders?: Parameters<typeof restoreArchitectSnapshotD1>[1]['orders'];
        radarSettings?: Partial<TechRadarSettings>;
        insights?: Parameters<typeof restoreArchitectSnapshotD1>[1]['insights'];
      };
      lang?: Language;
    }>(request);

    if (!body?.snapshot || typeof body.snapshot !== 'object') {
      return jsonResponse({ error: 'File sao lưu JSON không hợp lệ.' }, 400, corsHeaders);
    }

    const stats = await restoreArchitectSnapshotD1(db, body.snapshot);
    const [blueprint, inventory, orders, radarSettings, insights] = await Promise.all([
      getArchitectBlueprintD1(db),
      listPosInventoryD1(db),
      listPosOrdersD1(db, 80),
      getTechRadarSettingsD1(db),
      listTechRadarInsightsD1(db, 40),
    ]);
    const dnaMarkdown = buildArchitectDnaMarkdown(
      blueprint,
      insights,
      body.lang === 'en' ? 'en' : 'vi'
    );

    return jsonResponse(
      {
        ok: true,
        stats,
        blueprint,
        inventory,
        orders,
        radarSettings,
        insights,
        dnaMarkdown,
      },
      200,
      corsHeaders
    );
  }

  // =========================================================================
  // CONVERSION OS: 1-LINK DEAL ROOMS, BEFORE/AFTER QA, TELEMETRY & FLYWHEEL
  // =========================================================================

  // ROUTE 38: POST /api/deals/admin/upsert — Create/Update Interactive 1-Link Deal Room
  if (pathname === '/api/deals/admin/upsert' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      requestCode?: string;
      brandName?: string;
      clientName?: string;
      industry?: string;
      tierName?: string;
      totalVnd?: number;
      depositPct?: number;
      bankCode?: string;
      accountNumber?: string;
      accountName?: string;
      demoUrl?: string;
      oldSiteUrl?: string;
      launchEtaLabel?: string;
      offerHours?: number;
      status?: DealRoomStatus;
      runBeforeAfterQa?: boolean;
    }>(request);

    if (!body?.requestCode || !body.brandName) {
      return jsonResponse({ error: 'Missing requestCode or brandName.' }, 400, corsHeaders);
    }

    let qaComparison: DealRoomQaComparison | undefined;
    if (body.runBeforeAfterQa && body.demoUrl && body.demoUrl.trim().startsWith('https://')) {
      const [demoRes, oldRes] = await Promise.all([
        runPreflightDemoQa(body.demoUrl).catch(() => null),
        body.oldSiteUrl && body.oldSiteUrl.trim().startsWith('https://')
          ? runPreflightDemoQa(body.oldSiteUrl).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (demoRes || oldRes) {
        const oldScore = oldRes?.totalScore ?? null;
        const demoScore = demoRes?.totalScore ?? null;
        const oldTtfbMs = oldRes?.ttfbMs ?? null;
        const demoTtfbMs = demoRes?.ttfbMs ?? null;
        const speedGainPct =
          oldTtfbMs && demoTtfbMs && oldTtfbMs > 0
            ? Math.round(((oldTtfbMs - demoTtfbMs) / oldTtfbMs) * 100)
            : null;
        const scoreDelta =
          oldScore !== null && demoScore !== null ? demoScore - oldScore : null;
        qaComparison = {
          oldSiteUrl: body.oldSiteUrl || '',
          oldScore,
          oldTtfbMs,
          demoScore,
          demoTtfbMs,
          speedGainPct,
          scoreDelta,
          checkedAt: new Date().toISOString(),
        };
      }
    }

    const dealRoom = await upsertDealRoomD1(db, {
      requestCode: body.requestCode,
      brandName: body.brandName,
      clientName: body.clientName || body.brandName,
      industry: body.industry,
      tierName: body.tierName,
      totalVnd: Number(body.totalVnd) || 9_500_000,
      depositPct: body.depositPct,
      bankCode: body.bankCode,
      accountNumber: body.accountNumber,
      accountName: body.accountName,
      demoUrl: body.demoUrl,
      oldSiteUrl: body.oldSiteUrl,
      launchEtaLabel: body.launchEtaLabel,
      offerHours: body.offerHours,
      status: body.status,
      qaComparison,
    });

    return jsonResponse(
      {
        ok: true,
        dealRoom,
        dealPath: `/?deal=${encodeURIComponent(dealRoom.dealToken)}`,
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 39: GET /api/deals/admin/list — List Deal Rooms & Live Golden Moment Telemetry
  if (pathname === '/api/deals/admin/list' && method === 'GET') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const [dealRooms, recentTelemetry] = await Promise.all([
      listDealRoomsD1(db, 80),
      listRecentDealTelemetryD1(db, 30),
    ]);
    return jsonResponse({ ok: true, dealRooms, recentTelemetry }, 200, corsHeaders);
  }

  // ROUTE 40: POST /api/deals/admin/compare-qa — 0-Token Before vs After QA Benchmark
  if (pathname === '/api/deals/admin/compare-qa' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      dealToken?: string;
      oldSiteUrl?: string;
      demoUrl?: string;
    }>(request);

    if (!body?.dealToken || !body.demoUrl) {
      return jsonResponse({ error: 'Missing dealToken or demoUrl.' }, 400, corsHeaders);
    }

    try {
      const [demoRes, oldRes] = await Promise.all([
        runPreflightDemoQa(body.demoUrl),
        body.oldSiteUrl && body.oldSiteUrl.trim()
          ? runPreflightDemoQa(body.oldSiteUrl).catch(() => null)
          : Promise.resolve(null),
      ]);

      const oldScore = oldRes?.totalScore ?? null;
      const demoScore = demoRes.totalScore;
      const oldTtfbMs = oldRes?.ttfbMs ?? null;
      const demoTtfbMs = demoRes.ttfbMs;
      const speedGainPct =
        oldTtfbMs && oldTtfbMs > 0 ? Math.round(((oldTtfbMs - demoTtfbMs) / oldTtfbMs) * 100) : null;
      const scoreDelta = oldScore !== null ? demoScore - oldScore : null;

      const qaComparison: DealRoomQaComparison = {
        oldSiteUrl: body.oldSiteUrl || '',
        oldScore,
        oldTtfbMs,
        demoScore,
        demoTtfbMs,
        speedGainPct,
        scoreDelta,
        checkedAt: new Date().toISOString(),
      };

      const dealRoom = await updateDealRoomQaComparisonD1(db, body.dealToken, qaComparison);
      if (!dealRoom) {
        return jsonResponse({ error: 'Deal Room not found.' }, 404, corsHeaders);
      }
      return jsonResponse({ ok: true, dealRoom }, 200, corsHeaders);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to compare QA.';
      return jsonResponse({ error: msg }, 400, corsHeaders);
    }
  }

  // ROUTE 44: GET /api/deals/public/case-studies — Verified Public Case-Study Flywheel
  if (pathname === '/api/deals/public/case-studies' && method === 'GET') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: true, caseStudies: [] }, 200, corsHeaders);
    }
    const caseStudies = await listPublicCaseStudiesD1(db, 6);
    return jsonResponse({ ok: true, caseStudies }, 200, corsHeaders);
  }

  // ROUTE 41: GET /api/deals/public/:token — Load Client 1-Link Deal Room + Track View
  const dealPublicMatch = pathname.match(/^\/api\/deals\/public\/([a-zA-Z0-9_-]{8,64})$/);
  if (dealPublicMatch && method === 'GET') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const token = dealPublicMatch[1];
    const ua = (request.headers.get('user-agent') || '').toLowerCase();
    const deviceHint = /mobile|iphone|android/.test(ua) ? 'mobile' : 'desktop';
    const room = await recordDealTelemetryD1(db, {
      dealToken: token,
      eventType: 'view',
      deviceHint,
    });
    if (!room) {
      return jsonResponse({ error: 'Không tìm thấy Phòng Chốt Deal hoặc liên kết đã hết hạn.' }, 404, corsHeaders);
    }
    return jsonResponse({ ok: true, dealRoom: room }, 200, corsHeaders);
  }

  // ROUTE 42: POST /api/deals/public/:token/beacon — 0-Token Engagement Telemetry Beacon
  const dealBeaconMatch = pathname.match(/^\/api\/deals\/public\/([a-zA-Z0-9_-]{8,64})\/beacon$/);
  if (dealBeaconMatch && method === 'POST') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const token = dealBeaconMatch[1];
    const body = await safeReadJson<{
      eventType?: DealTelemetryEventType;
      durationSec?: number;
      deviceHint?: string;
    }>(request);

    const validTypes = new Set<DealTelemetryEventType>([
      'view',
      'demo_click',
      'qa_expand',
      'approve',
      'deposit_click',
      'testimonial',
    ]);
    const eventType =
      body?.eventType && validTypes.has(body.eventType) ? body.eventType : 'view';

    const room = await recordDealTelemetryD1(db, {
      dealToken: token,
      eventType,
      durationSec: body?.durationSec,
      deviceHint: body?.deviceHint,
    });
    if (!room) {
      return jsonResponse({ error: 'Deal Room not found.' }, 404, corsHeaders);
    }
    return jsonResponse({ ok: true, viewCount: room.viewCount }, 200, corsHeaders);
  }

  // ROUTE 43: POST /api/deals/public/:token/action — Client 1-Click Approval, Deposit & Testimonial
  const dealActionMatch = pathname.match(/^\/api\/deals\/public\/([a-zA-Z0-9_-]{8,64})\/action$/);
  if (dealActionMatch && method === 'POST') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const token = dealActionMatch[1];
    const body = await safeReadJson<{
      action?: 'approve' | 'report_deposit' | 'testimonial';
      signerName?: string;
      note?: string;
      depositReference?: string;
      rating?: number;
      testimonial?: string;
      allowPublicCaseStudy?: boolean;
    }>(request);

    if (!body?.action) {
      return jsonResponse({ error: 'Missing action.' }, 400, corsHeaders);
    }

    let updated = null;
    if (body.action === 'approve') {
      updated = await updateDealRoomClientActionD1(db, token, {
        type: 'approve',
        signerName: body.signerName || '',
        note: body.note,
      });
    } else if (body.action === 'report_deposit') {
      updated = await updateDealRoomClientActionD1(db, token, {
        type: 'report_deposit',
        depositReference: body.depositReference,
      });
    } else if (body.action === 'testimonial') {
      updated = await updateDealRoomClientActionD1(db, token, {
        type: 'testimonial',
        rating: Number(body.rating) || 5,
        testimonial: body.testimonial || '',
        allowPublicCaseStudy: Boolean(body.allowPublicCaseStudy),
      });
    } else {
      return jsonResponse({ error: 'Unsupported action.' }, 400, corsHeaders);
    }

    if (!updated) {
      return jsonResponse({ error: 'Deal Room not found.' }, 404, corsHeaders);
    }

    return jsonResponse({ ok: true, dealRoom: updated }, 200, corsHeaders);
  }

  // ============================================================================
  // BACKEND CUSTOMER & WEB-PROJECT LIFECYCLE 360° CRM + UNIFIED TIMELINE
  // ============================================================================

  // ROUTE 45: GET /api/project-crm/projects — Search & Filter Web Projects across Profiles & Timeline
  if (pathname === '/api/project-crm/projects' && method === 'GET') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const q = url.searchParams.get('q') || '';
    const stage = url.searchParams.get('stage') || '';
    const rawQf = url.searchParams.get('quickFilter') || 'all';
    const quickFilter: ProjectCrmQuickFilter =
      rawQf === 'care_due' || rawQf === 'open_revisions' || rawQf === 'unpaid' ? rawQf : 'all';

    const data = await listCrmProjectsD1(db, { q, stage, quickFilter });
    return jsonResponse({ ok: true, ...data }, 200, corsHeaders);
  }

  // ROUTE 46: POST /api/project-crm/projects — Create, Update, or 1-Click Sync from Brief Submission
  if (pathname === '/api/project-crm/projects' && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const body = await safeReadJson<ProjectCrmUpsertPayload>(request);
    if (!body || (!body.brandName && !body.clientName)) {
      return jsonResponse(
        { error: 'Vui lòng cung cấp Tên thương hiệu hoặc Tên khách hàng.' },
        400,
        corsHeaders
      );
    }
    try {
      const result = await upsertCrmProjectD1(db, {
        ...body,
        actorName: body.actorName || adminAuth.admin.email || 'Admin',
      });
      return jsonResponse({ ok: true, ...result }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to save CRM project.' },
        400,
        corsHeaders
      );
    }
  }

  // ROUTE 47: GET/PATCH/DELETE /api/project-crm/projects/:id
  const crmProjectMatch = pathname.match(/^\/api\/project-crm\/projects\/([a-zA-Z0-9_-]{3,80})$/);
  if (crmProjectMatch && (method === 'GET' || method === 'PATCH' || method === 'DELETE')) {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const projectId = crmProjectMatch[1];

    if (method === 'GET') {
      const detail = await getCrmProjectDetailD1(db, projectId);
      if (!detail) {
        return jsonResponse({ error: 'Không tìm thấy hồ sơ dự án.' }, 404, corsHeaders);
      }
      return jsonResponse({ ok: true, ...detail }, 200, corsHeaders);
    }

    if (method === 'PATCH') {
      const existing = await getCrmProjectDetailD1(db, projectId);
      if (!existing) {
        return jsonResponse({ error: 'Không tìm thấy hồ sơ dự án.' }, 404, corsHeaders);
      }
      const body = await safeReadJson<Partial<ProjectCrmUpsertPayload>>(request);
      if (!body) {
        return jsonResponse({ error: 'Invalid JSON payload.' }, 400, corsHeaders);
      }
      try {
        const result = await upsertCrmProjectD1(db, {
          ...body,
          id: projectId,
          clientName: body.clientName ?? existing.project.clientName,
          brandName: body.brandName ?? existing.project.brandName,
          actorName: body.actorName || adminAuth.admin.email || 'Admin',
        });
        return jsonResponse({ ok: true, project: result.project, events: result.events }, 200, corsHeaders);
      } catch (err) {
        return jsonResponse(
          { error: err instanceof Error ? err.message : 'Unable to update CRM project.' },
          400,
          corsHeaders
        );
      }
    }

    if (method === 'DELETE') {
      await deleteCrmProjectD1(db, projectId);
      return jsonResponse({ ok: true }, 200, corsHeaders);
    }
  }

  // ROUTE 48: POST /api/project-crm/projects/:id/events — Add Timeline Event (Idea / Revision / Tech / Care)
  const crmProjectEventMatch = pathname.match(
    /^\/api\/project-crm\/projects\/([a-zA-Z0-9_-]{3,80})\/events$/
  );
  if (crmProjectEventMatch && method === 'POST') {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const projectId = crmProjectEventMatch[1];
    const body = await safeReadJson<ProjectEventCreatePayload>(request);
    if (!body || !body.title || !body.title.trim()) {
      return jsonResponse({ error: 'Vui lòng nhập tiêu đề mục dòng thời gian.' }, 400, corsHeaders);
    }
    try {
      const event = await addCrmProjectEventD1(db, projectId, {
        ...body,
        actorName: body.actorName || adminAuth.admin.email || 'Admin',
      });
      return jsonResponse({ ok: true, event }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to log timeline event.' },
        400,
        corsHeaders
      );
    }
  }

  // ROUTE 49: PATCH/DELETE /api/project-crm/events/:eventId — Pin, Update Status, Convert to Tech Step, or Delete
  const crmEventMatch = pathname.match(/^\/api\/project-crm\/events\/([a-zA-Z0-9_-]{3,80})$/);
  if (crmEventMatch && (method === 'PATCH' || method === 'DELETE')) {
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      env.FIREBASE_PROJECT_ID || 'gen-lang-client-0128606853'
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const eventId = crmEventMatch[1];

    if (method === 'PATCH') {
      const body = await safeReadJson<ProjectEventPatchPayload>(request);
      if (!body) {
        return jsonResponse({ error: 'Invalid JSON payload.' }, 400, corsHeaders);
      }
      const res = await updateCrmProjectEventD1(db, eventId, {
        ...body,
        actorName: body.actorName || adminAuth.admin.email || 'Admin',
      });
      if (!res) {
        return jsonResponse({ error: 'Không tìm thấy mục dòng thời gian.' }, 404, corsHeaders);
      }
      return jsonResponse({ ok: true, ...res }, 200, corsHeaders);
    }

    if (method === 'DELETE') {
      await deleteCrmProjectEventD1(db, eventId);
      return jsonResponse({ ok: true }, 200, corsHeaders);
    }
  }

  // ============================================================================
  // PHASE 0.2: CLOUDFLARE R2 INTAKE IMAGE UPLOAD & PUBLIC IMMUTABLE FILE SERVING
  // ============================================================================

  // ROUTE 50: POST /api/upload — Magic-Byte Validated Image Upload (<= 2MB) to Cloudflare R2
  if (pathname === '/api/upload' && method === 'POST') {
    const rate = checkSlidingWindowRateLimit(`r2-upload:${clientIp}`, 20);
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'Bạn tải ảnh quá nhanh. Vui lòng thử lại sau vài giây.' },
        429,
        corsHeaders
      );
    }

    const reqContentType = (request.headers.get('content-type') || '').toLowerCase();
    let bytes: Uint8Array | null = null;

    if (reqContentType.includes('application/json')) {
      const body = await safeReadJson<{ dataUrl?: string; fileName?: string }>(request);
      if (body?.dataUrl && typeof body.dataUrl === 'string') {
        bytes = decodeBase64DataUrlToBytes(body.dataUrl);
      }
    } else if (reqContentType.startsWith('image/')) {
      try {
        const ab = await request.arrayBuffer();
        bytes = new Uint8Array(ab);
      } catch {
        bytes = null;
      }
    }

    if (!bytes || bytes.length === 0) {
      return jsonResponse({ error: 'Không có dữ liệu hình ảnh hợp lệ.' }, 400, corsHeaders);
    }
    if (bytes.length > MAX_R2_UPLOAD_BYTES) {
      return jsonResponse(
        { error: 'Ảnh vượt quá giới hạn tối đa 2MB sau nén.' },
        413,
        corsHeaders
      );
    }

    const detected = detectValidatedImageMagicBytes(bytes);
    if (!detected) {
      return jsonResponse(
        { error: 'Chỉ chấp nhận tệp ảnh thật định dạng JPEG, PNG hoặc WebP.' },
        415,
        corsHeaders
      );
    }

    const randBytes = new Uint8Array(12);
    crypto.getRandomValues(randBytes);
    const randHex = Array.from(randBytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const fileKey = `intake/${Date.now()}_${randHex}.${detected.ext}`;

    let storage: 'r2' | 'memory' = 'memory';
    if (env.R2) {
      try {
        await env.R2.put(fileKey, bytes, {
          httpMetadata: { contentType: detected.contentType },
        });
        storage = 'r2';
      } catch {
        storage = 'memory';
      }
    }

    if (storage === 'memory') {
      LOCAL_R2_FILE_CACHE.set(fileKey, { bytes, contentType: detected.contentType });
      if (LOCAL_R2_FILE_CACHE.size > 40) {
        const oldestKey = LOCAL_R2_FILE_CACHE.keys().next().value;
        if (oldestKey) LOCAL_R2_FILE_CACHE.delete(oldestKey);
      }
    }

    return jsonResponse(
      {
        ok: true,
        key: fileKey,
        url: `/api/files/${fileKey}`,
        sizeBytes: bytes.length,
        contentType: detected.contentType,
        storage,
      },
      201,
      corsHeaders
    );
  }

  // ROUTE 51: GET /api/files/* — Serve Uploaded Intake & CMS Media Images with Safe Key Guard, ETag & Immutable Cache
  if (pathname.startsWith('/api/files/') && (method === 'GET' || method === 'HEAD')) {
    const rawKey = decodeURIComponent(pathname.slice('/api/files/'.length));
    const isAllowedKey =
      (SAFE_R2_FILE_KEY_REGEX.test(rawKey) || SAFE_CMS_R2_KEY_REGEX.test(rawKey)) &&
      !rawKey.includes('..');
    if (!isAllowedKey) {
      return jsonResponse({ error: 'Invalid file key.' }, 400, corsHeaders);
    }

    let fileBytes: ArrayBuffer | Uint8Array | null = null;
    let etagVal: string | undefined;
    let contentType = rawKey.endsWith('.png')
      ? 'image/png'
      : rawKey.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';

    if (env.R2?.get) {
      try {
        const obj = (await env.R2.get(rawKey)) as {
          arrayBuffer?: () => Promise<ArrayBuffer>;
          httpMetadata?: { contentType?: string };
          httpEtag?: string;
        } | null;
        if (obj && obj.arrayBuffer) {
          fileBytes = await obj.arrayBuffer();
          if (obj.httpMetadata?.contentType) {
            contentType = obj.httpMetadata.contentType;
          }
          if (obj.httpEtag) {
            etagVal = obj.httpEtag;
          }
        }
      } catch {
        // Fallback to local memory cache
      }
    }

    if (!fileBytes) {
      const mem = LOCAL_R2_FILE_CACHE.get(rawKey);
      if (mem) {
        fileBytes = mem.bytes;
        contentType = mem.contentType;
        etagVal = mem.etag;
      }
    }

    if (!fileBytes) {
      const bp = lookupCms210MediaBlueprint(rawKey);
      if (bp) {
        const svgMarkup = renderCmsBlueprintSvg(bp);
        const svgHeaders: Record<string, string> = {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
          'X-Content-Type-Options': 'nosniff',
          'X-CMS-Media-Source': 'blueprint-svg',
          ETag: `"bp-${bp.index}-v1"`,
          ...corsHeaders,
        };
        if (method === 'HEAD') {
          return new Response(null, { status: 200, headers: svgHeaders });
        }
        return new Response(svgMarkup, { status: 200, headers: svgHeaders });
      }
      return jsonResponse({ error: 'File not found.' }, 404, corsHeaders);
    }

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      ...(etagVal ? { ETag: etagVal } : {}),
      ...corsHeaders,
    };
    if (method === 'HEAD') {
      return new Response(null, { status: 200, headers });
    }
    const bodyBuffer =
      fileBytes instanceof Uint8Array
        ? fileBytes.buffer.slice(fileBytes.byteOffset, fileBytes.byteOffset + fileBytes.byteLength)
        : fileBytes;
    return new Response(bodyBuffer as ArrayBuffer, { status: 200, headers });
  }

  // ============================================================================
  // PHASE 2.3 & 3.1: PUBLIC DEMO 24–48H PROGRESS TRACKER + AUTO LEAD TRIAGE
  // ============================================================================

  // ROUTE 52: POST /api/crm/public/register-intake — Issue Instant Public Tracking Link + Background Triage
  if (pathname === '/api/crm/public/register-intake' && method === 'POST') {
    const rate = checkSlidingWindowRateLimit(`crm-public-intake:${clientIp}`, 12);
    if (!rate.allowed) {
      return jsonResponse({ error: 'Too many requests. Please try again later.' }, 429, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{
      requestCode?: string;
      submissionId?: string;
      fullName?: string;
      brandName?: string;
      email?: string;
      industry?: string;
      websiteType?: string;
      contactChannel?: string;
      packageScope?: string;
      clientVisionSummary?: string;
      existingDomain?: string;
      timeline?: string;
      intakeMode?: unknown;
      lastStep?: unknown;
    }>(request);

    const requestCode = String(body?.requestCode || '').trim().slice(0, 64);
    const brandName = String(body?.brandName || body?.fullName || '').trim().slice(0, 140);
    const optionalEmail = String(body?.email || '').trim().slice(0, 160);
    if (!requestCode || !brandName) {
      return jsonResponse({ error: 'Missing requestCode or brandName.' }, 400, corsHeaders);
    }
    if (optionalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(optionalEmail)) {
      return jsonResponse({ error: 'Invalid email format.' }, 400, corsHeaders);
    }

    const validatedIntakeMode: 'quick' | 'partial' | 'full' =
      body?.intakeMode === 'quick' || body?.intakeMode === 'partial' || body?.intakeMode === 'full'
        ? body.intakeMode
        : 'full';
    const validatedLastStep: 1 | 2 | 3 | undefined =
      typeof body?.lastStep === 'number' &&
      Number.isInteger(body.lastStep) &&
      (body.lastStep === 1 || body.lastStep === 2 || body.lastStep === 3)
        ? body.lastStep
        : undefined;

    const intakeTags: string[] =
      validatedIntakeMode === 'quick'
        ? ['intake:quick']
        : validatedIntakeMode === 'partial'
          ? [validatedLastStep ? `intake:partial:step${validatedLastStep}` : 'intake:partial']
          : ['intake:full'];
    const leadSourceLabel =
      validatedIntakeMode === 'quick'
        ? 'Form Gửi nhanh 30s'
        : validatedIntakeMode === 'partial'
          ? `Form Dở dang (Bước ${validatedLastStep || 1})`
          : 'Form Website';
    const defaultNextAction =
      validatedIntakeMode === 'quick'
        ? 'Nhắn Zalo gọi lại sớm — Lead gửi nhanh 30 giây'
        : validatedIntakeMode === 'partial'
          ? `Nhắn Zalo gọi lại sớm — Lead dừng ở Bước ${validatedLastStep || 1}`
          : 'Lập phương án kiến trúc & dựng bản Demo tương tác 24-48h';

    const portalAccessToken = generateSecurePortalToken();
    try {
      const saved = await upsertCrmProjectD1(db, {
        requestCode,
        submissionId: String(body?.submissionId || '').trim().slice(0, 80),
        dealToken: portalAccessToken,
        clientName: String(body?.fullName || brandName).trim().slice(0, 120),
        brandName,
        ...(optionalEmail ? { email: optionalEmail } : {}),
        industry: String(body?.industry || '').trim().slice(0, 120),
        contactChannel: String(body?.contactChannel || 'zalo').trim().slice(0, 40),
        leadSource: leadSourceLabel,
        tags: intakeTags,
        stage: 'intake',
        domainName: String(body?.existingDomain || '').trim().slice(0, 140),
        packageScope: String(body?.packageScope || '').trim().slice(0, 240),
        clientVisionSummary: String(body?.clientVisionSummary || '').trim().slice(0, 1200),
        nextAction: defaultNextAction,
        actorName: 'Hệ thống Tiếp nhận',
      });

      const finalToken = saved.project.dealToken || portalAccessToken;

      // Phase 3.1: Non-blocking Background Lead Triage via Isolated Edge AI Agent (never delays client response)
      const triageWork = (async () => {
        try {
          const triageRes = await executeEdgeAgent(
            {
              taskId: 'lead_triage',
              lang: 'vi',
              prompt: `Phân loại hồ sơ mới ${requestCode} (${validatedIntakeMode}${validatedLastStep ? ` bước ${validatedLastStep}` : ''}) của ${brandName} (${body?.websiteType || 'web'}, ngành ${body?.industry || 'chưa rõ'}). Mô tả: ${body?.clientVisionSummary || 'Chưa có mô tả chi tiết'}.`,
              context: {
                requestCode,
                brandName,
                industry: body?.industry || '',
                websiteType: body?.websiteType || '',
                packageScope: body?.packageScope || '',
                timeline: body?.timeline || '',
                intakeMode: validatedIntakeMode,
                ...(validatedLastStep ? { lastStep: validatedLastStep } : {}),
              },
            },
            {
              apiKey: env.GEMINI_API_KEY,
              db,
              kv: resolveCoreKv(env) || undefined,
              r2: env.R2,
              callerRole: 'public',
              callerId: `intake:${requestCode}`,
              ctx,
            }
          );
          if (triageRes.ok && triageRes.data) {
            const out = triageRes.data as unknown as Record<string, unknown>;
            const priority = String(out.tier || 'B');
            const summary = String(out.normalizedSummary || '').slice(0, 600);
            await addCrmProjectEventD1(db, saved.project.id, {
              category: 'tech_step',
              title: `[AI-TRIAGE] Tự động phân loại hồ sơ (Hạng ${priority})`,
              content:
                summary ||
                `Đã chạy phân loại nhanh tự động (${triageRes.degradedMode ? 'Pure-Code Fallback' : triageRes.modelUsed}).`,
              actorName: 'Edge AI Triage',
            });
          }
        } catch {
          // Non-fatal background work
        }
      })();

      if (ctx?.waitUntil) {
        ctx.waitUntil(triageWork);
      } else {
        void triageWork;
      }

      return jsonResponse(
        {
          ok: true,
          portalAccessToken: finalToken,
          trackingUrl: `/client/${finalToken}`,
          projectCode: saved.project.projectCode,
          stage: saved.project.stage,
          intakeMode: validatedIntakeMode,
          ...(validatedLastStep ? { lastStep: validatedLastStep } : {}),
        },
        200,
        corsHeaders
      );
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to register public tracking link.' },
        500,
        corsHeaders
      );
    }
  }

  // ROUTE 53: GET /api/crm/public/progress/:token — Read-Only Sanitized 6-Stage Demo Progress
  const crmProgressMatch = pathname.match(/^\/api\/crm\/public\/progress\/([a-zA-Z0-9_-]{12,96})$/);
  if (crmProgressMatch && method === 'GET') {
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }
    const token = crmProgressMatch[1];
    const progress = await getPublicCrmProgressByTokenD1(db, token);
    if (!progress) {
      return jsonResponse({ error: 'Không tìm thấy liên kết theo dõi tiến độ Demo.' }, 404, corsHeaders);
    }
    return jsonResponse({ ok: true, progress }, 200, corsHeaders);
  }

  // ============================================================================
  // PHASE 3.2: AUTOMATED VIETQR BANK TRANSFER RECONCILIATION WEBHOOK (HMAC-SHA256)
  // ============================================================================

  // ROUTE 54: POST /api/payments/vietqr/webhook
  if (pathname === '/api/payments/vietqr/webhook' && method === 'POST') {
    const rate = checkSlidingWindowRateLimit(`vietqr-webhook:${clientIp}`, 40);
    if (!rate.allowed) {
      return jsonResponse({ error: 'Rate limit exceeded.' }, 429, corsHeaders);
    }

    const webhookSecret = (env.VIETQR_WEBHOOK_SECRET || env.VERIFY_SIGNING_SECRET || '').trim();
    if (!webhookSecret) {
      return jsonResponse(
        { error: 'VIETQR_WEBHOOK_SECRET is not configured on Edge runtime.' },
        503,
        corsHeaders
      );
    }

    const rawBody = await request.text();
    const providedSig =
      request.headers.get('x-vietqr-signature') ||
      request.headers.get('x-webhook-signature') ||
      '';
    const sigValid = await verifyHmacSha256Signature(rawBody, providedSig, webhookSecret);
    if (!sigValid) {
      return jsonResponse({ error: 'Invalid HMAC-SHA256 webhook signature.' }, 401, corsHeaders);
    }

    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'Invalid JSON payload.' }, 400, corsHeaders);
    }

    const transferContent = String(
      payload.content || payload.description || payload.addInfo || payload.transferContent || ''
    ).trim();
    const amountVnd = Math.round(
      Number(payload.amount || payload.transferAmount || payload.amountVnd || 0) || 0
    );
    const transactionId = String(
      payload.transactionId || payload.referenceCode || payload.id || `VQR-${Date.now()}`
    ).slice(0, 80);
    const bankCode = String(payload.bankCode || payload.gateway || '').slice(0, 32);

    if (!transferContent || amountVnd <= 0) {
      return jsonResponse({ error: 'Missing transfer content or positive amount.' }, 400, corsHeaders);
    }

    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Database not initialized.' }, 503, corsHeaders);
    }

    // Extract standardized reference token (DVW-..., REQ-..., PRJ-..., ORD-...)
    const codeMatch = transferContent.toUpperCase().match(/\b(?:DVW|REQ|PRJ|ORD)-[A-Z0-9-]{3,40}\b/);
    const matchedCode = codeMatch ? codeMatch[0] : '';
    if (!matchedCode) {
      return jsonResponse(
        { ok: true, matched: false, reason: 'No DVW/REQ/PRJ/ORD code detected in transfer content.' },
        200,
        corsHeaders
      );
    }

    let orderMatched = false;
    if (matchedCode.startsWith('ORD-')) {
      const updatedOrder = await updateCoreOrderStatusD1(
        db,
        matchedCode,
        'confirmed',
        `VietQR Auto-Reconciled +${amountVnd.toLocaleString('vi-VN')}đ (TX: ${transactionId})`
      );
      orderMatched = Boolean(updatedOrder);
    }

    const crmRes = await applyVietQrDepositReconciliationD1(db, {
      referenceCode: matchedCode,
      amountVnd,
      transactionId,
      bankCode,
      rawContent: transferContent,
    });

    return jsonResponse(
      {
        ok: true,
        matchedCode,
        crmMatched: crmRes.matched,
        orderMatched,
        projectCode: crmRes.projectCode,
        newPaidVnd: crmRes.newPaidVnd,
        paymentStatus: crmRes.paymentStatus,
      },
      200,
      corsHeaders
    );
  }

  // ============================================================================
  // PHASE 3.4: DYNAMIC ADMIN EMAILS BACKED BY CLOUDFLARE KV
  // ============================================================================

  // ROUTE 55: GET/POST /api/security/dynamic-admins (Admin Bearer required)
  if (pathname === '/api/security/dynamic-admins' && (method === 'GET' || method === 'POST')) {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }

    if (method === 'GET') {
      const data = await loadDynamicAdminEmails(kv);
      return jsonResponse({ ok: true, ...data, kvBound: Boolean(kv) }, 200, corsHeaders);
    }

    const body = await safeReadJson<{ emails?: string[] }>(request);
    if (!body || !Array.isArray(body.emails)) {
      return jsonResponse({ error: 'emails array is required.' }, 400, corsHeaders);
    }
    const saved = await saveDynamicAdminEmails(kv, body.emails);
    return jsonResponse({ ok: true, ...saved }, 200, corsHeaders);
  }

  // ============================================================================
  // CLOUDFLARE-FIRST REAL DATA API (D1 + KV) — SITE CONFIGS, FRONTEND CMS, SUBMISSIONS & RECORDS
  // ============================================================================

  const CF_PUBLIC_BOOTSTRAP_KV_KEY = 'cf:v1:public-bootstrap';

  // ROUTE 56: GET /api/cf/bootstrap — Public live configs (site_settings, catalog, playbook, agency_commerce) from KV -> D1
  if (pathname === '/api/cf/bootstrap' && (method === 'GET' || method === 'HEAD')) {
    const kv = resolveCoreKv(env);
    const { db, mode } = resolveCoreD1(env);

    if (kv) {
      try {
        const cached = await kv.get(CF_PUBLIC_BOOTSTRAP_KV_KEY);
        if (cached) {
          const parsed = JSON.parse(cached) as Record<string, unknown>;
          return jsonResponse(
            {
              ok: true,
              dbMode: mode,
              kvBound: true,
              cacheStatus: 'HIT-KV',
              configs: parsed,
            },
            200,
            {
              ...corsHeaders,
              'Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
            }
          );
        }
      } catch {
        // Fallback to D1
      }
    }

    const configs = db ? await getPublicSiteConfigsD1(db) : {};
    if (kv && Object.keys(configs).length > 0) {
      try {
        await kv.put(CF_PUBLIC_BOOTSTRAP_KV_KEY, JSON.stringify(configs), { expirationTtl: 120 });
      } catch {
        // Non-fatal KV warm
      }
    }

    return jsonResponse(
      {
        ok: true,
        dbMode: mode,
        kvBound: Boolean(kv),
        cacheStatus: 'D1-LIVE',
        configs,
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'public, max-age=15, stale-while-revalidate=60',
      }
    );
  }

  // ROUTE 57: GET /api/cf/admin/bootstrap — Admin real data snapshot from Cloudflare D1
  if (pathname === '/api/cf/admin/bootstrap' && method === 'GET') {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }

    const { db, mode } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Cloudflare D1 database is unavailable.' }, 503, corsHeaders);
    }

    const [
      adminCfg,
      submissions,
      aiRuns,
      demoSites,
      demoFeedbacks,
      agencyClients,
      agencyContracts,
      agencyInvoices,
      agencyReferrals,
      analyticsEvents,
      stats,
    ] = await Promise.all([
      getSiteConfigD1(db, 'admin_settings'),
      listSubmissionsD1(db, 200),
      listAppRecordsD1(db, 'ai_runs', 120),
      listAppRecordsD1(db, 'demo_sites', 120),
      listAppRecordsD1(db, 'demo_feedback', 150),
      listAppRecordsD1(db, 'agency_clients', 200),
      listAppRecordsD1(db, 'agency_contracts', 200),
      listAppRecordsD1(db, 'agency_invoices', 250),
      listAppRecordsD1(db, 'agency_referrals', 200),
      listAppRecordsD1(db, 'analytics_events', 300),
      getSiteDataStatsD1(db),
    ]);

    return jsonResponse(
      {
        ok: true,
        dbMode: mode,
        kvBound: Boolean(kv),
        adminSettings: adminCfg?.payload || null,
        submissions,
        aiRuns,
        demoSites,
        demoFeedbacks,
        agencyClients,
        agencyContracts,
        agencyInvoices,
        agencyReferrals,
        analyticsEvents,
        stats,
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 58: PUT /api/cf/config/:key — Admin update real site config in Cloudflare D1 + refresh KV
  const cfConfigMatch = pathname.match(/^\/api\/cf\/config\/([a-z0-9_]+)$/);
  if (cfConfigMatch && (method === 'PUT' || method === 'POST')) {
    const configKey = cfConfigMatch[1];
    if (!isValidConfigKey(configKey)) {
      return jsonResponse({ error: 'Invalid config key.' }, 400, corsHeaders);
    }
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }

    const { db, mode } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Cloudflare D1 database is unavailable.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{ payload?: unknown }>(request);
    if (!body || body.payload === undefined || typeof body.payload !== 'object') {
      return jsonResponse({ error: 'JSON object payload is required.' }, 400, corsHeaders);
    }

    const saved = await upsertSiteConfigD1(
      db,
      configKey,
      body.payload,
      adminAuth.admin.email || adminAuth.admin.uid || 'admin'
    );

    // Immediately warm & refresh Cloudflare KV for public configs (plus Season & SEO KV keys when site_settings updated)
    let kvPersisted = false;
    if (kv && isPublicConfigKey(configKey)) {
      try {
        const allPublic = await getPublicSiteConfigsD1(db);
        await kv.put(CF_PUBLIC_BOOTSTRAP_KV_KEY, JSON.stringify(allPublic), { expirationTtl: 120 });
        kvPersisted = true;

        if (configKey === 'site_settings' && body.payload && typeof body.payload === 'object') {
          const sitePayload = body.payload as {
            seasonalTheme?: Partial<SeasonalThemeConfig>;
            seo?: Partial<PublicSeoConfig>;
          };
          if (sitePayload.seasonalTheme && typeof sitePayload.seasonalTheme === 'object') {
            await saveSeasonConfigAtEdge(sitePayload.seasonalTheme, kv);
          }
          if (sitePayload.seo && typeof sitePayload.seo === 'object') {
            await saveSeoConfigAtEdge(sitePayload.seo, kv);
          }
        }
      } catch {
        // Non-fatal KV sync
      }
    }

    return jsonResponse(
      {
        ok: true,
        ...saved,
        dbMode: mode,
        kvPersisted,
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 59: POST /api/cf/submissions — Public validated submission create into Cloudflare D1
  if (pathname === '/api/cf/submissions' && method === 'POST') {
    const rate = checkSlidingWindowRateLimit(`cf_sub:${clientIp}`, 12);
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'Too many submissions. Please retry shortly.' },
        429,
        { ...corsHeaders, 'Retry-After': String(rate.retryAfterSeconds) }
      );
    }

    const { db, mode } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Cloudflare D1 database is unavailable.' }, 503, corsHeaders);
    }

    const body = await safeReadJson<{ record?: Record<string, unknown> }>(request);
    if (!body?.record || typeof body.record !== 'object') {
      return jsonResponse({ error: 'Valid submission record is required.' }, 400, corsHeaders);
    }

    const saved = await upsertSubmissionD1(db, body.record);
    return jsonResponse({ ok: true, dbMode: mode, record: saved }, 201, corsHeaders);
  }

  // ROUTE 60: PATCH / DELETE /api/cf/submissions/:id — Admin manage submissions on Cloudflare D1
  const cfSubMatch = pathname.match(/^\/api\/cf\/submissions\/([a-zA-Z0-9_-]{3,96})$/);
  if (cfSubMatch && (method === 'PATCH' || method === 'PUT' || method === 'DELETE')) {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }

    const { db, mode } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Cloudflare D1 database is unavailable.' }, 503, corsHeaders);
    }

    const subId = cfSubMatch[1];
    if (method === 'DELETE') {
      await deleteSubmissionD1(db, subId);
      return jsonResponse({ ok: true, deletedId: subId, dbMode: mode }, 200, corsHeaders);
    }

    const body = await safeReadJson<{ patch?: Record<string, unknown>; record?: Record<string, unknown> }>(
      request
    );
    if (body?.record && typeof body.record === 'object') {
      const saved = await upsertSubmissionD1(db, { ...body.record, id: subId });
      return jsonResponse({ ok: true, dbMode: mode, record: saved }, 200, corsHeaders);
    }
    const updated = await patchSubmissionD1(db, subId, body?.patch || {});
    if (!updated) {
      return jsonResponse({ error: 'Submission not found in Cloudflare D1.' }, 404, corsHeaders);
    }
    return jsonResponse({ ok: true, dbMode: mode, record: updated }, 200, corsHeaders);
  }

  // ROUTE 61: Public Cloudflare D1 lookups & validated creates (demo_sites, demo_feedback, client_portals, analytics_events)
  const cfPublicDemoMatch = pathname.match(/^\/api\/cf\/public\/demo-site\/([a-zA-Z0-9_-]{5,96})$/);
  if (cfPublicDemoMatch && method === 'GET') {
    const { db } = resolveCoreD1(env);
    if (!db) return jsonResponse({ ok: true, record: null }, 200, corsHeaders);
    const record = await getAppRecordByIdD1(db, 'demo_sites', cfPublicDemoMatch[1]);
    return jsonResponse({ ok: true, record }, 200, corsHeaders);
  }

  const cfPublicPortalMatch = pathname.match(/^\/api\/cf\/public\/client-portal\/([a-zA-Z0-9_-]{20,96})$/);
  if (cfPublicPortalMatch && (method === 'GET' || method === 'PATCH')) {
    const { db } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Database unavailable.' }, 503, corsHeaders);
    const token = cfPublicPortalMatch[1];
    const existing = await getAppRecordByIdD1(db, 'client_portals', token);
    if (method === 'GET') {
      return jsonResponse({ ok: true, record: existing }, 200, corsHeaders);
    }
    if (!existing) {
      return jsonResponse({ error: 'Client portal not found.' }, 404, corsHeaders);
    }
    const rate = checkSlidingWindowRateLimit(`cf_portal:${clientIp}`, 15);
    if (!rate.allowed) {
      return jsonResponse({ error: 'Too many requests.' }, 429, corsHeaders);
    }
    const body = await safeReadJson<{
      action?: 'accept_contract' | 'upgrade_note';
      signerName?: string;
      note?: string;
    }>(request);
    const nowIso = new Date().toISOString();
    const updated = { ...existing };
    if (body?.action === 'accept_contract' && body.signerName?.trim()) {
      updated.clientAcceptedContract = true;
      updated.clientAcceptedAt = nowIso;
      updated.clientAcceptedName = body.signerName.trim().slice(0, 120);
    } else if (body?.action === 'upgrade_note' && body.note?.trim()) {
      updated.clientUpgradeRequestNote = body.note.trim().slice(0, 1500);
      updated.clientUpgradeRequestedAt = nowIso;
    } else {
      return jsonResponse({ error: 'Invalid client portal action.' }, 400, corsHeaders);
    }
    const saved = await upsertAppRecordD1(db, 'client_portals', token, updated, {
      lookupToken: token,
    });
    return jsonResponse({ ok: true, record: saved }, 200, corsHeaders);
  }

  if (pathname === '/api/cf/public/demo-feedback' && method === 'POST') {
    const rate = checkSlidingWindowRateLimit(`cf_fb:${clientIp}`, 15);
    if (!rate.allowed) {
      return jsonResponse({ error: 'Too many feedback requests.' }, 429, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Database unavailable.' }, 503, corsHeaders);
    const body = await safeReadJson<{ record?: Record<string, unknown> }>(request);
    if (!body?.record || typeof body.record !== 'object') {
      return jsonResponse({ error: 'Valid feedback record required.' }, 400, corsHeaders);
    }
    const id = String(body.record.id || `fb-${Date.now().toString(36)}`);
    const saved = await upsertAppRecordD1(db, 'demo_feedback', id, {
      ...body.record,
      id,
      source: 'firestore',
    });
    return jsonResponse({ ok: true, record: saved }, 201, corsHeaders);
  }

  if (pathname === '/api/cf/public/analytics' && method === 'POST') {
    const rate = checkSlidingWindowRateLimit(`cf_ana:${clientIp}`, 60);
    if (!rate.allowed) {
      return jsonResponse({ ok: true, skipped: true }, 200, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) return jsonResponse({ ok: true, skipped: true }, 200, corsHeaders);
    const body = await safeReadJson<{ record?: Record<string, unknown> }>(request);
    if (!body?.record || typeof body.record !== 'object') {
      return jsonResponse({ error: 'Valid analytics event required.' }, 400, corsHeaders);
    }
    const allowedEventTypes = new Set([
      'page_view',
      'demo_modal_open',
      'demo_style_view',
      'demo_style_apply',
      'demo_viewport_switch',
      'demo_link_copy',
      'demo_open_standalone',
      'form_view',
      'form_start',
      'form_step_complete',
      'form_validation_error',
      'form_submit_attempt',
      'form_submit_success',
      'form_submit_error',
      'contact_zalo_click',
      'hero_cta_click',
      'demo_interaction',
      'sketch_view',
      'sketch_theme_change',
      'sketch_share',
    ]);
    const rawEventType = String(body.record.eventType || '').trim();
    if (!allowedEventTypes.has(rawEventType)) {
      return jsonResponse({ error: 'Invalid analytics event type.' }, 400, corsHeaders);
    }

    const rawMeta = body.record.meta;
    let cleanMeta: { step?: 1 | 2 | 3; field?: string; reason?: string } | undefined;
    if (rawMeta && typeof rawMeta === 'object' && !Array.isArray(rawMeta)) {
      const m = rawMeta as Record<string, unknown>;
      const out: { step?: 1 | 2 | 3; field?: string; reason?: string } = {};
      if (m.step === 1 || m.step === 2 || m.step === 3) out.step = m.step;
      if (typeof m.field === 'string' && /^[a-zA-Z]{1,40}$/.test(m.field.trim())) {
        out.field = m.field.trim();
      }
      if (typeof m.reason === 'string') {
        const cleaned = m.reason.trim().replace(/[\r\n\t]+/g, ' ').slice(0, 60);
        if (cleaned) out.reason = cleaned;
      }
      if (Object.keys(out).length > 0) cleanMeta = out;
    }

    const id = String(
      body.record.id || `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    )
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64);
    const saved = await upsertAppRecordD1(db, 'analytics_events', id, {
      id,
      eventType: rawEventType,
      pagePath: String(body.record.pagePath || '/').slice(0, 120),
      styleId: String(body.record.styleId || '').slice(0, 32),
      viewport: String(body.record.viewport || '').slice(0, 16),
      language: body.record.language === 'en' ? 'en' : 'vi',
      source: String(body.record.source || 'app').slice(0, 16),
      sessionHash: String(body.record.sessionHash || 'anon').slice(0, 32),
      createdAt: String(body.record.createdAt || new Date().toISOString()).slice(0, 40),
      ...(cleanMeta ? { meta: cleanMeta } : {}),
      origin: 'firestore',
    });
    return jsonResponse({ ok: true, record: saved }, 201, corsHeaders);
  }

  // ROUTE 62: PUT / DELETE /api/cf/records/:collection/:id — Admin CRUD for all Agency, Demo, AI & Portal records
  const cfRecordMatch = pathname.match(/^\/api\/cf\/records\/([a-z0-9_]+)\/([a-zA-Z0-9_-]{2,96})$/);
  if (cfRecordMatch && (method === 'PUT' || method === 'POST' || method === 'DELETE')) {
    const collectionName = cfRecordMatch[1];
    const recordId = cfRecordMatch[2];
    if (!isValidRecordCollection(collectionName)) {
      return jsonResponse({ error: 'Invalid collection name.' }, 400, corsHeaders);
    }
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }

    const { db, mode } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ error: 'Cloudflare D1 database is unavailable.' }, 503, corsHeaders);
    }

    if (method === 'DELETE') {
      await deleteAppRecordD1(db, collectionName, recordId);
      return jsonResponse({ ok: true, deletedId: recordId, dbMode: mode }, 200, corsHeaders);
    }

    const body = await safeReadJson<{ record?: Record<string, unknown>; lookupToken?: string }>(
      request
    );
    if (!body?.record || typeof body.record !== 'object') {
      return jsonResponse({ error: 'JSON record payload is required.' }, 400, corsHeaders);
    }

    const saved = await upsertAppRecordD1(db, collectionName, recordId, body.record, {
      lookupToken: body.lookupToken,
    });
    return jsonResponse({ ok: true, dbMode: mode, record: saved }, 200, corsHeaders);
  }

  // ROUTE 63: POST /api/cf/core/ensure-seeded — Admin-authenticated one-time idempotent seed of initial CMS posts/products/plugins into real Cloudflare D1
  if (pathname === '/api/cf/core/ensure-seeded' && method === 'POST') {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }

    const { db, mode } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: false, error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);
    }

    const meta = await getSiteConfigD1<{ seeded?: boolean }>(db, 'core_bootstrap_meta');
    if (meta?.payload?.seeded) {
      return jsonResponse({ ok: true, alreadySeeded: true, dbMode: mode }, 200, corsHeaders);
    }

    const [existingPosts, existingProducts] = await Promise.all([
      listCoreCmsPostsD1(db, true),
      listCoreProductsD1(db, true),
    ]);

    const body = await safeReadJson<{
      posts?: CoreCmsPost[];
      products?: CoreProduct[];
      plugins?: CorePluginDescriptor[];
    }>(request);

    const hasIncomingSeed =
      (Array.isArray(body?.posts) && body.posts.length > 0) ||
      (Array.isArray(body?.products) && body.products.length > 0);
    if (existingPosts.length === 0 && existingProducts.length === 0 && !hasIncomingSeed) {
      return jsonResponse({ ok: false, error: 'Non-empty seed payload is required.' }, 400, corsHeaders);
    }

    const actor = adminAuth.admin.email || adminAuth.admin.uid || 'admin-bootstrap';

    if (existingPosts.length === 0 && Array.isArray(body?.posts)) {
      for (const post of body.posts.slice(0, 25)) {
        await upsertCoreCmsPostD1(db, post, actor);
      }
    }
    if (existingProducts.length === 0 && Array.isArray(body?.products)) {
      for (const prod of body.products.slice(0, 25)) {
        await upsertCoreProductD1(db, prod, actor);
      }
    }
    const existingPlugins = await getCorePluginsD1(db);
    if ((!existingPlugins || existingPlugins.length === 0) && Array.isArray(body?.plugins)) {
      await saveCorePluginsD1(db, body.plugins.slice(0, 20), actor);
    }

    await upsertSiteConfigD1(
      db,
      'core_bootstrap_meta',
      { seeded: true, seededAt: new Date().toISOString() },
      actor
    );

    // Refresh Core public feed cache in KV if bound
    if (kv) {
      try {
        const [postsNow, productsNow, pluginsNow] = await Promise.all([
          listCoreCmsPostsD1(db, false),
          listCoreProductsD1(db, false),
          getCorePluginsD1(db),
        ]);
        await kv.put(
          'core:v1:public-feed',
          JSON.stringify({
            posts: postsNow,
            products: productsNow,
            plugins: pluginsNow || [],
            syncedAt: new Date().toISOString(),
          }),
          { expirationTtl: 120 }
        );
      } catch {
        // Non-fatal
      }
    }

    return jsonResponse({ ok: true, alreadySeeded: false, seededNow: true, dbMode: mode }, 200, corsHeaders);
  }

  // ============================================================================
  // STEP 1 UPGRADE: DYNAMIC CMS SSOT VARIABLES, R2 MEDIA LIBRARY (DemoWeb0đ),
  // BATCH IMPORT (20-POST WAVES), INTEGRITY AUDIT & DYNAMIC SLUG RESOLVER
  // ============================================================================

  // ROUTE 64: GET /api/core/variables — Public Global SSOT Variables (+ Admin usage count per article)
  if (pathname === '/api/core/variables' && method === 'GET') {
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);

    const vars = await loadGlobalVariablesCached(db, env);
    const authHeader = request.headers.get('authorization');
    const adminCheck = authHeader
      ? await verifyFirebaseAdminBearer(authHeader, projectId, resolveCoreKv(env))
      : { ok: false as const };

    if (adminCheck.ok) {
      const posts = await listCoreCmsPostsD1(db, true);
      const usageCounts = new Map<string, number>();
      for (const post of posts) {
        const tokens =
          post.tokensUsed && post.tokensUsed.length > 0
            ? post.tokensUsed
            : extractTokensAndBlocks(post);
        const seenInPost = new Set<string>();
        for (const tok of tokens) {
          if (tok.startsWith('var.')) {
            const vk = tok.slice(4).toLowerCase();
            if (!seenInPost.has(vk)) {
              seenInPost.add(vk);
              usageCounts.set(vk, (usageCounts.get(vk) || 0) + 1);
            }
          }
        }
      }
      const enriched = vars.map((v) => ({
        ...v,
        usageCount: usageCounts.get(v.varKey) || 0,
      }));
      return jsonResponse({ ok: true, dbMode: mode, variables: enriched }, 200, corsHeaders);
    }

    return jsonResponse({ ok: true, dbMode: mode, variables: vars }, 200, corsHeaders);
  }

  // ROUTE 65: PUT /api/core/variables — Admin Bulk/Single Update SSOT Variables + Invalidate KV
  if (pathname === '/api/core/variables' && (method === 'PUT' || method === 'POST')) {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);

    const body = await safeReadJson<{
      variables?: Array<Partial<CoreGlobalVariable> & { varKey: string }>;
      variable?: Partial<CoreGlobalVariable> & { varKey: string };
    }>(request);
    const list = Array.isArray(body?.variables)
      ? body.variables
      : body?.variable
        ? [body.variable]
        : [];
    if (list.length === 0) {
      return jsonResponse({ error: 'At least one variable is required.' }, 400, corsHeaders);
    }

    const updated = await upsertGlobalVariablesD1(
      db,
      list,
      adminAuth.admin.email || adminAuth.admin.uid || 'admin'
    );
    const { kvPersisted } = await invalidateCoreCaches(db, env);
    return jsonResponse(
      { ok: true, dbMode: mode, kvPersisted, variables: updated },
      200,
      corsHeaders
    );
  }

  // ROUTE 66: POST /api/core/portfolio-snapshot/sync — Sync Published Portfolio Projects to KV for <5ms CMS Resolution
  if (pathname === '/api/core/portfolio-snapshot/sync' && method === 'POST') {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const body = await safeReadJson<{ projects?: Parameters<typeof toPortfolioSnapshotItems>[0] }>(
      request
    );
    const projectsList = Array.isArray(body?.projects) ? body.projects : DEFAULT_COMPLETED_PROJECTS;
    const snapshot = toPortfolioSnapshotItems(projectsList);
    EDGE_PORTFOLIO_MEM_CACHE = { items: snapshot, expiresAt: Date.now() + 600_000 };
    let kvPersisted = false;
    if (kv) {
      try {
        await kv.put(CORE_PORTFOLIO_SNAPSHOT_KV_KEY, JSON.stringify(snapshot), {
          expirationTtl: 3600,
        });
        kvPersisted = true;
      } catch {
        kvPersisted = false;
      }
    }
    const { db } = resolveCoreD1(env);
    if (db) {
      await invalidateCoreCaches(db, env);
    }
    return jsonResponse(
      { ok: true, count: snapshot.length, kvPersisted, snapshot },
      200,
      corsHeaders
    );
  }

  // ROUTE 67: GET /api/core/media — Admin List R2 Media Library with filters
  if (pathname === '/api/core/media' && method === 'GET') {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);

    const phaseParam = url.searchParams.get('phase');
    const media = await listCmsMediaD1(db, {
      phase: phaseParam !== null && phaseParam !== '' ? Number(phaseParam) : undefined,
      postSlug: url.searchParams.get('post_slug') || undefined,
      role: url.searchParams.get('role') || undefined,
      search: url.searchParams.get('search') || undefined,
    });
    return jsonResponse({ ok: true, dbMode: mode, media }, 200, corsHeaders);
  }

  // ROUTE 68: POST /api/core/media/upload — Magic-Byte + SHA-256 Deduplicated Upload to Cloudflare R2
  if (pathname === '/api/core/media/upload' && method === 'POST') {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);

    let fileBytes: Uint8Array | null = null;
    let postSlug = '';
    let phaseNum = 1;
    let roleStr: CoreCmsMediaRole = 'inline_1';
    let altText = '';
    let caption = '';
    let width = 0;
    let height = 0;
    let watermarked = true;
    let watermarkLabel = 'DemoWeb0đ';
    let clientSha256 = '';

    const ct = (request.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('multipart/form-data')) {
      const formData = await request.formData();
      const fileEntry = formData.get('file');
      if (fileEntry && typeof fileEntry !== 'string' && 'arrayBuffer' in fileEntry) {
        fileBytes = new Uint8Array(await fileEntry.arrayBuffer());
      }
      postSlug = String(formData.get('postSlug') || formData.get('post_slug') || '');
      phaseNum = Number(formData.get('phase') || 1);
      roleStr = String(formData.get('role') || 'inline_1') as CoreCmsMediaRole;
      altText = String(formData.get('altText') || formData.get('alt_text') || '');
      caption = String(formData.get('caption') || '');
      width = Number(formData.get('width') || 0);
      height = Number(formData.get('height') || 0);
      watermarked = String(formData.get('watermarked') || 'true') !== 'false';
      watermarkLabel = String(formData.get('watermarkLabel') || 'DemoWeb0đ');
      clientSha256 = String(formData.get('sha256Hash') || formData.get('sha256_hash') || '');
    } else {
      const body = await safeReadJson<{
        dataUrl?: string;
        postSlug?: string;
        phase?: number;
        role?: CoreCmsMediaRole;
        altText?: string;
        caption?: string;
        width?: number;
        height?: number;
        watermarked?: boolean;
        watermarkLabel?: string;
        sha256Hash?: string;
      }>(request);
      if (body?.dataUrl) {
        fileBytes = decodeBase64DataUrlToBytes(body.dataUrl);
      }
      postSlug = String(body?.postSlug || '');
      phaseNum = Number(body?.phase ?? 1);
      roleStr = (body?.role || 'inline_1') as CoreCmsMediaRole;
      altText = String(body?.altText || '');
      caption = String(body?.caption || '');
      width = Number(body?.width || 0);
      height = Number(body?.height || 0);
      watermarked = body?.watermarked !== false;
      watermarkLabel = String(body?.watermarkLabel || 'DemoWeb0đ');
      clientSha256 = String(body?.sha256Hash || '');
    }

    if (!fileBytes || fileBytes.byteLength === 0) {
      return jsonResponse({ error: 'File ảnh không hợp lệ hoặc bị rỗng.' }, 400, corsHeaders);
    }
    if (fileBytes.byteLength > MAX_CMS_MEDIA_BYTES) {
      return jsonResponse(
        { error: 'Ảnh vượt quá giới hạn tối đa 2MB. Vui lòng nén lại WebP <= 500KB.' },
        413,
        corsHeaders
      );
    }

    const magic = detectImageMagicBytes(fileBytes);
    if (!magic.valid || !magic.mimeType || !magic.ext) {
      return jsonResponse(
        { error: 'Định dạng ảnh không hợp lệ (chỉ chấp nhận Magic-Byte WebP, PNG, JPEG).' },
        400,
        corsHeaders
      );
    }

    const serverSha256 = await computeSha256Hex(fileBytes);
    const canonicalHash = /^[a-f0-9]{64}$/i.test(clientSha256.trim())
      ? clientSha256.trim().toLowerCase()
      : serverSha256;

    const dupByCanonical = await getCmsMediaBySha256D1(db, canonicalHash);
    const dupByServer =
      !dupByCanonical && serverSha256 !== canonicalHash
        ? await getCmsMediaBySha256D1(db, serverSha256)
        : null;
    const duplicate = dupByCanonical || dupByServer;
    if (duplicate) {
      return jsonResponse(
        {
          error: `Ảnh trùng lặp SHA-256! Ảnh này đã tồn tại tại "${duplicate.r2Key}" (bài: ${duplicate.postSlug || 'dùng chung'}). Vui lòng dùng ảnh độc nhất khác.`,
          code: 'DUPLICATE_MEDIA_SHA256',
          existing: duplicate,
        },
        409,
        corsHeaders
      );
    }

    const safePhase: 0 | 1 | 2 | 3 =
      phaseNum === 1 || phaseNum === 2 || phaseNum === 3 ? phaseNum : 0;
    const validRoles: CoreCmsMediaRole[] = ['cover', 'inline_1', 'inline_2', 'inline_3', 'shared'];
    const safeRole: CoreCmsMediaRole = validRoles.includes(roleStr) ? roleStr : 'inline_1';
    const cleanSlug = postSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 120);

    let r2Key = buildCanonicalCmsR2Key({
      phase: safePhase,
      postSlug: cleanSlug || 'shared',
      role: safeRole,
      ext: magic.ext,
    });
    const existingSameKey = await getCmsMediaByKeyD1(db, r2Key);
    const isUpgradingBlueprintSlot =
      Boolean(existingSameKey) && existingSameKey?.mimeType === 'image/svg+xml';
    if (existingSameKey && !isUpgradingBlueprintSlot) {
      r2Key = buildCanonicalCmsR2Key({
        phase: safePhase,
        postSlug: cleanSlug || 'shared',
        role: safeRole,
        ext: magic.ext,
        uniqueSuffix: Date.now().toString(36).slice(-5),
      });
    }

    if (!SAFE_CMS_R2_KEY_REGEX.test(r2Key)) {
      return jsonResponse({ error: 'Không thể tạo khóa R2 an toàn cho ảnh này.' }, 400, corsHeaders);
    }

    let storage: 'r2' | 'memory-cache' = 'memory-cache';
    const etag = `"${serverSha256.slice(0, 24)}"`;
    if (env.R2?.put) {
      await env.R2.put(r2Key, fileBytes, {
        httpMetadata: {
          contentType: magic.mimeType,
        },
      });
      storage = 'r2';
    }
    LOCAL_R2_FILE_CACHE.set(r2Key, { bytes: fileBytes, contentType: magic.mimeType, etag });

    const nowTs = Math.floor(Date.now() / 1000);
    const nowIso = new Date().toISOString();
    const record: CoreCmsMediaItem = {
      id:
        isUpgradingBlueprintSlot && existingSameKey
          ? existingSameKey.id
          : `media-${Date.now().toString(36)}-${serverSha256.slice(0, 6)}`,
      r2Key,
      postSlug: cleanSlug,
      phase: safePhase,
      role: safeRole,
      sha256Hash: canonicalHash,
      mimeType: magic.mimeType,
      width: Math.max(0, Math.round(width)),
      height: Math.max(0, Math.round(height)),
      sizeBytes: fileBytes.byteLength,
      altText: altText.trim() || `${cleanSlug || 'DemoWeb0đ'} ${safeRole}`,
      caption: caption.trim(),
      watermarked,
      watermarkLabel: watermarkLabel.trim() || 'DemoWeb0đ',
      versionTs: nowTs,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const saved = await upsertCmsMediaD1(db, record);
    await invalidateCoreCaches(db, env);

    return jsonResponse(
      {
        ok: true,
        dbMode: mode,
        storage,
        media: saved,
        url: `/api/files/${saved.r2Key}?v=${saved.versionTs}`,
        shortcode: `[img:r2 key="${saved.r2Key}" alt="${saved.altText.replace(/"/g, "'")}" caption="${saved.caption.replace(/"/g, "'")}"]`,
      },
      201,
      corsHeaders
    );
  }

  // ROUTE 69: PUT /api/core/media/:id/replace — In-Place Image Replace keeping exact r2_key + bumping version_ts
  const replaceMediaMatch = pathname.match(/^\/api\/core\/media\/([a-zA-Z0-9_-]{3,96})\/replace$/);
  if (replaceMediaMatch && (method === 'PUT' || method === 'POST')) {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);

    const mediaId = replaceMediaMatch[1];
    const existing = await getCmsMediaByIdD1(db, mediaId);
    if (!existing) {
      return jsonResponse({ error: 'Không tìm thấy bản ghi Media cần thay thế.' }, 404, corsHeaders);
    }

    let fileBytes: Uint8Array | null = null;
    let altText = existing.altText;
    let caption = existing.caption;
    let width = existing.width;
    let height = existing.height;
    let clientSha256 = '';

    const ct = (request.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('multipart/form-data')) {
      const formData = await request.formData();
      const fileEntry = formData.get('file');
      if (fileEntry && typeof fileEntry !== 'string' && 'arrayBuffer' in fileEntry) {
        fileBytes = new Uint8Array(await fileEntry.arrayBuffer());
      }
      if (formData.get('altText')) altText = String(formData.get('altText'));
      if (formData.get('caption') !== null) caption = String(formData.get('caption'));
      if (formData.get('width')) width = Number(formData.get('width'));
      if (formData.get('height')) height = Number(formData.get('height'));
      clientSha256 = String(formData.get('sha256Hash') || '');
    } else {
      const body = await safeReadJson<{
        dataUrl?: string;
        altText?: string;
        caption?: string;
        width?: number;
        height?: number;
        sha256Hash?: string;
      }>(request);
      if (body?.dataUrl) fileBytes = decodeBase64DataUrlToBytes(body.dataUrl);
      if (typeof body?.altText === 'string' && body.altText.trim()) altText = body.altText.trim();
      if (typeof body?.caption === 'string') caption = body.caption.trim();
      if (typeof body?.width === 'number') width = body.width;
      if (typeof body?.height === 'number') height = body.height;
      clientSha256 = String(body?.sha256Hash || '');
    }

    if (!fileBytes || fileBytes.byteLength === 0) {
      return jsonResponse({ error: 'File ảnh thay thế không hợp lệ.' }, 400, corsHeaders);
    }
    if (fileBytes.byteLength > MAX_CMS_MEDIA_BYTES) {
      return jsonResponse({ error: 'Ảnh vượt quá giới hạn 2MB.' }, 413, corsHeaders);
    }
    const magic = detectImageMagicBytes(fileBytes);
    if (!magic.valid || !magic.mimeType) {
      return jsonResponse(
        { error: 'Chỉ chấp nhận file ảnh WebP, PNG, hoặc JPEG hợp lệ.' },
        400,
        corsHeaders
      );
    }

    const serverSha256 = await computeSha256Hex(fileBytes);
    const canonicalHash = /^[a-f0-9]{64}$/i.test(clientSha256.trim())
      ? clientSha256.trim().toLowerCase()
      : serverSha256;

    const conflict = await getCmsMediaBySha256D1(db, canonicalHash);
    if (conflict && conflict.id !== existing.id) {
      return jsonResponse(
        {
          error: `Ảnh mới trùng SHA-256 với ảnh đang dùng tại "${conflict.r2Key}".`,
          code: 'DUPLICATE_MEDIA_SHA256',
          existing: conflict,
        },
        409,
        corsHeaders
      );
    }

    const etag = `"${serverSha256.slice(0, 24)}"`;
    if (env.R2?.put) {
      await env.R2.put(existing.r2Key, fileBytes, {
        httpMetadata: {
          contentType: magic.mimeType,
        },
      });
    }
    LOCAL_R2_FILE_CACHE.set(existing.r2Key, {
      bytes: fileBytes,
      contentType: magic.mimeType,
      etag,
    });

    const nextVersionTs = Math.max(existing.versionTs + 1, Math.floor(Date.now() / 1000));
    const saved = await upsertCmsMediaD1(db, {
      ...existing,
      sha256Hash: canonicalHash,
      mimeType: magic.mimeType,
      width: Math.max(0, Math.round(width)),
      height: Math.max(0, Math.round(height)),
      sizeBytes: fileBytes.byteLength,
      altText,
      caption,
      versionTs: nextVersionTs,
      updatedAt: new Date().toISOString(),
    });
    await invalidateCoreCaches(db, env);

    return jsonResponse(
      {
        ok: true,
        dbMode: mode,
        media: saved,
        url: `/api/files/${saved.r2Key}?v=${saved.versionTs}`,
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 70: DELETE /api/core/media/:id — Delete R2 Media with Published-Post Usage Warning
  const deleteMediaMatch = pathname.match(/^\/api\/core\/media\/([a-zA-Z0-9_-]{3,96})$/);
  if (deleteMediaMatch && method === 'DELETE') {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);

    const mediaId = deleteMediaMatch[1];
    const existing = await getCmsMediaByIdD1(db, mediaId);
    if (!existing) {
      return jsonResponse({ error: 'Không tìm thấy ảnh cần xóa.' }, 404, corsHeaders);
    }

    const force = url.searchParams.get('force') === 'true';
    const posts = await listCoreCmsPostsD1(db, true);
    const referencingPublished = posts.filter(
      (p) =>
        p.status === 'published' &&
        (p.coverMediaKey === existing.r2Key || p.content.includes(existing.r2Key))
    );
    if (referencingPublished.length > 0 && !force) {
      return jsonResponse(
        {
          error: `Ảnh "${existing.r2Key}" đang được sử dụng trong ${referencingPublished.length} bài viết đã xuất bản (${referencingPublished.map((p) => p.slug).join(', ')}). Gửi ?force=true để xác nhận xóa.`,
          code: 'MEDIA_IN_USE',
          referencingSlugs: referencingPublished.map((p) => p.slug),
        },
        409,
        corsHeaders
      );
    }

    const r2WithDelete = env.R2 as { delete?: (k: string) => Promise<void> } | undefined;
    if (r2WithDelete?.delete) {
      try {
        await r2WithDelete.delete(existing.r2Key);
      } catch {
        // Continue deleting metadata
      }
    }
    LOCAL_R2_FILE_CACHE.delete(existing.r2Key);
    await deleteCmsMediaD1(db, mediaId);
    await invalidateCoreCaches(db, env);

    return jsonResponse(
      { ok: true, dbMode: mode, deletedId: mediaId, deletedKey: existing.r2Key },
      200,
      corsHeaders
    );
  }

  // ROUTE 70B: POST /api/admin/cms/media/sync-manifest — Admin Bulk Sync of Media Manifest (SHA-256, version_ts, cover_media_key)
  if (
    (pathname === '/api/admin/cms/media/sync-manifest' ||
      pathname === '/api/core/media/sync-manifest') &&
    method === 'POST'
  ) {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);

    const body = await safeReadJson<{ media?: MediaManifestEntry[] } | MediaManifestEntry[]>(request);
    const entries = Array.isArray(body) ? body : Array.isArray(body?.media) ? body.media : null;
    if (!entries || entries.length === 0) {
      return jsonResponse(
        { ok: false, error: 'Manifest media rỗng hoặc sai định dạng.' },
        400,
        corsHeaders
      );
    }

    const result = await syncMediaManifestToD1(db, entries);
    await invalidateCoreCaches(db, env);
    return jsonResponse(
      {
        ...result,
        dbMode: mode,
      },
      result.ok ? 200 : 400,
      corsHeaders
    );
  }

  // ROUTE 71: POST /api/core/cms/batch-import — Batch JSON Import (20-post waves) with Auto Token Extraction
  if (pathname === '/api/core/cms/batch-import' && method === 'POST') {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);

    const body = await safeReadJson<{
      posts?: Array<Record<string, unknown>>;
      media_manifest?: Array<Record<string, unknown>>;
    }>(request);
    if (!Array.isArray(body?.posts) || body.posts.length === 0) {
      return jsonResponse({ error: 'Mảng posts JSON không hợp lệ hoặc đang rỗng.' }, 400, corsHeaders);
    }

    const existingPosts = await listCoreCmsPostsD1(db, true);
    const existingBySlug = new Map<string, CoreCmsPost>();
    for (const ep of existingPosts) existingBySlug.set(ep.slug.toLowerCase(), ep);

    const parseStringArrayField = (val: unknown): string[] => {
      if (Array.isArray(val)) {
        return val.map((item) => String(item || '').trim()).filter(Boolean);
      }
      if (typeof val === 'string' && val.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(val);
          if (Array.isArray(parsed)) {
            return parsed.map((item) => String(item || '').trim()).filter(Boolean);
          }
        } catch {
          return [];
        }
      }
      return [];
    };

    const parseFaqArrayField = (val: unknown): Array<{ q: string; a: string }> => {
      let arr: unknown[] = [];
      if (Array.isArray(val)) {
        arr = val;
      } else if (typeof val === 'string' && val.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(val);
          if (Array.isArray(parsed)) arr = parsed;
        } catch {
          arr = [];
        }
      }
      return arr
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const obj = item as Record<string, unknown>;
          const q = String(obj.q ?? obj.question ?? '').trim();
          const a = String(obj.a ?? obj.answer ?? '').trim();
          return q && a ? { q, a } : null;
        })
        .filter((x): x is { q: string; a: string } => Boolean(x));
    };

    const report: CmsBatchImportReport = {
      ok: true,
      imported: 0,
      updated: 0,
      skipped: 0,
      errors: [],
    };
    const actor = adminAuth.admin.email || adminAuth.admin.uid || 'admin-batch';
    const nowIso = new Date().toISOString();

    for (let i = 0; i < Math.min(body.posts.length, 60); i += 1) {
      const raw = body.posts[i];
      const rawTitle = typeof raw?.title === 'string' ? raw.title.trim() : '';
      const rawSlugInput = typeof raw?.slug === 'string' ? raw.slug : typeof raw?.id === 'string' ? raw.id : '';
      if (!raw || rawTitle.length < 3) {
        report.skipped += 1;
        report.errors.push({ index: i, slug: rawSlugInput || undefined, error: 'Thiếu tiêu đề hợp lệ (>= 3 ký tự).' });
        continue;
      }
      const slug = rawSlugInput
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 120);
      if (!slug || slug.length < 3) {
        report.skipped += 1;
        report.errors.push({ index: i, slug: rawSlugInput || undefined, error: 'Slug không hợp lệ.' });
        continue;
      }

      const prev = existingBySlug.get(slug);
      const rawContent = String(raw.content ?? raw.content_md ?? '').trim();
      const rawTopicCluster = String(raw.topicCluster ?? raw.topic_cluster ?? prev?.topicCluster ?? '').trim();
      const clusterMeta =
        rawTopicCluster && rawTopicCluster in CMS_TOPIC_CLUSTERS
          ? CMS_TOPIC_CLUSTERS[rawTopicCluster as CmsTopicClusterId]
          : undefined;
      const resolvedCategory =
        String(raw.category || '').trim() ||
        prev?.category ||
        clusterMeta?.labelVi ||
        'Kiến thức Web Fullstack';

      const rawReadMins = Number(raw.readingMinutes ?? raw.reading_minutes ?? raw.readMinutes ?? raw.read_minutes);
      const readMinutes = Math.max(2, Number.isFinite(rawReadMins) && rawReadMins > 0 ? Math.round(rawReadMins) : prev?.readingMinutes || 5);
      const rawPhase = Number(raw.phase);
      const phase: 1 | 2 | 3 = rawPhase === 2 ? 2 : rawPhase === 3 ? 3 : prev?.phase || 1;
      const rawSeriesOrder = Number(raw.seriesOrder ?? raw.series_order);
      const seriesOrder =
        Number.isFinite(rawSeriesOrder) && rawSeriesOrder > 0
          ? Math.round(rawSeriesOrder)
          : prev?.seriesOrder || 0;

      const parsedRelated = parseStringArrayField(raw.relatedSlugs ?? raw.related_slugs_json);
      const parsedFaq = parseFaqArrayField(raw.faqItems ?? raw.faq_json);
      const parsedTags = parseStringArrayField(raw.seoTags ?? raw.seo_tags_json);

      const rawStatus = raw.status;
      const normalizedStatus =
        rawStatus === 'published' || rawStatus === 'scheduled' ? rawStatus : 'draft';
      const rawScheduled = raw.scheduledAt ?? raw.scheduled_at;
      const rawPublished = raw.publishedAt ?? raw.published_at;

      const postObj: CoreCmsPost = {
        id: prev?.id || (typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `post-${slug.slice(0, 64)}`),
        slug,
        title: rawTitle,
        excerpt:
          String(raw.excerpt ?? raw.seo_description ?? '').trim() ||
          rawContent.slice(0, 180),
        content: rawContent,
        category: resolvedCategory,
        coverTone:
          typeof raw.coverTone === 'string' && raw.coverTone.trim()
            ? raw.coverTone.trim()
            : prev?.coverTone || 'from-[#0B192C] to-[#1E3A5F]',
        readMinutes,
        readingMinutes: readMinutes,
        status: normalizedStatus,
        seoTags: parsedTags.length > 0 ? parsedTags : prev?.seoTags || [],
        authorName:
          typeof raw.authorName === 'string' && raw.authorName.trim()
            ? raw.authorName.trim()
            : prev?.authorName || 'Duy Võ Studio',
        createdAt:
          prev?.createdAt ||
          (typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : nowIso),
        updatedAt: nowIso,
        phase,
        seriesOrder,
        topicCluster: rawTopicCluster,
        prevSlug: String(raw.prevSlug ?? raw.prev_slug ?? prev?.prevSlug ?? '').trim(),
        nextSlug: String(raw.nextSlug ?? raw.next_slug ?? prev?.nextSlug ?? '').trim(),
        relatedSlugs: parsedRelated.length > 0 ? parsedRelated : prev?.relatedSlugs || [],
        ctaPreset: String(raw.ctaPreset ?? raw.cta_preset ?? prev?.ctaPreset ?? clusterMeta?.defaultPreset ?? '').trim(),
        coverMediaKey: String(raw.coverMediaKey ?? raw.cover_media_key ?? prev?.coverMediaKey ?? '').trim(),
        faqItems: parsedFaq.length > 0 ? parsedFaq : prev?.faqItems || [],
        scheduledAt:
          rawScheduled === null
            ? null
            : typeof rawScheduled === 'string' && rawScheduled.trim()
              ? rawScheduled.trim()
              : prev?.scheduledAt ?? null,
        publishedAt:
          rawPublished === null
            ? null
            : typeof rawPublished === 'string' && rawPublished.trim()
              ? rawPublished.trim()
              : normalizedStatus === 'published'
                ? prev?.publishedAt || nowIso
                : prev?.publishedAt ?? null,
        lang: raw.lang === 'en' ? 'en' : 'vi',
      };
      postObj.tokensUsed = extractTokensAndBlocks(postObj);

      await upsertCoreCmsPostD1(db, postObj, actor);
      if (prev) report.updated += 1;
      else report.imported += 1;
      existingBySlug.set(slug, postObj);
    }

    const { kvPersisted } = await invalidateCoreCaches(db, env, {
      home: true,
      articleSlugs: Array.from(existingBySlug.keys()),
      llmsTxt: true,
    });
    return jsonResponse(
      {
        ...report,
        mediaManifestCount: Array.isArray(body.media_manifest) ? body.media_manifest.length : 0,
        dbMode: mode,
        kvPersisted,
      },
      200,
      corsHeaders,
    );
  }

  // ROUTE 72: POST /api/core/cms/audit-integrity — Pure Deterministic Integrity Audit across all 60 posts
  if (pathname === '/api/core/cms/audit-integrity' && (method === 'POST' || method === 'GET')) {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);

    const [posts, media, variables, products, projects] = await Promise.all([
      listCoreCmsPostsD1(db, true),
      listCmsMediaD1(db),
      listGlobalVariablesD1(db),
      listCoreProductsD1(db, true),
      loadPortfolioSnapshotCached(db, env),
    ]);

    const audit = runCmsIntegrityAudit({ posts, media, variables, products, projects });
    return jsonResponse({ ok: true, dbMode: mode, audit }, 200, corsHeaders);
  }

  // ROUTE 73: GET /api/core/cms/by-slug/:slug (& alias /api/cms/posts/:slug) — Dynamic SSOT Article Endpoint with Resolved Tokens, Blocks, Cover, MediaMap & Nav
  const cmsSlugMatch =
    pathname.match(/^\/api\/core\/cms\/by-slug\/([a-zA-Z0-9_-]{2,140})$/) ||
    pathname.match(/^\/api\/cms\/posts\/([a-zA-Z0-9_-]{2,140})$/);
  if (cmsSlugMatch && method === 'GET') {
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);

    const slug = decodeURIComponent(cmsSlugMatch[1]).toLowerCase();
    const authHeader = request.headers.get('authorization');
    const adminCheck = authHeader
      ? await verifyFirebaseAdminBearer(authHeader, projectId, resolveCoreKv(env))
      : { ok: false as const };
    const isAdminPreview = adminCheck.ok && url.searchParams.get('preview') === '1';

    const post = await getCoreCmsPostBySlugD1(db, slug, adminCheck.ok);
    if (!post) {
      return jsonResponse({ error: 'Không tìm thấy bài viết.' }, 404, corsHeaders);
    }

    const reqLang = url.searchParams.get('lang') === 'en' ? 'en' : post.lang || 'vi';
    const ctx = await buildResolverContextFromD1(db, env, reqLang, isAdminPreview);
    const resolved = resolveCmsPostDynamic(post, ctx);
    const allPosts = await listCoreCmsPostsD1(db, adminCheck.ok);
    const bySlug = new Map(allPosts.map((p) => [p.slug.toLowerCase(), p]));

    const prevFound = post.prevSlug ? bySlug.get(post.prevSlug.toLowerCase()) || null : null;
    const nextFound = post.nextSlug ? bySlug.get(post.nextSlug.toLowerCase()) || null : null;
    const relatedList = (post.relatedSlugs || [])
      .map((s) => bySlug.get(s.toLowerCase()))
      .filter((p): p is CoreCmsPost => Boolean(p))
      .slice(0, 3);

    const fallbackRelated =
      relatedList.length > 0
        ? relatedList
        : allPosts
            .filter((p) => p.slug !== post.slug && p.status === 'published')
            .slice(0, 3);

    const uploadedCover =
      (post.coverMediaKey ? ctx.mediaByKey[post.coverMediaKey] : null) ||
      ctx.mediaList.find((m) => m.postSlug === post.slug && m.role === 'cover') ||
      null;
    const coverBlueprint =
      !uploadedCover && post.coverMediaKey
        ? lookupCms210MediaBlueprint(post.coverMediaKey)
        : null;
    const coverMedia: CoreCmsMediaItem | null =
      uploadedCover ||
      (coverBlueprint
        ? {
            id: `bp-${coverBlueprint.index}`,
            r2Key: coverBlueprint.r2Key,
            postSlug: coverBlueprint.postSlug,
            phase: coverBlueprint.phase,
            role: 'cover',
            sha256Hash: '',
            mimeType: 'image/svg+xml',
            width: coverBlueprint.width,
            height: coverBlueprint.height,
            sizeBytes: 0,
            altText: coverBlueprint.altText,
            caption: coverBlueprint.caption,
            watermarked: true,
            watermarkLabel: 'DemoWeb0đ',
            versionTs: 1,
            createdAt: post.createdAt,
            updatedAt: post.updatedAt,
          }
        : null);

    const postMediaItems = ctx.mediaList.filter(
      (m) =>
        m.postSlug === post.slug ||
        m.r2Key === post.coverMediaKey ||
        fallbackRelated.some((r) => r.coverMediaKey === m.r2Key)
    );
    const mediaMap = buildCmsMediaMapFromItems(postMediaItems);

    const payload: CmsResolvedPostResponse = {
      post: coverMedia?.versionTs ? { ...post, coverVersionTs: coverMedia.versionTs } : post,
      resolvedTitle: resolved.resolvedTitle,
      resolvedExcerpt: resolved.resolvedExcerpt,
      resolvedContent: resolved.resolvedContent,
      resolvedFaq: resolved.resolvedFaq,
      resolvedBlocks: resolved.resolvedBlocks,
      missingTokens: resolved.missingTokens,
      coverMedia,
      mediaMap,
      prevPost: prevFound
        ? {
            slug: prevFound.slug,
            title: prevFound.title,
            phase: prevFound.phase,
            seriesOrder: prevFound.seriesOrder,
          }
        : null,
      nextPost: nextFound
        ? {
            slug: nextFound.slug,
            title: nextFound.title,
            phase: nextFound.phase,
            seriesOrder: nextFound.seriesOrder,
          }
        : null,
      relatedPosts: fallbackRelated.map((r) => ({
        slug: r.slug,
        title: r.title,
        excerpt: r.excerpt,
        phase: r.phase,
        seriesOrder: r.seriesOrder,
        coverMediaKey: r.coverMediaKey,
        coverVersionTs: r.coverMediaKey ? mediaMap[r.coverMediaKey]?.version_ts : undefined,
        category: r.category,
      })),
      globalVars: ctx.variables,
    };

    return jsonResponse({ ok: true, dbMode: mode, data: payload }, 200, corsHeaders);
  }

  // ROUTE 74: POST /api/core/cms/seed-60-matrix — Seed / Sync the complete 60-article 3-phase Drip Publishing matrix into D1
  if (pathname === '/api/core/cms/seed-60-matrix' && method === 'POST') {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse({ error: adminAuth.error || 'Admin access required.' }, 401, corsHeaders);
    }
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);

    const body = await safeReadJson<{
      mode?: 'drip_25_days' | 'publish_all_now';
      overwriteExisting?: boolean;
      baseDateIso?: string;
    }>(request);

    const seedMode: 'drip_25_days' | 'publish_all_now' =
      body?.mode === 'publish_all_now' ? 'publish_all_now' : 'drip_25_days';
    const overwriteExisting = Boolean(body?.overwriteExisting);
    const actor = adminAuth.admin.email || adminAuth.admin.uid || 'admin-seed-60';

    const existingPosts = await listCoreCmsPostsD1(db, true);
    const existingBySlug = new Map(existingPosts.map((p) => [p.slug.toLowerCase(), p]));
    const matrixPosts = buildAll60CmsArticles({
      baseDateIso: body?.baseDateIso,
      mode: seedMode,
    });

    let imported = 0;
    let updated = 0;
    let skipped = 0;
    let publishedCount = 0;
    let scheduledCount = 0;

    for (const item of matrixPosts) {
      const prev = existingBySlug.get(item.slug.toLowerCase());
      if (prev && !overwriteExisting) {
        skipped += 1;
        if (prev.status === 'published') publishedCount += 1;
        else if (prev.status === 'scheduled') scheduledCount += 1;
        continue;
      }

      const target: CoreCmsPost = {
        ...item,
        id: prev?.id || item.id,
        createdAt: prev?.createdAt || item.createdAt,
        tokensUsed: extractTokensAndBlocks(item),
      };
      await upsertCoreCmsPostD1(db, target, actor);
      if (prev) updated += 1;
      else imported += 1;
      if (target.status === 'published') publishedCount += 1;
      else if (target.status === 'scheduled') scheduledCount += 1;
    }

    const { kvPersisted } = await invalidateCoreCaches(db, env, {
      home: true,
      articleSlugs: matrixPosts.map((p) => p.slug),
      llmsTxt: true,
    });
    return jsonResponse(
      {
        ok: true,
        dbMode: mode,
        kvPersisted,
        seedMode,
        total: matrixPosts.length,
        imported,
        updated,
        skipped,
        publishedCount,
        scheduledCount,
      },
      200,
      corsHeaders
    );
  }

  // ROUTE 75: GET /api/demo-packs — Public list of published demo packs (5-min KV cache); Admin may pass ?includeDrafts=true
  if (pathname === '/api/demo-packs' && method === 'GET') {
    const kv = resolveCoreKv(env);
    const { db } = resolveCoreD1(env);
    const wantDrafts = url.searchParams.get('includeDrafts') === 'true';
    let includeDrafts = false;
    if (wantDrafts) {
      const adminAuth = await verifyFirebaseAdminBearer(
        request.headers.get('authorization'),
        projectId,
        kv
      );
      includeDrafts = adminAuth.ok;
    }

    const { items, source } = await listDemoPacksEdge({ db, kv, includeDrafts });
    return jsonResponse(
      { ok: true, source, items },
      200,
      {
        ...corsHeaders,
        'Cache-Control': includeDrafts
          ? 'no-store'
          : 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
      }
    );
  }

  // ROUTE 76: GET /api/demo-packs/:slug — Public full demo pack (published only; Admin may also read drafts)
  const demoPackGetMatch =
    method === 'GET' ? pathname.match(/^\/api\/demo-packs\/([a-zA-Z0-9_-]{2,80})\/?$/) : null;
  if (demoPackGetMatch) {
    const kv = resolveCoreKv(env);
    const { db } = resolveCoreD1(env);
    const slug = decodeURIComponent(demoPackGetMatch[1]).toLowerCase();
    let includeDrafts = false;
    if (request.headers.get('authorization')) {
      const adminAuth = await verifyFirebaseAdminBearer(
        request.headers.get('authorization'),
        projectId,
        kv
      );
      includeDrafts = adminAuth.ok;
    }
    const { pack, source } = await getDemoPackEdge({ db, slug, includeDrafts });
    if (!pack) {
      return jsonResponse({ ok: false, error: 'Demo pack not found.' }, 404, corsHeaders);
    }
    return jsonResponse(
      { ok: true, source, pack },
      200,
      {
        ...corsHeaders,
        'Cache-Control': includeDrafts
          ? 'no-store'
          : 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
      }
    );
  }

  // ROUTE 77: PUT /api/admin/demo-packs/:slug — Verified Admin upsert with pure validateIndustryPack guard + KV purge
  const demoPackAdminMatch =
    method === 'PUT' || method === 'DELETE'
      ? pathname.match(/^\/api\/admin\/demo-packs\/([a-zA-Z0-9_-]{2,80})\/?$/)
      : null;
  if (demoPackAdminMatch && method === 'PUT') {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse(
        { ok: false, error: adminAuth.error || 'Admin access required.' },
        403,
        corsHeaders
      );
    }

    const rawSlug = decodeURIComponent(demoPackAdminMatch[1]).trim().toLowerCase();
    if (!isValidDemoSlug(rawSlug)) {
      return jsonResponse(
        { ok: false, errors: ['slug trên URL không hợp lệ (chỉ dùng chữ thường, số và dấu -).'] },
        400,
        corsHeaders
      );
    }

    const body = await safeReadJson<Record<string, unknown>>(request);
    const candidate =
      body && typeof body === 'object' && 'pack' in body && body.pack && typeof body.pack === 'object'
        ? { ...(body.pack as Record<string, unknown>), slug: rawSlug }
        : body && typeof body === 'object'
          ? { ...body, slug: rawSlug }
          : null;

    const validation = validateIndustryPack(candidate);
    if (!validation.ok) {
      return jsonResponse(
        { ok: false, error: 'Dữ liệu gói demo không hợp lệ.', errors: validation.errors },
        400,
        corsHeaders
      );
    }

    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse(
        { ok: false, error: 'Cloudflare D1 unavailable.' },
        503,
        corsHeaders
      );
    }

    const { pack, updatedAt } = await upsertDemoPackD1({
      db,
      kv,
      pack: validation.pack,
    });
    await invalidateEdgeSsrCache(env, {
      home: true,
      demoSlugs: [rawSlug],
      llmsTxt: true,
    });
    return jsonResponse({ ok: true, pack, updatedAt }, 200, {
      ...corsHeaders,
      'Cache-Control': 'no-store',
    });
  }

  // ROUTE 78: DELETE /api/admin/demo-packs/:slug — Verified Admin delete + KV purge
  if (demoPackAdminMatch && method === 'DELETE') {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse(
        { ok: false, error: adminAuth.error || 'Admin access required.' },
        403,
        corsHeaders
      );
    }
    const rawSlug = decodeURIComponent(demoPackAdminMatch[1]).trim().toLowerCase();
    if (!isValidDemoSlug(rawSlug)) {
      return jsonResponse({ ok: false, error: 'Invalid slug.' }, 400, corsHeaders);
    }
    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: false, error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);
    }
    const { deleted } = await deleteDemoPackD1({ db, kv, slug: rawSlug });
    await invalidateEdgeSsrCache(env, {
      home: true,
      demoSlugs: [rawSlug],
      llmsTxt: true,
    });
    return jsonResponse({ ok: true, deleted, slug: rawSlug }, 200, {
      ...corsHeaders,
      'Cache-Control': 'no-store',
    });
  }

  // ROUTE 79: POST /api/demo-sketch — Create instant personalized draft sketch (IP rate-limited, zero PII)
  if (pathname === '/api/demo-sketch' && method === 'POST') {
    const sketchRl = checkSlidingWindowRateLimit(`demo_sketch_create:${clientIp}`, 15);
    if (!sketchRl.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'Bạn tạo bản phác thảo quá nhanh. Vui lòng thử lại sau ít phút.',
          retryAfterSeconds: sketchRl.retryAfterSeconds,
        },
        429,
        { ...corsHeaders, 'Retry-After': String(sketchRl.retryAfterSeconds) }
      );
    }

    const body = await safeReadJson<unknown>(request);
    const validated = validateCreateSketchPayload(body);
    if (!validated.ok) {
      return jsonResponse({ ok: false, error: validated.error }, 400, corsHeaders);
    }

    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: false, error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);
    }

    try {
      const sketch = await createDemoSketchD1(db, {
        requestCode: validated.requestCode,
        slug: validated.slug,
        themeId: validated.themeId,
        overrides: validated.overrides,
      });
      return jsonResponse(
        {
          ok: true,
          token: sketch.token,
          url: `/phac-thao/${sketch.token}`,
          sketch,
        },
        201,
        {
          ...corsHeaders,
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow',
        }
      );
    } catch (err) {
      console.error('[demo-sketch] create error:', err);
      return jsonResponse({ ok: false, error: 'Không thể lưu bản phác thảo.' }, 500, corsHeaders);
    }
  }

  // ROUTE 80: GET /api/demo-sketch/:token — Fetch personalized sketch + pack (optional atomic view increment)
  const demoSketchTokenMatch = pathname.match(/^\/api\/demo-sketch\/([A-Za-z0-9_-]{16,80})$/);
  if (demoSketchTokenMatch && method === 'GET') {
    const rawToken = decodeURIComponent(demoSketchTokenMatch[1]).trim();
    if (!isValidSketchToken(rawToken)) {
      return jsonResponse({ ok: false, error: 'Invalid sketch token.' }, 400, {
        ...corsHeaders,
        'X-Robots-Tag': 'noindex, nofollow',
      });
    }

    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: false, error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);
    }

    const countView = url.searchParams.get('countView') === '1';
    const sketch = await getDemoSketchByTokenD1(db, rawToken, countView);
    if (!sketch) {
      return jsonResponse({ ok: false, error: 'Không tìm thấy bản phác thảo.' }, 404, {
        ...corsHeaders,
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      });
    }

    const { pack } = await getDemoPackEdge({
      db,
      slug: sketch.slug,
      includeDrafts: false,
    });

    return jsonResponse(
      {
        ok: true,
        sketch,
        pack: pack || null,
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      }
    );
  }

  // ROUTE 81: PATCH /api/demo-sketch/:token — Strictly allows updating ONLY themeId (rate-limited)
  if (demoSketchTokenMatch && method === 'PATCH') {
    const patchRl = checkSlidingWindowRateLimit(`demo_sketch_patch:${clientIp}`, 30);
    if (!patchRl.allowed) {
      return jsonResponse(
        { ok: false, error: 'Too many theme updates.', retryAfterSeconds: patchRl.retryAfterSeconds },
        429,
        { ...corsHeaders, 'Retry-After': String(patchRl.retryAfterSeconds) }
      );
    }

    const rawToken = decodeURIComponent(demoSketchTokenMatch[1]).trim();
    if (!isValidSketchToken(rawToken)) {
      return jsonResponse({ ok: false, error: 'Invalid sketch token.' }, 400, corsHeaders);
    }

    const body = await safeReadJson<Record<string, unknown>>(request);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return jsonResponse({ ok: false, error: 'Invalid JSON payload.' }, 400, corsHeaders);
    }

    const keys = Object.keys(body);
    if (keys.length !== 1 || keys[0] !== 'themeId' || !isDemoThemeId(body.themeId)) {
      return jsonResponse(
        { ok: false, error: 'Chỉ được phép cập nhật trường themeId hợp lệ.' },
        400,
        corsHeaders
      );
    }

    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: false, error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);
    }

    const updated = await updateDemoSketchThemeD1(db, rawToken, body.themeId);
    if (!updated) {
      return jsonResponse({ ok: false, error: 'Không tìm thấy bản phác thảo.' }, 404, corsHeaders);
    }

    return jsonResponse({ ok: true, sketch: updated }, 200, {
      ...corsHeaders,
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    });
  }

  // ROUTE 82: GET /api/admin/demo-sketches — Verified Admin list of sketch links & view counts
  if (pathname === '/api/admin/demo-sketches' && method === 'GET') {
    const kv = resolveCoreKv(env);
    const adminAuth = await verifyFirebaseAdminBearer(
      request.headers.get('authorization'),
      projectId,
      kv
    );
    if (!adminAuth.ok) {
      return jsonResponse(
        { ok: false, error: adminAuth.error || 'Admin access required.' },
        403,
        corsHeaders
      );
    }

    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: true, items: [] }, 200, {
        ...corsHeaders,
        'Cache-Control': 'no-store',
      });
    }

    const items = await listDemoSketchesAdminD1(db, 300);
    return jsonResponse({ ok: true, items }, 200, {
      ...corsHeaders,
      'Cache-Control': 'no-store',
    });
  }

  // ROUTE 83: POST /api/xray/analyze — Pure-code SSRF-safe Website X-Ray Analyzer (5/min/IP)
  if (pathname === '/api/xray/analyze' && method === 'POST') {
    const xrayRl = checkSlidingWindowRateLimit(`xray:${clientIp}`, 5);
    if (!xrayRl.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'Bạn đã quét quá 5 website trong 1 phút. Vui lòng thử lại sau ít giây.',
        },
        429,
        {
          ...corsHeaders,
          'Retry-After': String(Math.max(5, xrayRl.retryAfterSeconds)),
          'Cache-Control': 'no-store',
        }
      );
    }

    const body = await safeReadJson<{ url?: string }>(request);
    if (!body?.url || typeof body.url !== 'string') {
      return jsonResponse(
        { ok: false, error: 'Vui lòng nhập đường dẫn website cần kiểm tra.' },
        400,
        { ...corsHeaders, 'Cache-Control': 'no-store' }
      );
    }

    const analysis = await analyzeWebsiteXray(body.url);
    if (!analysis.ok) {
      return jsonResponse(
        { ok: false, error: analysis.error },
        analysis.status,
        { ...corsHeaders, 'Cache-Control': 'no-store' }
      );
    }

    const { report } = analysis;
    const kv = resolveCoreKv(env);
    const kvKey = buildXrayReportKvKey(report.id);
    if (kv) {
      try {
        await kv.put(kvKey, JSON.stringify(report), { expirationTtl: XRAY_KV_TTL_SECONDS });
      } catch {
        // Non-fatal: fallback memory map still holds report for current isolate
      }
    }
    storeLocalXrayReport(report);

    const origin = (env.APP_URL || url.origin).replace(/\/+$/, '');
    return jsonResponse(
      {
        ok: true,
        id: report.id,
        shareUrl: `${origin}/audit/${report.id}`,
        report,
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      }
    );
  }

  // ROUTE 84: GET /api/xray/report/:id — Retrieve cached Website X-Ray report from KV
  const xrayReportMatch = pathname.match(/^\/api\/xray\/report\/([a-zA-Z0-9_-]{4,32})\/?$/);
  if (xrayReportMatch && method === 'GET') {
    const auditId = xrayReportMatch[1].toLowerCase();
    if (!XRAY_AUDIT_ID_REGEX.test(auditId)) {
      return jsonResponse(
        { ok: false, error: 'Mã báo cáo X-Quang không hợp lệ.' },
        400,
        { ...corsHeaders, 'Cache-Control': 'no-store' }
      );
    }

    const report = await loadXrayReportFromEdge(auditId, env);
    if (!report) {
      return jsonResponse(
        { ok: false, error: 'Báo cáo X-Quang không tồn tại hoặc đã hết hạn lưu trữ (14 ngày).' },
        404,
        { ...corsHeaders, 'Cache-Control': 'no-store' }
      );
    }

    return jsonResponse(
      { ok: true, report },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'private, max-age=300',
        'X-Robots-Tag': 'noindex, nofollow',
      }
    );
  }

  return jsonResponse({ error: 'API route not found.' }, 404, corsHeaders);
}

const LOCAL_XRAY_REPORT_CACHE = new Map<string, WebsiteXrayReport>();

function storeLocalXrayReport(report: WebsiteXrayReport): void {
  if (LOCAL_XRAY_REPORT_CACHE.size >= 100) {
    const oldestKey = LOCAL_XRAY_REPORT_CACHE.keys().next().value;
    if (oldestKey) LOCAL_XRAY_REPORT_CACHE.delete(oldestKey);
  }
  LOCAL_XRAY_REPORT_CACHE.set(report.id, report);
}

async function loadXrayReportFromEdge(
  auditId: string,
  env: EdgeEnv
): Promise<WebsiteXrayReport | null> {
  if (!XRAY_AUDIT_ID_REGEX.test(auditId)) return null;
  const kv = resolveCoreKv(env);
  if (kv) {
    try {
      const raw = await kv.get(buildXrayReportKvKey(auditId));
      if (raw) {
        const parsed = JSON.parse(raw) as WebsiteXrayReport;
        if (parsed && parsed.id === auditId && typeof parsed.overallScore === 'number') {
          return parsed;
        }
      }
    } catch {
      // Ignore malformed KV entry
    }
  }
  return LOCAL_XRAY_REPORT_CACHE.get(auditId) || null;
}

export interface ResolvedAuditEdgeMeta {
  title: string;
  description: string;
  ogUrl: string;
  ogImage: string;
  ogImageAlt: string;
}

/**
 * Resolve dynamic OpenGraph preview metadata for /audit/:id links shared on Zalo/Facebook
 * while keeping X-Robots-Tag: noindex, nofollow for search crawlers.
 */
export async function resolveAuditFirstByteMeta(
  auditId: string,
  origin: string,
  env: EdgeEnv,
  lang: Language = 'vi'
): Promise<ResolvedAuditEdgeMeta> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanId = auditId.toLowerCase();
  const report = await loadXrayReportFromEdge(cleanId, env);
  const ogImage = `${cleanOrigin}/og-cover.jpg`;
  const ogUrl = `${cleanOrigin}/audit/${encodeURIComponent(cleanId)}`;

  if (!report) {
    const title =
      lang === 'en'
        ? 'Website X-Ray Audit Report | DemoWeb0đ'
        : 'Báo cáo X-Quang Website | DemoWeb0đ';
    const description =
      lang === 'en'
        ? 'Live 5-pillar speed, mobile, image, SEO & security audit with an instant upgrade demo.'
        : 'Kết quả kiểm tra 5 trụ cột tốc độ, mobile, ảnh, SEO & bảo mật kèm bản demo nâng cấp tức thì.';
    return { title, description, ogUrl, ogImage, ogImageAlt: title };
  }

  const title =
    lang === 'en'
      ? `Website X-Ray Report — ${report.domain} (${report.overallScore}/100) | DemoWeb0đ`
      : `Báo cáo X-Quang Website — ${report.domain} (${report.overallScore}/100) | DemoWeb0đ`;
  const description =
    lang === 'en'
      ? `${report.domain} scored ${report.overallScore}/100 (TTFB ${report.metrics.ttfbMs}ms). View all 5 pillars and preview an instant upgraded demo.`
      : `${report.domain} đạt ${report.overallScore}/100 điểm (phản hồi máy chủ ${report.metrics.ttfbMs}ms). Xem chi tiết 5 trụ cột và bản demo nâng cấp tức thì.`;

  return {
    title,
    description,
    ogUrl,
    ogImage,
    ogImageAlt: title,
  };
}

/**
 * Scheduled Cloudflare Cron Handler
 * 1) Sweeps matured client feedback refinement batches and triggers one-time Admin webhooks.
 * 2) Runs Autonomous Idle Tech Radar (0-token RSS + spare-token AI synthesis when enabled).
 * 3) Phase 3.3: Scans CRM projects due for follow-up care (next_care_date <= today) and drafts personalized Zalo/Email notes.
 */
export async function handleScheduledCron(env: EdgeEnv): Promise<void> {
  const { db } = resolveCoreD1(env);
  if (!db) return;

  try {
    const sweep = await sweepMaturedRefinementBatchesD1(db);
    const settings = await getRefinementSettingsD1(db);
    const targetHook = settings.webhookUrl || env.WEBHOOK_URL || '';
    if (targetHook && sweep.pendingWebhookNotification.length > 0) {
      for (const batch of sweep.pendingWebhookNotification) {
        const proj = await getRefinementProjectD1(db, batch.projectKey);
        if (!proj) continue;
        const hookRes = await dispatchRefinementWebhook({
          webhookUrl: targetHook,
          project: proj,
          batch,
          appBaseUrl: env.APP_URL || 'https://ytuongkh.duyvo.win',
          event: 'batch_ready',
        });
        if (hookRes.ok) {
          await markBatchWebhookNotifiedD1(db, batch.id);
        }
      }
    }
  } catch {
    // Keep scheduled cron resilient
  }

  try {
    const radarSettings = await getTechRadarSettingsD1(db);
    if (radarSettings.autoScanEnabled) {
      await runTechRadarScan({
        db,
        geminiApiKey: env.GEMINI_API_KEY,
      });
    }
  } catch {
    // Keep scheduled tech radar resilient
  }

  // Phase 3.3: Automated CRM Proactive Care Digest for projects where next_care_date <= today
  try {
    const dueProjects = await listCareDueCrmProjectsD1(db, 6);
    if (dueProjects.length > 0) {
      const digestLines: string[] = [];
      for (const proj of dueProjects) {
        const careRes = await executeEdgeAgent(
          {
            taskId: 'crm_care_draft',
            lang: 'vi',
            prompt: `Soạn tin nhắn chăm sóc khách hàng ${proj.clientName} (${proj.brandName}, mã ${proj.projectCode}) đang ở giai đoạn ${proj.stage}. Việc cần trao đổi: ${proj.nextAction || 'Hỏi thăm trải nghiệm website và hỗ trợ tối ưu'}.`,
            context: {
              projectCode: proj.projectCode,
              clientName: proj.clientName,
              brandName: proj.brandName,
              stage: proj.stage,
              nextAction: proj.nextAction,
              liveUrl: proj.liveUrl || proj.demoUrl,
            },
          },
          {
            apiKey: env.GEMINI_API_KEY,
            db,
            kv: resolveCoreKv(env) || undefined,
            r2: env.R2,
            callerRole: 'admin',
            callerId: 'cron:crm-care',
          }
        );
        const out = (careRes.data || {}) as unknown as Record<string, unknown>;
        const draftMsg = String(out.messageVi || out.subject || proj.nextAction || '').slice(0, 320);
        digestLines.push(`• ${proj.brandName} (${proj.projectCode}) [${proj.stage}]: ${draftMsg}`);
      }

      if (env.RESEND_API_KEY && digestLines.length > 0) {
        await dispatchEmailNotification({
          to: 'duyvothucduong@gmail.com',
          subject: `[CRM Auto-Care] ${dueProjects.length} dự án đến lịch chăm sóc hôm nay`,
          textBody: `Danh sách dự án đến lịch chăm sóc:\n\n${digestLines.join('\n')}`,
          htmlBody: `<div style="font-family:sans-serif;padding:16px;color:#0B192C;"><h3>Dự án đến lịch chăm sóc (${dueProjects.length})</h3><ul>${digestLines
            .map((l) => `<li>${l.replace(/</g, '&lt;')}</li>`)
            .join('')}</ul></div>`,
          provider: 'resend',
          resendApiKey: env.RESEND_API_KEY,
        });
      }
    }
  } catch {
    // Keep scheduled CRM care resilient
  }

  // Task 4 (Step 1 Upgrade): Deterministic Drip Publishing Cron — Auto-publish due scheduled CMS posts & refresh KV/Sitemap
  try {
    const drip = await publishDueScheduledPostsD1(db, new Date().toISOString());
    if (drip.publishedCount > 0) {
      await invalidateCoreCaches(db, env, {
        home: true,
        articleSlugs: drip.publishedSlugs,
        llmsTxt: true,
      });
    }
  } catch {
    // Keep scheduled drip publishing isolated and resilient
  }
}

function scheduleKvPut(
  kv: EdgeEnv['CORE_CACHE_KV'] | null | undefined,
  key: string,
  payload: unknown,
  ctx?: EdgeExecutionContextLike
): void {
  if (!kv) return;
  const task = kv
    .put(key, JSON.stringify(payload), { expirationTtl: EDGE_SSR_KV_TTL_SECONDS })
    .catch(() => undefined);
  if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(task);
  }
}

/**
 * First-Byte Edge SSR Resolver for `/` (Homepage) with 15-minute KV Cache.
 */
export async function resolveHomeFirstByteSsr(
  origin: string,
  env: EdgeEnv,
  lang: 'vi' | 'en' = 'vi',
  ctx?: EdgeExecutionContextLike
): Promise<{
  ssrBodyHtml: string;
  cacheStatus: EdgeSsrCacheStatus;
}> {
  const kv = resolveCoreKv(env);
  const cacheKey = buildHomeSsrCacheKey(lang);

  if (kv) {
    try {
      const cachedRaw = await kv.get(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as { ssrBodyHtml?: unknown };
        if (typeof parsed?.ssrBodyHtml === 'string' && parsed.ssrBodyHtml.length > 0) {
          return { ssrBodyHtml: parsed.ssrBodyHtml, cacheStatus: 'kv-hit' };
        }
      }
    } catch {
      // Ignore malformed KV entry and rebuild cleanly
    }
  }

  try {
    const { db } = resolveCoreD1(env);
    const [{ items: demoPacks }, rawPosts] = await Promise.all([
      listDemoPacksEdge({ db, kv, includeDrafts: false }),
      db ? listCoreCmsPostsD1(db, true).catch(() => []) : Promise.resolve([]),
    ]);

    const latestPosts: HomeSsrPostSummary[] = rawPosts
      .filter((p) => p.status === 'published' && p.slug && p.title)
      .slice(0, 12)
      .map((p) => ({
        slug: p.slug,
        title: p.title,
        excerpt: p.excerpt,
        category: p.category,
        publishedAt: p.publishedAt,
        updatedAt: p.updatedAt,
      }));

    const ssrBodyHtml = renderHomeSsrHtml(origin, lang, demoPacks, latestPosts);
    scheduleKvPut(kv, cacheKey, { ssrBodyHtml }, ctx);

    return {
      ssrBodyHtml,
      cacheStatus: db ? 'd1-fresh' : 'fallback',
    };
  } catch {
    return {
      ssrBodyHtml: renderHomeSsrHtml(origin, lang, [], []),
      cacheStatus: 'fallback',
    };
  }
}

export interface ResolvedArticleEdgePayload {
  title: string;
  description: string;
  canonicalUrl: string;
  ogImage: string;
  ogImageAlt: string;
  jsonLdGraph: Record<string, unknown>;
  ssrBodyHtml: string;
  preloadImageUrl: string | null;
  cacheStatus: EdgeSsrCacheStatus;
}

/**
 * First-Byte Edge SEO + Semantic SSR Resolver for `/bai-viet/:slug` (100% Pure Deterministic Code)
 * Backed by CORE_CACHE_KV (15 min TTL) with background ctx.waitUntil writes.
 */
export async function resolveArticleFirstByteSeo(
  slug: string,
  origin: string,
  env: EdgeEnv,
  lang: 'vi' | 'en' = 'vi',
  ctx?: EdgeExecutionContextLike
): Promise<ResolvedArticleEdgePayload | null> {
  const kv = resolveCoreKv(env);
  const cacheKey = buildArticleSsrCacheKey(slug, lang);

  if (kv) {
    try {
      const cachedRaw = await kv.get(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as Partial<ResolvedArticleEdgePayload>;
        if (
          typeof parsed?.title === 'string' &&
          typeof parsed?.canonicalUrl === 'string' &&
          typeof parsed?.ssrBodyHtml === 'string' &&
          parsed.ssrBodyHtml.length > 0
        ) {
          return {
            title: parsed.title,
            description: String(parsed.description || ''),
            canonicalUrl: parsed.canonicalUrl,
            ogImage: String(parsed.ogImage || `${origin.replace(/\/+$/, '')}/og-preview.jpg`),
            ogImageAlt: String(parsed.ogImageAlt || parsed.title),
            jsonLdGraph:
              parsed.jsonLdGraph && typeof parsed.jsonLdGraph === 'object'
                ? parsed.jsonLdGraph
                : {},
            ssrBodyHtml: parsed.ssrBodyHtml,
            preloadImageUrl: sanitizePreloadImageUrl(parsed.preloadImageUrl),
            cacheStatus: 'kv-hit',
          };
        }
      }
    } catch {
      // Ignore malformed KV entry and fall through to D1
    }
  }

  try {
    const { db } = resolveCoreD1(env);
    if (!db) return null;
    const post = await getCoreCmsPostBySlugD1(db, slug, false);
    if (!post) return null;

    const [resolverCtx, allPublished] = await Promise.all([
      buildResolverContextFromD1(db, env, lang, false),
      listCoreCmsPostsD1(db, true).catch(() => []),
    ]);

    const resolved = resolveCmsPostDynamic(post, resolverCtx);
    const uploadedCover =
      (post.coverMediaKey ? resolverCtx.mediaByKey[post.coverMediaKey] : null) ||
      resolverCtx.mediaList.find((m) => m.postSlug === post.slug && m.role === 'cover') ||
      null;
    const coverBlueprint =
      !uploadedCover && post.coverMediaKey
        ? lookupCms210MediaBlueprint(post.coverMediaKey)
        : null;

    const cleanOrigin = origin.replace(/\/+$/, '');
    const canonicalUrl = `${cleanOrigin}/bai-viet/${encodeURIComponent(post.slug)}`;
    const coverRelativeUrl = uploadedCover
      ? buildR2ImageUrl(uploadedCover.r2Key, undefined, uploadedCover.versionTs)
      : coverBlueprint
        ? buildR2ImageUrl(coverBlueprint.r2Key)
        : null;
    const ogImage = coverRelativeUrl
      ? `${cleanOrigin}${coverRelativeUrl}`
      : `${cleanOrigin}/og-preview.jpg`;
    const ogImageAlt = uploadedCover?.altText || coverBlueprint?.altText || resolved.resolvedTitle;
    const preloadImageUrl = sanitizePreloadImageUrl(coverRelativeUrl || ogImage);

    // Pick 3-4 related published posts (explicit relatedSlugs first, then same category/cluster)
    const explicitSlugs = new Set(post.relatedSlugs || []);
    const candidates = allPublished.filter((p) => p.status === 'published' && p.slug !== post.slug);
    const sortedRelated = [
      ...candidates.filter((p) => explicitSlugs.has(p.slug)),
      ...candidates.filter(
        (p) =>
          !explicitSlugs.has(p.slug) &&
          ((post.category && p.category === post.category) ||
            (post.topicCluster && p.topicCluster === post.topicCluster))
      ),
      ...candidates.filter(
        (p) =>
          !explicitSlugs.has(p.slug) &&
          p.category !== post.category &&
          p.topicCluster !== post.topicCluster
      ),
    ];
    const relatedPosts: HomeSsrPostSummary[] = sortedRelated.slice(0, 4).map((p) => ({
      slug: p.slug,
      title: p.title,
      excerpt: p.excerpt,
      category: p.category,
      publishedAt: p.publishedAt,
      updatedAt: p.updatedAt,
    }));

    const ssrBodyHtml = renderArticleSsrHtml(
      cleanOrigin,
      lang,
      {
        slug: post.slug,
        title: resolved.resolvedTitle,
        excerpt: resolved.resolvedExcerpt,
        content: resolved.resolvedContent,
        category: post.category,
        authorName: post.authorName || 'Duy Võ Studio',
        publishedAt: post.publishedAt || post.createdAt,
        updatedAt: post.updatedAt,
        coverImageUrl: coverRelativeUrl || ogImage,
        coverImageAlt: ogImageAlt,
        faqItems: resolved.resolvedFaq,
      },
      relatedPosts
    );

    const graphNodes: Record<string, unknown>[] = [
      {
        '@type': 'Article',
        headline: resolved.resolvedTitle,
        description: resolved.resolvedExcerpt,
        image: [ogImage],
        datePublished: post.publishedAt || post.createdAt,
        dateModified: post.updatedAt,
        author: {
          '@type': 'Person',
          name: post.authorName || 'Duy Võ Studio',
        },
        publisher: {
          '@type': 'Organization',
          name: resolverCtx.variables.brand_name?.valueVi || 'DemoWeb0đ',
          url: cleanOrigin,
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
      },
    ];

    if (resolved.resolvedFaq.length > 0) {
      graphNodes.push({
        '@type': 'FAQPage',
        mainEntity: resolved.resolvedFaq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.a,
          },
        })),
      });
    }

    const result: ResolvedArticleEdgePayload = {
      title: `${resolved.resolvedTitle} | ${resolverCtx.variables.brand_name?.valueVi || 'DemoWeb0đ'}`,
      description: resolved.resolvedExcerpt.slice(0, 165),
      canonicalUrl,
      ogImage,
      ogImageAlt,
      jsonLdGraph: {
        '@context': 'https://schema.org',
        '@graph': graphNodes,
      },
      ssrBodyHtml,
      preloadImageUrl,
      cacheStatus: 'd1-fresh',
    };

    scheduleKvPut(kv, cacheKey, result, ctx);
    return result;
  } catch {
    return null;
  }
}

export interface ResolvedDemoPackEdgePayload {
  title: string;
  description: string;
  canonicalUrl: string;
  ogImage: string;
  ogImageAlt: string;
  ssrBodyHtml: string;
  preloadImageUrl: string | null;
  cacheStatus: EdgeSsrCacheStatus;
}

/**
 * First-Byte Edge SEO + Semantic SSR Resolver for `/mau/:slug` (Data-driven Demo Engine)
 * Backed by CORE_CACHE_KV (15 min TTL) with background ctx.waitUntil writes.
 */
export async function resolveDemoPackFirstByteSeo(
  slug: string,
  origin: string,
  env: EdgeEnv,
  lang: 'vi' | 'en' = 'vi',
  ctx?: EdgeExecutionContextLike
): Promise<ResolvedDemoPackEdgePayload | null> {
  const kv = resolveCoreKv(env);
  const cacheKey = buildDemoSsrCacheKey(slug, lang);

  if (kv) {
    try {
      const cachedRaw = await kv.get(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as Partial<ResolvedDemoPackEdgePayload>;
        if (
          typeof parsed?.title === 'string' &&
          typeof parsed?.canonicalUrl === 'string' &&
          typeof parsed?.ssrBodyHtml === 'string' &&
          parsed.ssrBodyHtml.length > 0
        ) {
          return {
            title: parsed.title,
            description: String(parsed.description || ''),
            canonicalUrl: parsed.canonicalUrl,
            ogImage: String(parsed.ogImage || `${origin.replace(/\/+$/, '')}/og-preview.jpg`),
            ogImageAlt: String(parsed.ogImageAlt || parsed.title),
            ssrBodyHtml: parsed.ssrBodyHtml,
            preloadImageUrl: sanitizePreloadImageUrl(parsed.preloadImageUrl),
            cacheStatus: 'kv-hit',
          };
        }
      }
    } catch {
      // Ignore malformed KV entry and rebuild cleanly
    }
  }

  try {
    const { db } = resolveCoreD1(env);
    const [{ pack }, { items: allPacks }] = await Promise.all([
      getDemoPackEdge({ db, slug, includeDrafts: false }),
      listDemoPacksEdge({ db, kv, includeDrafts: false }),
    ]);
    if (!pack) return null;

    const cleanOrigin = origin.replace(/\/+$/, '');
    const title = pickLocalizedText(pack.seo.title, lang) || `${pack.brandName} — Mẫu minh họa`;
    const description =
      pickLocalizedText(pack.seo.description, lang) || pickLocalizedText(pack.tagline, lang);
    const canonicalUrl = `${cleanOrigin}/mau/${encodeURIComponent(pack.slug)}`;
    const rawOg = pack.seo.ogImage || '/og-preview.jpg';
    const ogImage = rawOg.startsWith('https://')
      ? rawOg
      : `${cleanOrigin}${rawOg.startsWith('/') ? rawOg : `/${rawOg}`}`;

    const heroBlock = pack.blocks.find((b) => b.type === 'hero');
    const heroImg =
      heroBlock && heroBlock.type === 'hero' && heroBlock.data.imageUrl
        ? heroBlock.data.imageUrl
        : pack.seo.ogImage || null;
    const preloadImageUrl = sanitizePreloadImageUrl(heroImg);
    const ssrBodyHtml = renderDemoPackSsrHtml(cleanOrigin, lang, pack, allPacks);

    const result: ResolvedDemoPackEdgePayload = {
      title,
      description,
      canonicalUrl,
      ogImage,
      ogImageAlt: title,
      ssrBodyHtml,
      preloadImageUrl,
      cacheStatus: 'd1-fresh',
    };

    scheduleKvPut(kv, cacheKey, result, ctx);
    return result;
  } catch {
    return null;
  }
}

/**
 * Dynamic Edge /robots.txt generator backed by Cloudflare KV SEO config
 */
export async function serveDynamicRobotsTxt(request: Request, env: EdgeEnv): Promise<Response> {
  const kvBinding = env.CORE_CACHE_KV || env.KV;
  const { config } = await loadSeoConfigAtEdge(kvBinding);
  const origin = config.canonicalOrigin || env.APP_URL || new URL(request.url).origin;
  const body = buildRobotsTxt(config, origin);
  const headers: Record<string, string> = {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'public, max-age=300, stale-while-revalidate=900',
    'X-Content-Type-Options': 'nosniff',
  };
  if (request.method.toUpperCase() === 'HEAD') {
    return new Response(null, { status: 200, headers });
  }
  return new Response(body, { status: 200, headers });
}

/**
 * Dynamic Edge /sitemap.xml generator backed by Cloudflare KV SEO config + D1 published CMS posts
 */
export async function serveDynamicSitemapXml(request: Request, env: EdgeEnv): Promise<Response> {
  const kvBinding = env.CORE_CACHE_KV || env.KV;
  const { config } = await loadSeoConfigAtEdge(kvBinding);
  const origin = config.canonicalOrigin || env.APP_URL || new URL(request.url).origin;

  let cmsPosts: SitemapCmsPost[] = [];
  if (config.includeCoreCmsInSitemap) {
    try {
      const { db } = resolveCoreD1(env);
      if (db) {
        const posts = await listCoreCmsPostsD1(db, true);
        cmsPosts = posts
          .filter((p) => p.status === 'published' && p.slug)
          .map((p) => ({ slug: p.slug, updatedAt: p.updatedAt }));
      }
    } catch {
      // Non-fatal: sitemap still renders all static & demo URLs if D1 is not bound
    }
  }

  const xml = buildSitemapXml(config, origin, { cmsPosts });
  const headers: Record<string, string> = {
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': 'public, max-age=300, stale-while-revalidate=900',
    'X-Content-Type-Options': 'nosniff',
  };
  if (request.method.toUpperCase() === 'HEAD') {
    return new Response(null, { status: 200, headers });
  }
  return new Response(xml, { status: 200, headers });
}

const LLMS_TXT_KV_KEY = 'site:llms_txt:v1';
const LLMS_TXT_TTL_SEC = 900;

function sanitizeLlmsSingleLine(raw: string | undefined, maxLen = 180): string {
  if (!raw) return '';
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trim()}…`;
}

/**
 * Dynamic Edge /llms.txt generator (GEO / AEO) backed by Cloudflare KV cache (900s),
 * 12 Demo Industry Packs, and up to 25 published CMS posts from Cloudflare D1.
 * Gracefully degrades to static service intro + 12 Demo Packs if D1 is unbound/unavailable.
 */
export async function serveDynamicLlmsTxt(request: Request, env: EdgeEnv): Promise<Response> {
  const kvBinding = env.CORE_CACHE_KV || env.KV;
  const baseHeaders: Record<string, string> = {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': `public, max-age=${LLMS_TXT_TTL_SEC}, stale-while-revalidate=3600`,
    'X-Content-Type-Options': 'nosniff',
  };

  if (request.method.toUpperCase() === 'HEAD') {
    return new Response(null, { status: 200, headers: baseHeaders });
  }

  // 1. Try KV cache first (fast edge hit)
  if (kvBinding) {
    try {
      const cached = await kvBinding.get(LLMS_TXT_KV_KEY);
      if (cached && cached.trim().length > 40) {
        return new Response(cached, {
          status: 200,
          headers: { ...baseHeaders, 'X-LLMs-Cache': 'HIT' },
        });
      }
    } catch {
      // Ignore KV read error and regenerate dynamically
    }
  }

  const { config } = await loadSeoConfigAtEdge(kvBinding);
  const origin = (config.canonicalOrigin || env.APP_URL || new URL(request.url).origin).replace(
    /\/+$/,
    ''
  );
  const { db } = resolveCoreD1(env);

  // 2. Load published Demo Industry Packs (12 seed packs + D1 overrides; never fails)
  let demoPackLines: string[] = [];
  try {
    const { items } = await listDemoPacksEdge({
      db,
      kv: kvBinding,
      includeDrafts: false,
    });
    demoPackLines = items.map((pack) => {
      const industryVi = sanitizeLlmsSingleLine(pack.industry.vi, 80);
      const brand = sanitizeLlmsSingleLine(pack.brandName, 60);
      const taglineVi = sanitizeLlmsSingleLine(pack.tagline.vi, 160);
      return `- [${industryVi} — ${brand}](${origin}/mau/${encodeURIComponent(pack.slug)}): ${taglineVi}`;
    });
  } catch {
    demoPackLines = [];
  }

  // 3. Load up to 25 published CMS posts from D1 (safe fallback when D1 is unbound)
  let articleLines: string[] = [];
  if (db) {
    try {
      const posts = await listCoreCmsPostsD1(db, true);
      const published = posts
        .filter((p) => p.status === 'published' && p.slug && p.title)
        .slice(0, 25);
      articleLines = published.map((post) => {
        const title = sanitizeLlmsSingleLine(post.title, 140);
        const summary = sanitizeLlmsSingleLine(post.excerpt || '', 180);
        const url = `${origin}/bai-viet/${encodeURIComponent(post.slug)}`;
        return summary ? `- [${title}](${url}): ${summary}` : `- [${title}](${url})`;
      });
    } catch {
      articleLines = [];
    }
  }

  const sections: string[] = [
    `# DemoWeb0đ (${origin.replace(/^https?:\/\//, '')})`,
    '',
    '> Dịch vụ thiết kế Website & Webapp theo yêu cầu cho doanh nghiệp, cửa hàng, phòng khám và trung tâm đào tạo tại Việt Nam. Cam kết dựng bản Demo chạy thật 0đ trong 24–48 giờ trước khi đặt cọc, vận hành tốc độ cao trên hạ tầng Cloudflare Edge (Workers, D1, KV, R2).',
    '',
    '## Liên kết chính',
    `- [Trang chủ & Gửi ý tưởng nhận Demo 0đ](${origin}/): Gửi nhu cầu trong 30 giây hoặc phiếu chi tiết 3 bước để nhận bản phác thảo tức thì và Demo hoàn chỉnh sau 24–48h.`,
    `- [Không gian trải nghiệm Core CMS & Bán hàng](${origin}/core): Trải nghiệm trực tiếp hệ thống CMS, bán hàng và quản lý đơn hàng chạy trên Cloudflare Edge.`,
    `- [Kho bài viết kiến thức & hướng dẫn](${origin}/bai-viet): Tổng hợp bài viết chuyên sâu về thiết kế web, SEO First-Byte, bảo mật và vận hành hệ thống số.`,
    `- [Sitemap XML](${origin}/sitemap.xml): Bản đồ toàn bộ các trang công khai và bài viết đã xuất bản.`,
  ];

  if (demoPackLines.length > 0) {
    sections.push(
      '',
      `## Mẫu Demo Tương tác Theo Ngành (${demoPackLines.length} ngành × 6 phong cách)`,
      ...demoPackLines
    );
  }

  if (articleLines.length > 0) {
    sections.push(
      '',
      `## Bài viết kiến thức mới nhất (${articleLines.length} bài viết nổi bật)`,
      ...articleLines
    );
  }

  const markdown = `${sections.join('\n')}\n`;

  if (kvBinding) {
    try {
      await kvBinding.put(LLMS_TXT_KV_KEY, markdown, { expirationTtl: LLMS_TXT_TTL_SEC });
    } catch {
      // Ignore KV write error
    }
  }

  return new Response(markdown, {
    status: 200,
    headers: { ...baseHeaders, 'X-LLMs-Cache': 'MISS' },
  });
}


