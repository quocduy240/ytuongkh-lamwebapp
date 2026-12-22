import { beforeEach, describe, expect, it } from 'vitest';
import {
  ADVANCED_FEATURE_CATALOG,
  estimateSelectedFeaturesPriceAndEta,
  formatCompactVndPrice,
} from '../../src/data/demoFeatureCatalog';
import {
  computeSnapshotDeviceHash,
  createDemoSnapshotD1,
  getDemoSnapshotWithTrackingD1,
  resetInMemoryDemoSnapshotsForTest,
  validateCreateSnapshotPayload,
} from '../../src/edge/demoSnapshotsDb';
import {
  getFunnelAttributionSummaryD1,
  recordFunnelAttributionD1,
  resetInMemoryFunnelAttributionForTest,
} from '../../src/edge/funnelAttributionDb';
import { evaluateLeadIntent } from '../../src/edge/leadIntentScorer';
import {
  buildPaymentStallZaloScript,
  buildRadarLevelDedupKvKey,
  buildStarterKitCreditZaloScript,
} from '../../src/edge/leadAlertNotifier';
import { computeDealRoomEffectivePricing, type DealRoomRecord } from '../../src/types/dealRoom';
import { detectSnapshotRoute } from '../../src/utils/appRouteMatcher';

describe('v5 Funnel Engine: Outcome Pricing, Zero-PII Snapshots, Credit-Back, Radar & Attribution', () => {
  beforeEach(() => {
    resetInMemoryDemoSnapshotsForTest();
    resetInMemoryFunnelAttributionForTest();
  });

  it('populates businessOutcomeVi & computes live price/ETA deltas for selected features', () => {
    expect(ADVANCED_FEATURE_CATALOG.every((f) => Boolean(f.businessOutcomeVi))).toBe(true);
    const est = estimateSelectedFeaturesPriceAndEta(['adv-booking-realtime', 'adv-vietqr-checkout']);
    expect(est.estimatedMinVnd).toBeGreaterThanOrEqual(3_900_000);
    expect(est.estimatedMaxVnd).toBeGreaterThanOrEqual(est.estimatedMinVnd);
    expect(est.estimatedDays).toBeGreaterThanOrEqual(5);
    expect(formatCompactVndPrice(4_900_000)).toBe('4.9tr');
  });

  it('strips phone/email PII from Share-to-Boss snapshots and tracks unique devices', async () => {
    const validated = validateCreateSnapshotPayload({
      slug: 'nha-khoa',
      themeId: 'minimal_modern',
      overrides: {
        brandName: 'Nha Khoa An Tâm 0987654321 test@gmail.com',
        tagline: 'Gọi ngay 0909123456 hoặc info@clinic.vn để đặt lịch',
        accent: '#0F766E',
      },
      selectedFeatures: ['adv-booking-realtime'],
      estimatedMinVnd: 5_900_000,
      estimatedMaxVnd: 7_500_000,
      estimatedDays: 6,
      parentDealToken: 'deal_token_123456',
    });

    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    expect(validated.data.overrides.brandName).not.toContain('0987654321');
    expect(validated.data.overrides.brandName).not.toContain('test@gmail.com');
    expect(validated.data.overrides.tagline).not.toContain('0909123456');
    expect(validated.data.overrides.tagline).not.toContain('info@clinic.vn');

    const created = await createDemoSnapshotD1(null, null, validated.data);
    expect(detectSnapshotRoute(`/snap/${created.shortId}`)).toEqual({ shortId: created.shortId });

    const dev1 = await computeSnapshotDeviceHash('1.2.3.4', 'Mobile Safari', '2026-12-21');
    const dev2 = await computeSnapshotDeviceHash('5.6.7.8', 'Desktop Chrome', '2026-12-21');

    const view1 = await getDemoSnapshotWithTrackingD1(null, null, created.shortId, {
      countView: true,
      deviceHash: dev1,
    });
    expect(view1.isNewDevice).toBe(true);
    expect(view1.snapshot?.uniqueDevices).toBe(1);

    const view2Same = await getDemoSnapshotWithTrackingD1(null, null, created.shortId, {
      countView: true,
      deviceHash: dev1,
    });
    expect(view2Same.isNewDevice).toBe(false);
    expect(view2Same.snapshot?.uniqueDevices).toBe(1);

    const view3Boss = await getDemoSnapshotWithTrackingD1(null, null, created.shortId, {
      countView: true,
      deviceHash: dev2,
    });
    expect(view3Boss.isNewDevice).toBe(true);
    expect(view3Boss.snapshot?.uniqueDevices).toBe(2);
    expect(view3Boss.snapshot?.views).toBe(3);
  });

  it('deducts verified $10 Starter Kit credit-back 100% from Deal Room total and deposit', () => {
    const baseDeal: DealRoomRecord = {
      id: 'deal-1',
      dealToken: 'tok_credit_test_01',
      requestCode: 'YT-2026-8888',
      clientName: 'Anh Nam',
      brandName: 'Nha Khoa An Tâm',
      industry: 'Nha khoa',
      tierName: 'Lite MVP',
      totalVnd: 4_900_000,
      depositPct: 30,
      depositVnd: 1_470_000,
      bankCode: 'MB',
      accountNumber: '0123456789',
      accountName: 'DUY VO',
      demoUrl: 'https://ytuongkh.duyvo.win/mau/nha-khoa',
      oldSiteUrl: '',
      launchEtaLabel: '5 ngày',
      offerExpiresAt: '2026-12-23T00:00:00.000Z',
      status: 'active',
      approvedAt: '',
      approvedByName: '',
      approvalNote: '',
      depositReference: '',
      qaComparison: null,
      roiEstimate: {
        monthlyLeadsEst: 40,
        conversionLiftPct: 35,
        hoursSavedPerMonth: 25,
        monthlyValueVnd: 18_000_000,
        paybackWeeks: 2,
      },
      viewCount: 1,
      lastViewedAt: '2026-12-21T00:00:00.000Z',
      totalTimeSec: 45,
      clientRating: 0,
      clientTestimonial: '',
      allowPublicCaseStudy: false,
      referralCode: '',
      starterKitOrderCode: 'KIT-778899',
      starterKitCreditVnd: 250_000,
      createdAt: '2026-12-21T00:00:00.000Z',
      updatedAt: '2026-12-21T00:00:00.000Z',
    };

    const pricing = computeDealRoomEffectivePricing(baseDeal);
    expect(pricing.starterKitCreditVnd).toBe(250_000);
    expect(pricing.effectiveTotalVnd).toBe(4_650_000);
    expect(pricing.effectiveDepositVnd).toBe(1_220_000);
  });

  it('boosts lead intent score for X-Ray, BOFU, stakeholder views and forces P1_HOT_VIP for Starter Kit buyers', () => {
    const base = evaluateLeadIntent({
      fullName: 'Nguyễn Minh Quân',
      brandName: 'Nha Khoa Minh Quân',
      phoneZalo: '0987123456',
      clientVisionSummary: 'Cần làm website đặt lịch nha khoa có bảng giá và tích hợp Zalo.',
    });

    const boosted = evaluateLeadIntent({
      fullName: 'Nguyễn Minh Quân',
      brandName: 'Nha Khoa Minh Quân',
      phoneZalo: '0987123456',
      clientVisionSummary: 'Cần làm website đặt lịch nha khoa có bảng giá và tích hợp Zalo.',
      sourceAuditId: 'xray-1234abcd',
      bofuReadPct: 75,
      stakeholderViews: 2,
    });

    expect(boosted.score).toBeGreaterThan(base.score);
    expect(boosted.flags).toContain('from_xray_audit');
    expect(boosted.flags).toContain('bofu_article_engaged');
    expect(boosted.flags).toContain('multi_stakeholder_review');

    const kitBuyer = evaluateLeadIntent({
      fullName: 'Anh Huy',
      brandName: 'Huy Coffee',
      phoneZalo: '0912345678',
      starterKitPaid: true,
    });
    expect(kitBuyer.tier).toBe('P1_URGENT');
    expect(kitBuyer.score).toBeGreaterThanOrEqual(92);
    expect(kitBuyer.vipTag).toBe('P1_HOT_VIP');
    expect(kitBuyer.crmPriority).toBe('vip');
  });

  it('aggregates Funnel Attribution Ledger by channel, industry, article, and starter kit', async () => {
    await recordFunnelAttributionD1(null, {
      funnelSessionId: 'sess_001',
      entryChannel: 'seo_article',
      industrySlug: 'nha-khoa',
      sourceArticleSlug: 'bang-gia-web-nha-khoa',
      sketchToken: 'sk_001',
      outcomeStatus: 'sketch_created',
    });
    await recordFunnelAttributionD1(null, {
      funnelSessionId: 'sess_001',
      entryChannel: 'seo_article',
      industrySlug: 'nha-khoa',
      starterKitOrderCode: 'KIT-112233',
      dealToken: 'deal_001',
      outcomeStatus: 'deposit_paid',
      depositVnd: 1_220_000,
    });

    const summary = await getFunnelAttributionSummaryD1(null);
    expect(summary.totalSessions).toBe(1);
    expect(summary.starterKitPaidCount).toBe(1);
    expect(summary.totalDepositVnd).toBe(1_220_000);
    expect(summary.byChannel[0]?.channel).toBe('seo_article');
    expect(summary.byArticle[0]?.articleSlug).toBe('bang-gia-web-nha-khoa');
    expect(summary.byIndustry[0]?.industrySlug).toBe('nha-khoa');
  });

  it('builds deterministic Radar L3/L4 dedup keys and Vietnamese Zalo closing scripts', () => {
    expect(buildRadarLevelDedupKvKey('tok_abc', 'L3')).toBe('alert:radar:L3:tok_abc');
    expect(buildRadarLevelDedupKvKey('tok_abc', 'L4')).toBe('alert:radar:L4:tok_abc');
    const kitScript = buildStarterKitCreditZaloScript({
      brandName: 'Nha Khoa An Tâm',
      orderCode: 'KIT-123456',
      creditVnd: 250_000,
    });
    expect(kitScript).toContain('KIT-123456');
    expect(kitScript).toContain('250.000 đ');

    const stallScript = buildPaymentStallZaloScript({
      clientName: 'Anh Nam',
      brandName: 'Nha Khoa An Tâm',
      requestCode: 'YT-999',
      depositVnd: 1_220_000,
    });
    expect(stallScript).toContain('Nha Khoa An Tâm');
    expect(stallScript).toContain('1.220.000 đ');
  });
});
