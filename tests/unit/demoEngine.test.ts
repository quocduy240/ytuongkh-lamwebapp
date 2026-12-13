import { describe, expect, it } from 'vitest';
import nailSpaPack from '../../src/data/demoPacks/nail-spa.json';
import medicalClinicPack from '../../src/data/demoPacks/medical-clinic.json';
import edtechAcademyPack from '../../src/data/demoPacks/edtech-academy.json';
import organicStorePack from '../../src/data/demoPacks/organic-store.json';
import {
  isSafeDemoImageUrl,
  isValidHexColor,
  validateIndustryPack,
  type DemoIndustryPack,
} from '../../src/types/demoEngine';
import { resolveBlueprint } from '../../src/demoEngine/resolveBlueprint';
import { DEMO_THEMES } from '../../src/demoEngine/themes';

describe('validateIndustryPack', () => {
  it('accepts all 4 built-in seed packs as valid', () => {
    const seeds = [nailSpaPack, medicalClinicPack, edtechAcademyPack, organicStorePack];
    for (const seed of seeds) {
      const res = validateIndustryPack(seed);
      expect(res.ok, `Pack ${seed.slug} should be valid`).toBe(true);
      if (res.ok) {
        expect(res.pack.blocks.length).toBeGreaterThanOrEqual(6);
        expect(res.pack.status).toBe('published');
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
