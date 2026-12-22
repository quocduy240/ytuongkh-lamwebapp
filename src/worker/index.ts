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
  type EdgeSsrCacheStatus,
  handleEdgeApiRequest,
  handleScheduledCron,
  resolveArticleFirstByteSeo,
  resolveAuditFirstByteMeta,
  resolveSnapshotFirstByteMeta,
  resolveDemoPackFirstByteSeo,
  resolveHomeFirstByteSsr,
  serveDynamicLlmsTxt,
  serveDynamicLlmsFullTxt,
  serveDynamicRobotsTxt,
  serveDynamicSitemapXml,
} from '../edge/router.ts';
import {
  EDGE_SSR_CRITICAL_CSS,
  HOME_SSR_HERO_FALLBACK_IMG,
  sanitizePreloadImageUrl,
} from '../edge/edgeSsrRenderer.ts';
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
  getAttribute?(name: string): string | null;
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

    // Dynamic Edge /llms.txt & /llms-full.txt for AI Search & Citation (GEO/AEO)
    if (url.pathname === '/llms.txt' && (request.method === 'GET' || request.method === 'HEAD')) {
      return serveDynamicLlmsTxt(request, workerEnv);
    }
    if (url.pathname === '/llms-full.txt' && (request.method === 'GET' || request.method === 'HEAD')) {
      return serveDynamicLlmsFullTxt(request, workerEnv);
    }

    // Prevent Soft-404 for legacy AI Studio markdown docs or unserved source/schema files
    if (
      url.pathname.startsWith('/assets/aistudio/') ||
      /\.(md|sql|map)$/i.test(url.pathname)
    ) {
      return new Response('Not Found', {
        status: 404,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Robots-Tag': 'noindex, nofollow',
          'Cache-Control': 'no-store, max-age=0',
          ...buildSecurityHeaders(false),
        },
      });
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

    // Cloudflare Edge HTMLRewriter: first-byte SEO + Semantic SSR (#root) + Route-aware LCP + 4-Season Zero-FOUC
    const contentType = mutableHeaders.get('content-type') || '';
    const isHtmlResponse = isDocumentRequest && contentType.includes('text/html');
    const isAssetPath = url.pathname.startsWith('/assets/');
    const isStaticFileRequest =
      isAssetPath || /\.(json|md|sql|map|js|mjs|css|webp|png|jpe?g|svg|ico|woff2?)$/i.test(url.pathname);

    // Never serve SPA index.html or immutable cache headers for missing/stale hashed chunks or static files
    if (isStaticFileRequest && (isHtmlResponse || assetResponse.status >= 400)) {
      return new Response('Not Found', {
        status: 404,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Robots-Tag': 'noindex, nofollow',
          'Cache-Control': 'no-store, max-age=0',
          ...secHeaders,
        },
      });
    }

    const isHashedViteAsset = assetResponse.status === 200 && !isHtmlResponse && isAssetPath;

    if (isHashedViteAsset) {
      mutableHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (isHtmlResponse) {
      mutableHeaders.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      mutableHeaders.set('Pragma', 'no-cache');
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
        let allowSocialPreviewOnNoindex = false;
        let ssrBodyHtml = '';
        let ssrCacheStatus: EdgeSsrCacheStatus | null = null;
        let routePreloadImageUrl: string | null = null;

        const lang: 'vi' | 'en' = url.searchParams.get('lang') === 'en' ? 'en' : 'vi';
        const canonicalOrigin = seoConfig.canonicalOrigin || env.APP_URL || url.origin;

        // Shareable Website X-Ray report (/audit/:id): strict noindex + dynamic OpenGraph preview for Zalo/FB
        const auditMatch = url.pathname.match(/^\/audit\/((?:xray|xcmp)-[a-z0-9]{8,16})\/?$/i);
        if (auditMatch) {
          const auditMeta = await resolveAuditFirstByteMeta(
            auditMatch[1],
            canonicalOrigin,
            workerEnv,
            lang
          );
          allowSocialPreviewOnNoindex = true;
          resolvedSeo = {
            ...resolvedSeo,
            title: auditMeta.title,
            description: auditMeta.description,
            robots: 'noindex, nofollow, noarchive',
            ogTitle: auditMeta.title,
            ogDescription: auditMeta.description,
            ogUrl: auditMeta.ogUrl,
            ogImage: auditMeta.ogImage,
            ogImageAlt: auditMeta.ogImageAlt,
            isPrivateRoute: true,
          };
        }

        // Share-to-Boss Demo Snapshot (/snap/:shortId): strict noindex, nofollow, noarchive + dynamic Zalo/FB OpenGraph card
        const snapMatch = url.pathname.match(/^\/snap\/([A-Za-z0-9_-]{8,24})\/?$/);
        if (snapMatch) {
          const snapMeta = await resolveSnapshotFirstByteMeta(
            snapMatch[1],
            canonicalOrigin,
            workerEnv,
            lang
          );
          allowSocialPreviewOnNoindex = true;
          resolvedSeo = {
            ...resolvedSeo,
            title: snapMeta.title,
            description: snapMeta.description,
            robots: 'noindex, nofollow, noarchive',
            ogTitle: snapMeta.title,
            ogDescription: snapMeta.description,
            ogUrl: snapMeta.ogUrl,
            ogImage: snapMeta.ogImage,
            ogImageAlt: snapMeta.ogImageAlt,
            isPrivateRoute: true,
          };
        }

        if (resolvedSeo.isPrivateRoute) {
          resolvedSeo = {
            ...resolvedSeo,
            robots: 'noindex, nofollow, noarchive',
          };
        }

        // Public Edge SSR + KV Cache resolution (never runs on private/admin/client/deal/audit routes)
        if (!resolvedSeo.isPrivateRoute) {
          const articleMatch = url.pathname.match(/^\/bai-viet\/([a-zA-Z0-9_-]{2,140})\/?$/);
          const demoPackMatch = url.pathname.match(/^\/mau\/([a-zA-Z0-9_-]{2,80})\/?$/);

          if (url.pathname === '/') {
            const homeSsr = await resolveHomeFirstByteSsr(canonicalOrigin, workerEnv, lang, ctx);
            ssrBodyHtml = homeSsr.ssrBodyHtml;
            ssrCacheStatus = homeSsr.cacheStatus;
          } else if (articleMatch) {
            const articleSeo = await resolveArticleFirstByteSeo(
              decodeURIComponent(articleMatch[1]),
              canonicalOrigin,
              workerEnv,
              lang,
              ctx
            );
            if (articleSeo) {
              ogType = 'article';
              ssrBodyHtml = articleSeo.ssrBodyHtml;
              ssrCacheStatus = articleSeo.cacheStatus;
              routePreloadImageUrl = sanitizePreloadImageUrl(articleSeo.preloadImageUrl);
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
            } else {
              ssrCacheStatus = 'fallback';
            }
          } else if (demoPackMatch) {
            const demoSeo = await resolveDemoPackFirstByteSeo(
              decodeURIComponent(demoPackMatch[1]),
              canonicalOrigin,
              workerEnv,
              lang,
              ctx
            );
            if (demoSeo) {
              ssrBodyHtml = demoSeo.ssrBodyHtml;
              ssrCacheStatus = demoSeo.cacheStatus;
              routePreloadImageUrl = sanitizePreloadImageUrl(demoSeo.preloadImageUrl);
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
            } else {
              ssrCacheStatus = 'fallback';
            }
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
        if (ssrCacheStatus) {
          mutableHeaders.set('X-CF-SSR', ssrCacheStatus);
        }
        if (timingParts.length > 0) {
          mutableHeaders.set('Server-Timing', timingParts.join(', '));
        }

        const shouldRewriteSeo = seoConfig.enabled && seoConfig.enableEdgeHtmlRewriter;
        const shouldStripHomeHeroPreload = url.pathname !== '/';
        const shouldInjectSsrRoot = Boolean(ssrBodyHtml) && !resolvedSeo.isPrivateRoute;

        if (
          resolvedSeason.enabled ||
          shouldRewriteSeo ||
          shouldStripHomeHeroPreload ||
          shouldInjectSsrRoot
        ) {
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

          // Route-aware LCP optimization:
          // - On non-home routes, strip homepage Hero preload.
          // - On `/`, capture the Vite-hashed Hero LCP preload href so SSR Hero img matches it 1:1.
          let detectedHomeHeroImgUrl: string | null = null;
          if (shouldStripHomeHeroPreload) {
            rewriter = rewriter.on('link[rel="preload"][as="image"]', {
              element(el) {
                el.remove();
              },
            });
          } else if (shouldInjectSsrRoot) {
            rewriter = rewriter.on('link[rel="preload"][as="image"]', {
              element(el) {
                if (!detectedHomeHeroImgUrl) {
                  detectedHomeHeroImgUrl = sanitizePreloadImageUrl(el.getAttribute?.('href'));
                }
              },
            });
          }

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
              if (routePreloadImageUrl && !resolvedSeo.isPrivateRoute) {
                el.append(
                  `<link rel="preload" as="image" href="${escapeHtmlAttr(routePreloadImageUrl)}" fetchpriority="high" />`,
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
                if (!resolvedSeo.isPrivateRoute || allowSocialPreviewOnNoindex) {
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
              if (shouldInjectSsrRoot) {
                el.append(`<style id="edge-ssr-critical">${EDGE_SSR_CRITICAL_CSS}</style>`, {
                  html: true,
                });
              }
            },
          });

          if (shouldInjectSsrRoot) {
            rewriter = rewriter.on('div#root', {
              element(el) {
                const finalSsrHtml =
                  url.pathname === '/' && detectedHomeHeroImgUrl
                    ? ssrBodyHtml.replace(
                        `src="${HOME_SSR_HERO_FALLBACK_IMG}"`,
                        `src="${escapeHtmlAttr(detectedHomeHeroImgUrl)}"`
                      )
                    : ssrBodyHtml;
                el.setInnerContent(finalSsrHtml, { html: true });
              },
            });
          }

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
