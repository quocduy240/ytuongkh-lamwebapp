import type { DemoStyleId, Language } from './ideaForm';

export type DemoThemeId = DemoStyleId;

export type DemoViewportMode = 'desktop' | 'tablet' | 'mobile';

export type DemoPackStatus = 'draft' | 'published';

export type DemoSuggestedWebsiteType =
  | 'company_profile'
  | 'ecommerce'
  | 'booking_service'
  | 'nail_spa'
  | 'custom_webapp'
  | 'landing_page'
  | 'unsure';

export interface LocalizedText {
  vi: string;
  en?: string;
}

export interface DemoThemeColors {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  border: string;
}

export interface DemoTheme {
  id: DemoThemeId;
  name: LocalizedText;
  description: LocalizedText;
  dotColor: string;
  colors: DemoThemeColors;
  fontDisplay: string;
  fontBody: string;
  radius: string;
  shadow: string;
  mode: 'light' | 'dark';
}

export const DEMO_BLOCK_TYPES = [
  'hero',
  'stats',
  'services',
  'pricing',
  'gallery',
  'testimonials',
  'faq',
  'booking',
  'productGrid',
  'contact',
] as const;

export type DemoBlockType = (typeof DEMO_BLOCK_TYPES)[number];

export const VALID_DEMO_THEME_IDS: readonly DemoThemeId[] = [
  'minimal_modern',
  'luxury_premium',
  'nail_spa_beauty',
  'tech_dark',
  'friendly_creative',
  'corporate_pro',
] as const;

export const VALID_SUGGESTED_WEBSITE_TYPES: readonly DemoSuggestedWebsiteType[] = [
  'company_profile',
  'ecommerce',
  'booking_service',
  'nail_spa',
  'custom_webapp',
  'landing_page',
  'unsure',
] as const;

export interface HeroBlockData {
  eyebrow?: LocalizedText;
  headline: LocalizedText;
  subheadline: LocalizedText;
  primaryCta: LocalizedText;
  secondaryCta?: LocalizedText;
  imageUrl?: string;
  imageAlt?: LocalizedText;
  highlights?: LocalizedText[];
}

export interface StatsBlockItem {
  value: string;
  label: LocalizedText;
  detail?: LocalizedText;
}

export interface StatsBlockData {
  heading?: LocalizedText;
  items: StatsBlockItem[];
}

export interface ServiceBlockItem {
  title: LocalizedText;
  description: LocalizedText;
  priceLabel?: string;
  duration?: string;
  imageUrl?: string;
  imageAlt?: LocalizedText;
}

export interface ServicesBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  items: ServiceBlockItem[];
}

export interface PricingTierItem {
  name: LocalizedText;
  price: string;
  period?: LocalizedText;
  description?: LocalizedText;
  features: LocalizedText[];
  highlighted?: boolean;
  ctaLabel: LocalizedText;
}

export interface PricingBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  tiers: PricingTierItem[];
}

export interface GalleryBlockItem {
  imageUrl: string;
  alt: LocalizedText;
  caption?: LocalizedText;
  tag?: LocalizedText;
}

export interface GalleryBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  items: GalleryBlockItem[];
}

export interface TestimonialBlockItem {
  quote: LocalizedText;
  author: string;
  role: LocalizedText;
  result?: LocalizedText;
}

export interface TestimonialsBlockData {
  heading: LocalizedText;
  items: TestimonialBlockItem[];
}

export interface FaqBlockItem {
  question: LocalizedText;
  answer: LocalizedText;
}

export interface FaqBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  items: FaqBlockItem[];
}

export interface BookingServiceOption {
  id: string;
  name: LocalizedText;
  price: string;
  duration?: string;
}

export interface BookingBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  services: BookingServiceOption[];
  slots: string[];
  ctaLabel: LocalizedText;
  note?: LocalizedText;
}

export interface ProductGridItem {
  id: string;
  name: LocalizedText;
  category?: LocalizedText;
  price: string;
  unit?: LocalizedText;
  imageUrl?: string;
  imageAlt?: LocalizedText;
  summary?: LocalizedText;
}

export interface ProductGridBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  products: ProductGridItem[];
}

export interface ContactBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  address: LocalizedText;
  hours: LocalizedText;
  phoneDisplay: string;
  zaloDisplay?: string;
  emailDisplay?: string;
  ctaLabel?: LocalizedText;
}

export interface HeroDemoBlock {
  id: string;
  type: 'hero';
  variant?: 'split' | 'editorial' | 'centered';
  data: HeroBlockData;
}

export interface StatsDemoBlock {
  id: string;
  type: 'stats';
  variant?: 'strip' | 'cards';
  data: StatsBlockData;
}

export interface ServicesDemoBlock {
  id: string;
  type: 'services';
  variant?: 'grid' | 'numbered';
  data: ServicesBlockData;
}

export interface PricingDemoBlock {
  id: string;
  type: 'pricing';
  variant?: 'tiers' | 'compact';
  data: PricingBlockData;
}

export interface GalleryDemoBlock {
  id: string;
  type: 'gallery';
  variant?: 'grid' | 'bento';
  data: GalleryBlockData;
}

export interface TestimonialsDemoBlock {
  id: string;
  type: 'testimonials';
  variant?: 'cards' | 'quote';
  data: TestimonialsBlockData;
}

export interface FaqDemoBlock {
  id: string;
  type: 'faq';
  variant?: 'accordion' | 'list';
  data: FaqBlockData;
}

export interface BookingDemoBlock {
  id: string;
  type: 'booking';
  variant?: 'card' | 'split';
  data: BookingBlockData;
}

export interface ProductGridDemoBlock {
  id: string;
  type: 'productGrid';
  variant?: 'grid' | 'featured';
  data: ProductGridBlockData;
}

export interface ContactDemoBlock {
  id: string;
  type: 'contact';
  variant?: 'split' | 'minimal';
  data: ContactBlockData;
}

export type DemoBlock =
  | HeroDemoBlock
  | StatsDemoBlock
  | ServicesDemoBlock
  | PricingDemoBlock
  | GalleryDemoBlock
  | TestimonialsDemoBlock
  | FaqDemoBlock
  | BookingDemoBlock
  | ProductGridDemoBlock
  | ContactDemoBlock;

export interface DemoPackSeo {
  title: LocalizedText;
  description: LocalizedText;
  ogImage?: string;
}

export interface DemoIndustryPack {
  slug: string;
  industry: LocalizedText;
  brandName: string;
  tagline: LocalizedText;
  recommendedThemes: DemoThemeId[];
  suggestedWebsiteType: DemoSuggestedWebsiteType;
  features: string[];
  blocks: DemoBlock[];
  seo: DemoPackSeo;
  status: DemoPackStatus;
  version: number;
  customAccentHex?: string;
  updatedAt?: string;
}

export interface DemoIndustryPackSummary {
  slug: string;
  industry: LocalizedText;
  brandName: string;
  tagline: LocalizedText;
  recommendedThemes: DemoThemeId[];
  suggestedWebsiteType: DemoSuggestedWebsiteType;
  status: DemoPackStatus;
  version: number;
  blockCount: number;
  previewImageUrl?: string;
  updatedAt?: string;
}

export interface DemoOverrides {
  brandName?: string;
  tagline?: LocalizedText;
  accentColor?: string;
  blocks?: DemoBlock[];
}

export interface ResolvedDemo {
  slug: string;
  industry: LocalizedText;
  brandName: string;
  tagline: LocalizedText;
  suggestedWebsiteType: DemoSuggestedWebsiteType;
  recommendedThemes: DemoThemeId[];
  features: string[];
  theme: DemoTheme;
  blocks: DemoBlock[];
  ignoredBlockTypes: string[];
  seo: DemoPackSeo;
  status: DemoPackStatus;
  version: number;
}

export type ValidateIndustryPackResult =
  | { ok: true; pack: DemoIndustryPack }
  | { ok: false; errors: string[] };

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR_REGEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const BLOCK_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export function pickLocalizedText(
  value: LocalizedText | string | undefined,
  lang: Language = 'vi'
): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (lang === 'en') {
    return (value.en && value.en.trim()) || value.vi || '';
  }
  return value.vi || value.en || '';
}

export function isValidDemoSlug(slug: unknown): slug is string {
  return typeof slug === 'string' && slug.length >= 2 && slug.length <= 80 && SLUG_REGEX.test(slug);
}

export function isValidHexColor(color: unknown): color is string {
  return typeof color === 'string' && HEX_COLOR_REGEX.test(color.trim());
}

/**
 * Accepts ONLY safe image URLs:
 * - https://... (valid parsed URL, no embedded credentials)
 * - /assets/... (local static asset, no path traversal)
 * - /api/files/... (R2 uploaded asset via /api/upload, no path traversal)
 * Explicitly rejects javascript:, data:, http:, protocol-relative //, whitespace, and control chars.
 */
export function isSafeDemoImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (/[\s\u0000-\u001F\u007F]/.test(trimmed)) return false;

  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/api/files/')) {
    if (trimmed.includes('..') || trimmed.includes('\\')) return false;
    return true;
  }

  if (trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' && Boolean(parsed.hostname) && !parsed.username && !parsed.password;
    } catch {
      return false;
    }
  }

  return false;
}

export function isDemoThemeId(value: unknown): value is DemoThemeId {
  return typeof value === 'string' && (VALID_DEMO_THEME_IDS as readonly string[]).includes(value);
}

export function isDemoBlockType(value: unknown): value is DemoBlockType {
  return typeof value === 'string' && (DEMO_BLOCK_TYPES as readonly string[]).includes(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateNonEmptyString(
  value: unknown,
  fieldPath: string,
  maxLen: number,
  errors: string[]
): value is string {
  if (typeof value !== 'string') {
    errors.push(`${fieldPath}: phải là chuỗi ký tự`);
    return false;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    errors.push(`${fieldPath}: không được để trống`);
    return false;
  }
  if (trimmed.length > maxLen) {
    errors.push(`${fieldPath}: vượt quá ${maxLen} ký tự`);
    return false;
  }
  return true;
}

function validateOptionalString(
  value: unknown,
  fieldPath: string,
  maxLen: number,
  errors: string[]
): void {
  if (value === undefined || value === null || value === '') return;
  if (typeof value !== 'string') {
    errors.push(`${fieldPath}: phải là chuỗi ký tự`);
    return;
  }
  if (value.trim().length > maxLen) {
    errors.push(`${fieldPath}: vượt quá ${maxLen} ký tự`);
  }
}

function validateLocalizedText(
  value: unknown,
  fieldPath: string,
  maxLen: number,
  required: boolean,
  errors: string[]
): void {
  if (value === undefined || value === null) {
    if (required) {
      errors.push(`${fieldPath}: bắt buộc có { vi: string }`);
    }
    return;
  }
  if (!isPlainObject(value)) {
    errors.push(`${fieldPath}: phải là object { vi, en? }`);
    return;
  }
  validateNonEmptyString(value.vi, `${fieldPath}.vi`, maxLen, errors);
  if (value.en !== undefined) {
    validateOptionalString(value.en, `${fieldPath}.en`, maxLen, errors);
  }
}

function validateOptionalImageUrl(value: unknown, fieldPath: string, errors: string[]): void {
  if (value === undefined || value === null || value === '') return;
  if (!isSafeDemoImageUrl(value)) {
    errors.push(`${fieldPath}: URL ảnh chỉ chấp nhận https://, /assets/ hoặc /api/files/`);
  }
}

function validateRequiredImageUrl(value: unknown, fieldPath: string, errors: string[]): void {
  if (!isSafeDemoImageUrl(value)) {
    errors.push(`${fieldPath}: URL ảnh bắt buộc và chỉ chấp nhận https://, /assets/ hoặc /api/files/`);
  }
}

function validateBlock(raw: unknown, index: number, errors: string[]): void {
  const path = `blocks[${index}]`;
  if (!isPlainObject(raw)) {
    errors.push(`${path}: phải là object`);
    return;
  }
  if (typeof raw.id !== 'string' || !BLOCK_ID_REGEX.test(raw.id)) {
    errors.push(`${path}.id: phải khớp [a-zA-Z0-9_-] (1–64 ký tự)`);
  }
  if (!isDemoBlockType(raw.type)) {
    errors.push(`${path}.type: loại khối không hợp lệ ("${String(raw.type)}")`);
    return;
  }
  if (raw.variant !== undefined) {
    validateOptionalString(raw.variant, `${path}.variant`, 40, errors);
  }
  if (!isPlainObject(raw.data)) {
    errors.push(`${path}.data: phải là object`);
    return;
  }
  const data = raw.data;

  switch (raw.type) {
    case 'hero': {
      validateLocalizedText(data.eyebrow, `${path}.data.eyebrow`, 120, false, errors);
      validateLocalizedText(data.headline, `${path}.data.headline`, 200, true, errors);
      validateLocalizedText(data.subheadline, `${path}.data.subheadline`, 400, true, errors);
      validateLocalizedText(data.primaryCta, `${path}.data.primaryCta`, 80, true, errors);
      validateLocalizedText(data.secondaryCta, `${path}.data.secondaryCta`, 80, false, errors);
      validateOptionalImageUrl(data.imageUrl, `${path}.data.imageUrl`, errors);
      validateLocalizedText(data.imageAlt, `${path}.data.imageAlt`, 180, false, errors);
      if (data.highlights !== undefined) {
        if (!Array.isArray(data.highlights) || data.highlights.length > 6) {
          errors.push(`${path}.data.highlights: mảng tối đa 6 mục`);
        } else {
          data.highlights.forEach((h, i) =>
            validateLocalizedText(h, `${path}.data.highlights[${i}]`, 120, true, errors)
          );
        }
      }
      break;
    }
    case 'stats': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 140, false, errors);
      if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > 6) {
        errors.push(`${path}.data.items: cần 1–6 chỉ số`);
      } else {
        data.items.forEach((item, i) => {
          if (!isPlainObject(item)) {
            errors.push(`${path}.data.items[${i}]: phải là object`);
            return;
          }
          validateNonEmptyString(item.value, `${path}.data.items[${i}].value`, 40, errors);
          validateLocalizedText(item.label, `${path}.data.items[${i}].label`, 100, true, errors);
          validateLocalizedText(item.detail, `${path}.data.items[${i}].detail`, 160, false, errors);
        });
      }
      break;
    }
    case 'services': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 300, false, errors);
      if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > 12) {
        errors.push(`${path}.data.items: cần 1–12 dịch vụ`);
      } else {
        data.items.forEach((item, i) => {
          if (!isPlainObject(item)) {
            errors.push(`${path}.data.items[${i}]: phải là object`);
            return;
          }
          validateLocalizedText(item.title, `${path}.data.items[${i}].title`, 120, true, errors);
          validateLocalizedText(
            item.description,
            `${path}.data.items[${i}].description`,
            320,
            true,
            errors
          );
          validateOptionalString(item.priceLabel, `${path}.data.items[${i}].priceLabel`, 60, errors);
          validateOptionalString(item.duration, `${path}.data.items[${i}].duration`, 40, errors);
          validateOptionalImageUrl(item.imageUrl, `${path}.data.items[${i}].imageUrl`, errors);
          validateLocalizedText(item.imageAlt, `${path}.data.items[${i}].imageAlt`, 160, false, errors);
        });
      }
      break;
    }
    case 'pricing': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 300, false, errors);
      if (!Array.isArray(data.tiers) || data.tiers.length < 1 || data.tiers.length > 4) {
        errors.push(`${path}.data.tiers: cần 1–4 gói giá`);
      } else {
        data.tiers.forEach((tier, i) => {
          if (!isPlainObject(tier)) {
            errors.push(`${path}.data.tiers[${i}]: phải là object`);
            return;
          }
          validateLocalizedText(tier.name, `${path}.data.tiers[${i}].name`, 100, true, errors);
          validateNonEmptyString(tier.price, `${path}.data.tiers[${i}].price`, 60, errors);
          validateLocalizedText(tier.period, `${path}.data.tiers[${i}].period`, 60, false, errors);
          validateLocalizedText(
            tier.description,
            `${path}.data.tiers[${i}].description`,
            220,
            false,
            errors
          );
          validateLocalizedText(tier.ctaLabel, `${path}.data.tiers[${i}].ctaLabel`, 80, true, errors);
          if (!Array.isArray(tier.features) || tier.features.length < 1 || tier.features.length > 10) {
            errors.push(`${path}.data.tiers[${i}].features: cần 1–10 hạng mục`);
          } else {
            tier.features.forEach((f, fi) =>
              validateLocalizedText(f, `${path}.data.tiers[${i}].features[${fi}]`, 140, true, errors)
            );
          }
        });
      }
      break;
    }
    case 'gallery': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 300, false, errors);
      if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > 12) {
        errors.push(`${path}.data.items: cần 1–12 ảnh`);
      } else {
        data.items.forEach((item, i) => {
          if (!isPlainObject(item)) {
            errors.push(`${path}.data.items[${i}]: phải là object`);
            return;
          }
          validateRequiredImageUrl(item.imageUrl, `${path}.data.items[${i}].imageUrl`, errors);
          validateLocalizedText(item.alt, `${path}.data.items[${i}].alt`, 160, true, errors);
          validateLocalizedText(item.caption, `${path}.data.items[${i}].caption`, 180, false, errors);
          validateLocalizedText(item.tag, `${path}.data.items[${i}].tag`, 60, false, errors);
        });
      }
      break;
    }
    case 'testimonials': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > 6) {
        errors.push(`${path}.data.items: cần 1–6 nhận xét`);
      } else {
        data.items.forEach((item, i) => {
          if (!isPlainObject(item)) {
            errors.push(`${path}.data.items[${i}]: phải là object`);
            return;
          }
          validateLocalizedText(item.quote, `${path}.data.items[${i}].quote`, 400, true, errors);
          validateNonEmptyString(item.author, `${path}.data.items[${i}].author`, 80, errors);
          validateLocalizedText(item.role, `${path}.data.items[${i}].role`, 100, true, errors);
          validateLocalizedText(item.result, `${path}.data.items[${i}].result`, 100, false, errors);
        });
      }
      break;
    }
    case 'faq': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 260, false, errors);
      if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > 12) {
        errors.push(`${path}.data.items: cần 1–12 câu hỏi`);
      } else {
        data.items.forEach((item, i) => {
          if (!isPlainObject(item)) {
            errors.push(`${path}.data.items[${i}]: phải là object`);
            return;
          }
          validateLocalizedText(item.question, `${path}.data.items[${i}].question`, 200, true, errors);
          validateLocalizedText(item.answer, `${path}.data.items[${i}].answer`, 500, true, errors);
        });
      }
      break;
    }
    case 'booking': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 300, false, errors);
      validateLocalizedText(data.ctaLabel, `${path}.data.ctaLabel`, 80, true, errors);
      validateLocalizedText(data.note, `${path}.data.note`, 220, false, errors);
      if (!Array.isArray(data.services) || data.services.length < 1 || data.services.length > 12) {
        errors.push(`${path}.data.services: cần 1–12 dịch vụ đặt lịch`);
      } else {
        data.services.forEach((svc, i) => {
          if (!isPlainObject(svc)) {
            errors.push(`${path}.data.services[${i}]: phải là object`);
            return;
          }
          validateNonEmptyString(svc.id, `${path}.data.services[${i}].id`, 60, errors);
          validateLocalizedText(svc.name, `${path}.data.services[${i}].name`, 120, true, errors);
          validateNonEmptyString(svc.price, `${path}.data.services[${i}].price`, 60, errors);
          validateOptionalString(svc.duration, `${path}.data.services[${i}].duration`, 40, errors);
        });
      }
      if (!Array.isArray(data.slots) || data.slots.length < 1 || data.slots.length > 16) {
        errors.push(`${path}.data.slots: cần 1–16 khung giờ`);
      } else {
        data.slots.forEach((slot, i) =>
          validateNonEmptyString(slot, `${path}.data.slots[${i}]`, 30, errors)
        );
      }
      break;
    }
    case 'productGrid': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 300, false, errors);
      if (!Array.isArray(data.products) || data.products.length < 1 || data.products.length > 16) {
        errors.push(`${path}.data.products: cần 1–16 sản phẩm`);
      } else {
        data.products.forEach((prod, i) => {
          if (!isPlainObject(prod)) {
            errors.push(`${path}.data.products[${i}]: phải là object`);
            return;
          }
          validateNonEmptyString(prod.id, `${path}.data.products[${i}].id`, 60, errors);
          validateLocalizedText(prod.name, `${path}.data.products[${i}].name`, 120, true, errors);
          validateLocalizedText(prod.category, `${path}.data.products[${i}].category`, 60, false, errors);
          validateNonEmptyString(prod.price, `${path}.data.products[${i}].price`, 60, errors);
          validateLocalizedText(prod.unit, `${path}.data.products[${i}].unit`, 40, false, errors);
          validateOptionalImageUrl(prod.imageUrl, `${path}.data.products[${i}].imageUrl`, errors);
          validateLocalizedText(prod.imageAlt, `${path}.data.products[${i}].imageAlt`, 160, false, errors);
          validateLocalizedText(prod.summary, `${path}.data.products[${i}].summary`, 220, false, errors);
        });
      }
      break;
    }
    case 'contact': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 260, false, errors);
      validateLocalizedText(data.address, `${path}.data.address`, 220, true, errors);
      validateLocalizedText(data.hours, `${path}.data.hours`, 140, true, errors);
      validateNonEmptyString(data.phoneDisplay, `${path}.data.phoneDisplay`, 60, errors);
      validateOptionalString(data.zaloDisplay, `${path}.data.zaloDisplay`, 60, errors);
      validateOptionalString(data.emailDisplay, `${path}.data.emailDisplay`, 120, errors);
      validateLocalizedText(data.ctaLabel, `${path}.data.ctaLabel`, 80, false, errors);
      break;
    }
  }
}

/**
 * Pure deterministic validator for DemoIndustryPack.
 * Runs identically in browser, Cloudflare Workers Edge, and Vitest.
 */
export function validateIndustryPack(input: unknown): ValidateIndustryPackResult {
  const errors: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, errors: ['Gói demo phải là một JSON object hợp lệ.'] };
  }

  if (!isValidDemoSlug(input.slug)) {
    errors.push('slug: bắt buộc dạng chữ thường, số và dấu gạch ngang (2–80 ký tự, VD: nail-spa)');
  }

  validateLocalizedText(input.industry, 'industry', 100, true, errors);
  validateNonEmptyString(input.brandName, 'brandName', 100, errors);
  validateLocalizedText(input.tagline, 'tagline', 220, true, errors);

  if (!Array.isArray(input.recommendedThemes) || input.recommendedThemes.length < 1) {
    errors.push('recommendedThemes: cần ít nhất 1 theme hợp lệ');
  } else {
    input.recommendedThemes.forEach((tid, idx) => {
      if (!isDemoThemeId(tid)) {
        errors.push(`recommendedThemes[${idx}]: theme không hợp lệ ("${String(tid)}")`);
      }
    });
  }

  if (
    typeof input.suggestedWebsiteType !== 'string' ||
    !(VALID_SUGGESTED_WEBSITE_TYPES as readonly string[]).includes(input.suggestedWebsiteType)
  ) {
    errors.push(
      `suggestedWebsiteType: phải thuộc [${VALID_SUGGESTED_WEBSITE_TYPES.join(', ')}]`
    );
  }

  if (!Array.isArray(input.features) || input.features.length > 20) {
    errors.push('features: phải là mảng tối đa 20 mục');
  } else {
    input.features.forEach((f, idx) => {
      validateNonEmptyString(f, `features[${idx}]`, 120, errors);
    });
  }

  if (!Array.isArray(input.blocks) || input.blocks.length < 1 || input.blocks.length > 20) {
    errors.push('blocks: cần từ 1 đến 20 khối giao diện');
  } else {
    const seenIds = new Set<string>();
    input.blocks.forEach((block, idx) => {
      validateBlock(block, idx, errors);
      if (isPlainObject(block) && typeof block.id === 'string') {
        if (seenIds.has(block.id)) {
          errors.push(`blocks[${idx}].id: trùng lặp id "${block.id}"`);
        }
        seenIds.add(block.id);
      }
    });
  }

  if (!isPlainObject(input.seo)) {
    errors.push('seo: bắt buộc có { title, description }');
  } else {
    validateLocalizedText(input.seo.title, 'seo.title', 160, true, errors);
    validateLocalizedText(input.seo.description, 'seo.description', 320, true, errors);
    validateOptionalImageUrl(input.seo.ogImage, 'seo.ogImage', errors);
  }

  if (input.status !== 'draft' && input.status !== 'published') {
    errors.push('status: chỉ nhận "draft" hoặc "published"');
  }

  if (
    typeof input.version !== 'number' ||
    !Number.isInteger(input.version) ||
    input.version < 1 ||
    input.version > 9999
  ) {
    errors.push('version: phải là số nguyên từ 1 đến 9999');
  }

  if (input.customAccentHex !== undefined && input.customAccentHex !== '') {
    if (!isValidHexColor(input.customAccentHex)) {
      errors.push('customAccentHex: mã màu phải theo định dạng hex (#RGB hoặc #RRGGBB)');
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    pack: input as unknown as DemoIndustryPack,
  };
}

export function summarizeIndustryPack(pack: DemoIndustryPack): DemoIndustryPackSummary {
  let previewImageUrl: string | undefined = pack.seo.ogImage;
  if (!previewImageUrl) {
    for (const block of pack.blocks) {
      if (block.type === 'hero' && block.data.imageUrl) {
        previewImageUrl = block.data.imageUrl;
        break;
      }
      if (block.type === 'gallery' && block.data.items[0]?.imageUrl) {
        previewImageUrl = block.data.items[0].imageUrl;
        break;
      }
    }
  }
  return {
    slug: pack.slug,
    industry: pack.industry,
    brandName: pack.brandName,
    tagline: pack.tagline,
    recommendedThemes: pack.recommendedThemes,
    suggestedWebsiteType: pack.suggestedWebsiteType,
    status: pack.status,
    version: pack.version,
    blockCount: pack.blocks.length,
    previewImageUrl,
    updatedAt: pack.updatedAt,
  };
}
