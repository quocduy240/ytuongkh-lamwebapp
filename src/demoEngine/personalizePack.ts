/**
 * Pure Instant Live Sandbox Personalization Engine (100% Deterministic, Zero LLM)
 *
 * Safely sanitizes URL query parameters (`brand`, `phone`, `accent`, `city`)
 * and returns a clean cloned DemoIndustryPack customized for the visitor's business
 * without mutating the original seed/D1 pack.
 */

import {
  isValidHexColor,
  type DemoBlock,
  type DemoIndustryPack,
  type LocalizedText,
} from '../types/demoEngine';

export interface InstantPersonalizationInput {
  brandName?: string;
  phone?: string;
  accentHex?: string;
  city?: string;
  heroHeadline?: string;
  heroSubheadline?: string;
}

export interface SanitizedInstantPersonalization {
  brandName: string;
  phone: string;
  accentHex: string;
  city: string;
  heroHeadline: string;
  heroSubheadline: string;
  hasAnyOverride: boolean;
}

const MAX_BRAND_LEN = 60;
const MAX_PHONE_LEN = 20;
const MAX_CITY_LEN = 40;
const MAX_HERO_HEADLINE_LEN = 140;
const MAX_HERO_SUBHEADLINE_LEN = 280;

function stripHtmlAndControlChars(raw: unknown): string {
  return String(raw ?? '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[<>"'`\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeInstantBrandName(raw: unknown): string {
  return stripHtmlAndControlChars(raw).slice(0, MAX_BRAND_LEN).trim();
}

export function sanitizeInstantPhone(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[^0-9+\-\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_PHONE_LEN)
    .trim();
}

export function sanitizeInstantAccentHex(raw: unknown): string {
  const candidate = String(raw ?? '').trim();
  if (!candidate) return '';
  const withHash = candidate.startsWith('#') ? candidate : `#${candidate}`;
  if (!isValidHexColor(withHash)) return '';
  return withHash.toUpperCase();
}

export function sanitizeInstantCity(raw: unknown): string {
  return stripHtmlAndControlChars(raw).slice(0, MAX_CITY_LEN).trim();
}

export function sanitizeInstantHeroHeadline(raw: unknown): string {
  return stripHtmlAndControlChars(raw).slice(0, MAX_HERO_HEADLINE_LEN).trim();
}

export function sanitizeInstantHeroSubheadline(raw: unknown): string {
  return stripHtmlAndControlChars(raw).slice(0, MAX_HERO_SUBHEADLINE_LEN).trim();
}

export function sanitizeInstantPersonalization(
  input?: InstantPersonalizationInput | null
): SanitizedInstantPersonalization {
  const brandName = sanitizeInstantBrandName(input?.brandName);
  const phone = sanitizeInstantPhone(input?.phone);
  const accentHex = sanitizeInstantAccentHex(input?.accentHex);
  const city = sanitizeInstantCity(input?.city);
  const heroHeadline = sanitizeInstantHeroHeadline(input?.heroHeadline);
  const heroSubheadline = sanitizeInstantHeroSubheadline(input?.heroSubheadline);

  return {
    brandName,
    phone,
    accentHex,
    city,
    heroHeadline,
    heroSubheadline,
    hasAnyOverride: Boolean(
      brandName || phone || accentHex || city || heroHeadline || heroSubheadline
    ),
  };
}

export function parseInstantParamsFromSearch(search: string): {
  input: SanitizedInstantPersonalization;
  isInstantMode: boolean;
} {
  try {
    const params = new URLSearchParams(search || '');
    const input = sanitizeInstantPersonalization({
      brandName: params.get('brand') || undefined,
      phone: params.get('phone') || undefined,
      accentHex: params.get('accent') || undefined,
      city: params.get('city') || undefined,
    });
    const instantFlag = params.get('instant') === '1' || params.get('instant') === 'true';
    return {
      input,
      isInstantMode: instantFlag || Boolean(input.brandName),
    };
  } catch {
    return {
      input: sanitizeInstantPersonalization(null),
      isInstantMode: false,
    };
  }
}

export function buildInstantSandboxUrl(
  slug: string,
  input: InstantPersonalizationInput,
  themeId?: string
): string {
  const clean = sanitizeInstantPersonalization(input);
  const params = new URLSearchParams();
  if (clean.brandName) params.set('brand', clean.brandName);
  if (clean.phone) params.set('phone', clean.phone);
  if (clean.accentHex) params.set('accent', clean.accentHex);
  if (clean.city) params.set('city', clean.city);
  if (themeId) params.set('theme', themeId);
  params.set('instant', '1');
  return `/mau/${encodeURIComponent(slug)}?${params.toString()}`;
}

function replaceTextToken(text: string, oldBrand: string, newBrand: string): string {
  if (!text || !oldBrand || !newBrand || oldBrand === newBrand) return text;
  const escaped = oldBrand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(escaped, 'gi'), newBrand);
}

function updateLocalizedBrand(
  loc: LocalizedText,
  oldBrand: string,
  newBrand: string
): LocalizedText {
  return {
    vi: replaceTextToken(loc.vi, oldBrand, newBrand),
    ...(loc.en !== undefined ? { en: replaceTextToken(loc.en, oldBrand, newBrand) } : {}),
  };
}

/**
 * Pure immutable personalization for Instant Live Sandbox (15s flow).
 * Never mutates the original `pack` object or any nested block arrays.
 */
export function personalizeDemoPack(
  pack: DemoIndustryPack,
  rawInput?: InstantPersonalizationInput | null
): DemoIndustryPack {
  const clean = sanitizeInstantPersonalization(rawInput);
  if (!clean.hasAnyOverride) {
    return {
      ...pack,
      recommendedThemes: [...pack.recommendedThemes],
      features: [...pack.features],
      blocks: pack.blocks.map((b) => ({ ...b })),
      seo: {
        ...pack.seo,
        title: { ...pack.seo.title },
        description: { ...pack.seo.description },
      },
    };
  }

  const originalBrand = pack.brandName;
  const nextBrand = clean.brandName || originalBrand;
  const nextAccentHex = clean.accentHex || pack.customAccentHex;

  const nextBlocks: DemoBlock[] = pack.blocks.map((block) => {
    if (block.type === 'hero') {
      const eyebrowVi = clean.brandName
        ? clean.city
          ? `${clean.brandName} · ${clean.city}`
          : `${clean.brandName} · ${pack.industry.vi}`
        : block.data.eyebrow?.vi || pack.industry.vi;
      const eyebrowEn = clean.brandName
        ? clean.city
          ? `${clean.brandName} · ${clean.city}`
          : `${clean.brandName} · ${pack.industry.en}`
        : block.data.eyebrow?.en || pack.industry.en;

      return {
        ...block,
        data: {
          ...block.data,
          eyebrow: { vi: eyebrowVi, en: eyebrowEn },
          headline: clean.heroHeadline
            ? { vi: clean.heroHeadline, en: clean.heroHeadline }
            : updateLocalizedBrand(block.data.headline, originalBrand, nextBrand),
          subheadline: clean.heroSubheadline
            ? { vi: clean.heroSubheadline, en: clean.heroSubheadline }
            : updateLocalizedBrand(block.data.subheadline, originalBrand, nextBrand),
        },
      };
    }

    if (block.type === 'contact') {
      const nextAddress: LocalizedText = clean.city
        ? {
            vi: `Khu vực phục vụ: ${clean.city} (cập nhật địa chỉ chi tiết khi bàn giao)`,
            en: `Service area: ${clean.city} (full address updated on delivery)`,
          }
        : updateLocalizedBrand(block.data.address, originalBrand, nextBrand);

      return {
        ...block,
        data: {
          ...block.data,
          heading: updateLocalizedBrand(block.data.heading, originalBrand, nextBrand),
          address: nextAddress,
          phoneDisplay: clean.phone || block.data.phoneDisplay,
          zaloDisplay: clean.phone ? `Zalo: ${clean.phone}` : block.data.zaloDisplay,
        },
      };
    }

    if (block.type === 'booking') {
      const nextNote: LocalizedText | undefined = clean.phone
        ? {
            vi: `Xác nhận lịch hẹn nhanh qua Zalo/Hotline ${clean.phone} (mô phỏng tương tác).`,
            en: `Instant booking confirmation via Zalo/Phone ${clean.phone} (interactive preview).`,
          }
        : block.data.note
          ? updateLocalizedBrand(block.data.note, originalBrand, nextBrand)
          : undefined;

      return {
        ...block,
        data: {
          ...block.data,
          heading: updateLocalizedBrand(block.data.heading, originalBrand, nextBrand),
          ...(nextNote ? { note: nextNote } : {}),
        },
      };
    }

    if (block.type === 'qrMenu') {
      return {
        ...block,
        data: {
          ...block.data,
          heading: updateLocalizedBrand(block.data.heading, originalBrand, nextBrand),
          zaloDisplay: clean.phone || block.data.zaloDisplay,
        },
      };
    }

    if (block.type === 'productGrid') {
      return {
        ...block,
        data: {
          ...block.data,
          heading: updateLocalizedBrand(block.data.heading, originalBrand, nextBrand),
          zaloDisplay: clean.phone || block.data.zaloDisplay,
          vietqrDemo: block.data.vietqrDemo
            ? {
                ...block.data.vietqrDemo,
                accountName: clean.brandName ? clean.brandName.toUpperCase() : block.data.vietqrDemo.accountName,
              }
            : undefined,
        },
      };
    }

    return { ...block };
  });

  const seoTitle: LocalizedText = clean.brandName
    ? {
        vi: `${clean.brandName} — Bản Demo Tức Thì | DemoWeb0đ`,
        en: `${clean.brandName} — Instant Live Demo | DemoWeb0đ`,
      }
    : { ...pack.seo.title };

  return {
    ...pack,
    brandName: nextBrand,
    tagline: updateLocalizedBrand(pack.tagline, originalBrand, nextBrand),
    recommendedThemes: [...pack.recommendedThemes],
    features: [...pack.features],
    ...(nextAccentHex ? { customAccentHex: nextAccentHex } : {}),
    blocks: nextBlocks,
    seo: {
      ...pack.seo,
      title: seoTitle,
      description: updateLocalizedBrand(pack.seo.description, originalBrand, nextBrand),
    },
  };
}
