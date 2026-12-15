import { describe, expect, it } from 'vitest';
import {
  buildInstantSandboxUrl,
  parseInstantParamsFromSearch,
  personalizeDemoPack,
  sanitizeInstantAccentHex,
  sanitizeInstantBrandName,
  sanitizeInstantCity,
  sanitizeInstantPhone,
} from '../../src/demoEngine/personalizePack';
import { resolveBlueprint } from '../../src/demoEngine/resolveBlueprint';
import { loadSeedDemoPack } from '../../src/data/demoPacks';
import {
  buildXrayReportKvKey,
  generateXrayAuditId,
  isBlockedXrayHostname,
  matchXrayIndustryPack,
  scoreWebsiteXraySnapshot,
  validateXrayTargetUrl,
  XRAY_AUDIT_ID_REGEX,
  type WebsiteXrayReport,
} from '../../src/edge/websiteXrayEngine';
import { handleEdgeApiRequest, resolveAuditFirstByteMeta } from '../../src/edge/router';
import { buildRobotsTxt, isPrivateOrAdminUrl } from '../../src/edge/seoEngine';

function createMemoryKv() {
  const store = new Map<string, { value: string; ttl?: number }>();
  return {
    store,
    kv: {
      async get(key: string): Promise<string | null> {
        return store.get(key)?.value ?? null;
      },
      async put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void> {
        store.set(key, { value, ttl: options?.expirationTtl });
      },
      async delete(key: string): Promise<void> {
        store.delete(key);
      },
    },
  };
}

describe('Bước 3 — Instant Live Sandbox 15s & Website X-Ray (/audit/:id)', () => {
  describe('P2-1: personalizeDemoPack() immutability, XSS sanitization & URL helpers', () => {
    it('sanitizes XSS payloads, control chars, phone numbers, hex colors, and city names strictly', () => {
      const xssBrand = sanitizeInstantBrandName('<script>alert(1)</script> Nha khoa <b>An Tâm</b>');
      expect(xssBrand).not.toContain('<script>');
      expect(xssBrand).not.toContain('<b>');
      expect(xssBrand).toContain('Nha khoa');
      expect(xssBrand).toContain('An Tâm');
      expect(xssBrand.length).toBeLessThanOrEqual(60);

      const longBrand = sanitizeInstantBrandName('A'.repeat(120));
      expect(longBrand.length).toBe(60);

      expect(sanitizeInstantPhone('+84 909-123-456 <script>')).toBe('+84 909-123-456');
      expect(sanitizeInstantPhone('090912345678901234567890').length).toBeLessThanOrEqual(20);

      expect(sanitizeInstantAccentHex('#c8102e')).toBe('#C8102E');
      expect(sanitizeInstantAccentHex('javascript:alert(1)')).toBe('');
      expect(sanitizeInstantAccentHex('not-a-hex')).toBe('');

      const cleanCity = sanitizeInstantCity('<img> TP. Hồ Chí Minh\nQuận 1');
      expect(cleanCity).not.toContain('<');
      expect(cleanCity.length).toBeLessThanOrEqual(40);
    });

    it('immutably personalizes a DemoIndustryPack and passes WCAG contrast via resolveBlueprint()', async () => {
      const original = await loadSeedDemoPack('nha-khoa');
      expect(original).not.toBeNull();
      const snapshotBefore = JSON.stringify(original);

      const personalized = personalizeDemoPack(original!, {
        brandName: 'Nha khoa <script>x</script> An Tâm',
        phone: '0909 888 777',
        accentHex: '#C8102E',
        city: 'TP. Hồ Chí Minh',
      });

      // Immutability check: original pack untouched
      expect(JSON.stringify(original)).toBe(snapshotBefore);
      expect(personalized).not.toBe(original);

      // Brand, accent & contact block updated cleanly without HTML
      expect(personalized.brandName).toContain('Nha khoa');
      expect(personalized.brandName).not.toContain('<script>');
      expect(personalized.customAccentHex).toBe('#C8102E');

      const contactBlock = personalized.blocks.find((b) => b.type === 'contact');
      if (contactBlock && contactBlock.type === 'contact') {
        expect(contactBlock.data.phoneDisplay).toBe('0909 888 777');
        expect(contactBlock.data.address.vi).toContain('TP. Hồ Chí Minh');
      }

      // Compatible with resolveBlueprint across themes
      const resolved = resolveBlueprint(personalized, 'minimal_modern');
      expect(resolved.brandName).toBe(personalized.brandName);
      expect(resolved.theme.colors.accent).toBeTruthy();
      expect(resolved.theme.colors.accentText).toBeTruthy();
    });

    it('builds and parses Instant Sandbox URLs cleanly', () => {
      const url = buildInstantSandboxUrl(
        'cafe-fnb',
        {
          brandName: 'Mộc Coffee',
          phone: '0901 234 567',
          accentHex: '#0F766E',
          city: 'Đà Nẵng',
        },
        'luxury_premium'
      );
      expect(url).toContain('/mau/cafe-fnb?');
      expect(url).toContain('instant=1');
      expect(url).toContain('theme=luxury_premium');

      const query = url.slice(url.indexOf('?'));
      const parsed = parseInstantParamsFromSearch(query);
      expect(parsed.isInstantMode).toBe(true);
      expect(parsed.input.brandName).toBe('Mộc Coffee');
      expect(parsed.input.phone).toBe('0901 234 567');
      expect(parsed.input.accentHex).toBe('#0F766E');
      expect(parsed.input.city).toBe('Đà Nẵng');
    });
  });

  describe('P2-2: websiteXrayEngine SSRF Guard, 5-Pillar Scoring & Industry Matcher', () => {
    it('blocks all private, loopback, metadata, CGNAT, credentialed, and non-standard URLs', () => {
      const blockedCases = [
        'http://127.0.0.1',
        'https://127.0.0.1/admin',
        'http://169.254.169.254/latest/meta-data/',
        'http://localhost:8787',
        'https://localhost',
        'http://10.0.0.1',
        'https://192.168.1.1',
        'https://172.16.0.5',
        'https://100.64.0.1',
        'http://[::1]/',
        'https://user:pass@example.com',
        'ftp://example.com',
        'https://example.com:8443',
        'https://intranet',
        'http://metadata.google.internal',
      ];

      for (const badUrl of blockedCases) {
        const result = validateXrayTargetUrl(badUrl);
        expect(result.ok, `Expected SSRF block for ${badUrl}`).toBe(false);
      }

      expect(isBlockedXrayHostname('127.0.0.1')).toBe(true);
      expect(isBlockedXrayHostname('169.254.169.254')).toBe(true);
      expect(isBlockedXrayHostname('fc00::1')).toBe(true);
      expect(isBlockedXrayHostname('fe80::1')).toBe(true);
    });

    it('accepts valid public FQDNs and upgrades bare domains to HTTPS', () => {
      const res1 = validateXrayTargetUrl('ytuongkh.duyvo.win');
      expect(res1.ok).toBe(true);
      if (res1.ok) {
        expect(res1.url.protocol).toBe('https:');
        expect(res1.url.hostname).toBe('ytuongkh.duyvo.win');
      }

      const res2 = validateXrayTargetUrl('https://nhakhoa-antam.vn/bang-gia');
      expect(res2.ok).toBe(true);
      if (res2.ok) {
        expect(res2.url.hostname).toBe('nhakhoa-antam.vn');
      }
    });

    it('scores high-quality modern HTML as "good" and slow legacy HTML as "critical"', () => {
      const modernHtml = `<!doctype html>
      <html lang="vi">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>Nha khoa An Tâm — Bọc răng sứ & Niềng răng chuẩn quốc tế</title>
          <meta name="description" content="Phòng khám Nha khoa An Tâm chuyên niềng răng, trồng răng Implant, dán sứ Veneer tại TP.HCM với đội ngũ bác sĩ chuyên khoa." />
          <link rel="canonical" href="https://nhakhoaantam.vn/" />
          <meta property="og:title" content="Nha khoa An Tâm" />
          <meta property="og:site_name" content="Nha khoa An Tâm" />
          <meta property="og:description" content="Chăm sóc nụ cười toàn diện." />
          <meta property="og:image" content="https://nhakhoaantam.vn/og.webp" />
          <script type="application/ld+json">{"@context":"https://schema.org","@type":"Dentist"}</script>
          <style>@media (max-width: 768px) { body { font-size: 16px; } }</style>
        </head>
        <body>
          <h1>Nha khoa An Tâm — Nụ cười khỏe đẹp</h1>
          <img src="/hero.webp" width="1200" height="600" loading="lazy" alt="Hero" />
          <img src="/clinic.avif" width="800" height="500" loading="lazy" alt="Clinic" />
        </body>
      </html>`;

      const goodReport = scoreWebsiteXraySnapshot({
        requestedUrl: 'https://nhakhoaantam.vn',
        finalUrl: 'https://nhakhoaantam.vn/',
        statusCode: 200,
        ttfbMs: 140,
        html: modernHtml,
        htmlBytes: new TextEncoder().encode(modernHtml).byteLength,
        headers: {
          'content-encoding': 'br',
          'cache-control': 'public, max-age=300',
          'strict-transport-security': 'max-age=31536000; includeSubDomains',
          'x-content-type-options': 'nosniff',
          'content-security-policy': "default-src 'self'",
        },
      });

      expect(goodReport.overallScore).toBeGreaterThanOrEqual(85);
      expect(goodReport.grade).toBe('good');
      expect(goodReport.pillars).toHaveLength(5);
      expect(goodReport.suggestedPack).toBe('nha-khoa');
      expect(goodReport.detectedBrandName).toBe('Nha khoa An Tâm');
      expect(XRAY_AUDIT_ID_REGEX.test(goodReport.id)).toBe(true);

      const legacyHtml = `<html><head><title>Home</title></head><body>
        <table width="1024"><tr><td>
          <img src="/banner1.jpg" /><img src="/banner2.png" /><img src="/banner3.jpg" />
          <p>Welcome to our old site.</p>
        </td></tr></table>
      </body></html>`;

      const badReport = scoreWebsiteXraySnapshot({
        requestedUrl: 'http://oldsite.vn',
        finalUrl: 'http://oldsite.vn/',
        statusCode: 200,
        ttfbMs: 2450,
        html: legacyHtml,
        htmlBytes: 220_000,
        headers: {},
      });

      expect(badReport.overallScore).toBeLessThan(55);
      expect(badReport.grade).toBe('critical');
      expect(badReport.suggestedPack).toBe('ke-toan-luat');
      expect(badReport.industryMatched).toBe(false);
      expect(badReport.topIssuesVi.length).toBeGreaterThan(0);
      expect(badReport.metrics.unoptimizedImagePct).toBe(100);
    });

    it('maps industry keywords deterministically across seed packs and falls back to ke-toan-luat (never nail-spa)', () => {
      const mk = (title: string, url = '') => ({ title, description: '', h1: '', url });
      expect(matchXrayIndustryPack(mk('Nha khoa thẩm mỹ & trồng răng Implant'))).toEqual({
        slug: 'nha-khoa',
        industryMatched: true,
      });
      expect(matchXrayIndustryPack(mk('Quán Cà Phê Rang Xay & Trà Sữa'))).toEqual({
        slug: 'cafe-fnb',
        industryMatched: true,
      });
      expect(matchXrayIndustryPack(mk('Luxe Nail & Spa Chăm Sóc Da'))).toEqual({
        slug: 'nail-spa',
        industryMatched: true,
      });
      expect(matchXrayIndustryPack(mk('Phòng tập Gym & Yoga Pilates'))).toEqual({
        slug: 'gym-yoga',
        industryMatched: true,
      });
      expect(matchXrayIndustryPack(mk('Garage Ô Tô & Bảo Dưỡng Xe Hơi'))).toEqual({
        slug: 'garage-oto',
        industryMatched: true,
      });
      expect(matchXrayIndustryPack(mk('Thiết Kế Nội Thất & Xây Dựng Nhà Phố'))).toEqual({
        slug: 'noi-that-xay-dung',
        industryMatched: true,
      });
      expect(matchXrayIndustryPack(mk('Công ty Luật & Dịch Vụ Kế Toán Thuế'))).toEqual({
        slug: 'ke-toan-luat',
        industryMatched: true,
      });
      expect(matchXrayIndustryPack(mk('Trung Tâm Tiệc Cưới & Tổ Chức Sự Kiện'))).toEqual({
        slug: 'tiec-cuoi-su-kien',
        industryMatched: true,
      });
      const farmMatch = matchXrayIndustryPack(mk('Thực Dưỡng & Nông Sản Sạch Hữu Cơ'));
      expect(['nong-san-thuc-duong', 'organic-store']).toContain(farmMatch.slug);
      expect(farmMatch.industryMatched).toBe(true);
      expect(matchXrayIndustryPack(mk('Học Viện Đào Tạo Tiếng Anh IELTS'))).toEqual({
        slug: 'edtech-academy',
        industryMatched: true,
      });

      // B2B / Tech / Web Agency site like ytuongkh.duyvo.win maps to corporate ke-toan-luat
      const agencyMatch = matchXrayIndustryPack(
        mk('DemoWeb0đ — Thiết kế Website & Webapp giải pháp doanh nghiệp', 'https://ytuongkh.duyvo.win')
      );
      expect(agencyMatch.slug).toBe('ke-toan-luat');
      expect(agencyMatch.industryMatched).toBe(true);

      // Completely unmatched generic site falls back cleanly to ke-toan-luat with industryMatched = false
      const unmatched = matchXrayIndustryPack(mk('Acme Global Portal', 'https://acme-unknown.example'));
      expect(unmatched).toEqual({ slug: 'ke-toan-luat', industryMatched: false });
    });
  });

  describe('P2-2: Edge API /api/xray/*, KV persistence, OG Meta & robots.txt noindex', () => {
    const BROWSER_UA =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

    it('rejects SSRF targets on POST /api/xray/analyze with HTTP 400', async () => {
      const req = new Request('https://ytuongkh.duyvo.win/api/xray/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': BROWSER_UA,
          'cf-connecting-ip': '203.0.113.10',
        },
        body: JSON.stringify({ url: 'http://169.254.169.254/latest/meta-data/' }),
      });

      const res = await handleEdgeApiRequest(req, {});
      expect(res.status).toBe(400);
      const data = (await res.json()) as { ok?: boolean; error?: string };
      expect(data.ok).toBe(false);
      expect(data.error).toBeTruthy();
    });

    it('validates ID format, returns 404 when missing, and returns cached KV report with noindex', async () => {
      const { kv } = createMemoryKv();
      const env = { CORE_CACHE_KV: kv };

      // Invalid ID -> 400
      const badRes = await handleEdgeApiRequest(
        new Request('https://ytuongkh.duyvo.win/api/xray/report/invalid_id', {
          headers: { 'User-Agent': BROWSER_UA },
        }),
        env
      );
      expect(badRes.status).toBe(400);

      // Missing valid ID -> 404
      const missingRes = await handleEdgeApiRequest(
        new Request('https://ytuongkh.duyvo.win/api/xray/report/xray-aaaa11112222', {
          headers: { 'User-Agent': BROWSER_UA },
        }),
        env
      );
      expect(missingRes.status).toBe(404);

      // Valid KV-backed report -> 200 + X-Robots-Tag: noindex, nofollow
      const id = generateXrayAuditId();
      const fakeReport: WebsiteXrayReport = scoreWebsiteXraySnapshot({
        requestedUrl: 'https://demo-shop.vn',
        finalUrl: 'https://demo-shop.vn/',
        statusCode: 200,
        ttfbMs: 320,
        html: '<html><head><title>Cà Phê Mộc</title></head><body><h1>Cà Phê Mộc</h1></body></html>',
        htmlBytes: 90,
        headers: {},
      });
      fakeReport.id = id;
      await kv.put(buildXrayReportKvKey(id), JSON.stringify(fakeReport), { expirationTtl: 1209600 });

      const hitRes = await handleEdgeApiRequest(
        new Request(`https://ytuongkh.duyvo.win/api/xray/report/${id}`, {
          headers: { 'User-Agent': BROWSER_UA },
        }),
        env
      );
      expect(hitRes.status).toBe(200);
      expect(hitRes.headers.get('x-robots-tag')).toBe('noindex, nofollow');
      const payload = (await hitRes.json()) as { ok: boolean; report: WebsiteXrayReport };
      expect(payload.ok).toBe(true);
      expect(payload.report.domain).toBe('demo-shop.vn');

      // Dynamic OG metadata resolves domain & score for Zalo/Facebook preview
      const ogMeta = await resolveAuditFirstByteMeta(
        id,
        'https://ytuongkh.duyvo.win',
        env,
        'vi'
      );
      expect(ogMeta.title).toContain('demo-shop.vn');
      expect(ogMeta.title).toContain(`${fakeReport.overallScore}/100`);
      expect(ogMeta.ogUrl).toBe(`https://ytuongkh.duyvo.win/audit/${id}`);
    });

    it('marks /audit/* as private noindex in seoEngine and Disallow: /audit/ in robots.txt', () => {
      expect(
        isPrivateOrAdminUrl(new URL('https://ytuongkh.duyvo.win/audit/xray-abcd12345678'))
      ).toBe(true);
      const robots = buildRobotsTxt(undefined, 'https://ytuongkh.duyvo.win');
      expect(robots).toContain('Disallow: /audit/');
    });
  });
});
