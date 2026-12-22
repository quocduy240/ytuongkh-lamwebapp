/**
 * Sub-Router 4: Sandbox Sessions, Core Platform D1/KV/CMS/Media/R2 Uploads, CF Bootstrap, Demo Packs & Demo Sketches
 */

import {
  type RouteDispatchContext,
  type EdgeCoreFeedCacheEntry,
  type EdgeSandboxSessionRecord,
  LOCAL_R2_FILE_CACHE,
  MAX_R2_UPLOAD_BYTES,
  SAFE_R2_FILE_KEY_REGEX,
  CORE_PORTFOLIO_SNAPSHOT_KV_KEY,
  CORE_FEED_KV_KEY,
  edgeMemCaches,
  detectValidatedImageMagicBytes,
  decodeBase64DataUrlToBytes,
  resolveCoreD1,
  resolveCoreKv,
  rebuildAndCachePublicFeedFromD1,
  loadGlobalVariablesCached,
  loadPortfolioSnapshotCached,
  invalidateEdgeSsrCache,
  invalidateCoreCaches,
  buildResolverContextFromD1,
  EDGE_SANDBOX_SESSIONS,
  upsertEdgeSandboxSession,
  jsonResponse,
  safeReadJson,
} from './routeContext.ts';
import { dispatchLeadAlert, scheduleLeadAlert } from '../leadAlertNotifier.ts';
import { incrementDealStakeholderViewsD1, getDealRoomByTokenD1 } from '../dealRoomDb.ts';
import {
  computeSnapshotDeviceHash,
  createDemoSnapshotD1,
  getDemoSnapshotWithTrackingD1,
  isValidSnapshotShortId,
  validateCreateSnapshotPayload,
} from '../demoSnapshotsDb.ts';
import { mapAuditReportToSketch } from '../auditToSketchMapper.ts';
import {
  buildXrayCompareKvKey,
  buildXrayReportKvKey,
  type WebsiteXrayComparisonReport,
  type WebsiteXrayReport,
} from '../websiteXrayEngine.ts';
import {
  normalizeFunnelSessionId,
  recordFunnelAttributionD1,
} from '../funnelAttributionDb.ts';
import {
  syncMediaManifestToD1,
} from '../adminCmsMediaSync.ts';
import {
  buildCmsMediaMapFromItems,
  type MediaManifestEntry,
} from '../../utils/resolveCmsMedia.ts';
import {
  fetchEdgeAuditCatalogDirect,
  syncEdgeAuditDirectFromUpstream,
} from '../../services/edgeAuditGmailBridge.ts';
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
} from '../../types/corePlatform.ts';
import {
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
  saveCorePluginsD1,
  updateCoreOrderStatusD1,
  upsertCmsMediaD1,
  upsertCoreCmsPostD1,
  upsertCoreProductD1,
  upsertGlobalVariablesD1,
  upsertMemberWorkspaceD1,
} from '../cloudflareDb.ts';
import {
  extractTokensAndBlocks,
  resolveCmsPostDynamic,
  toPortfolioSnapshotItems,
} from '../cmsTokenResolver.ts';
import {
  buildCanonicalCmsR2Key,
  computeSha256Hex,
  detectImageMagicBytes,
  MAX_CMS_MEDIA_BYTES,
  runCmsIntegrityAudit,
  SAFE_CMS_R2_KEY_REGEX,
} from '../cmsMediaEngine.ts';
import {
  buildAll60CmsArticles,
  CMS_TOPIC_CLUSTERS,
  lookupCms210MediaBlueprint,
  type CmsTopicClusterId,
} from '../../data/cms60ArticlesMatrix.ts';
import {
  renderCmsBlueprintSvg,
} from '../cmsMediaBlueprintSvg.ts';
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
} from '../siteDataDb.ts';
import {
  checkSlidingWindowRateLimit,
  extractClientIp,
  verifyFirebaseAdminBearer,
  verifyFirebaseUserBearer,
} from '../security.ts';
import {
  saveSeasonConfigAtEdge,
} from '../seasonEngine.ts';
import {
  saveSeoConfigAtEdge,
} from '../seoEngine.ts';
import {
  DEFAULT_COMPLETED_PROJECTS,
} from '../portfolioScraperEngine.ts';
import {
  deleteDemoPackD1,
  getDemoPackEdge,
  listDemoPacksEdge,
  upsertDemoPackD1,
} from '../demoPacksDb.ts';
import {
  createDemoSketchD1,
  getDemoSketchByTokenD1,
  isValidSketchToken,
  listDemoSketchesAdminD1,
  updateDemoSketchThemeD1,
  validateCreateSketchPayload,
} from '../demoSketchesDb.ts';
import {
  isDemoThemeId,
  isValidDemoSlug,
  validateIndustryPack,
} from '../../types/demoEngine.ts';
import type {
  PublicSeoConfig,
  SeasonalThemeConfig,
} from '../../types/ideaForm.ts';
import {
  CUSTOM_DEMO_ID_REGEX,
  loadCustomDemoFromEdge,
} from '../autoDemoPipeline.ts';

export async function handleCmsAndCoreRoutes(c: RouteDispatchContext): Promise<Response | null> {
  const { request, url, pathname, method, env, ctx, corsHeaders, clientIp, projectId } = c;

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
      projectId,
      resolveCoreKv(env)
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
    if (edgeMemCaches.coreFeed && edgeMemCaches.coreFeed.expiresAt > Date.now()) {
      return jsonResponse(
        { ...edgeMemCaches.coreFeed.entry, cacheStatus: 'HIT-MEM', dbMode: mode, kvBound },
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
      projectId,
      resolveCoreKv(env)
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

    edgeMemCaches.coreFeed = {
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
      ? await verifyFirebaseAdminBearer(authHeader, projectId, resolveCoreKv(env))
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
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId, resolveCoreKv(env));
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
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId, resolveCoreKv(env));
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
      ? await verifyFirebaseAdminBearer(authHeader, projectId, resolveCoreKv(env))
      : { ok: false as const, error: '' };
    const products = await listCoreProductsD1(db, adminCheck.ok);
    return jsonResponse({ ok: true, dbMode: mode, products }, 200, corsHeaders);
  }

  if (pathname === '/api/core/products' && (request.method === 'POST' || request.method === 'PUT')) {
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId, resolveCoreKv(env));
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
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId, resolveCoreKv(env));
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
    const auth = await verifyFirebaseUserBearer(request.headers.get('authorization'), projectId, resolveCoreKv(env));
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
      ? await verifyFirebaseUserBearer(authHeader, projectId, resolveCoreKv(env))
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
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId, resolveCoreKv(env));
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
    const auth = await verifyFirebaseUserBearer(request.headers.get('authorization'), projectId, resolveCoreKv(env));
    if (!auth.ok) return jsonResponse({ error: auth.error }, 401, corsHeaders);
    const { db, mode } = resolveCoreD1(env);
    if (!db) return jsonResponse({ error: 'Cloudflare D1 not bound.' }, 503, corsHeaders);
    const workspace = await getMemberWorkspaceD1(db, auth.user.uid);
    return jsonResponse({ ok: true, dbMode: mode, workspace }, 200, corsHeaders);
  }

  if (pathname === '/api/core/workspace' && (request.method === 'POST' || request.method === 'PUT')) {
    const auth = await verifyFirebaseUserBearer(request.headers.get('authorization'), projectId, resolveCoreKv(env));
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
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId, resolveCoreKv(env));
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
    const auth = await verifyFirebaseAdminBearer(request.headers.get('authorization'), projectId, resolveCoreKv(env));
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
    const rec = body.record as Record<string, unknown>;
    const existingIntentTier = typeof rec.intentTier === 'string' ? rec.intentTier : '';
    // Skip duplicate or P3/P4 alerts if prepare-submission already ran intent classification
    if (!existingIntentTier) {
      scheduleLeadAlert(ctx, env, {
        eventType: 'new_intake_submission',
        brandName: String(rec.brandName || rec.businessName || rec.fullName || 'Khách hàng mới').slice(0, 140),
        clientName: String(rec.fullName || rec.contactName || '').slice(0, 120) || undefined,
        requestCode: String(rec.requestCode || saved.id || '').slice(0, 64) || undefined,
        industry: String(rec.industry || rec.websiteType || '').slice(0, 100) || undefined,
        contactChannel: String(rec.contactChannel || 'zalo').slice(0, 40),
      });
    }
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
    edgeMemCaches.portfolio = { items: snapshot, expiresAt: Date.now() + 600_000 };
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

    const rawBody = await safeReadJson<Record<string, unknown>>(request);
    const bodyObj: Record<string, unknown> =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? { ...rawBody }
        : {};

    let autoAuditChannel: 'xray_audit' | 'compare_audit' | undefined;
    let auditGapScore: number | undefined;
    const rawAuditId =
      typeof bodyObj.sourceAuditId === 'string'
        ? bodyObj.sourceAuditId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
        : '';

    if (rawAuditId) {
      const kv = resolveCoreKv(env);
      let auditData: WebsiteXrayReport | WebsiteXrayComparisonReport | null = null;
      if (kv) {
        try {
          const kvKey = rawAuditId.startsWith('xcmp-')
            ? buildXrayCompareKvKey(rawAuditId)
            : buildXrayReportKvKey(rawAuditId);
          const rawJson = await kv.get(kvKey);
          if (rawJson) {
            auditData = JSON.parse(rawJson) as WebsiteXrayReport | WebsiteXrayComparisonReport;
          }
        } catch {
          // Non-fatal: fall through to client-supplied fields
        }
      }

      if (auditData) {
        const mapped = mapAuditReportToSketch(auditData);
        autoAuditChannel = mapped.entryChannel;
        auditGapScore = mapped.auditGapScore;
        if (!bodyObj.slug) bodyObj.slug = mapped.slug;
        if (!bodyObj.themeId) bodyObj.themeId = mapped.themeId;
        if (!bodyObj.requestCode) {
          bodyObj.requestCode = `XRAY-${rawAuditId.replace(/^(xray|xcmp)-/i, '').slice(0, 8).toUpperCase()}`;
        }
        const existingOverrides =
          bodyObj.overrides && typeof bodyObj.overrides === 'object' && !Array.isArray(bodyObj.overrides)
            ? { ...(bodyObj.overrides as Record<string, unknown>) }
            : {};
        if (!existingOverrides.brandName) existingOverrides.brandName = mapped.brandName;
        if (!existingOverrides.tagline) existingOverrides.tagline = mapped.tagline;
        bodyObj.overrides = existingOverrides;
        if (!Array.isArray(bodyObj.preselectedFeatures) || bodyObj.preselectedFeatures.length === 0) {
          bodyObj.preselectedFeatures = mapped.preselectedFeatureIds;
        }
      } else {
        autoAuditChannel = rawAuditId.startsWith('xcmp-') ? 'compare_audit' : 'xray_audit';
        if (!bodyObj.requestCode) {
          bodyObj.requestCode = `XRAY-${rawAuditId.replace(/^(xray|xcmp)-/i, '').slice(0, 8).toUpperCase()}`;
        }
        if (!bodyObj.themeId) bodyObj.themeId = 'minimal_modern';
        if (!bodyObj.slug) bodyObj.slug = 'ke-toan-luat';
      }
    }

    const validated = validateCreateSketchPayload(bodyObj);
    if (!validated.ok) {
      return jsonResponse({ ok: false, error: validated.error }, 400, corsHeaders);
    }

    const { db } = resolveCoreD1(env);
    if (!db) {
      return jsonResponse({ ok: false, error: 'Cloudflare D1 unavailable.' }, 503, corsHeaders);
    }

    const sessionId = normalizeFunnelSessionId(validated.funnelSessionId || validated.requestCode);

    try {
      const sketch = await createDemoSketchD1(db, {
        requestCode: validated.requestCode,
        slug: validated.slug,
        themeId: validated.themeId,
        overrides: validated.overrides,
        funnelSessionId: sessionId,
        sourceAuditId: validated.sourceAuditId,
        sourceArticleSlug: validated.sourceArticleSlug,
        preselectedFeatures: validated.preselectedFeatures,
      });

      await recordFunnelAttributionD1(db, {
        funnelSessionId: sessionId,
        entryChannel:
          autoAuditChannel ||
          (validated.sourceArticleSlug ? 'seo_article' : 'demo_gallery'),
        industrySlug: sketch.slug,
        sourceArticleSlug: validated.sourceArticleSlug,
        sourceAuditId: validated.sourceAuditId,
        sketchToken: sketch.token,
        intentTier: validated.sourceAuditId ? 'P2_GENUINE' : 'P3_EXPLORING',
        outcomeStatus: 'sketch_created',
      });

      return jsonResponse(
        {
          ok: true,
          token: sketch.token,
          url: `/phac-thao/${sketch.token}`,
          sketch,
          ...(typeof auditGapScore === 'number' ? { auditGapScore } : {}),
        },
        201,
        {
          ...corsHeaders,
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow, noarchive',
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

  // ROUTE 83: GET /api/demo/custom/:demoId — Public Cloudflare Edge Instant Demo Loader (KV -> Mem -> D1, zero Firestore)
  const customDemoMatch = pathname.match(/^\/api\/demo\/custom\/([a-zA-Z0-9_-]{6,64})$/);
  if (customDemoMatch && method === 'GET') {
    const rawDemoId = decodeURIComponent(customDemoMatch[1]).trim().toLowerCase();
    if (!CUSTOM_DEMO_ID_REGEX.test(rawDemoId)) {
      return jsonResponse({ ok: false, error: 'Invalid demoId format.' }, 400, corsHeaders);
    }

    const demo = await loadCustomDemoFromEdge(env, rawDemoId);
    if (!demo) {
      return jsonResponse(
        { ok: false, error: 'Bản Demo chưa tồn tại hoặc đã hết hạn.' },
        404,
        {
          ...corsHeaders,
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow',
        }
      );
    }

    return jsonResponse(
      {
        ok: true,
        demo,
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
        'X-Robots-Tag': 'noindex, nofollow',
      }
    );
  }

  // ROUTE 84: POST /api/demo-snapshot — Create Zero-PII Share-to-Boss Demo Snapshot (20/min/IP)
  if (pathname === '/api/demo-snapshot' && method === 'POST') {
    const rl = checkSlidingWindowRateLimit(`demo_snapshot_create:${clientIp}`, 20);
    if (!rl.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'Bạn tạo link chia sẻ quá nhanh. Vui lòng thử lại sau ít phút.',
          retryAfterSeconds: rl.retryAfterSeconds,
        },
        429,
        { ...corsHeaders, 'Retry-After': String(rl.retryAfterSeconds) }
      );
    }

    const rawBody = await safeReadJson<Record<string, unknown>>(request);
    const validated = validateCreateSnapshotPayload(rawBody);
    if (!validated.ok) {
      return jsonResponse({ ok: false, error: validated.error }, 400, corsHeaders);
    }

    const { db } = resolveCoreD1(env);
    const kv = resolveCoreKv(env);
    const sessionId = normalizeFunnelSessionId(
      validated.data.funnelSessionId || validated.data.parentDealToken || validated.data.slug
    );

    try {
      const snapshot = await createDemoSnapshotD1(db, kv, {
        ...validated.data,
        funnelSessionId: sessionId,
      });

      await recordFunnelAttributionD1(db, {
        funnelSessionId: sessionId,
        entryChannel: 'snapshot_share',
        industrySlug: snapshot.slug,
        snapshotId: snapshot.shortId,
        dealToken: snapshot.parentDealToken || undefined,
        intentTier: snapshot.parentDealToken ? 'P1_URGENT' : 'P2_GENUINE',
        outcomeStatus: 'snapshot_shared',
      });

      const origin = (env.APP_URL || url.origin).replace(/\/+$/, '');
      return jsonResponse(
        {
          ok: true,
          shortId: snapshot.shortId,
          url: `/snap/${snapshot.shortId}`,
          shareUrl: `${origin}/snap/${snapshot.shortId}`,
          snapshot,
        },
        201,
        {
          ...corsHeaders,
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow, noarchive',
        }
      );
    } catch (err) {
      console.error('[demo-snapshot] create error:', err);
      return jsonResponse({ ok: false, error: 'Không thể tạo link chia sẻ bản xem trước.' }, 500, corsHeaders);
    }
  }

  // ROUTE 85: GET /api/demo-snapshot/:shortId — Fetch Share-to-Boss snapshot + multi-device L3 radar
  const snapshotMatch = pathname.match(/^\/api\/demo-snapshot\/([A-Za-z0-9_-]{8,24})$/);
  if (snapshotMatch && method === 'GET') {
    const shortId = decodeURIComponent(snapshotMatch[1]).trim();
    if (!isValidSnapshotShortId(shortId)) {
      return jsonResponse({ ok: false, error: 'Invalid snapshot ID.' }, 400, {
        ...corsHeaders,
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
      });
    }

    const { db } = resolveCoreD1(env);
    const kv = resolveCoreKv(env);
    const countView = url.searchParams.get('countView') === '1';
    const deviceHash = countView
      ? await computeSnapshotDeviceHash(clientIp, request.headers.get('user-agent') || '')
      : undefined;

    const { snapshot, isNewDevice } = await getDemoSnapshotWithTrackingD1(db, kv, shortId, {
      countView,
      deviceHash,
    });

    if (!snapshot) {
      return jsonResponse({ ok: false, error: 'Không tìm thấy bản xem trước này.' }, 404, {
        ...corsHeaders,
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
      });
    }

    // Multi-device stakeholder view detection (L3 Radar)
    if (isNewDevice && snapshot.uniqueDevices >= 2 && snapshot.parentDealToken && db) {
      const alertWork = (async () => {
        try {
          await incrementDealStakeholderViewsD1(
            db,
            snapshot.parentDealToken,
            snapshot.uniqueDevices
          );
          const room = await getDealRoomByTokenD1(db, snapshot.parentDealToken);
          if (room) {
            const origin = (env.APP_URL || url.origin).replace(/\/+$/, '');
            await dispatchLeadAlert(env, {
              eventType: 'radar_l3_stakeholder',
              brandName: room.brandName || snapshot.overrides.brandName || snapshot.slug,
              clientName: room.clientName,
              requestCode: room.requestCode,
              dealToken: room.dealToken,
              stakeholderViews: Math.max(2, (room.stakeholderViews || 0) + 1),
              viewCount: snapshot.views,
              dealUrl: `${origin}/deal/${encodeURIComponent(room.dealToken)}`,
            });
          }
        } catch {
          // Non-fatal background radar alert
        }
      })();
      if (ctx?.waitUntil) {
        ctx.waitUntil(alertWork);
      } else {
        await alertWork;
      }
    }

    const { pack } = await getDemoPackEdge({
      db,
      slug: snapshot.slug,
      includeDrafts: false,
    });

    return jsonResponse(
      {
        ok: true,
        snapshot,
        pack: pack || null,
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
      }
    );
  }

  return null;
}

