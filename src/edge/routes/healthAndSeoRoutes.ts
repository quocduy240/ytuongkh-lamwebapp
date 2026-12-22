/**
 * Sub-Router 1: Health, Seasonal Theme, SEO Config, Robots/Sitemap/LLMs, Portfolio Preview, Website X-Ray & First-Byte Edge SSR
 */

import {
  type EdgeEnv,
  type RouteDispatchContext,
  type EdgeSsrCacheStatus,
  EDGE_SSR_KV_TTL_SECONDS,
  resolveCoreD1,
  resolveCoreKv,
  buildHomeSsrCacheKey,
  buildArticleSsrCacheKey,
  buildDemoSsrCacheKey,
  invalidateEdgeSsrCache,
  buildResolverContextFromD1,
  jsonResponse,
  safeReadJson,
} from './routeContext.ts';
import type {
  EdgeRuntimeStatus,
  Language,
} from '../../types/ideaForm.ts';
import {
  buildR2ImageUrl,
} from '../../utils/resolveCmsMedia.ts';
import {
  getCoreCmsPostBySlugD1,
  listCoreCmsPostsD1,
} from '../cloudflareDb.ts';
import {
  resolveCmsPostDynamic,
} from '../cmsTokenResolver.ts';
import {
  lookupCms210MediaBlueprint,
} from '../../data/cms60ArticlesMatrix.ts';
import {
  buildSecurityHeaders,
  checkSlidingWindowRateLimit,
  verifyFirebaseAdminBearer,
} from '../security.ts';
import {
  loadSeasonConfigAtEdge,
  resolveActiveSeason,
  saveSeasonConfigAtEdge,
} from '../seasonEngine.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  loadSeoConfigAtEdge,
  runDeterministicSeoAudit,
  saveSeoConfigAtEdge,
  type SitemapCmsPost,
} from '../seoEngine.ts';
import {
  fetchLivePreviewHtmlPureCode,
  scrapePublicWebsitePureCode,
} from '../portfolioScraperEngine.ts';
import {
  type EdgeExecutionContextLike,
} from '../../services/agent/agentClient.ts';
import {
  getDemoPackEdge,
  listDemoPacksEdge,
} from '../demoPacksDb.ts';
import {
  analyzeWebsiteXray,
  buildXrayCompareKvKey,
  buildXrayReportKvKey,
  compareWebsitesXray,
  type WebsiteXrayComparisonReport,
  type WebsiteXrayReport,
  validateXrayTargetUrl,
  XRAY_ANY_ID_REGEX,
  XRAY_AUDIT_ID_REGEX,
  XRAY_COMPARE_ID_REGEX,
  XRAY_KV_TTL_SECONDS,
} from '../websiteXrayEngine.ts';
import {
  listPublicCaseStudiesD1,
} from '../dealRoomDb.ts';
import {
  pickLocalizedText,
} from '../../types/demoEngine.ts';
import type {
  PublicSeoConfig,
  SeasonalThemeConfig,
} from '../../types/ideaForm.ts';
import {
  renderArticleSsrHtml,
  renderDemoPackSsrHtml,
  renderHomeSsrHtml,
  sanitizePreloadImageUrl,
  type HomeSsrCaseStudySummary,
  type HomeSsrPostSummary,
} from '../edgeSsrRenderer.ts';
import { getDemoSnapshotMetadataEdge } from '../demoSnapshotsDb.ts';
import { formatCompactVndPrice } from '../../data/demoFeatureCatalog.ts';

export async function handleHealthAndSeoRoutes(c: RouteDispatchContext): Promise<Response | null> {
  const { request, url, pathname, method, env, corsHeaders, clientIp, projectId } = c;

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
      projectId,
      resolveCoreKv(env)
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
      projectId,
      resolveCoreKv(env)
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
      projectId,
      resolveCoreKv(env)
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

  // ROUTE 84: POST /api/xray/compare — X-Ray 2.0 Head-to-Head Competitor Comparison (Rate-limited 4 req/min/IP)
  if (pathname === '/api/xray/compare' && method === 'POST') {
    const rate = checkSlidingWindowRateLimit(`xray_cmp:${clientIp}`, 4);
    if (!rate.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'Bạn đang so sánh quá nhanh. Vui lòng đợi 1 phút rồi thử lại.',
        },
        429,
        {
          ...corsHeaders,
          'Retry-After': String(Math.max(5, rate.retryAfterSeconds)),
          'Cache-Control': 'no-store',
        }
      );
    }

    const body = await safeReadJson<{
      primaryAuditId?: string;
      primaryUrl?: string;
      competitorUrl?: string;
    }>(request);

    const rawCompetitorUrl = typeof body?.competitorUrl === 'string' ? body.competitorUrl.trim() : '';
    if (!rawCompetitorUrl) {
      return jsonResponse(
        { ok: false, error: 'Vui lòng nhập đường dẫn website đối thủ để so găng.' },
        400,
        { ...corsHeaders, 'Cache-Control': 'no-store' }
      );
    }

    // Immediate SSRF validation on competitorUrl before any outbound network I/O
    const competitorValidated = validateXrayTargetUrl(rawCompetitorUrl);
    if (!competitorValidated.ok) {
      return jsonResponse(
        { ok: false, error: competitorValidated.error },
        400,
        { ...corsHeaders, 'Cache-Control': 'no-store' }
      );
    }

    const rawPrimaryAuditId =
      typeof body?.primaryAuditId === 'string' ? body.primaryAuditId.trim().toLowerCase() : '';
    const rawPrimaryUrl = typeof body?.primaryUrl === 'string' ? body.primaryUrl.trim() : '';

    let primaryReport: WebsiteXrayReport | null = null;
    if (rawPrimaryAuditId && XRAY_AUDIT_ID_REGEX.test(rawPrimaryAuditId)) {
      primaryReport = await loadXrayReportFromEdge(rawPrimaryAuditId, env);
    }

    let competitorReport: WebsiteXrayReport | null = null;

    if (primaryReport) {
      const compRes = await analyzeWebsiteXray(rawCompetitorUrl);
      if (!compRes.ok) {
        return jsonResponse(
          { ok: false, error: `Không thể quét website đối thủ: ${compRes.error}` },
          compRes.status,
          { ...corsHeaders, 'Cache-Control': 'no-store' }
        );
      }
      competitorReport = compRes.report;
    } else {
      if (!rawPrimaryUrl) {
        return jsonResponse(
          {
            ok: false,
            error: 'Không tìm thấy báo cáo gốc trong bộ nhớ đệm. Vui lòng gửi kèm đường dẫn website chính.',
          },
          400,
          { ...corsHeaders, 'Cache-Control': 'no-store' }
        );
      }
      const primaryValidated = validateXrayTargetUrl(rawPrimaryUrl);
      if (!primaryValidated.ok) {
        return jsonResponse(
          { ok: false, error: primaryValidated.error },
          400,
          { ...corsHeaders, 'Cache-Control': 'no-store' }
        );
      }

      const [primarySettled, compSettled] = await Promise.allSettled([
        analyzeWebsiteXray(rawPrimaryUrl),
        analyzeWebsiteXray(rawCompetitorUrl),
      ]);

      if (primarySettled.status !== 'fulfilled' || !primarySettled.value.ok) {
        const errMsg =
          primarySettled.status === 'fulfilled' && !primarySettled.value.ok
            ? primarySettled.value.error
            : 'Không thể quét website chính lúc này.';
        const errStatus =
          primarySettled.status === 'fulfilled' && !primarySettled.value.ok
            ? primarySettled.value.status
            : 422;
        return jsonResponse(
          { ok: false, error: errMsg },
          errStatus,
          { ...corsHeaders, 'Cache-Control': 'no-store' }
        );
      }

      if (compSettled.status !== 'fulfilled' || !compSettled.value.ok) {
        const errMsg =
          compSettled.status === 'fulfilled' && !compSettled.value.ok
            ? compSettled.value.error
            : 'Không thể quét website đối thủ lúc này.';
        const errStatus =
          compSettled.status === 'fulfilled' && !compSettled.value.ok
            ? compSettled.value.status
            : 422;
        return jsonResponse(
          { ok: false, error: `Không thể quét website đối thủ: ${errMsg}` },
          errStatus,
          { ...corsHeaders, 'Cache-Control': 'no-store' }
        );
      }

      primaryReport = primarySettled.value.report;
      competitorReport = compSettled.value.report;
    }

    const comparison = compareWebsitesXray(primaryReport, competitorReport);
    const kv = resolveCoreKv(env);
    if (kv) {
      try {
        await kv.put(buildXrayCompareKvKey(comparison.id), JSON.stringify(comparison), {
          expirationTtl: XRAY_KV_TTL_SECONDS,
        });
      } catch {
        // Non-fatal: fallback memory map still holds comparison for current isolate
      }
    }
    storeLocalXrayComparison(comparison);

    const origin = (env.APP_URL || url.origin).replace(/\/+$/, '');
    return jsonResponse(
      {
        ok: true,
        id: comparison.id,
        shareUrl: `${origin}/audit/${comparison.id}`,
        comparison,
      },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      }
    );
  }

  // ROUTE 85: GET /api/xray/report/:id — Retrieve cached single (xray-...) or competitor comparison (xcmp-...) report
  const xrayReportMatch = pathname.match(/^\/api\/xray\/report\/([a-zA-Z0-9_-]{4,32})\/?$/);
  if (xrayReportMatch && method === 'GET') {
    const auditId = xrayReportMatch[1].toLowerCase();
    if (!XRAY_ANY_ID_REGEX.test(auditId)) {
      return jsonResponse(
        { ok: false, error: 'Mã báo cáo X-Quang không hợp lệ.' },
        400,
        { ...corsHeaders, 'Cache-Control': 'no-store' }
      );
    }

    if (XRAY_COMPARE_ID_REGEX.test(auditId)) {
      const comparison = await loadXrayComparisonFromEdge(auditId, env);
      if (!comparison) {
        return jsonResponse(
          { ok: false, error: 'Báo cáo so găng đối thủ không tồn tại hoặc đã hết hạn lưu trữ (14 ngày).' },
          404,
          { ...corsHeaders, 'Cache-Control': 'no-store' }
        );
      }

      return jsonResponse(
        { ok: true, kind: 'comparison', report: comparison.primaryReport, comparison },
        200,
        {
          ...corsHeaders,
          'Cache-Control': 'private, max-age=300',
          'X-Robots-Tag': 'noindex, nofollow',
        }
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
      { ok: true, kind: 'single', report },
      200,
      {
        ...corsHeaders,
        'Cache-Control': 'private, max-age=300',
        'X-Robots-Tag': 'noindex, nofollow',
      }
    );
  }


  return null;
}

const LOCAL_XRAY_REPORT_CACHE = new Map<string, WebsiteXrayReport>();
const LOCAL_XRAY_COMPARE_CACHE = new Map<string, WebsiteXrayComparisonReport>();

function storeLocalXrayReport(report: WebsiteXrayReport): void {
  if (LOCAL_XRAY_REPORT_CACHE.size >= 100) {
    const oldestKey = LOCAL_XRAY_REPORT_CACHE.keys().next().value;
    if (oldestKey) LOCAL_XRAY_REPORT_CACHE.delete(oldestKey);
  }
  LOCAL_XRAY_REPORT_CACHE.set(report.id, report);
}

function storeLocalXrayComparison(comparison: WebsiteXrayComparisonReport): void {
  if (LOCAL_XRAY_COMPARE_CACHE.size >= 100) {
    const oldestKey = LOCAL_XRAY_COMPARE_CACHE.keys().next().value;
    if (oldestKey) LOCAL_XRAY_COMPARE_CACHE.delete(oldestKey);
  }
  LOCAL_XRAY_COMPARE_CACHE.set(comparison.id, comparison);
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

async function loadXrayComparisonFromEdge(
  compareId: string,
  env: EdgeEnv
): Promise<WebsiteXrayComparisonReport | null> {
  if (!XRAY_COMPARE_ID_REGEX.test(compareId)) return null;
  const kv = resolveCoreKv(env);
  if (kv) {
    try {
      const raw = await kv.get(buildXrayCompareKvKey(compareId));
      if (raw) {
        const parsed = JSON.parse(raw) as WebsiteXrayComparisonReport;
        if (
          parsed &&
          parsed.id === compareId &&
          parsed.primaryReport &&
          parsed.competitorReport
        ) {
          return parsed;
        }
      }
    } catch {
      // Ignore malformed KV entry
    }
  }
  return LOCAL_XRAY_COMPARE_CACHE.get(compareId) || null;
}

export interface ResolvedAuditEdgeMeta {
  title: string;
  description: string;
  ogUrl: string;
  ogImage: string;
  ogImageAlt: string;
}

/**
 * Resolve dynamic OpenGraph preview metadata for /snap/:shortId Share-to-Boss cards on Zalo/FB
 * while strictly enforcing noindex, nofollow, noarchive.
 */
export async function resolveSnapshotFirstByteMeta(
  shortId: string,
  origin: string,
  env: EdgeEnv,
  lang: Language = 'vi'
): Promise<ResolvedAuditEdgeMeta> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const ogUrl = `${cleanOrigin}/snap/${encodeURIComponent(shortId)}`;
  const ogImage = `${cleanOrigin}/og-cover.jpg`;
  const { db } = resolveCoreD1(env);
  const kv = resolveCoreKv(env);

  try {
    const snap = await getDemoSnapshotMetadataEdge(db, kv, shortId);
    if (snap) {
      const brandLabel = snap.overrides.brandName || snap.slug.replace(/-/g, ' ');
      const priceStr =
        snap.estimatedMinVnd > 0
          ? `${formatCompactVndPrice(snap.estimatedMinVnd)} – ${formatCompactVndPrice(
              Math.max(snap.estimatedMaxVnd, snap.estimatedMinVnd),
            )}`
          : '4.9tr – 9.5tr';
      const title =
        lang === 'en'
          ? `Website Preview: ${brandLabel} (${priceStr}) | DemoWeb0đ`
          : `Bản xem trước Website ${brandLabel} (${priceStr}) | DemoWeb0đ`;
      const description =
        lang === 'en'
          ? `Interactive Cloudflare Edge website preview for ${brandLabel}. Estimated ${priceStr}, ~${snap.estimatedDays} days delivery. $0 demo before deposit.`
          : `Bản xem trước Website tương tác cho ${brandLabel} trên hạ tầng Cloudflare Edge. Ước tính ${priceStr} · ~${snap.estimatedDays} ngày bàn giao · Xem Demo 0đ trước khi cọc.`;
      return {
        title,
        description,
        ogUrl,
        ogImage,
        ogImageAlt: title,
      };
    }
  } catch {
    // Graceful fallback
  }

  return {
    title:
      lang === 'en'
        ? 'Shared Website Preview | DemoWeb0đ'
        : 'Bản xem trước Website Chia sẻ nhanh | DemoWeb0đ',
    description:
      lang === 'en'
        ? 'Interactive website preview link created on DemoWeb0đ — $0 live demo before deposit.'
        : 'Liên kết xem trước giao diện Website thực tế trên DemoWeb0đ — Dựng Demo 0đ trước khi đặt cọc.',
    ogUrl,
    ogImage,
    ogImageAlt: 'Bản xem trước Website DemoWeb0đ',
  };
}

/**
 * Resolve dynamic OpenGraph preview metadata for /audit/:id links shared on Zalo/Facebook
 * (supports both single xray-... and competitor xcmp-... reports) while keeping noindex, nofollow.
 */
export async function resolveAuditFirstByteMeta(
  auditId: string,
  origin: string,
  env: EdgeEnv,
  lang: Language = 'vi'
): Promise<ResolvedAuditEdgeMeta> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanId = auditId.toLowerCase();
  const ogImage = `${cleanOrigin}/og-cover.jpg`;
  const ogUrl = `${cleanOrigin}/audit/${encodeURIComponent(cleanId)}`;

  if (XRAY_COMPARE_ID_REGEX.test(cleanId)) {
    const comparison = await loadXrayComparisonFromEdge(cleanId, env);
    if (comparison) {
      const p = comparison.primaryReport;
      const c = comparison.competitorReport;
      const title =
        lang === 'en'
          ? `X-Ray Comparison: ${p.domain} (${p.overallScore}) vs ${c.domain} (${c.overallScore}) | DemoWeb0đ`
          : `So găng X-Quang: ${p.domain} (${p.overallScore}đ) vs ${c.domain} (${c.overallScore}đ) | DemoWeb0đ`;
      const description =
        lang === 'en'
          ? `5-pillar side-by-side audit comparing ${p.domain} (${p.metrics.ttfbMs}ms) against ${c.domain} (${c.metrics.ttfbMs}ms) with an Edge upgrade plan.`
          : `So sánh trực diện 5 trụ cột giữa ${p.domain} (${p.metrics.ttfbMs}ms) và đối thủ ${c.domain} (${c.metrics.ttfbMs}ms) kèm lộ trình vượt mặt trên Cloudflare Edge.`;
      return { title, description, ogUrl, ogImage, ogImageAlt: title };
    }
  }

  const report = await loadXrayReportFromEdge(cleanId, env);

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
    const [{ items: demoPacks }, rawPosts, rawCaseStudies] = await Promise.all([
      listDemoPacksEdge({ db, kv, includeDrafts: false }),
      db ? listCoreCmsPostsD1(db, true).catch(() => []) : Promise.resolve([]),
      db ? listPublicCaseStudiesD1(db, 5).catch(() => []) : Promise.resolve([]),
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

    const caseStudies: HomeSsrCaseStudySummary[] = rawCaseStudies
      .filter((cs) => cs && cs.brandName && cs.clientRating >= 4)
      .slice(0, 5)
      .map((cs) => ({
        brandName: cs.brandName,
        industry: cs.industry,
        demoUrl: cs.demoUrl,
        demoScore: typeof cs.demoScore === 'number' ? cs.demoScore : undefined,
        oldScore: typeof cs.oldScore === 'number' ? cs.oldScore : undefined,
        speedGainPct: typeof cs.speedGainPct === 'number' ? cs.speedGainPct : undefined,
        clientRating: cs.clientRating,
        clientTestimonial: cs.clientTestimonial,
      }));

    const ssrBodyHtml = renderHomeSsrHtml(origin, lang, demoPacks, latestPosts, caseStudies);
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
            ogImage: String(parsed.ogImage || `${origin.replace(/\/+$/, '')}/og-cover.jpg`),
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
      : `${cleanOrigin}/og-cover.jpg`;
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

    if (post.industrySlug) {
      graphNodes.push({
        '@type': 'Service',
        name: `Thiết kế Website ${post.industrySlug.replace(/-/g, ' ')} chuẩn Cloudflare Edge`,
        provider: {
          '@type': 'Organization',
          name: resolverCtx.variables.brand_name?.valueVi || 'DemoWeb0đ',
          url: cleanOrigin,
        },
        areaServed: 'VN',
        offers: {
          '@type': 'AggregateOffer',
          priceCurrency: 'VND',
          lowPrice: '4900000',
          highPrice: '15900000',
        },
        url: `${cleanOrigin}/mau/${encodeURIComponent(post.industrySlug)}`,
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
            ogImage: String(parsed.ogImage || `${origin.replace(/\/+$/, '')}/og-cover.jpg`),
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
    const rawOg = pack.seo.ogImage || '/og-cover.jpg';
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

  // 4. Load up to 5 approved public Case Studies (allow_public_case_study = 1 & client_rating >= 4) for E-E-A-T
  let caseStudyLines: string[] = [];
  if (db) {
    try {
      const publicCases = await listPublicCaseStudiesD1(db, 5);
      caseStudyLines = publicCases
        .filter((cs) => cs && cs.brandName && cs.clientRating >= 4)
        .slice(0, 5)
        .map((cs) => {
          const brand = sanitizeLlmsSingleLine(cs.brandName, 80);
          const industry = sanitizeLlmsSingleLine(cs.industry || 'Doanh nghiệp', 60);
          const quote = sanitizeLlmsSingleLine(cs.clientTestimonial || '', 160);
          const oldScore = typeof cs.oldScore === 'number' ? cs.oldScore : 0;
          const demoScore = typeof cs.demoScore === 'number' ? cs.demoScore : 0;
          const scoreNote =
            oldScore > 0 && demoScore > 0
              ? ` · điểm ${oldScore} → ${demoScore}/100`
              : demoScore > 0
                ? ` · đạt ${demoScore}/100`
                : '';
          const safeUrl =
            cs.demoUrl && /^https?:\/\//i.test(cs.demoUrl.trim())
              ? cs.demoUrl.trim()
              : `${origin}/`;
          const header = `- [${brand} (${industry})](${safeUrl}): Đánh giá ${cs.clientRating}/5 sao${scoreNote}`;
          return quote ? `${header} — "${quote}"` : header;
        });
    } catch {
      caseStudyLines = [];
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

  if (caseStudyLines.length > 0) {
    sections.push(
      '',
      `## Dự án khách hàng đã nghiệm thu (${caseStudyLines.length} Case Study thực tế)`,
      ...caseStudyLines
    );
  }

  if (demoPackLines.length > 0) {
    sections.push(
      '',
      `## Mẫu Demo Tương tác Theo Ngành (${demoPackLines.length} ngành × 10 phong cách)`,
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

const LLMS_FULL_TXT_KV_KEY = 'site:llms_full_txt:v1';

/**
 * Dynamic Edge /llms-full.txt generator (GEO / AEO Deep Citation) cached 900s in KV.
 * Outputs Answer-First brand positioning, Cam kết 3 Không, TCO table + $10 Starter Kit, and all 30 industry demo packs.
 */
export async function serveDynamicLlmsFullTxt(request: Request, env: EdgeEnv): Promise<Response> {
  const kvBinding = env.CORE_CACHE_KV || env.KV;
  const baseHeaders: Record<string, string> = {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': `public, max-age=${LLMS_TXT_TTL_SEC}, stale-while-revalidate=3600`,
    'X-Content-Type-Options': 'nosniff',
  };

  if (request.method.toUpperCase() === 'HEAD') {
    return new Response(null, { status: 200, headers: baseHeaders });
  }

  if (kvBinding) {
    try {
      const cached = await kvBinding.get(LLMS_FULL_TXT_KV_KEY);
      if (cached && cached.trim().length > 80) {
        return new Response(cached, {
          status: 200,
          headers: { ...baseHeaders, 'X-LLMs-Cache': 'HIT' },
        });
      }
    } catch {
      // Regenerate below
    }
  }

  const { config } = await loadSeoConfigAtEdge(kvBinding);
  const origin = (config.canonicalOrigin || env.APP_URL || new URL(request.url).origin).replace(/\/+$/, '');
  const { db } = resolveCoreD1(env);

  let packRows: string[] = [];
  try {
    const { items } = await listDemoPacksEdge({ db, kv: kvBinding, includeDrafts: false });
    packRows = items.map(
      (pack, idx) =>
        `${idx + 1}. **${sanitizeLlmsSingleLine(pack.industry.vi, 70)}** (\`${pack.slug}\`) — Thương hiệu mẫu: ${sanitizeLlmsSingleLine(pack.brandName, 60)} · ${origin}/mau/${encodeURIComponent(pack.slug)} — ${sanitizeLlmsSingleLine(pack.tagline.vi, 160)}`
    );
  } catch {
    packRows = [];
  }

  let articleRows: string[] = [];
  if (db) {
    try {
      const posts = await listCoreCmsPostsD1(db, true);
      articleRows = posts
        .filter((p) => p.status === 'published' && p.slug)
        .slice(0, 40)
        .map((post) => {
          const answer = sanitizeLlmsSingleLine(post.answerFirstVi || post.excerpt || '', 220);
          return `- **${sanitizeLlmsSingleLine(post.title, 130)}** (${origin}/bai-viet/${encodeURIComponent(post.slug)}): ${answer}`;
        });
    } catch {
      articleRows = [];
    }
  }

  const lines: string[] = [
    `# DemoWeb0đ — Full Technical & Pricing Reference (${origin})`,
    '',
    '## Answer-First Positioning',
    'DemoWeb0đ (ytuongkh.duyvo.win) là studio kỹ thuật thiết kế Website & Webapp chuẩn Fullstack trên hạ tầng Cloudflare Edge (Workers, D1, KV, R2) dành cho doanh nghiệp SME, phòng khám, spa, F&B, bất động sản và trung tâm đào tạo tại Việt Nam. Khách hàng được dựng bản Demo chạy thật 0đ trong 24–48 giờ trước khi quyết định đặt cọc.',
    '',
    '## Cam kết 3 Không',
    '- **Không thu phí khi chưa có bản Demo chạy thật ưng ý** (0đ giai đoạn ý tưởng & phác thảo).',
    '- **Không dùng mã nguồn chậm/nặng dễ lỗi bảo mật** (chạy 100% Cloudflare Edge, TTFB < 120ms, 0đ phí hosting nền).',
    '- **Không khóa mã nguồn (Zero Lock-in)**: bàn giao toàn bộ source code GitHub + tài khoản Cloudflare chính chủ.',
    '',
    '## Bảng so sánh Chi phí Thực tế (TCO 3 năm) & Gói dịch vụ',
    '| Hạng mục | Web giá rẻ truyền thống | DemoWeb0đ (Cloudflare Edge) |',
    '| :--- | :--- | :--- |',
    '| Phí làm ban đầu | 2.5tr – 4tr (không Demo trước) | Lite MVP 4.9tr · Growth Full 9.5tr · Pro Scale 15.9tr (0đ có Demo trước) |',
    '| Hosting & Gia hạn 3 năm | 4.5tr – 9tr (VPS/Shared Hosting) | 0đ/tháng gói Free Tier Cloudflare (Workers + D1 + KV + R2) |',
    '| Bảo mật SSL & Chống DDoS | Mua thêm hoặc dễ bị chèn mã độc | Miễn phí chuẩn Enterprise Cloudflare Edge + CSP/HSTS |',
    '| Gói Starter Kit tự triển khai | Không có | $10 (~250.000đ) trọn bộ Blueprint + Code khung + SQL D1 — **Hoàn 100% khi đặt cọc làm web trọn gói** |',
    '',
    `## Kho ${packRows.length || 30} Mẫu Demo Tương tác Theo Ngành (× 10 Phong cách)`,
    ...(packRows.length > 0 ? packRows : [`- Xem đầy đủ tại ${origin}/`]),
    '',
    '## Công cụ Chẩn đoán Miễn phí',
    `- **X-Quang Website & So găng Đối thủ (0đ)**: Chấm điểm 5 trụ cột (Tốc độ, SEO/AI, Di động, Chuyển đổi, Bảo mật) và tự động dựng bản Demo vượt đối thủ trong 5 giây tại ${origin}/`,
  ];

  if (articleRows.length > 0) {
    lines.push('', `## Kho Tri thức & GEO Answer-First (${articleRows.length} bài viết)`, ...articleRows);
  }

  const markdown = `${lines.join('\n')}\n`;
  if (kvBinding) {
    try {
      await kvBinding.put(LLMS_FULL_TXT_KV_KEY, markdown, { expirationTtl: LLMS_TXT_TTL_SEC });
    } catch {
      // Non-fatal
    }
  }

  return new Response(markdown, {
    status: 200,
    headers: { ...baseHeaders, 'X-LLMs-Cache': 'MISS' },
  });
}



