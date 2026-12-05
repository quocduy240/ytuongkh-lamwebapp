/**
 * Cloudflare Workers Production Entrypoint (ytuongkh.duyvo.win)
 * Serves:
 *  1. Multi-layer Anti-AI-Scraper Edge Guard + Production Security Headers (CSP, HSTS, COOP)
 *  2. Serverless /api/* Edge Routes (Crypto, Anti-Bot, Server Webhook Proxy, AI Agent Router)
 *  3. High-speed Static Assets SPA via Cloudflare ASSETS binding
 *  4. Scheduled Cron Triggers for cost-optimized background AI cycles
 */

import { type EdgeEnv, handleEdgeApiRequest, handleScheduledCron } from '../edge/router.ts';
import { buildSecurityHeaders, detectAiScraperOrBot } from '../edge/security.ts';

interface CloudflareAssetsBinding {
  fetch(input: Request | URL | string, init?: RequestInit): Promise<Response>;
}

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
