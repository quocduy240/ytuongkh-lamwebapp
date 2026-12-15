import { describe, expect, it } from 'vitest';
import {
  EDGE_SSR_CRITICAL_CSS,
  SSR_MAX_BYTES,
  escapeHtml,
  markdownToSafeSemanticHtml,
  renderArticleSsrHtml,
  renderDemoPackSsrHtml,
  renderHomeSsrHtml,
  sanitizePreloadImageUrl,
} from '../../src/edge/edgeSsrRenderer';
import {
  buildArticleSsrCacheKey,
  buildDemoSsrCacheKey,
  buildHomeSsrCacheKey,
  invalidateEdgeSsrCache,
  resolveDemoPackFirstByteSeo,
  resolveHomeFirstByteSsr,
} from '../../src/edge/router';
import { buildSecurityHeaders } from '../../src/edge/security';
import { loadAllSeedDemoPacks, loadSeedDemoPack } from '../../src/data/demoPacks';
import { summarizeIndustryPack } from '../../src/types/demoEngine';
import workerEntry from '../../src/worker/index';

function createMemoryKv() {
  const store = new Map<string, { value: string; ttl?: number }>();
  const deletedKeys: string[] = [];
  return {
    store,
    deletedKeys,
    kv: {
      async get(key: string): Promise<string | null> {
        return store.get(key)?.value ?? null;
      },
      async put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void> {
        store.set(key, { value, ttl: options?.expirationTtl });
      },
      async delete(key: string): Promise<void> {
        deletedKeys.push(key);
        store.delete(key);
      },
    },
  };
}

describe('Bước 2 — Edge SSR Semantic HTML, KV Cache, Route-Aware LCP & Tightened CSP', () => {
  describe('P1-1: Pure Edge SSR Semantic HTML Renderer & XSS safety', () => {
    it('renders Homepage semantic HTML with h1, 12 industry demo links, and latest posts within 45KB', async () => {
      const packs = await loadAllSeedDemoPacks();
      const summaries = packs.map((p) => summarizeIndustryPack(p));
      const posts = [
        {
          slug: 'tai-sao-web-tai-cham-mat-khach',
          title: 'Tại sao web tải chậm làm mất khách hàng',
          excerpt: 'Phân tích tốc độ tải trang và tỷ lệ chuyển đổi trên di động.',
        },
        {
          slug: 'huong-dan-seo-first-byte-cloudflare',
          title: 'Hướng dẫn SEO First-Byte trên Cloudflare Workers',
          excerpt: 'Bơm ngữ nghĩa HTML ngay từ byte đầu tiên.',
        },
      ];

      const html = renderHomeSsrHtml('https://ytuongkh.duyvo.win', 'vi', summaries, posts);
      expect(html).toContain('data-edge-ssr="home"');
      expect(html).toContain('class="essr-shell"');
      expect(html).toContain('class="essr-header"');
      expect(html).toContain('class="essr-hero"');
      expect(html).toContain('class="essr-hero-stage"');
      expect(html).toContain('class="essr-grid"');
      expect(html).toContain('<h1>');
      expect(html).toContain('/mau/nail-spa');
      expect(html).toContain('/mau/nha-khoa');
      expect(html).toContain('/bai-viet/tai-sao-web-tai-cham-mat-khach');
      expect(new TextEncoder().encode(html).byteLength).toBeLessThanOrEqual(SSR_MAX_BYTES);

      // Verify compact critical CSS with isolated .essr-* prefix
      expect(EDGE_SSR_CRITICAL_CSS).toContain('.essr-header{');
      expect(EDGE_SSR_CRITICAL_CSS).toContain('.essr-hero{');
      expect(EDGE_SSR_CRITICAL_CSS).toContain('.essr-hero-stage{');
      expect(EDGE_SSR_CRITICAL_CSS).toContain('.essr-grid{');
      expect(EDGE_SSR_CRITICAL_CSS).toContain('.essr-article');
      expect(new TextEncoder().encode(EDGE_SSR_CRITICAL_CSS).byteLength).toBeLessThan(3500);
    });

    it('renders Article semantic HTML cleanly, strips CMS_BLOCK markers, and neutralizes XSS payloads', () => {
      const html = renderArticleSsrHtml(
        'https://ytuongkh.duyvo.win',
        'vi',
        {
          slug: 'bai-viet-mau',
          title: 'Tiêu đề <script>alert("xss")</script> an toàn',
          excerpt: 'Mô tả ngắn <img src=x onerror=alert(1)>',
          content: [
            '## Mục lớn 1',
            'Đoạn văn giới thiệu **đậm** và [liên kết](https://example.com).',
            '<!--CMS_BLOCK:blk_0-->',
            '- Ý chính 1 với <script>evil()</script>',
            '- Ý chính 2',
            '### Mục nhỏ 1.1',
            'Nội dung chi tiết cuối bài.',
          ].join('\n'),
          category: 'Hiệu năng Web',
          authorName: 'Duy Võ',
          publishedAt: '2026-04-01T08:00:00Z',
          coverImageUrl: 'javascript:alert(1)',
          faqItems: [{ q: 'Câu hỏi 1?', a: 'Trả lời 1.' }],
        },
        [{ slug: 'bai-lien-quan', title: 'Bài viết liên quan' }]
      );

      expect(html).toContain('data-edge-ssr="article"');
      expect(html).toContain('<article>');
      expect(html).toContain('<h1>Tiêu đề &lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; an toàn</h1>');
      expect(html).toContain('<h2>Mục lớn 1</h2>');
      expect(html).toContain('<h3>Mục nhỏ 1.1</h3>');
      expect(html).toContain('<ul><li>Ý chính 1 với &lt;script&gt;evil()&lt;/script&gt;</li><li>Ý chính 2</li></ul>');
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('CMS_BLOCK');
      expect(html).not.toContain('javascript:');
      expect(html).toContain('/bai-viet/bai-lien-quan');
      expect(html).toContain('<dt>Câu hỏi 1?</dt><dd>Trả lời 1.</dd>');
      expect(new TextEncoder().encode(html).byteLength).toBeLessThanOrEqual(SSR_MAX_BYTES);
    });

    it('renders Demo Pack semantic HTML with services, interactive features, FAQ, and related industry links', async () => {
      const pack = await loadSeedDemoPack('nail-spa');
      expect(pack).toBeTruthy();
      const allPacks = (await loadAllSeedDemoPacks()).map((p) => summarizeIndustryPack(p));

      const html = renderDemoPackSsrHtml('https://ytuongkh.duyvo.win', 'vi', pack!, allPacks);
      expect(html).toContain('data-edge-ssr="demo-pack"');
      expect(html).toContain('<h1>');
      expect(html).toContain(escapeHtml(pack!.brandName));
      expect(html).toContain('/mau/nha-khoa');
      expect(new TextEncoder().encode(html).byteLength).toBeLessThanOrEqual(SSR_MAX_BYTES);
    });

    it('sanitizes preload image URLs strictly and rejects unsafe schemes', () => {
      expect(sanitizePreloadImageUrl('/api/files/cms/cover.webp')).toBe('/api/files/cms/cover.webp');
      expect(sanitizePreloadImageUrl('https://ytuongkh.duyvo.win/og-cover.jpg')).toBe(
        'https://ytuongkh.duyvo.win/og-cover.jpg'
      );
      expect(sanitizePreloadImageUrl('javascript:alert(1)')).toBeNull();
      expect(sanitizePreloadImageUrl('data:image/svg+xml,<svg/>')).toBeNull();
      expect(sanitizePreloadImageUrl('//evil.com/x.jpg')).toBeNull();
      expect(markdownToSafeSemanticHtml('Line 1\n\n<script>bad()</script>')).not.toContain('<script>');
    });
  });

  describe('P1-2: KV Cache (TTL 900s) & Proactive Cache Invalidation', () => {
    it('caches Demo Pack SSR in KV on first request (d1-fresh) and serves kv-hit on second request', async () => {
      const mem = createMemoryKv();
      const pending: Promise<unknown>[] = [];
      const ctx = { waitUntil: (p: Promise<unknown>) => { pending.push(p); } };

      const first = await resolveDemoPackFirstByteSeo(
        'nail-spa',
        'https://ytuongkh.duyvo.win',
        { CORE_CACHE_KV: mem.kv },
        'vi',
        ctx
      );
      await Promise.all(pending);

      expect(first).toBeTruthy();
      expect(first!.cacheStatus).toBe('d1-fresh');
      expect(first!.ssrBodyHtml).toContain('data-edge-ssr="demo-pack"');
      const cacheKey = buildDemoSsrCacheKey('nail-spa', 'vi');
      expect(mem.store.get(cacheKey)?.ttl).toBe(900);

      const second = await resolveDemoPackFirstByteSeo(
        'nail-spa',
        'https://ytuongkh.duyvo.win',
        { CORE_CACHE_KV: mem.kv },
        'vi',
        ctx
      );
      expect(second).toBeTruthy();
      expect(second!.cacheStatus).toBe('kv-hit');
      expect(second!.ssrBodyHtml).toBe(first!.ssrBodyHtml);
    });

    it('caches Homepage SSR in KV and invalidates vi/en + article/demo + llms.txt keys on demand', async () => {
      const mem = createMemoryKv();
      const pending: Promise<unknown>[] = [];
      const ctx = { waitUntil: (p: Promise<unknown>) => { pending.push(p); } };

      const first = await resolveHomeFirstByteSsr(
        'https://ytuongkh.duyvo.win',
        { CORE_CACHE_KV: mem.kv },
        'vi',
        ctx
      );
      await Promise.all(pending);
      expect(first.ssrBodyHtml).toContain('data-edge-ssr="home"');

      const second = await resolveHomeFirstByteSsr(
        'https://ytuongkh.duyvo.win',
        { CORE_CACHE_KV: mem.kv },
        'vi',
        ctx
      );
      expect(second.cacheStatus).toBe('kv-hit');

      // Seed article & llms keys, then invalidate
      await mem.kv.put(buildArticleSsrCacheKey('bai-01', 'vi'), '{"ok":true}');
      await mem.kv.put(buildArticleSsrCacheKey('bai-01', 'en'), '{"ok":true}');
      await mem.kv.put(buildDemoSsrCacheKey('nail-spa', 'vi'), '{"ok":true}');
      await mem.kv.put('site:llms_txt:v1', 'cached');

      await invalidateEdgeSsrCache(
        { CORE_CACHE_KV: mem.kv },
        { home: true, articleSlugs: ['bai-01'], demoSlugs: ['nail-spa'], llmsTxt: true }
      );

      expect(mem.store.has(buildHomeSsrCacheKey('vi'))).toBe(false);
      expect(mem.store.has(buildHomeSsrCacheKey('en'))).toBe(false);
      expect(mem.store.has(buildArticleSsrCacheKey('bai-01', 'vi'))).toBe(false);
      expect(mem.store.has(buildArticleSsrCacheKey('bai-01', 'en'))).toBe(false);
      expect(mem.store.has(buildDemoSsrCacheKey('nail-spa', 'vi'))).toBe(false);
      expect(mem.store.has('site:llms_txt:v1')).toBe(false);
    });
  });

  describe('P1-3: Worker HTMLRewriter route-aware LCP preload & private route isolation', () => {
    it('strips homepage Hero preload on /mau/nail-spa, injects #root SSR, and never injects SSR on /admin', async () => {
      const mem = createMemoryKv();
      const recordedOps: Array<{ selector: string; action: string; arg?: string }> = [];

      // Minimal mock HTMLRewriter capturing selector registrations & invoking element handlers
      class MockHTMLRewriter {
        private handlers: Array<{
          selector: string;
          element?: (el: {
            setAttribute: (k: string, v: string) => unknown;
            setInnerContent: (c: string, opts?: { html?: boolean }) => unknown;
            append: (c: string, opts?: { html?: boolean }) => unknown;
            remove: () => unknown;
          }) => void;
        }> = [];

        on(selector: string, h: { element?: (el: never) => void }) {
          this.handlers.push({ selector, element: h.element as never });
          return this;
        }

        transform(resp: Response): Response {
          for (const h of this.handlers) {
            const el = {
              getAttribute(k: string) {
                if (h.selector === 'link[rel="preload"][as="image"]' && k === 'href') {
                  return '/assets/hero_slide_infinite_build_1796448073080.webp';
                }
                return null;
              },
              setAttribute(k: string, v: string) {
                recordedOps.push({ selector: h.selector, action: 'setAttribute', arg: `${k}=${v}` });
                return el;
              },
              setInnerContent(c: string) {
                recordedOps.push({ selector: h.selector, action: 'setInnerContent', arg: c });
                return el;
              },
              append(c: string) {
                recordedOps.push({ selector: h.selector, action: 'append', arg: c });
                return el;
              },
              remove() {
                recordedOps.push({ selector: h.selector, action: 'remove' });
                return el;
              },
            };
            h.element?.(el);
          }
          return resp;
        }
      }

      const globalAny = globalThis as unknown as { HTMLRewriter?: unknown };
      const prevRewriter = globalAny.HTMLRewriter;
      globalAny.HTMLRewriter = MockHTMLRewriter;

      try {
        const assets = {
          async fetch() {
            return new Response(
              '<!doctype html><html><head><title>App</title><link rel="preload" as="image" href="/assets/hero_slide_infinite_build_1796448073080.webp" fetchpriority="high" /></head><body><div id="root"></div></body></html>',
              { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            );
          },
        };
        const pending: Promise<unknown>[] = [];
        const ctx = {
          waitUntil: (p: Promise<unknown>) => { pending.push(p); },
          passThroughOnException: () => undefined,
        };

        // 1. /mau/nail-spa should remove homepage Hero preload and inject demo-pack SSR into div#root
        const demoRes = await workerEntry.fetch(
          new Request('https://ytuongkh.duyvo.win/mau/nail-spa', {
            headers: { 'user-agent': 'Mozilla/5.0' },
          }),
          { ASSETS: assets, CORE_CACHE_KV: mem.kv },
          ctx
        );
        await Promise.all(pending);

        expect(demoRes.status).toBe(200);
        expect(demoRes.headers.get('X-CF-SSR')).toBe('d1-fresh');
        expect(
          recordedOps.some(
            (op) => op.selector === 'link[rel="preload"][as="image"]' && op.action === 'remove'
          )
        ).toBe(true);
        expect(
          recordedOps.some(
            (op) =>
              op.selector === 'div#root' &&
              op.action === 'setInnerContent' &&
              Boolean(op.arg?.includes('data-edge-ssr="demo-pack"'))
          )
        ).toBe(true);

        expect(
          recordedOps.some(
            (op) =>
              op.selector === 'head' &&
              op.action === 'append' &&
              Boolean(op.arg?.includes('<style id="edge-ssr-critical">'))
          )
        ).toBe(true);

        // 1b. `/` homepage should inject #edge-ssr-critical AND sync Vite-preloaded Hero image into SSR <img>
        recordedOps.length = 0;
        const homeRes = await workerEntry.fetch(
          new Request('https://ytuongkh.duyvo.win/', {
            headers: { 'user-agent': 'Mozilla/5.0' },
          }),
          { ASSETS: assets, CORE_CACHE_KV: mem.kv },
          ctx
        );
        await Promise.all(pending);
        expect(homeRes.status).toBe(200);
        expect(
          recordedOps.some(
            (op) =>
              op.selector === 'head' &&
              op.action === 'append' &&
              Boolean(op.arg?.includes('<style id="edge-ssr-critical">'))
          )
        ).toBe(true);
        expect(
          recordedOps.some(
            (op) =>
              op.selector === 'div#root' &&
              op.action === 'setInnerContent' &&
              Boolean(
                op.arg?.includes(
                  'src="/assets/hero_slide_infinite_build_1796448073080.webp"'
                )
              )
          )
        ).toBe(true);

        // 2. /admin (private route) must NOT inject SSR into div#root or #edge-ssr-critical
        recordedOps.length = 0;
        const adminRes = await workerEntry.fetch(
          new Request('https://ytuongkh.duyvo.win/admin', {
            headers: { 'user-agent': 'Mozilla/5.0' },
          }),
          { ASSETS: assets, CORE_CACHE_KV: mem.kv },
          ctx
        );
        expect(adminRes.status).toBe(200);
        expect(adminRes.headers.get('X-CF-SSR')).toBeNull();
        expect(adminRes.headers.get('X-Robots-Tag')).toContain('noindex');
        expect(recordedOps.some((op) => op.selector === 'div#root')).toBe(false);
        expect(
          recordedOps.some(
            (op) =>
              op.selector === 'head' &&
              op.action === 'append' &&
              Boolean(op.arg?.includes('edge-ssr-critical'))
          )
        ).toBe(false);
      } finally {
        globalAny.HTMLRewriter = prevRewriter;
      }
    });
  });

  describe('P1-4: Tightened Content-Security-Policy without unsafe-eval', () => {
    it('omits unsafe-eval from script-src on HTML responses', () => {
      const headers = buildSecurityHeaders(false);
      const csp = headers['Content-Security-Policy'] || '';
      expect(csp).toContain("script-src 'self' 'unsafe-inline'");
      expect(csp).not.toContain('unsafe-eval');
    });
  });
});
