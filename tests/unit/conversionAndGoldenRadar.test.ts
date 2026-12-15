import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { personalizeDemoPack } from '../../src/demoEngine/personalizePack';
import { loadSeedDemoPack } from '../../src/data/demoPacks';
import { recommendPricingTierIndex } from '../../src/components/PricingGuide';
import type { FrontendPricingTierConfig } from '../../src/types/ideaForm';
import {
  buildGoldenMomentDedupKvKey,
  buildGoldenMomentZaloScript,
  dispatchLeadAlert,
  formatLeadAlertMessage,
  shouldTriggerGoldenMoment,
} from '../../src/edge/leadAlertNotifier';
import { runGoldenMomentAndFollowUpCron } from '../../src/edge/routes/refinementAndCrmRoutes';

describe('Co-Edit Inline Demo Personalization', () => {
  it('applies heroHeadline, heroSubheadline, brandName, phone, and accentHex immutably with XSS stripping', async () => {
    const seedPack = await loadSeedDemoPack('nha-khoa');
    expect(seedPack).not.toBeNull();
    if (!seedPack) return;

    const originalHero = seedPack.blocks.find((b) => b.type === 'hero');
    const originalHeadline =
      originalHero && originalHero.type === 'hero' ? originalHero.data.headline.vi : '';

    const customized = personalizeDemoPack(seedPack, {
      brandName: 'Nha Khoa Minh Châu <script>alert(1)</script>',
      phone: '0909 888 777',
      accentHex: '#0F766E',
      heroHeadline: '<b>Nụ cười rạng rỡ</b> chuẩn y khoa 2026',
      heroSubheadline: 'Đặt lịch khám nhanh trong 30 giây, miễn phí chụp phim CT ConeBeam.',
    });

    expect(customized.brandName).toBe('Nha Khoa Minh Châu');
    expect(customized.customAccentHex).toBe('#0F766E');

    const hero = customized.blocks.find((b) => b.type === 'hero');
    expect(hero?.type).toBe('hero');
    if (hero && hero.type === 'hero') {
      expect(hero.data.headline.vi).toBe('Nụ cười rạng rỡ chuẩn y khoa 2026');
      expect(hero.data.subheadline.vi).toBe(
        'Đặt lịch khám nhanh trong 30 giây, miễn phí chụp phim CT ConeBeam.'
      );
    }

    const contact = customized.blocks.find((b) => b.type === 'contact');
    if (contact && contact.type === 'contact') {
      expect(contact.data.phoneDisplay).toBe('0909 888 777');
    }

    // Original seed pack remains completely unmutated
    const seedHeroAfter = seedPack.blocks.find((b) => b.type === 'hero');
    if (seedHeroAfter && seedHeroAfter.type === 'hero') {
      expect(seedHeroAfter.data.headline.vi).toBe(originalHeadline);
    }
  });
});

describe('PricingGuide Mini-Quiz Recommender', () => {
  const sampleTiers: FrontendPricingTierConfig[] = [
    {
      id: 't1',
      websiteType: 'landing_page',
      nameVi: 'Landing Page / Shop nhỏ',
      nameEn: 'Landing / Small Shop',
      priceLabelVi: '3 – 6 triệu',
      priceLabelEn: '$150 – $250',
      timelineVi: '3–5 ngày',
      timelineEn: '3–5 days',
      featuresVi: ['Chuẩn di động'],
      featuresEn: ['Mobile ready'],
      highlighted: false,
      enabled: true,
    },
    {
      id: 't2',
      websiteType: 'company_booking',
      nameVi: 'Website Công ty / Phòng khám',
      nameEn: 'Company / Clinic Website',
      priceLabelVi: '7 – 15 triệu',
      priceLabelEn: '$300 – $650',
      timelineVi: '5–10 ngày',
      timelineEn: '5–10 days',
      featuresVi: ['Đặt lịch tự động'],
      featuresEn: ['Auto booking'],
      highlighted: true,
      enabled: true,
    },
    {
      id: 't3',
      websiteType: 'custom_webapp',
      nameVi: 'Hệ thống / WebApp riêng',
      nameEn: 'Custom WebApp',
      priceLabelVi: 'Từ 18 triệu',
      priceLabelEn: 'From $800',
      timelineVi: '2–4 tuần',
      timelineEn: '2–4 weeks',
      featuresVi: ['Quản trị D1'],
      featuresEn: ['D1 Admin'],
      highlighted: false,
      enabled: true,
    },
  ];

  it('returns -1 when no scale is selected', () => {
    expect(recommendPricingTierIndex(sampleTiers, null)).toBe(-1);
  });

  it('matches each of the 3 Mini-Quiz scales to the right package tier', () => {
    expect(recommendPricingTierIndex(sampleTiers, 'solo_shop')).toBe(0);
    expect(recommendPricingTierIndex(sampleTiers, 'company_clinic')).toBe(1);
    expect(recommendPricingTierIndex(sampleTiers, 'custom_system')).toBe(2);
  });
});

describe('Golden Moment Radar & Edge Cron Digest', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('evaluates shouldTriggerGoldenMoment strictly for active rooms >= 2 views or >= 90s', () => {
    expect(shouldTriggerGoldenMoment({ status: 'active', viewCount: 2, totalTimeSec: 15 })).toBe(true);
    expect(shouldTriggerGoldenMoment({ status: 'active', viewCount: 1, totalTimeSec: 95 })).toBe(true);
    expect(shouldTriggerGoldenMoment({ status: 'active', viewCount: 1, totalTimeSec: 45 })).toBe(false);
    expect(shouldTriggerGoldenMoment({ status: 'approved', viewCount: 5, totalTimeSec: 300 })).toBe(false);
    expect(shouldTriggerGoldenMoment({ status: 'completed', viewCount: 4, totalTimeSec: 200 })).toBe(false);
  });

  it('formats golden_moment alert with Zalo closing script and deduplicates for 12h in KV', async () => {
    const kvStore = new Map<string, string>();
    const kv = {
      get: vi.fn(async (k: string) => kvStore.get(k) ?? null),
      put: vi.fn(async (k: string, v: string) => {
        kvStore.set(k, v);
      }),
    };

    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const payload = {
      eventType: 'golden_moment' as const,
      requestCode: 'DW-2026-999',
      brandName: 'Nha Khoa An Tâm',
      clientName: 'Chị Lan',
      dealToken: 'tok_golden_test_01',
      totalVnd: 12_000_000,
      depositVnd: 4_800_000,
      viewCount: 3,
      totalTimeSec: 130,
      dealUrl: 'https://ytuongkh.duyvo.win/?deal=tok_golden_test_01',
    };

    const formatted = formatLeadAlertMessage(payload);
    expect(formatted.priority).toBe('HOT');
    expect(formatted.headline).toContain('GOLDEN MOMENT');
    expect(formatted.text).toContain('3 lượt xem · 130 giây');
    expect(formatted.text).toContain('Kịch bản nhắn Zalo chốt đơn');
    expect(
      buildGoldenMomentZaloScript({
        clientName: 'Chị Lan',
        brandName: 'Nha Khoa An Tâm',
        requestCode: 'DW-2026-999',
      })
    ).toContain('Chào Chị Lan');

    const env = {
      TELEGRAM_BOT_TOKEN: 'bot-token-test',
      TELEGRAM_CHAT_ID: '123456',
      CORE_CACHE_KV: kv,
    };

    const first = await dispatchLeadAlert(env, payload);
    expect(first.dispatched).toBe(true);
    expect(first.telegramSent).toBe(true);
    expect(kv.put).toHaveBeenCalledWith(
      buildGoldenMomentDedupKvKey('tok_golden_test_01'),
      expect.any(String),
      { expirationTtl: 12 * 60 * 60 }
    );

    // Second dispatch within 12h must be deduplicated
    const second = await dispatchLeadAlert(env, payload);
    expect(second.dispatched).toBe(false);
    expect(second.skippedReason).toBe('deduplicated');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('scans active Deal Rooms in Cron and dispatches golden_moment + consolidated daily_followup_digest', async () => {
    const nowMs = Date.parse('2026-12-15T09:00:00.000Z');
    const mockRows = [
      {
        deal_token: 'tok_cron_golden',
        request_code: 'DW-G1',
        client_name: 'Anh Minh',
        brand_name: 'Minh Dental',
        demo_url: 'https://ytuongkh.duyvo.win/mau/nha-khoa',
        old_site_url: '',
        tier_name: 'Pro',
        total_vnd: 10_000_000,
        deposit_pct: 40,
        deposit_vnd: 4_000_000,
        launch_eta_label: '5-7 ngày',
        bank_code: 'MB',
        account_number: '0123456789',
        account_name: 'DUY VO',
        status: 'active',
        offer_expires_at: '2026-12-17T09:00:00.000Z',
        view_count: 3,
        total_time_sec: 125,
        created_at: '2026-12-15T05:00:00.000Z',
        updated_at: '2026-12-15T08:30:00.000Z',
      },
      {
        deal_token: 'tok_cron_d1',
        request_code: 'DW-D1',
        client_name: 'Chị Hoa',
        brand_name: 'Hoa Spa',
        demo_url: 'https://ytuongkh.duyvo.win/mau/spa-tham-my',
        old_site_url: '',
        tier_name: 'Standard',
        total_vnd: 6_000_000,
        deposit_pct: 40,
        deposit_vnd: 2_400_000,
        launch_eta_label: '3-5 ngày',
        bank_code: 'MB',
        account_number: '0123456789',
        account_name: 'DUY VO',
        status: 'active',
        offer_expires_at: '2026-12-16T09:00:00.000Z',
        view_count: 1,
        total_time_sec: 30,
        created_at: '2026-12-14T02:00:00.000Z', // 31h ago -> D+1
        updated_at: '2026-12-14T02:00:00.000Z',
      },
      {
        deal_token: 'tok_cron_d3',
        request_code: 'DW-D3',
        client_name: 'Anh Tuấn',
        brand_name: 'Tuấn Nội Thất',
        demo_url: 'https://ytuongkh.duyvo.win/mau/noi-that',
        old_site_url: '',
        tier_name: 'Pro',
        total_vnd: 12_000_000,
        deposit_pct: 40,
        deposit_vnd: 4_800_000,
        launch_eta_label: '7 ngày',
        bank_code: 'MB',
        account_number: '0123456789',
        account_name: 'DUY VO',
        status: 'active',
        offer_expires_at: '2026-12-13T09:00:00.000Z',
        view_count: 1,
        total_time_sec: 20,
        created_at: '2026-12-11T08:00:00.000Z', // > 72h ago -> D+3
        updated_at: '2026-12-11T08:00:00.000Z',
      },
    ];

    const kvStore = new Map<string, string>();
    const mockDb = {
      prepare: vi.fn((sql: string) => ({
        bind: vi.fn((..._args: unknown[]) => ({
          all: vi.fn(async () => ({
            results: sql.includes('FROM deal_rooms') ? mockRows : [],
          })),
          first: vi.fn(async () => null),
          run: vi.fn(async () => ({ success: true })),
        })),
        run: vi.fn(async () => ({ success: true })),
      })),
    };

    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const env = {
      DB: mockDb,
      CORE_CACHE_KV: {
        get: vi.fn(async (k: string) => kvStore.get(k) ?? null),
        put: vi.fn(async (k: string, v: string) => {
          kvStore.set(k, v);
        }),
      },
      TELEGRAM_BOT_TOKEN: 'bot-token-cron',
      TELEGRAM_CHAT_ID: '999999',
      APP_URL: 'https://ytuongkh.duyvo.win',
    } as unknown as Parameters<typeof runGoldenMomentAndFollowUpCron>[0];

    const firstRun = await runGoldenMomentAndFollowUpCron(env, nowMs);
    expect(firstRun.goldenCount).toBe(1);
    expect(firstRun.d1Count).toBe(1);
    expect(firstRun.d3Count).toBe(1);
    expect(firstRun.digestSent).toBe(true);
    // 1 golden_moment alert + 1 daily_followup_digest = 2 Telegram calls
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Second run same day -> both golden_moment (12h) and daily digest (20h) are deduped
    const secondRun = await runGoldenMomentAndFollowUpCron(env, nowMs + 60_000);
    expect(secondRun.digestSent).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
