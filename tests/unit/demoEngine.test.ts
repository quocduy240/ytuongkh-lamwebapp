import { describe, expect, it } from 'vitest';
import nailSpaPack from '../../src/data/demoPacks/nail-spa.json';
import medicalClinicPack from '../../src/data/demoPacks/medical-clinic.json';
import edtechAcademyPack from '../../src/data/demoPacks/edtech-academy.json';
import organicStorePack from '../../src/data/demoPacks/organic-store.json';
import cafeFnbPack from '../../src/data/demoPacks/cafe-fnb.json';
import nhaKhoaPack from '../../src/data/demoPacks/nha-khoa.json';
import gymYogaPack from '../../src/data/demoPacks/gym-yoga.json';
import garageOtoPack from '../../src/data/demoPacks/garage-oto.json';
import keToanLuatPack from '../../src/data/demoPacks/ke-toan-luat.json';
import noiThatXayDungPack from '../../src/data/demoPacks/noi-that-xay-dung.json';
import nongSanThucDuongPack from '../../src/data/demoPacks/nong-san-thuc-duong.json';
import tiecCuoiSuKienPack from '../../src/data/demoPacks/tiec-cuoi-su-kien.json';
import {
  isSafeDemoImageUrl,
  isValidHexColor,
  validateIndustryPack,
  VALID_DEMO_THEME_IDS,
  type DemoIndustryPack,
  type DemoIndustryPackSummary,
} from '../../src/types/demoEngine';
import { loadAllSeedDemoPacks, SEED_DEMO_PACK_SLUGS } from '../../src/data/demoPacks';
import { resolveBlueprint } from '../../src/demoEngine/resolveBlueprint';
import { DEMO_THEMES, DEMO_THEME_LIST, themeToCssVars } from '../../src/demoEngine/themes';
import {
  ADVANCED_FEATURE_CATALOG,
  ALL_BLUEPRINT_FEATURES,
  POPULAR_CORE_FEATURES,
  getAdvancedFeaturesForIndustry,
  findCatalogFeatureById,
} from '../../src/data/demoFeatureCatalog';
import { matchPack } from '../../src/demoEngine/matchPack';
import { matchXrayIndustryPack } from '../../src/edge/websiteXrayEngine';
import { parseNaturalBrief } from '../../src/utils/naturalBriefParser';
import { buildSitemapXml } from '../../src/edge/seoEngine';
import {
  calculateCartTotals,
  calculateEstimateRange,
  computeDemoLoyaltyPoints,
  formatVnd,
  generateMonthAvailability,
  generateSlotAvailability,
  parseVndAmount,
} from '../../src/demoEngine/interactiveUtils';

const ALL_12_SEED_PACKS = [
  nailSpaPack,
  medicalClinicPack,
  edtechAcademyPack,
  organicStorePack,
  cafeFnbPack,
  nhaKhoaPack,
  gymYogaPack,
  garageOtoPack,
  keToanLuatPack,
  noiThatXayDungPack,
  nongSanThucDuongPack,
  tiecCuoiSuKienPack,
];

describe('validateIndustryPack', () => {
  it('accepts all 30 built-in industry packs as valid via lazy loaders', async () => {
    expect(SEED_DEMO_PACK_SLUGS.length).toBe(30);
    expect(ALL_12_SEED_PACKS.length).toBe(12);
    const loadedPacks = await loadAllSeedDemoPacks();
    expect(loadedPacks.length).toBe(30);

    const slugSet = new Set<string>();
    for (const pack of loadedPacks) {
      slugSet.add(pack.slug);
      const res = validateIndustryPack(pack);
      expect(
        res.ok,
        `Pack ${pack.slug} should be valid: ${res.ok ? '' : res.errors.join('; ')}`
      ).toBe(true);
      if (res.ok) {
        expect(res.pack.blocks.length).toBeGreaterThanOrEqual(6);
        expect(res.pack.status).toBe('published');
        expect(res.pack.recommendedThemes.length).toBeGreaterThanOrEqual(2);
      }
    }
    expect(slugSet.size).toBe(30);
  });

  it('registers 10 themes including 4 new industry-focused themes and resolves them cleanly', async () => {
    expect(VALID_DEMO_THEME_IDS.length).toBe(10);
    expect(DEMO_THEME_LIST.length).toBe(10);
    const newThemes = ['real_estate_gold', 'ocean_resort', 'streetwear_bold', 'tech_dark_pro'] as const;
    const allPacks = await loadAllSeedDemoPacks();
    const realEstatePack = allPacks.find((p) => p.slug === 'bat-dong-san');
    expect(realEstatePack).toBeTruthy();

    for (const themeId of newThemes) {
      expect(DEMO_THEMES[themeId]).toBeDefined();
      const resolved = resolveBlueprint(realEstatePack!, themeId);
      expect(resolved.theme.id).toBe(themeId);
      expect(resolved.theme.colors.accent).toBe(DEMO_THEMES[themeId].colors.accent);
    }
  });

  it('matches new industries across matchPack, matchXrayIndustryPack, parseNaturalBrief, and /sitemap.xml', async () => {
    const allPacks = await loadAllSeedDemoPacks();
    const summaries: DemoIndustryPackSummary[] = allPacks.map((p) => ({
      slug: p.slug,
      industry: p.industry,
      brandName: p.brandName,
      tagline: p.tagline,
      recommendedThemes: p.recommendedThemes,
      suggestedWebsiteType: p.suggestedWebsiteType,
      status: p.status,
      version: p.version,
      blockCount: p.blocks.length,
    }));

    expect(matchPack({ industry: 'Sàn giao dịch bất động sản căn hộ cao cấp' }, summaries).slug).toBe(
      'bat-dong-san'
    );
    expect(matchPack({ industry: 'Phòng khám thú y & Spa grooming chó mèo' }, summaries).slug).toBe(
      'thu-y-petshop'
    );
    expect(matchPack({ industry: 'Nhà hàng lẩu nướng than hoa BBQ buffet' }, summaries).slug).toBe(
      'nha-hang-lau-nuong'
    );
    expect(matchPack({ industry: 'Tiệm bánh kem sinh nhật ít ngọt Bento' }, summaries).slug).toBe(
      'tiem-banh-kem'
    );
    expect(matchPack({ industry: 'Công ty phần mềm SaaS quản trị ERP & CRM' }, summaries).slug).toBe(
      'cong-ty-phan-mem-saas'
    );
    expect(matchPack({ industry: 'Shop hoa tươi & giỏ quà khai trương' }, summaries).slug).toBe(
      'hoa-tuoi-qua-tang'
    );

    expect(
      matchXrayIndustryPack({
        title: 'Khách sạn & Homestay nghỉ dưỡng biển Phú Quốc',
        description: 'Đặt phòng resort villa trực tiếp',
        h1: '',
        url: 'https://solisbay.vn',
      }).slug
    ).toBe('khach-san-homestay');

    expect(
      matchXrayIndustryPack({
        title: 'Xưởng in ấn hộp giấy & tem nhãn decal giá rẻ',
        description: 'In bao bì offset',
        h1: '',
        url: 'https://insacviet.vn',
      }).slug
    ).toBe('in-an-bao-bi');

    const brief = parseNaturalBrief(
      'Mình mở phòng khám thú y PawsCare ở Đà Nẵng 0905888999 cần đặt lịch spa chó mèo'
    );
    expect(brief.industrySlug).toBe('thu-y-petshop');
    expect(brief.city).toBe('Đà Nẵng');
    expect(brief.phone).toBe('0905888999');

    const sitemap = buildSitemapXml(undefined, 'https://ytuongkh.duyvo.win');
    for (const slug of SEED_DEMO_PACK_SLUGS) {
      expect(sitemap).toContain(`https://ytuongkh.duyvo.win/mau/${slug}`);
    }
  });

  it('rejects pack with missing required fields', () => {
    const res = validateIndustryPack({
      slug: 'empty-pack',
      brandName: '',
      blocks: [],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.includes('brandName'))).toBe(true);
      expect(res.errors.some((e) => e.includes('blocks'))).toBe(true);
      expect(res.errors.some((e) => e.includes('recommendedThemes'))).toBe(true);
      expect(res.errors.some((e) => e.includes('seo'))).toBe(true);
    }
  });

  it('rejects javascript:, data:, http:, and traversal image URLs', () => {
    expect(isSafeDemoImageUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeDemoImageUrl('data:image/svg+xml,<svg/>')).toBe(false);
    expect(isSafeDemoImageUrl('http://example.com/a.webp')).toBe(false);
    expect(isSafeDemoImageUrl('/assets/../etc/passwd')).toBe(false);
    expect(isSafeDemoImageUrl('/assets/demo/nail-spa-hero.webp')).toBe(true);
    expect(isSafeDemoImageUrl('/api/files/intake/123_abc.webp')).toBe(true);
    expect(isSafeDemoImageUrl('https://cdn.example.com/demo/hero.webp')).toBe(true);

    const maliciousPack = structuredClone(nailSpaPack) as Record<string, unknown>;
    const blocks = maliciousPack.blocks as Array<{ data: Record<string, unknown> }>;
    blocks[0].data.imageUrl = 'javascript:alert(document.cookie)';
    const res = validateIndustryPack(maliciousPack);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.includes('blocks[0].data.imageUrl'))).toBe(true);
    }
  });

  it('rejects invalid hex colors in customAccentHex', () => {
    expect(isValidHexColor('#C8102E')).toBe(true);
    expect(isValidHexColor('#fff')).toBe(true);
    expect(isValidHexColor('red')).toBe(false);
    expect(isValidHexColor('#12345')).toBe(false);

    const badColorPack = {
      ...structuredClone(nailSpaPack),
      customAccentHex: 'rgb(255,0,0)',
    };
    const res = validateIndustryPack(badColorPack);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.includes('customAccentHex'))).toBe(true);
    }
  });
});

describe('resolveBlueprint', () => {
  it('resolves requested theme and falls back to recommended theme when invalid', () => {
    const valid = validateIndustryPack(nailSpaPack);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const darkResolved = resolveBlueprint(valid.pack, 'tech_dark');
    expect(darkResolved.theme.id).toBe('tech_dark');
    expect(darkResolved.theme.mode).toBe('dark');
    expect(darkResolved.theme.colors.bg).toBe(DEMO_THEMES.tech_dark.colors.bg);

    const fallbackResolved = resolveBlueprint(valid.pack, 'non_existent_theme');
    expect(fallbackResolved.theme.id).toBe(valid.pack.recommendedThemes[0]);
  });

  it('applies brandName and valid accentColor overrides while ignoring invalid accentColor', () => {
    const valid = validateIndustryPack(organicStorePack);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const overridden = resolveBlueprint(valid.pack, 'minimal_modern', {
      brandName: 'Nông Trại Mây Trắng',
      accentColor: '#15803D',
    });
    expect(overridden.brandName).toBe('Nông Trại Mây Trắng');
    expect(overridden.theme.colors.accent).toBe('#15803D');

    const badAccent = resolveBlueprint(valid.pack, 'minimal_modern', {
      accentColor: 'javascript:bad',
    });
    expect(badAccent.theme.colors.accent).toBe(DEMO_THEMES.minimal_modern.colors.accent);
  });

  it('skips unknown block types gracefully without throwing', () => {
    const valid = validateIndustryPack(medicalClinicPack);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const packWithUnknown = {
      ...valid.pack,
      blocks: [
        ...valid.pack.blocks,
        { id: 'future-block', type: 'future3dWidget', data: {} },
      ],
    } as unknown as DemoIndustryPack;

    const resolved = resolveBlueprint(packWithUnknown, 'corporate_pro');
    expect(resolved.blocks.length).toBe(valid.pack.blocks.length);
    expect(resolved.ignoredBlockTypes).toEqual(['future3dWidget']);
  });
});

describe('interactiveUtils pure calculators', () => {
  it('calculates cart totals with shipping fee and free-shipping threshold', () => {
    expect(parseVndAmount('185.000₫')).toBe(185000);
    expect(formatVnd(300000)).toContain('300');

    const underFree = calculateCartTotals(
      [{ id: 'a', unitPriceVnd: 115000, quantity: 2 }],
      { freeShippingOverVnd: 300000, defaultShippingFeeVnd: 25000 }
    );
    expect(underFree.itemCount).toBe(2);
    expect(underFree.subtotalVnd).toBe(230000);
    expect(underFree.shippingFeeVnd).toBe(25000);
    expect(underFree.totalVnd).toBe(255000);
    expect(underFree.qualifiesFreeShipping).toBe(false);

    const overFree = calculateCartTotals(
      [
        { id: 'a', unitPriceVnd: 115000, quantity: 1 },
        { id: 'b', unitPriceVnd: 185000, quantity: 1 },
      ],
      { freeShippingOverVnd: 300000, defaultShippingFeeVnd: 25000 }
    );
    expect(overFree.subtotalVnd).toBe(300000);
    expect(overFree.shippingFeeVnd).toBe(0);
    expect(overFree.totalVnd).toBe(300000);
    expect(overFree.qualifiesFreeShipping).toBe(true);
  });

  it('calculates deterministic estimator price range rounded to 100k VND', () => {
    const est = calculateEstimateRange({
      areaSqm: 100,
      baseRatePerSqmVnd: 3_200_000,
      finishMultiplier: 1.25,
      variancePct: 10,
    });
    expect(est.baseVnd).toBe(400_000_000);
    expect(est.minVnd).toBe(360_000_000);
    expect(est.maxVnd).toBe(440_000_000);
  });

  it('generates deterministic slot availability with at least 2 open slots per day', () => {
    const slots = ['08:30', '09:30', '10:30', '14:00', '15:30', '17:00'];
    const run1 = generateSlotAvailability('nha-khoa', '2026-05-15', slots);
    const run2 = generateSlotAvailability('nha-khoa', '2026-05-15', slots);
    expect(run1).toEqual(run2);
    expect(run1.filter((s) => s.available).length).toBeGreaterThanOrEqual(2);
  });

  it('generates deterministic month availability and loyalty points', () => {
    const month1 = generateMonthAvailability('tiec-cuoi-su-kien', 2026, 4);
    const month2 = generateMonthAvailability('tiec-cuoi-su-kien', 2026, 4);
    expect(month1).toEqual(month2);
    expect(month1.length).toBe(31);

    const pts1 = computeDemoLoyaltyPoints('0900 000 101', 10);
    const pts2 = computeDemoLoyaltyPoints('0900000101', 10);
    expect(pts1).toBe(pts2);
    expect(pts1).toBeGreaterThanOrEqual(1);
    expect(pts1).toBeLessThan(10);
  });
});

describe('demoFeatureCatalog & modern theme visual tokens', () => {
  it('defines complete Core (popular) and 4-group Advanced specs with Clean Architecture metadata', () => {
    expect(POPULAR_CORE_FEATURES.length).toBeGreaterThanOrEqual(5);
    expect(ADVANCED_FEATURE_CATALOG.length).toBeGreaterThanOrEqual(10);

    const groups = new Set(ADVANCED_FEATURE_CATALOG.map((item) => item.group));
    expect(groups).toEqual(new Set(['conversion', 'operations', 'retention', 'cloudflare_infra']));

    for (const item of ALL_BLUEPRINT_FEATURES) {
      expect(item.shortDescVi.trim().length).toBeGreaterThan(10);
      expect(item.detailExplainVi.trim().length).toBeGreaterThan(20);
      expect(item.userFlowExampleVi.trim().length).toBeGreaterThan(15);
      expect(item.cleanArchModule.trim().length).toBeGreaterThan(3);
      expect(Array.isArray(item.cfBindings) && item.cfBindings.length > 0).toBe(true);
    }

    const sortedForNail = getAdvancedFeaturesForIndustry('nail-spa', 'nail_spa');
    expect(sortedForNail[0].id).toBe('adv-booking-realtime');
    expect(findCatalogFeatureById('adv-vietqr-checkout')?.cleanArchModule).toBe(
      'modules/orders-vietqr'
    );
  });

  it('emits glassSurface, heroGradient, cardElevation, and badgeBg CSS variables for all 10 themes', () => {
    for (const theme of DEMO_THEME_LIST) {
      const vars = themeToCssVars(theme);
      expect(vars['--demo-glass']).toBeTruthy();
      expect(vars['--demo-hero-gradient']).toBeTruthy();
      expect(vars['--demo-card-elevation']).toBeTruthy();
      expect(vars['--demo-badge-bg']).toBeTruthy();
    }
  });
});
