import {
  isValidHexColor,
  type DemoBlock,
  type DemoIndustryPack,
  type DemoSketchOverrides,
  type LocalizedText,
} from '../types/demoEngine';
import type { Language } from '../types/ideaForm';

export interface ContrastResult {
  accent: string;
  accentText: '#FFFFFF' | '#0F172A';
  contrastRatio: number;
}

export interface PersonalizePackInput {
  brandName?: string;
  brandColors?: string[];
  industry?: string;
  businessSummary?: string;
  tagline?: string;
}

export interface PersonalizePackResult {
  pack: DemoIndustryPack;
  overrides: DemoSketchOverrides;
  contrast: ContrastResult | null;
}

const WHITE_HEX = '#FFFFFF' as const;
const DARK_HEX = '#0F172A' as const;
const FALLBACK_ACCENT_HEX = '#0F172A';
const MAX_BRAND_NAME_LEN = 80;
const MAX_TAGLINE_LEN = 90;

interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

export function normalizeHexColor(hex: string): string | null {
  if (!isValidHexColor(hex)) return null;
  const clean = hex.trim().toUpperCase();
  if (clean.length === 4) {
    const r = clean[1];
    const g = clean[2];
    const b = clean[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return clean;
}

function hexToRgb(hex: string): RgbTuple {
  const norm = normalizeHexColor(hex) || FALLBACK_ACCENT_HEX;
  return {
    r: parseInt(norm.slice(1, 3), 16),
    g: parseInt(norm.slice(3, 5), 16),
    b: parseInt(norm.slice(5, 7), 16),
  };
}

function rgbToHex({ r, g, b }: RgbTuple): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const toHex = (n: number) => clamp(n).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function channelToLinear(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

/**
 * Pure WCAG 2.1 relative luminance calculation.
 */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return (
    0.2126 * channelToLinear(r) +
    0.7152 * channelToLinear(g) +
    0.0722 * channelToLinear(b)
  );
}

/**
 * Pure WCAG 2.1 contrast ratio between two hex colors (range 1..21).
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function mixRgb(from: RgbTuple, to: RgbTuple, amount: number): RgbTuple {
  return {
    r: from.r + (to.r - from.r) * amount,
    g: from.g + (to.g - from.g) * amount,
    b: from.b + (to.b - from.b) * amount,
  };
}

/**
 * Guarantees that accent background paired with accentText (#FFFFFF or #0F172A)
 * achieves at least `minRatio` (default 4.5:1 WCAG AA).
 * If the raw accent falls in the low-contrast mid-tone band, gently shifts its
 * brightness toward the closer passing pole while preserving its hue.
 */
export function ensureContrast(accentHex: string, minRatio = 4.5): ContrastResult {
  const normalized = normalizeHexColor(accentHex) || FALLBACK_ACCENT_HEX;
  const whiteRatio = getContrastRatio(normalized, WHITE_HEX);
  const darkRatio = getContrastRatio(normalized, DARK_HEX);

  if (Math.max(whiteRatio, darkRatio) >= minRatio) {
    if (whiteRatio >= darkRatio) {
      return {
        accent: normalized,
        accentText: WHITE_HEX,
        contrastRatio: Number(whiteRatio.toFixed(2)),
      };
    }
    return {
      accent: normalized,
      accentText: DARK_HEX,
      contrastRatio: Number(darkRatio.toFixed(2)),
    };
  }

  const baseRgb = hexToRgb(normalized);
  const preferLightText = whiteRatio >= darkRatio;
  const targetPole: RgbTuple = preferLightText
    ? { r: 10, g: 15, b: 28 }
    : { r: 255, g: 255, b: 255 };
  const chosenText: '#FFFFFF' | '#0F172A' = preferLightText ? WHITE_HEX : DARK_HEX;

  // Binary search minimal adjustment factor in [0, 1] to preserve original hue as closely as possible
  let low = 0;
  let high = 1;
  let bestHex = preferLightText ? '#0F172A' : '#F8FAFC';
  let bestRatio = getContrastRatio(bestHex, chosenText);

  for (let i = 0; i < 18; i++) {
    const mid = (low + high) / 2;
    const candidateHex = rgbToHex(mixRgb(baseRgb, targetPole, mid));
    const ratio = getContrastRatio(candidateHex, chosenText);
    if (ratio >= minRatio) {
      bestHex = candidateHex;
      bestRatio = ratio;
      high = mid;
    } else {
      low = mid;
    }
  }

  return {
    accent: bestHex,
    accentText: chosenText,
    contrastRatio: Number(bestRatio.toFixed(2)),
  };
}

/**
 * Strips any accidental phone numbers, Zalo numbers, or email addresses so
 * client PII never leaks into a personalized sketch or public URL.
 */
export function stripAccidentalPii(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '')
    .replace(/(?:\+?84|0)(?:[\s.-]?\d){8,10}\b/g, '')
    .replace(/\b\d{3,4}[\s.-]\d{3,4}[\s.-]\d{3,4}\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeSketchBrandName(raw?: string): string {
  if (!raw) return '';
  const cleaned = stripAccidentalPii(raw)
    .replace(/[<>]/g, '')
    .trim();
  if (cleaned.length < 2) return '';
  return cleaned.slice(0, MAX_BRAND_NAME_LEN).trim();
}

export function trimTaglineCleanly(raw?: string, maxLen = MAX_TAGLINE_LEN): string {
  if (!raw) return '';
  const cleaned = stripAccidentalPii(raw)
    .replace(/[<>]/g, '')
    .replace(/\s*[•|]\s*/g, ' · ')
    .trim();
  if (!cleaned) return '';

  // Prefer the first clear clause/sentence if it fits nicely
  const firstSentence = cleaned.split(/(?<=[.!?])\s+|\n+/)[0]?.trim() || cleaned;
  const candidate = firstSentence.length >= 16 ? firstSentence : cleaned;

  if (candidate.length <= maxLen) {
    return candidate;
  }

  const sliced = candidate.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace > Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return `${trimmed.replace(/[,;:\-–—]+$/, '').trim()}…`;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function replaceBrandOccurrences(
  value: string,
  sourceBrand: string,
  targetBrand: string
): string {
  if (!value || !sourceBrand || !targetBrand || sourceBrand === targetBrand) {
    return value;
  }
  const regex = new RegExp(escapeRegExp(sourceBrand), 'gi');
  return value.replace(regex, targetBrand);
}

// Keys that must NEVER be overwritten with client info (keep strictly fictional demo contact details)
const PROTECTED_FICTIONAL_KEYS = new Set([
  'phoneDisplay',
  'zaloDisplay',
  'emailDisplay',
  'samplePhones',
  'accountLabel',
  'accountName',
  'memoPrefix',
  'imageUrl',
  'ogImage',
  'id',
  'slug',
]);

function deepReplaceBrandInValue(
  node: unknown,
  sourceBrand: string,
  targetBrand: string
): unknown {
  if (typeof node === 'string') {
    return replaceBrandOccurrences(node, sourceBrand, targetBrand);
  }
  if (Array.isArray(node)) {
    return node.map((item) => deepReplaceBrandInValue(item, sourceBrand, targetBrand));
  }
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
      if (PROTECTED_FICTIONAL_KEYS.has(key)) {
        out[key] = val;
      } else {
        out[key] = deepReplaceBrandInValue(val, sourceBrand, targetBrand);
      }
    }
    return out;
  }
  return node;
}

function buildLocalizedTagline(
  taglineText: string,
  fallback: LocalizedText,
  lang: Language
): LocalizedText {
  if (!taglineText) return fallback;
  return lang === 'en'
    ? { vi: taglineText, en: taglineText }
    : { vi: taglineText, en: fallback.en || taglineText };
}

/**
 * Pure deterministic personalizer:
 * - Replaces pack brandName across all non-contact copy blocks with client brandName
 * - Derives clean <= 90 char tagline from businessSummary (or uses saved override)
 * - Applies client primary brand color with WCAG >= 4.5:1 contrast guard
 * - Guarantees zero client phone/email leakage into any demo block
 */
export function personalizePack(
  pack: DemoIndustryPack,
  input: PersonalizePackInput,
  lang: Language = 'vi'
): PersonalizePackResult {
  const cleanBrandName = sanitizeSketchBrandName(input.brandName);
  const effectiveBrandName = cleanBrandName || pack.brandName;

  const taglineSource =
    typeof input.tagline === 'string' && input.tagline.trim()
      ? input.tagline
      : input.businessSummary;
  const cleanTagline = trimTaglineCleanly(taglineSource, MAX_TAGLINE_LEN);

  const validBrandColor = Array.isArray(input.brandColors)
    ? input.brandColors.find((c) => isValidHexColor(c))
    : undefined;
  const contrast = validBrandColor ? ensureContrast(validBrandColor, 4.5) : null;

  const replacedBlocks = deepReplaceBrandInValue(
    pack.blocks,
    pack.brandName,
    effectiveBrandName
  ) as DemoBlock[];

  // Reflect client's concise tagline in the Hero block subtitle when available
  const personalizedBlocks: DemoBlock[] = replacedBlocks.map((block) => {
    if (block.type === 'hero' && cleanTagline) {
      return {
        ...block,
        data: {
          ...block.data,
          subheadline: buildLocalizedTagline(cleanTagline, block.data.subheadline, lang),
        },
      };
    }
    return block;
  });

  const personalizedTagline = cleanTagline
    ? buildLocalizedTagline(cleanTagline, pack.tagline, lang)
    : (deepReplaceBrandInValue(pack.tagline, pack.brandName, effectiveBrandName) as LocalizedText);

  const personalizedSeo = deepReplaceBrandInValue(
    pack.seo,
    pack.brandName,
    effectiveBrandName
  ) as DemoIndustryPack['seo'];

  const personalizedPack: DemoIndustryPack = {
    ...pack,
    brandName: effectiveBrandName,
    tagline: personalizedTagline,
    blocks: personalizedBlocks,
    seo: personalizedSeo,
    ...(contrast ? { customAccentHex: contrast.accent } : {}),
  };

  const overrides: DemoSketchOverrides = {};
  if (cleanBrandName) overrides.brandName = cleanBrandName;
  if (cleanTagline) overrides.tagline = cleanTagline;
  if (contrast) overrides.accent = contrast.accent;

  return {
    pack: personalizedPack,
    overrides,
    contrast,
  };
}
