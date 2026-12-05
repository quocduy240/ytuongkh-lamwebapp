/**
 * Cloudflare Workers Production Entrypoint (ytuongkh.duyvo.win)
 * Serves:
 *  1. Multi-layer Anti-AI-Scraper Edge Guard + Production Security Headers (CSP, HSTS, COOP)
 *  2. Serverless /api/* Edge Routes (Crypto, Anti-Bot, Server Webhook Proxy, AI Agent Router)
 *  3. High-speed Static Assets SPA via Cloudflare ASSETS binding
 *  4. Scheduled Cron Triggers for cost-optimized background AI cycles
 */

import { type EdgeEnv, handleEdgeApiRequest, handleScheduledCron } from '../edge/router.ts';
import { loadSeasonConfigAtEdge, resolveActiveSeason } from '../edge/seasonEngine.ts';
import { buildSecurityHeaders, detectAiScraperOrBot } from '../edge/security.ts';

interface CloudflareAssetsBinding {
  fetch(input: Request | URL | string, init?: RequestInit): Promise<Response>;
}

interface HtmlRewriterElementLike {
  setAttribute(name: string, value: string): HtmlRewriterElementLike;
  append(content: string, options?: { html?: boolean }): HtmlRewriterElementLike;
}

interface HtmlRewriterLike {
  on(
    selector: string,
    handlers: { element?: (el: HtmlRewriterElementLike) => void }
  ): HtmlRewriterLike;
  transform(response: Response): Response;
}

declare const HTMLRewriter: (new () => HtmlRewriterLike) | undefined;

interface WorkerEnv extends EdgeEnv {
  ASSETS?: CloudflareAssetsBinding;
}

interface ScheduledController {
  cron: string;
  scheduledTime: number;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    // Always allow robots.txt to be served cleanly from Static Assets
    if (url.pathname === '/robots.txt') {
      if (env.ASSETS) {
        return env.ASSETS.fetch(request);
      }
      return new Response('User-agent: *\nAllow: /\nDisallow: /api/\n', {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }

    // Route all /api/* traffic to unified platform-agnostic Edge API router
    if (url.pathname.startsWith('/api/')) {
      return handleEdgeApiRequest(request, {
        ...env,
        RUNTIME_NAME: 'cloudflare-worker',
      });
    }

    // Block aggressive AI scraping bots at the edge before serving HTML pages
    const isDocumentRequest = request.method === 'GET' || request.method === 'HEAD';
    if (isDocumentRequest) {
      const botCheck = detectAiScraperOrBot(request.headers.get('user-agent'));
      if (botCheck.blocked) {
        return new Response('Access denied for automated scraping bots.', {
          status: 403,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            ...buildSecurityHeaders(true),
          },
        });
      }
    }

    if (!env.ASSETS) {
      return new Response('Static assets binding (ASSETS) is not configured.', {
        status: 500,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }

    // Serve Vite SPA Static Assets from Cloudflare CDN with Security Headers attached
    const assetResponse = await env.ASSETS.fetch(request);

    // Preserve redirect responses cleanly without mutating body/status
    if (assetResponse.status >= 300 && assetResponse.status < 400) {
      return assetResponse;
    }

    const mutableHeaders = new Headers(assetResponse.headers);
    const secHeaders = buildSecurityHeaders(false);
    for (const [key, val] of Object.entries(secHeaders)) {
      mutableHeaders.set(key, val);
    }

    // Cloudflare Edge HTMLRewriter: inject active 4-season theme on first byte (Zero-FOUC)
    const contentType = mutableHeaders.get('content-type') || '';
    const isHtmlResponse = isDocumentRequest && contentType.includes('text/html');
    if (isHtmlResponse && typeof HTMLRewriter === 'function') {
      try {
        const edgeStartMs = Date.now();
        const kvBinding = env.CORE_CACHE_KV || env.KV;
        const { config } = await loadSeasonConfigAtEdge(kvBinding);
        const resolved = resolveActiveSeason(config, Date.now());
        const durMs = Math.max(0, Date.now() - edgeStartMs);

        if (resolved.enabled) {
          mutableHeaders.set('X-CF-Season', resolved.season);
          mutableHeaders.set(
            'Server-Timing',
            `cf-season;dur=${durMs};desc="${resolved.season}"`
          );

          const baseResp = new Response(assetResponse.body, {
            status: assetResponse.status,
            statusText: assetResponse.statusText,
            headers: mutableHeaders,
          });

          return new HTMLRewriter()
            .on('html', {
              element(el) {
                el.setAttribute('data-season', resolved.season);
              },
            })
            .on('head', {
              element(el) {
                // Allowlisted scalar season identifier only — zero untrusted user string injection
                el.append(
                  `<meta name="cf-season-edge" content="${resolved.season}" data-remaining-ms="${resolved.remainingMs}" data-server-ms="${resolved.serverNowMs}" />`,
                  { html: true }
                );
              },
            })
            .transform(baseResp);
        }
      } catch {
        // Graceful degradation: serve normal asset response if HTMLRewriter fails
      }
    }

    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers: mutableHeaders,
    });
  },

  async scheduled(
    _controller: ScheduledController,
    env: WorkerEnv,
    ctx: ExecutionContext
  ): Promise<void> {
    ctx.waitUntil(
      handleScheduledCron({
        ...env,
        RUNTIME_NAME: 'cloudflare-worker',
      })
    );
  },
};
