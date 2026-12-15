import { describe, it, expect } from 'vitest';
import {
  evaluateLeadIntent,
  inspectVietnamesePhone,
} from '../../src/edge/leadIntentScorer.ts';
import {
  buildCustomDemoKvKey,
  loadCustomDemoFromEdge,
  provisionInstantCloudflareDemo,
} from '../../src/edge/autoDemoPipeline.ts';
import type { EdgeEnv } from '../../src/edge/routes/routeContext.ts';

function createMemoryKv() {
  const store = new Map<string, string>();
  let putCalls = 0;
  return {
    store,
    get putCalls() {
      return putCalls;
    },
    kv: {
      get: async (key: string) => store.get(key) ?? null,
      put: async (key: string, value: string) => {
        putCalls += 1;
        store.set(key, value);
      },
      delete: async (key: string) => {
        store.delete(key);
      },
    },
  };
}

describe('Pure-Code Lead Intent Scorer (0 LLM tokens, < 5ms)', () => {
  it('validates real Vietnamese mobile numbers and rejects fake/placeholder sequences', () => {
    expect(inspectVietnamesePhone('0908 412 889').status).toBe('valid');
    expect(inspectVietnamesePhone('+84 932 775 190').status).toBe('valid');
    expect(inspectVietnamesePhone('0386123999').status).toBe('valid');

    expect(inspectVietnamesePhone('0900000000').status).toBe('fake');
    expect(inspectVietnamesePhone('0987654321').status).toBe('fake');
    expect(inspectVietnamesePhone('0123456789').status).toBe('fake');
    expect(inspectVietnamesePhone('0988888888').status).toBe('fake');
    expect(inspectVietnamesePhone('0901234567').status).toBe('fake');
    expect(inspectVietnamesePhone('12345').status).toBe('invalid');
  });

  it('classifies a thorough, high-intent lead as P1_URGENT (80-100, vip, alert + auto-demo)', () => {
    const start = performance.now();
    const res = evaluateLeadIntent({
      fullName: 'BS. Trần Thảo Vy',
      brandName: 'Nha khoa Thẩm mỹ Aura Smile',
      phoneZalo: '0932 775 190',
      email: 'dr.vy@aurasmile.vn',
      industry: 'Phòng khám nha khoa',
      websiteType: 'booking_service',
      clientVisionSummary:
        'Cần làm website phòng khám nha khoa có bảng giá niềng răng minh bạch, hồ sơ bác sĩ và đặt lịch khám đồng bộ Google Calendar cho khách đặt qua điện thoại.',
      existingDomain: 'aurasmile.vn',
      packageScope: 'Gói Website Phòng khám (9.500.000đ - 14.500.000đ)',
      timeline: 'urgent_1_2_weeks',
      behaviorTelemetry: {
        totalFormMs: 95_000,
        activeFocusMs: 68_000,
        keystrokeCount: 165,
        backspaceCount: 14,
        pasteCount: 0,
        fieldTouchCount: 7,
        exploredPricing: true,
        exploredDemo: true,
        intakeMode: 'full',
      },
    });
    const elapsedMs = performance.now() - start;

    expect(elapsedMs).toBeLessThan(20);
    expect(res.score).toBeGreaterThanOrEqual(80);
    expect(res.tier).toBe('P1_URGENT');
    expect(res.crmPriority).toBe('vip');
    expect(res.autoProvisionAllowed).toBe(true);
    expect(res.shouldAlertAdmin).toBe(true);
  });

  it('classifies a genuine quick-intake lead with real phone & clear need as P2_GENUINE', () => {
    const res = evaluateLeadIntent({
      fullName: 'Nguyễn Minh Quân',
      brandName: 'An Gia Coffee Roasters',
      phoneZalo: '0908412889',
      industry: 'Quán cà phê rang xay',
      websiteType: 'ecommerce',
      clientVisionSummary:
        'Làm menu QR đặt nước tại bàn và bán hạt cà phê rang mộc giao tận nơi ở Quận 3.',
      behaviorTelemetry: {
        totalFormMs: 36_000,
        activeFocusMs: 24_000,
        keystrokeCount: 64,
        backspaceCount: 4,
        pasteCount: 0,
        fieldTouchCount: 4,
        exploredPricing: false,
        exploredDemo: true,
        intakeMode: 'quick',
      },
    });

    expect(res.score).toBeGreaterThanOrEqual(55);
    expect(res.score).toBeLessThan(80);
    expect(res.tier).toBe('P2_GENUINE');
    expect(res.crmPriority).toBe('high');
    expect(res.autoProvisionAllowed).toBe(true);
    expect(res.shouldAlertAdmin).toBe(true);
  });

  it('classifies a brief exploratory lead as P3_EXPLORING (auto-demo allowed, admin alert muted)', () => {
    const res = evaluateLeadIntent({
      fullName: 'Lê Hoàng Nam',
      brandName: 'Nam Decor',
      phoneZalo: '0914 285 619',
      industry: 'Nội thất',
      websiteType: 'company_profile',
      clientVisionSummary: 'Xem mẫu tham khảo giá làm web giới thiệu công ty.',
      behaviorTelemetry: {
        totalFormMs: 14_000,
        activeFocusMs: 9_000,
        keystrokeCount: 24,
        backspaceCount: 0,
        pasteCount: 0,
        fieldTouchCount: 3,
        exploredPricing: false,
        exploredDemo: false,
        intakeMode: 'quick',
      },
    });

    expect(res.score).toBeGreaterThanOrEqual(30);
    expect(res.score).toBeLessThan(55);
    expect(res.tier).toBe('P3_EXPLORING');
    expect(res.crmPriority).toBe('standard');
    expect(res.autoProvisionAllowed).toBe(true);
    expect(res.shouldAlertAdmin).toBe(false);
  });

  it('classifies fast test/noise submission with fake phone & dummy strings as P4_NOISE_TEST', () => {
    const res = evaluateLeadIntent({
      fullName: 'test',
      brandName: 'abc',
      phoneZalo: '0900000000',
      industry: 'test',
      clientVisionSummary: 'test thu',
      elapsedSeconds: 3,
      behaviorTelemetry: {
        totalFormMs: 3_200,
        activeFocusMs: 2_100,
        keystrokeCount: 10,
        backspaceCount: 0,
        pasteCount: 1,
        fieldTouchCount: 2,
        exploredPricing: false,
        exploredDemo: false,
        intakeMode: 'quick',
      },
    });

    expect(res.score).toBeLessThan(30);
    expect(res.tier).toBe('P4_NOISE_TEST');
    expect(res.autoProvisionAllowed).toBe(false);
    expect(res.shouldAlertAdmin).toBe(false);
    expect(res.flags).toContain('fake_phone');
  });

  it('penalizes keyboard-smash gibberish, repeated chars, and heavy paste spam into P4_NOISE_TEST', () => {
    const res = evaluateLeadIntent({
      fullName: 'asdfg',
      brandName: 'aaaaaa',
      phoneZalo: '0987654321',
      clientVisionSummary: 'qwerty zxcvb hhhhhh',
      behaviorTelemetry: {
        totalFormMs: 4_500,
        activeFocusMs: 3_000,
        keystrokeCount: 3,
        backspaceCount: 0,
        pasteCount: 4,
        fieldTouchCount: 2,
        exploredPricing: false,
        exploredDemo: false,
        intakeMode: 'quick',
      },
    });

    expect(res.tier).toBe('P4_NOISE_TEST');
    expect(res.autoProvisionAllowed).toBe(false);
    expect(res.flags).toContain('heavy_paste_spam');
  });
});

describe('Dual-Speed Cloudflare Auto-Demo Pipeline (KV Provisioning & P4 Guard)', () => {
  it('provisions instant Cloudflare KV demo for P1 lead without leaking raw phone/email', async () => {
    const memKv = createMemoryKv();
    const env: EdgeEnv = {
      APP_URL: 'https://ytuongkh.duyvo.win',
      CORE_CACHE_KV: memKv.kv,
    };
    const brief = {
      requestCode: 'DVW-TEST-P1',
      fullName: 'BS. Trần Thảo Vy',
      brandName: 'Nha khoa Aura Smile',
      industry: 'Phòng khám nha khoa',
      websiteType: 'booking_service',
      preferredStyle: 'corporate_pro',
      clientVisionSummary: 'Website nha khoa có đặt lịch khám theo bác sĩ và bảng giá niềng răng.',
      phoneZalo: '0932775190',
      email: 'dr.vy@aurasmile.vn',
    };
    const intent = evaluateLeadIntent({
      fullName: brief.fullName,
      brandName: brief.brandName,
      phoneZalo: brief.phoneZalo,
      email: brief.email,
      industry: brief.industry,
      websiteType: brief.websiteType,
      clientVisionSummary: brief.clientVisionSummary,
      existingDomain: 'aurasmile.vn',
      behaviorTelemetry: {
        totalFormMs: 75_000,
        activeFocusMs: 50_000,
        keystrokeCount: 120,
        backspaceCount: 9,
        pasteCount: 0,
        fieldTouchCount: 6,
        exploredPricing: true,
        exploredDemo: true,
        intakeMode: 'full',
      },
    });

    const result = await provisionInstantCloudflareDemo({
      env,
      brief,
      intent,
      origin: 'https://ytuongkh.duyvo.win',
    });

    expect(result.provisioned).toBe(true);
    expect(result.mode).toBe('live_cloudflare');
    expect(result.demoId).toMatch(/^demoweb-[a-f0-9]{10}$/);
    expect(result.demoPath).toBe(`/preview/${result.demoId}`);
    expect(result.demoUrl).toBe(`https://ytuongkh.duyvo.win/preview/${result.demoId}`);
    expect(result.industrySlug).toBe('nha-khoa');
    expect(memKv.putCalls).toBe(1);

    // Ensure raw PII (phone/email) is NEVER stored inside public KV demo payload
    const rawKvString = memKv.store.get(buildCustomDemoKvKey(result.demoId!)) || '';
    expect(rawKvString).toContain('Nha khoa Aura Smile');
    expect(rawKvString).not.toContain('0932775190');
    expect(rawKvString).not.toContain('dr.vy@aurasmile.vn');

    // Ensure loadCustomDemoFromEdge reads back the exact record
    const loaded = await loadCustomDemoFromEdge(env, result.demoId!);
    expect(loaded).not.toBeNull();
    expect(loaded?.demoId).toBe(result.demoId);
    expect(loaded?.siteRecord.brandName).toBe('Nha khoa Aura Smile');
  });

  it('skips KV writes completely for P4_NOISE_TEST leads and returns static showcase fallback', async () => {
    const memKv = createMemoryKv();
    const env: EdgeEnv = {
      APP_URL: 'https://ytuongkh.duyvo.win',
      CORE_CACHE_KV: memKv.kv,
    };
    const brief = {
      requestCode: 'DVW-TEST-P4',
      fullName: 'test',
      brandName: 'abc',
      industry: 'test',
      clientVisionSummary: 'test thu',
      phoneZalo: '0900000000',
    };
    const intent = evaluateLeadIntent({
      fullName: brief.fullName,
      brandName: brief.brandName,
      phoneZalo: brief.phoneZalo,
      industry: brief.industry,
      clientVisionSummary: brief.clientVisionSummary,
      elapsedSeconds: 2,
      behaviorTelemetry: {
        totalFormMs: 2_500,
        activeFocusMs: 1_500,
        keystrokeCount: 8,
        backspaceCount: 0,
        pasteCount: 1,
        fieldTouchCount: 2,
        exploredPricing: false,
        exploredDemo: false,
        intakeMode: 'quick',
      },
    });

    expect(intent.tier).toBe('P4_NOISE_TEST');
    const result = await provisionInstantCloudflareDemo({
      env,
      brief,
      intent,
      origin: 'https://ytuongkh.duyvo.win',
    });

    expect(result.provisioned).toBe(false);
    expect(result.mode).toBe('static_fallback');
    expect(result.demoPath).toBe('/mau/minimal_modern');
    expect(memKv.putCalls).toBe(0);
  });
});
