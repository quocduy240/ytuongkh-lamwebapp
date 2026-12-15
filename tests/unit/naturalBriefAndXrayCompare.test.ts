import { describe, expect, it, vi, afterEach } from 'vitest';
import { parseNaturalBrief } from '../../src/utils/naturalBriefParser.ts';
import {
  buildXrayReportKvKey,
  compareWebsitesXray,
  scoreWebsiteXraySnapshot,
  XRAY_COMPARE_ID_REGEX,
} from '../../src/edge/websiteXrayEngine.ts';
import { evaluateLeadIntent } from '../../src/edge/leadIntentScorer.ts';
import {
  handleHealthAndSeoRoutes,
  serveDynamicLlmsTxt,
} from '../../src/edge/routes/healthAndSeoRoutes.ts';
import { renderHomeSsrHtml } from '../../src/edge/edgeSsrRenderer.ts';
import { detectAuditRoute } from '../../src/utils/appRouteMatcher.ts';
import {
  normalizeReferralCode,
  REFERRAL_TTL_MS,
} from '../../src/utils/referralAttribution.ts';
import type { D1DatabaseLike } from '../../src/edge/cloudflareDb.ts';
import type { EdgeEnv } from '../../src/edge/routes/routeContext.ts';

type MemoryKvLike = NonNullable<EdgeEnv['CORE_CACHE_KV']>;

function createMemoryKv(): { kv: MemoryKvLike; store: Map<string, string> } {
  const store = new Map<string, string>();
  const kv: MemoryKvLike = {
    async get(key: string) {
      return store.get(key) ?? null;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
  };
  return { kv, store };
}

describe('1-Sentence Natural Brief Parser (parseNaturalBrief)', () => {
  it('parses nail salon brief with brand, city, phone, and industrySlug accurately', () => {
    const start = performance.now();
    const res = parseNaturalBrief('Tiệm Nail Hoa Sen ở Đà Nẵng 0905123456 cần đặt lịch');
    const elapsedMs = performance.now() - start;

    expect(res.industrySlug).toBe('nail-spa');
    expect(res.brandName).toBe('Tiệm Nail Hoa Sen');
    expect(res.city).toBe('Đà Nẵng');
    expect(res.phone).toBe('0905123456');
    expect(elapsedMs).toBeLessThan(20);
  });

  it('parses dental clinic brief with +84 phone normalization and Mekong city', () => {
    const res = parseNaturalBrief(
      'Mình mở phòng khám nha khoa An Tâm ở Cần Thơ, số +84 912 345 678, cần đặt lịch và bảng giá'
    );

    expect(res.industrySlug).toBe('nha-khoa');
    expect(res.brandName).toContain('An Tâm');
    expect(res.city).toBe('Cần Thơ');
    expect(res.phone).toBe('0912345678');
  });

  it('parses cafe brief in TP.HCM with alias detection', () => {
    const res = parseNaturalBrief('Quán cà phê Mộc tại Sài Gòn muốn làm menu QR đặt món');

    expect(res.industrySlug).toBe('cafe-fnb');
    expect(res.city).toBe('TP.HCM');
    expect(res.brandName).toContain('Mộc');
    expect(res.phone).toBe('');
  });
});

describe('X-Ray 2.0 Competitor Side-by-Side Comparison', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('computes 5-pillar deltas, competitorAdvantagesVi, and winningPlanVi deterministically', () => {
    const slowPrimary = scoreWebsiteXraySnapshot(
      {
        requestedUrl: 'http://webcu.vn',
        finalUrl: 'http://webcu.vn/',
        statusCode: 200,
        ttfbMs: 920,
        htmlBytes: 180 * 1024,
        headers: {},
        html: '<html><head><title>Web Cu</title></head><body><img src="/a.jpg"><img src="/b.png"></body></html>',
      },
      'xray-primary001'
    );

    const fastCompetitor = scoreWebsiteXraySnapshot(
      {
        requestedUrl: 'https://doithu-top.vn',
        finalUrl: 'https://doithu-top.vn/',
        statusCode: 200,
        ttfbMs: 180,
        htmlBytes: 42 * 1024,
        headers: {
          'content-encoding': 'br',
          'cache-control': 'public, max-age=600',
          'strict-transport-security': 'max-age=31536000',
          'x-content-type-options': 'nosniff',
          'content-security-policy': "default-src 'self'",
        },
        html: [
          '<!doctype html><html><head>',
          '<meta name="viewport" content="width=device-width, initial-scale=1">',
          '<title>Nha Khoa Đối Thủ Top 1 — Niềng Răng Uy Tín</title>',
          '<meta name="description" content="Phòng khám nha khoa tiêu chuẩn quốc tế với quy trình đặt lịch trực tuyến nhanh chóng và minh bạch.">',
          '<link rel="canonical" href="https://doithu-top.vn/">',
          '<meta property="og:title" content="Nha Khoa Đối Thủ Top 1">',
          '<meta property="og:image" content="https://doithu-top.vn/og.webp">',
          '<script type="application/ld+json">{"@context":"https://schema.org"}</script>',
          '</head><body><h1>Nha Khoa Đối Thủ</h1><img src="/a.webp" width="800" height="600" loading="lazy"></body></html>',
        ].join(''),
      },
      'xray-competitor1'
    );

    const comparison = compareWebsitesXray(slowPrimary, fastCompetitor);

    expect(XRAY_COMPARE_ID_REGEX.test(comparison.id)).toBe(true);
    expect(comparison.deltas.ttfbDeltaMs).toBe(740);
    expect(comparison.deltas.overallDelta).toBeLessThan(0);
    expect(comparison.deltas.speedDelta).toBeLessThan(0);
    expect(comparison.deltas.seoDelta).toBeLessThan(0);
    expect(comparison.deltas.securityDelta).toBeLessThan(0);
    expect(comparison.competitorAdvantagesVi.length).toBeGreaterThanOrEqual(2);
    expect(comparison.competitorAdvantagesVi.join(' ')).toContain('740 ms');
    expect(comparison.competitorAdvantagesVi.join(' ')).toContain('JSON-LD');
    expect(comparison.winningPlanVi).toHaveLength(3);
  });

  it('blocks SSRF internal competitorUrl immediately on POST /api/xray/compare', async () => {
    const { kv } = createMemoryKv();
    const req = new Request('https://ytuongkh.duyvo.win/api/xray/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        primaryUrl: 'https://example.com',
        competitorUrl: 'http://127.0.0.1/admin',
      }),
    });

    const resp = await handleHealthAndSeoRoutes({
      request: req,
      url: new URL(req.url),
      pathname: '/api/xray/compare',
      method: 'POST',
      env: { CORE_CACHE_KV: kv },
      corsHeaders: {},
      publicWidgetCors: {},
      clientIp: '198.51.100.10',
      projectId: 'demo-proj',
    });

    expect(resp).not.toBeNull();
    expect(resp!.status).toBe(400);
    const data = (await resp!.json()) as { ok: boolean; error: string };
    expect(data.ok).toBe(false);
    expect(data.error).toContain('SSRF');
  });

  it('reuses cached primaryAuditId, persists xcmp-... in KV, and serves it back on GET /api/xray/report/:id', async () => {
    const { kv } = createMemoryKv();
    const cachedPrimary = scoreWebsiteXraySnapshot(
      {
        requestedUrl: 'https://myclinic.vn',
        finalUrl: 'https://myclinic.vn/',
        statusCode: 200,
        ttfbMs: 850,
        htmlBytes: 150 * 1024,
        headers: {},
        html: '<html><head><title>Phòng Khám A</title></head><body><img src="/hero.jpg"></body></html>',
      },
      'xray-cached1234'
    );
    await kv.put(buildXrayReportKvKey(cachedPrimary.id), JSON.stringify(cachedPrimary));

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Phòng Khám Đối Thủ B — Dịch Vụ Nha Khoa</title><script type="application/ld+json">{}</script></head><body><h1>Đối Thủ B</h1></body></html>',
        {
          status: 200,
          headers: {
            'content-type': 'text/html; charset=utf-8',
            'content-encoding': 'br',
            'strict-transport-security': 'max-age=31536000',
          },
        }
      )
    );

    const compareReq = new Request('https://ytuongkh.duyvo.win/api/xray/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        primaryAuditId: cachedPrimary.id,
        competitorUrl: 'https://competitor-b.vn',
      }),
    });

    const compareResp = await handleHealthAndSeoRoutes({
      request: compareReq,
      url: new URL(compareReq.url),
      pathname: '/api/xray/compare',
      method: 'POST',
      env: { CORE_CACHE_KV: kv, APP_URL: 'https://ytuongkh.duyvo.win' },
      corsHeaders: {},
      publicWidgetCors: {},
      clientIp: '198.51.100.11',
      projectId: 'demo-proj',
    });

    expect(compareResp).not.toBeNull();
    expect(compareResp!.status).toBe(200);
    const compareData = (await compareResp!.json()) as {
      ok: boolean;
      id: string;
      shareUrl: string;
      comparison: { primaryReport: { id: string }; competitorReport: { domain: string } };
    };
    expect(compareData.ok).toBe(true);
    expect(XRAY_COMPARE_ID_REGEX.test(compareData.id)).toBe(true);
    expect(compareData.shareUrl).toBe(`https://ytuongkh.duyvo.win/audit/${compareData.id}`);
    expect(compareData.comparison.primaryReport.id).toBe('xray-cached1234');
    expect(compareData.comparison.competitorReport.domain).toBe('competitor-b.vn');

    // Verify route matcher accepts xcmp-... URL
    expect(detectAuditRoute(`/audit/${compareData.id}`)).toEqual({ auditId: compareData.id });

    // Verify GET /api/xray/report/:id reads back the persisted comparison report
    const getReq = new Request(`https://ytuongkh.duyvo.win/api/xray/report/${compareData.id}`, {
      method: 'GET',
    });
    const getResp = await handleHealthAndSeoRoutes({
      request: getReq,
      url: new URL(getReq.url),
      pathname: `/api/xray/report/${compareData.id}`,
      method: 'GET',
      env: { CORE_CACHE_KV: kv },
      corsHeaders: {},
      publicWidgetCors: {},
      clientIp: '198.51.100.11',
      projectId: 'demo-proj',
    });

    expect(getResp).not.toBeNull();
    expect(getResp!.status).toBe(200);
    const reloaded = (await getResp!.json()) as {
      ok: boolean;
      kind: string;
      comparison?: { id: string };
    };
    expect(reloaded.ok).toBe(true);
    expect(reloaded.kind).toBe('comparison');
    expect(reloaded.comparison?.id).toBe(compareData.id);
  });
});

describe('Referral Attribution Bonus & E-E-A-T Case Studies', () => {
  it('adds +10 trust points and client_referral flag in evaluateLeadIntent when referralCode is valid', () => {
    const baseInput = {
      fullName: 'Nguyễn Minh Quân',
      brandName: 'Nha Khoa Minh Quân',
      phoneZalo: '0905123456',
      industry: 'Nha khoa',
      clientVisionSummary: 'Cần website đặt lịch khám nha khoa và bảng giá dịch vụ rõ ràng.',
      behaviorTelemetry: {
        activeFocusMs: 14_000,
        totalFormMs: 18_000,
        keystrokeCount: 24,
        backspaceCount: 3,
        pasteCount: 0,
        fieldTouchCount: 4,
      },
    };

    const withoutRef = evaluateLeadIntent(baseInput);
    const withRef = evaluateLeadIntent({ ...baseInput, referralCode: 'TESTREF01' });

    expect(withRef.score).toBe(Math.min(100, withoutRef.score + 10));
    expect(withRef.flags).toContain('client_referral');
    expect(withoutRef.flags).not.toContain('client_referral');
  });

  it('normalizes referral codes strictly and exposes 30-day TTL constant', () => {
    expect(normalizeReferralCode('  ytk-ref_01  ')).toBe('YTK-REF_01');
    expect(normalizeReferralCode('ab')).toBe('');
    expect(REFERRAL_TTL_MS).toBe(30 * 24 * 60 * 60 * 1000);
  });

  it('includes approved public Case Studies (rating >= 4) in /llms.txt and Homepage Edge SSR', async () => {
    const fakeCaseStudyRow = {
      id: 'deal_001',
      brand_name: 'Nha Khoa An Tâm',
      industry: 'Nha khoa',
      demo_url: 'https://ytuongkh.duyvo.win/mau/nha-khoa',
      qa_comparison_json: JSON.stringify({
        demoScore: 97,
        oldScore: 48,
        speedGainPct: 64,
      }),
      client_rating: 5,
      client_testimonial: 'Web tải cực nhanh, khách đặt lịch tăng rõ rệt sau 2 tuần.',
      referral_code: 'ANTAM2026',
      updated_at: '2026-05-01T10:00:00.000Z',
    };

    const mockDb: D1DatabaseLike = {
      prepare(sql: string) {
        return {
          bind(..._args: unknown[]) {
            return this;
          },
          async first() {
            return null;
          },
          async all<T>() {
            if (sql.includes('FROM deal_rooms') && sql.includes('allow_public_case_study = 1')) {
              return { success: true, results: [fakeCaseStudyRow as unknown as T] };
            }
            return { success: true, results: [] };
          },
          async run() {
            return { success: true, results: [] };
          },
        };
      },
    };

    const llmsResp = await serveDynamicLlmsTxt(
      new Request('https://ytuongkh.duyvo.win/llms.txt'),
      { DB: mockDb, APP_URL: 'https://ytuongkh.duyvo.win' }
    );
    expect(llmsResp.status).toBe(200);
    const llmsText = await llmsResp.text();
    expect(llmsText).toContain('## Dự án khách hàng đã nghiệm thu');
    expect(llmsText).toContain('Nha Khoa An Tâm');
    expect(llmsText).toContain('5/5 sao');
    expect(llmsText).toContain('48 → 97/100');

    const homeHtml = renderHomeSsrHtml('https://ytuongkh.duyvo.win', 'vi', [], [], [
      {
        brandName: 'Nha Khoa An Tâm',
        industry: 'Nha khoa',
        demoUrl: 'https://ytuongkh.duyvo.win/mau/nha-khoa',
        demoScore: 97,
        oldScore: 48,
        clientRating: 5,
        clientTestimonial: 'Web tải cực nhanh <script>alert(1)</script>',
      },
    ]);
    expect(homeHtml).toContain('Dự án khách hàng đã nghiệm thu');
    expect(homeHtml).toContain('Nha Khoa An Tâm');
    expect(homeHtml).not.toContain('<script>');
  });
});
