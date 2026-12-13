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
  type DemoIndustryPack,
} from '../../src/types/demoEngine';
import { resolveBlueprint } from '../../src/demoEngine/resolveBlueprint';
import { DEMO_THEMES } from '../../src/demoEngine/themes';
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
  it('accepts all 12 built-in industry packs as valid', () => {
    expect(ALL_12_SEED_PACKS.length).toBe(12);
    for (const seed of ALL_12_SEED_PACKS) {
      const res = validateIndustryPack(seed);
      expect(
        res.ok,
        `Pack ${seed.slug} should be valid: ${res.ok ? '' : res.errors.join('; ')}`
      ).toBe(true);
      if (res.ok) {
        expect(res.pack.blocks.length).toBeGreaterThanOrEqual(6);
        expect(res.pack.status).toBe('published');
        expect(res.pack.recommendedThemes.length).toBeGreaterThanOrEqual(2);
      }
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
