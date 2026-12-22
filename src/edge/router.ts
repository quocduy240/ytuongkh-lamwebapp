/**
 * Platform-Agnostic Edge API Router Facade (Web Standards Request/Response)
 * Shared by Cloudflare Workers (src/worker/index.ts) and Local Express (server.ts).
 *
 * Strangler Fig Architecture (P3-3):
 * - Thin central Facade (< 200 lines) enforcing CORS preflight, Anti-AI-Scraper (Layer 1),
 *   and Sliding-Window Edge Rate Limiting (Layer 2) before delegating to 5 cohesive sub-routers.
 * - Preserves 100% of existing public exports so all callers (Worker, Express, tests) stay untouched.
 */

import {
  buildCorsHeaders,
  buildSecurityHeaders,
  checkSlidingWindowRateLimit,
  detectAiScraperOrBot,
  extractClientIp,
} from './security.ts';
import type { EdgeExecutionContextLike } from '../services/agent/agentClient.ts';
import {
  type EdgeEnv,
  type RouteDispatchContext,
  type SubRouterHandler,
  jsonResponse,
} from './routes/routeContext.ts';
import { handleHealthAndSeoRoutes } from './routes/healthAndSeoRoutes.ts';
import { handleFactoryRoutes } from './routes/factoryRoutes.ts';
import { handleDealAndPaymentRoutes } from './routes/dealAndPaymentRoutes.ts';
import { handleCmsAndCoreRoutes } from './routes/cmsAndCoreRoutes.ts';
import { handleRefinementAndCrmRoutes } from './routes/refinementAndCrmRoutes.ts';
import { handleStarterKitRoutes } from './routes/starterKitRoutes.ts';

// ── Re-export 100% of public types, cache helpers, SSR resolvers & cron handler ──
export {
  type EdgeEnv,
  type EdgeSsrCacheStatus,
  type EdgeSsrInvalidationTargets,
  buildHomeSsrCacheKey,
  buildArticleSsrCacheKey,
  buildDemoSsrCacheKey,
  invalidateEdgeSsrCache,
} from './routes/routeContext.ts';

export {
  type ResolvedAuditEdgeMeta,
  resolveAuditFirstByteMeta,
  resolveSnapshotFirstByteMeta,
  resolveHomeFirstByteSsr,
  type ResolvedArticleEdgePayload,
  resolveArticleFirstByteSeo,
  type ResolvedDemoPackEdgePayload,
  resolveDemoPackFirstByteSeo,
  serveDynamicRobotsTxt,
  serveDynamicSitemapXml,
  serveDynamicLlmsTxt,
  serveDynamicLlmsFullTxt,
} from './routes/healthAndSeoRoutes.ts';

export { handleScheduledCron } from './routes/refinementAndCrmRoutes.ts';

const EDGE_SUB_ROUTERS: readonly SubRouterHandler[] = [
  handleHealthAndSeoRoutes,
  handleFactoryRoutes,
  handleStarterKitRoutes,
  handleDealAndPaymentRoutes,
  handleCmsAndCoreRoutes,
  handleRefinementAndCrmRoutes,
];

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

  // Layer 1: Anti-AI-Scraper check on API endpoints (keep /api/health & HMAC-signed payment webhooks open)
  const isSignedPaymentWebhook =
    pathname === '/api/payments/stripe/webhook' ||
    pathname === '/api/payments/lemonsqueezy/webhook' ||
    pathname === '/api/payments/vietqr/webhook';
  if (pathname !== '/api/health' && !isSignedPaymentWebhook) {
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

  const dispatchCtx: RouteDispatchContext = {
    request,
    url,
    pathname,
    method,
    env,
    ctx,
    corsHeaders,
    publicWidgetCors,
    clientIp,
    projectId,
  };

  for (const subRouter of EDGE_SUB_ROUTERS) {
    const response = await subRouter(dispatchCtx);
    if (response) {
      return response;
    }
  }

  return jsonResponse({ error: 'API route not found.' }, 404, corsHeaders);
}
