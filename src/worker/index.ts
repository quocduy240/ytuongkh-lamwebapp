/**
 * Cloudflare Workers Production Entrypoint (ytuongkh.duyvo.win)
 * Serves:
 *  1. Dynamic Edge SEO endpoints (/robots.txt, /sitemap.xml) backed by Cloudflare KV & D1
 *  2. Multi-layer Anti-AI-Scraper Edge Guard + Production Security Headers (CSP, HSTS, COOP)
 *  3. Serverless /api/* Edge Routes (Crypto, Anti-Bot, Server Webhook Proxy, AI Agent Router, SEO)
 *  4. High-speed Static Assets SPA via Cloudflare ASSETS binding + First-Byte HTMLRewriter (SEO + 4-Season Theme)
 *  5. Scheduled Cron Triggers for cost-optimized background AI cycles
 */

import {
  type EdgeEnv,
  handleEdgeApiRequest,
  handleScheduledCron,
  resolveArticleFirstByteSeo,
  resolveDemoPackFirstByteSeo,
  serveDynamicLlmsTxt,
  serveDynamicRobotsTxt,
  serveDynamicSitemapXml,
} from '../edge/router.ts';
import { loadSeasonConfigAtEdge, resolveActiveSeason } from '../edge/seasonEngine.ts';
import {
  escapeHtmlAttr,
  loadSeoConfigAtEdge,
  resolveSeoForUrl,
  safeJsonLdStringify,
} from '../edge/seoEngine.ts';
import { buildSecurityHeaders, detectAiScraperOrBot } from '../edge/security.ts';

interface CloudflareAssetsBinding {
  fetch(input: Request | URL | string, init?: RequestInit): Promise<Response>;
}

interface HtmlRewriterElementLike {
  setAttribute(name: string, value: string): HtmlRewriterElementLike;
  setInnerContent(content: string, options?: { html?: boolean }): HtmlRewriterElementLike;
  append(content: string, options?: { html?: boolean }): HtmlRewriterElementLike;
  remove(): HtmlRewriterElementLike;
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
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const workerEnv: EdgeEnv = {
      ...env,
      RUNTIME_NAME: 'cloudflare-worker',
    };

    // Dynamic Edge /robots.txt synced with Backend SEO Studio (KV)
    if (url.pathname === '/robots.txt' && (request.method === 'GET' || request.method === 'HEAD')) {
      return serveDynamicRobotsTxt(request, workerEnv);
    }

    // Dynamic Edge /sitemap.xml synced with Backend SEO Studio (KV) + D1 Published CMS Posts
    if (url.pathname === '/sitemap.xml' && (request.method === 'GET' || request.method === 'HEAD')) {
      return serveDynamicSitemapXml(request, workerEnv);
    }

    // Dynamic Edge /llms.txt for AI Search & Citation (GEO/AEO) backed by KV + D1 + 12 Demo Packs
    if (url.pathname === '/llms.txt' && (request.method === 'GET' || request.method === 'HEAD')) {
      return serveDynamicLlmsTxt(request, workerEnv);
    }

    // Route all /api/* traffic to unified platform-agnostic Edge API router
    if (url.pathname.startsWith('/api/')) {
      return handleEdgeApiRequest(request, workerEnv, ctx);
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

    // Cloudflare Edge HTMLRewriter: first-byte SEO injection + active 4-season Zero-FOUC injection
    const contentType = mutableHeaders.get('content-type') || '';
    const isHtmlResponse = isDocumentRequest && contentType.includes('text/html');
    const isHashedViteAsset =
      assetResponse.status === 200 &&
      !isHtmlResponse &&
      url.pathname.startsWith('/assets/');

    if (isHashedViteAsset) {
      mutableHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (isHtmlResponse) {
      mutableHeaders.set('Cache-Control', 'no-cache');
    }

    if (isHtmlResponse && typeof HTMLRewriter === 'function') {
      try {
        const edgeStartMs = Date.now();
        const kvBinding = env.CORE_CACHE_KV || env.KV;
        const [{ config: seasonConfig }, { config: seoConfig }] = await Promise.all([
          loadSeasonConfigAtEdge(kvBinding),
          loadSeoConfigAtEdge(kvBinding),
        ]);
        const resolvedSeason = resolveActiveSeason(seasonConfig, Date.now());
        let resolvedSeo = resolveSeoForUrl(url, seoConfig);
        let ogType: 'website' | 'article' = 'website';

        // First-Byte Dynamic Article SEO for `/bai-viet/:slug` (resolved from Cloudflare D1/KV)
        const articleMatch = url.pathname.match(/^\/bai-viet\/([a-zA-Z0-9_-]{2,140})\/?$/);
        if (articleMatch) {
          const articleSeo = await resolveArticleFirstByteSeo(
            decodeURIComponent(articleMatch[1]),
            seoConfig.canonicalOrigin || env.APP_URL || url.origin,
            workerEnv,
            url.searchParams.get('lang') === 'en' ? 'en' : 'vi'
          );
          if (articleSeo) {
            ogType = 'article';
            resolvedSeo = {
              ...resolvedSeo,
              title: articleSeo.title,
              description: articleSeo.description,
              canonicalUrl: articleSeo.canonicalUrl,
              ogTitle: articleSeo.title,
              ogDescription: articleSeo.description,
              ogUrl: articleSeo.canonicalUrl,
              ogImage: articleSeo.ogImage,
              ogImageAlt: articleSeo.ogImageAlt,
              jsonLdGraph: articleSeo.jsonLdGraph,
              isPrivateRoute: false,
            };
          }
        }

        // First-Byte Dynamic Demo Engine SEO for `/mau/:slug`
        const demoPackMatch = url.pathname.match(/^\/mau\/([a-zA-Z0-9_-]{2,80})\/?$/);
        if (demoPackMatch) {
          const demoSeo = await resolveDemoPackFirstByteSeo(
            decodeURIComponent(demoPackMatch[1]),
            seoConfig.canonicalOrigin || env.APP_URL || url.origin,
            workerEnv,
            url.searchParams.get('lang') === 'en' ? 'en' : 'vi'
          );
          if (demoSeo) {
            resolvedSeo = {
              ...resolvedSeo,
              title: demoSeo.title,
              description: demoSeo.description,
              canonicalUrl: demoSeo.canonicalUrl,
              ogTitle: demoSeo.title,
              ogDescription: demoSeo.description,
              ogUrl: demoSeo.canonicalUrl,
              ogImage: demoSeo.ogImage,
              ogImageAlt: demoSeo.ogImageAlt,
              isPrivateRoute: false,
            };
          }
        }
        const durMs = Math.max(0, Date.now() - edgeStartMs);

        // Always emit X-Robots-Tag header for search crawlers (especially noindex on private/admin routes)
        mutableHeaders.set('X-Robots-Tag', resolvedSeo.robots);

        const timingParts: string[] = [];
        if (resolvedSeason.enabled) {
          mutableHeaders.set('X-CF-Season', resolvedSeason.season);
          timingParts.push(`cf-season;dur=${durMs};desc="${resolvedSeason.season}"`);
        }
        if (seoConfig.enabled && seoConfig.enableEdgeHtmlRewriter) {
          mutableHeaders.set('X-CF-SEO', resolvedSeo.isPrivateRoute ? 'noindex-private' : 'edge-rewritten');
          timingParts.push(`cf-seo;dur=${durMs}`);
        }
        if (timingParts.length > 0) {
          mutableHeaders.set('Server-Timing', timingParts.join(', '));
        }

        const shouldRewriteSeo = seoConfig.enabled && seoConfig.enableEdgeHtmlRewriter;
        if (resolvedSeason.enabled || shouldRewriteSeo) {
          const baseResp = new Response(assetResponse.body, {
            status: assetResponse.status,
            statusText: assetResponse.statusText,
            headers: mutableHeaders,
          });

          let rewriter = new HTMLRewriter().on('html', {
            element(el) {
              if (resolvedSeason.enabled) {
                el.setAttribute('data-season', resolvedSeason.season);
              }
              if (shouldRewriteSeo) {
                el.setAttribute('lang', resolvedSeo.lang);
              }
            },
          });

          if (shouldRewriteSeo) {
            // Cleanly replace static head tags with Edge-resolved route-accurate SEO metadata
            rewriter = rewriter
              .on('title', {
                element(el) {
                  el.setInnerContent(resolvedSeo.title, { html: false });
                },
              })
              .on('meta[name="description"]', { element(el) { el.remove(); } })
              .on('meta[name="keywords"]', { element(el) { el.remove(); } })
              .on('meta[name="robots"]', { element(el) { el.remove(); } })
              .on('meta[property^="og:"]', { element(el) { el.remove(); } })
              .on('meta[name^="twitter:"]', { element(el) { el.remove(); } })
              .on('meta[name="google-site-verification"]', { element(el) { el.remove(); } })
              .on('meta[name="msvalidate.01"]', { element(el) { el.remove(); } })
              .on('link[rel="canonical"]', { element(el) { el.remove(); } })
              .on('link[rel="alternate"][hreflang]', { element(el) { el.remove(); } })
              .on('script#static-seo-jsonld', { element(el) { el.remove(); } })
              .on('script#edge-seo-jsonld', { element(el) { el.remove(); } });
          }

          rewriter = rewriter.on('head', {
            element(el) {
              if (resolvedSeason.enabled) {
                // Allowlisted scalar season identifier only
                el.append(
                  `<meta name="cf-season-edge" content="${resolvedSeason.season}" data-remaining-ms="${resolvedSeason.remainingMs}" data-server-ms="${resolvedSeason.serverNowMs}" />`,
                  { html: true }
                );
              }
              if (shouldRewriteSeo) {
                const tags: string[] = [
                  `<meta name="description" content="${escapeHtmlAttr(resolvedSeo.description)}" />`,
                  `<meta name="robots" content="${escapeHtmlAttr(resolvedSeo.robots)}" />`,
                ];
                if (resolvedSeo.keywords) {
                  tags.push(
                    `<meta name="keywords" content="${escapeHtmlAttr(resolvedSeo.keywords)}" />`
                  );
                }
                if (!resolvedSeo.isPrivateRoute) {
                  tags.push(
                    `<link rel="canonical" href="${escapeHtmlAttr(resolvedSeo.canonicalUrl)}" />`
                  );
                  for (const alt of resolvedSeo.hreflangLinks) {
                    tags.push(
                      `<link rel="alternate" hreflang="${escapeHtmlAttr(alt.hreflang)}" href="${escapeHtmlAttr(alt.href)}" />`
                    );
                  }
                  tags.push(
                    `<meta property="og:type" content="${ogType}" />`,
                    `<meta property="og:site_name" content="${escapeHtmlAttr(resolvedSeo.ogSiteName)}" />`,
                    `<meta property="og:locale" content="${escapeHtmlAttr(resolvedSeo.ogLocale)}" />`,
                    `<meta property="og:title" content="${escapeHtmlAttr(resolvedSeo.ogTitle)}" />`,
                    `<meta property="og:description" content="${escapeHtmlAttr(resolvedSeo.ogDescription)}" />`,
                    `<meta property="og:url" content="${escapeHtmlAttr(resolvedSeo.ogUrl)}" />`,
                    `<meta property="og:image" content="${escapeHtmlAttr(resolvedSeo.ogImage)}" />`,
                    `<meta property="og:image:alt" content="${escapeHtmlAttr(resolvedSeo.ogImageAlt)}" />`,
                    `<meta name="twitter:card" content="${escapeHtmlAttr(resolvedSeo.twitterCard)}" />`,
                    `<meta name="twitter:title" content="${escapeHtmlAttr(resolvedSeo.ogTitle)}" />`,
                    `<meta name="twitter:description" content="${escapeHtmlAttr(resolvedSeo.ogDescription)}" />`,
                    `<meta name="twitter:image" content="${escapeHtmlAttr(resolvedSeo.ogImage)}" />`
                  );
                  if (resolvedSeo.twitterSite) {
                    tags.push(
                      `<meta name="twitter:site" content="${escapeHtmlAttr(resolvedSeo.twitterSite)}" />`
                    );
                  }
                  if (resolvedSeo.googleSiteVerification) {
                    tags.push(
                      `<meta name="google-site-verification" content="${escapeHtmlAttr(resolvedSeo.googleSiteVerification)}" />`
                    );
                  }
                  if (resolvedSeo.bingSiteVerification) {
                    tags.push(
                      `<meta name="msvalidate.01" content="${escapeHtmlAttr(resolvedSeo.bingSiteVerification)}" />`
                    );
                  }
                  if (resolvedSeo.jsonLdGraph) {
                    tags.push(
                      `<script type="application/ld+json" id="edge-seo-jsonld">${safeJsonLdStringify(resolvedSeo.jsonLdGraph)}</script>`
                    );
                  }
                }
                el.append(tags.join('\n'), { html: true });
              }
            },
          });

          return rewriter.transform(baseResp);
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
