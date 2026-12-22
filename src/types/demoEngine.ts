import type { DemoStyleId, Language } from './ideaForm';

export type DemoThemeId =
  | DemoStyleId
  | 'real_estate_gold'
  | 'ocean_resort'
  | 'streetwear_bold'
  | 'tech_dark_pro';

export type DemoPackCategoryGroup =
  | 'beauty_health'
  | 'fnb_gifts'
  | 'retail_fashion'
  | 'realestate_travel'
  | 'services_tech'
  | 'edu_b2b';

export function mapDemoThemeToBaseStyle(themeId: DemoThemeId): DemoStyleId {
  switch (themeId) {
    case 'real_estate_gold':
      return 'luxury_premium';
    case 'ocean_resort':
      return 'minimal_modern';
    case 'streetwear_bold':
      return 'friendly_creative';
    case 'tech_dark_pro':
      return 'tech_dark';
    default:
      return themeId;
  }
}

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
  glassSurface?: string;
  heroGradient?: string;
  cardElevation?: string;
  badgeBg?: string;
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
  'qrMenu',
  'estimator',
  'multiStepQuote',
  'availability',
  'loyalty',
] as const;

export type DemoBlockType = (typeof DEMO_BLOCK_TYPES)[number];

export const VALID_DEMO_THEME_IDS: readonly DemoThemeId[] = [
  'minimal_modern',
  'luxury_premium',
  'nail_spa_beauty',
  'tech_dark',
  'friendly_creative',
  'corporate_pro',
  'real_estate_gold',
  'ocean_resort',
  'streetwear_bold',
  'tech_dark_pro',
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

export interface BookingStaffOption {
  id: string;
  name: LocalizedText;
  role?: LocalizedText;
}

export interface BookingBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  services: BookingServiceOption[];
  staffLabel?: LocalizedText;
  staff?: BookingStaffOption[];
  slots: string[];
  daysAhead?: number;
  ctaLabel: LocalizedText;
  note?: LocalizedText;
}

export interface ProductGridItem {
  id: string;
  name: LocalizedText;
  category?: LocalizedText;
  price: string;
  priceVnd?: number;
  unit?: LocalizedText;
  imageUrl?: string;
  imageAlt?: LocalizedText;
  summary?: LocalizedText;
}

export interface ProductGridVietQrDemo {
  bankLabel: string;
  accountLabel: string;
  accountName: string;
  memoPrefix: string;
}

export interface ProductGridBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  checkoutMode?: 'zalo' | 'vietqr';
  zaloDisplay?: string;
  shippingFreeOverVnd?: number;
  vietqrDemo?: ProductGridVietQrDemo;
  products: ProductGridItem[];
}

export interface QrMenuCategory {
  id: string;
  label: LocalizedText;
}

export interface QrMenuItem {
  id: string;
  categoryId: string;
  name: LocalizedText;
  priceVnd: number;
  priceLabel?: string;
  description?: LocalizedText;
  tag?: LocalizedText;
  imageUrl?: string;
}

export interface QrMenuBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  tableLabel?: LocalizedText;
  categories: QrMenuCategory[];
  items: QrMenuItem[];
  zaloDisplay?: string;
  callWaiterLabel?: LocalizedText;
}

export interface EstimatorCategoryOption {
  id: string;
  label: LocalizedText;
  baseRatePerSqmVnd: number;
  description?: LocalizedText;
}

export interface EstimatorFinishOption {
  id: string;
  label: LocalizedText;
  multiplier: number;
  description?: LocalizedText;
}

export interface EstimatorBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  areaLabel: LocalizedText;
  unitLabel?: LocalizedText;
  minArea: number;
  maxArea: number;
  defaultArea: number;
  stepArea?: number;
  categories: EstimatorCategoryOption[];
  finishes: EstimatorFinishOption[];
  variancePct?: number;
  ctaLabel: LocalizedText;
  note?: LocalizedText;
}

export interface MultiStepQuoteOption {
  id: string;
  label: LocalizedText;
  detail?: LocalizedText;
  estimateHint?: string;
}

export interface MultiStepQuoteStep {
  id: string;
  title: LocalizedText;
  prompt: LocalizedText;
  options: MultiStepQuoteOption[];
}

export interface MultiStepQuoteBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  steps: MultiStepQuoteStep[];
  ctaLabel: LocalizedText;
  note?: LocalizedText;
}

export interface AvailabilityPackageOption {
  id: string;
  name: LocalizedText;
  priceLabel: string;
  capacityLabel?: LocalizedText;
  highlights?: LocalizedText[];
}

export interface AvailabilityBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  packages: AvailabilityPackageOption[];
  ctaLabel: LocalizedText;
  note?: LocalizedText;
}

export interface LoyaltyTierItem {
  name: LocalizedText;
  minPoints: number;
  perk: LocalizedText;
}

export interface LoyaltyBlockData {
  heading: LocalizedText;
  subheading?: LocalizedText;
  programName: LocalizedText;
  unitLabel: LocalizedText;
  targetPoints: number;
  rewardLabel: LocalizedText;
  tiers: LoyaltyTierItem[];
  samplePhones?: string[];
  note?: LocalizedText;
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
  variant?:
    | 'split'
    | 'editorial'
    | 'centered'
    | 'split_editorial'
    | 'immersive_glass'
    | 'bento_showcase';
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
  variant?: 'grid' | 'featured' | 'zalo' | 'vietqr';
  data: ProductGridBlockData;
}

export interface QrMenuDemoBlock {
  id: string;
  type: 'qrMenu';
  variant?: 'mobile' | 'compact';
  data: QrMenuBlockData;
}

export interface EstimatorDemoBlock {
  id: string;
  type: 'estimator';
  variant?: 'split' | 'card';
  data: EstimatorBlockData;
}

export interface MultiStepQuoteDemoBlock {
  id: string;
  type: 'multiStepQuote';
  variant?: 'wizard' | 'compact';
  data: MultiStepQuoteBlockData;
}

export interface AvailabilityDemoBlock {
  id: string;
  type: 'availability';
  variant?: 'calendar' | 'split';
  data: AvailabilityBlockData;
}

export interface LoyaltyDemoBlock {
  id: string;
  type: 'loyalty';
  variant?: 'card' | 'strip';
  data: LoyaltyBlockData;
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
  | QrMenuDemoBlock
  | EstimatorDemoBlock
  | MultiStepQuoteDemoBlock
  | AvailabilityDemoBlock
  | LoyaltyDemoBlock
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
  accentText?: string;
  blocks?: DemoBlock[];
}

export interface DemoSketchOverrides {
  brandName?: string;
  tagline?: string;
  accent?: string;
}

export interface DemoSketchRecord {
  token: string;
  requestCode: string;
  slug: string;
  themeId: DemoThemeId;
  overrides: DemoSketchOverrides;
  createdAt: string;
  views: number;
  funnelSessionId?: string;
  sourceAuditId?: string;
  sourceArticleSlug?: string;
  preselectedFeatures?: string[];
}

export interface DemoSketchAdminSummary {
  requestCode: string;
  token: string;
  slug: string;
  themeId: DemoThemeId;
  views: number;
  createdAt: string;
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
      return (
        parsed.protocol === 'https:' &&
        Boolean(parsed.hostname) &&
        !parsed.username &&
        !parsed.password
      );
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

function validatePositiveNumber(
  value: unknown,
  fieldPath: string,
  minVal: number,
  maxVal: number,
  errors: string[]
): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minVal || value > maxVal) {
    errors.push(`${fieldPath}: phải là số hợp lệ trong khoảng ${minVal}–${maxVal}`);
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
    errors.push(
      `${fieldPath}: URL ảnh bắt buộc và chỉ chấp nhận https://, /assets/ hoặc /api/files/`
    );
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
          validateLocalizedText(
            item.imageAlt,
            `${path}.data.items[${i}].imageAlt`,
            160,
            false,
            errors
          );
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
          validateLocalizedText(
            tier.ctaLabel,
            `${path}.data.tiers[${i}].ctaLabel`,
            80,
            true,
            errors
          );
          if (!Array.isArray(tier.features) || tier.features.length < 1 || tier.features.length > 10) {
            errors.push(`${path}.data.tiers[${i}].features: cần 1–10 hạng mục`);
          } else {
            tier.features.forEach((f, fi) =>
              validateLocalizedText(
                f,
                `${path}.data.tiers[${i}].features[${fi}]`,
                140,
                true,
                errors
              )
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
          validateLocalizedText(
            item.caption,
            `${path}.data.items[${i}].caption`,
            180,
            false,
            errors
          );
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
          validateLocalizedText(
            item.question,
            `${path}.data.items[${i}].question`,
            200,
            true,
            errors
          );
          validateLocalizedText(item.answer, `${path}.data.items[${i}].answer`, 500, true, errors);
        });
      }
      break;
    }
    case 'booking': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 300, false, errors);
      validateLocalizedText(data.staffLabel, `${path}.data.staffLabel`, 100, false, errors);
      validateLocalizedText(data.ctaLabel, `${path}.data.ctaLabel`, 80, true, errors);
      validateLocalizedText(data.note, `${path}.data.note`, 220, false, errors);
      if (data.daysAhead !== undefined) {
        validatePositiveNumber(data.daysAhead, `${path}.data.daysAhead`, 3, 30, errors);
      }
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
      if (data.staff !== undefined) {
        if (!Array.isArray(data.staff) || data.staff.length > 12) {
          errors.push(`${path}.data.staff: mảng tối đa 12 mục`);
        } else {
          data.staff.forEach((st, i) => {
            if (!isPlainObject(st)) {
              errors.push(`${path}.data.staff[${i}]: phải là object`);
              return;
            }
            validateNonEmptyString(st.id, `${path}.data.staff[${i}].id`, 60, errors);
            validateLocalizedText(st.name, `${path}.data.staff[${i}].name`, 120, true, errors);
            validateLocalizedText(st.role, `${path}.data.staff[${i}].role`, 120, false, errors);
          });
        }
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
      if (
        data.checkoutMode !== undefined &&
        data.checkoutMode !== 'zalo' &&
        data.checkoutMode !== 'vietqr'
      ) {
        errors.push(`${path}.data.checkoutMode: chỉ nhận "zalo" hoặc "vietqr"`);
      }
      validateOptionalString(data.zaloDisplay, `${path}.data.zaloDisplay`, 60, errors);
      if (data.shippingFreeOverVnd !== undefined) {
        validatePositiveNumber(
          data.shippingFreeOverVnd,
          `${path}.data.shippingFreeOverVnd`,
          0,
          100_000_000,
          errors
        );
      }
      if (data.vietqrDemo !== undefined) {
        if (!isPlainObject(data.vietqrDemo)) {
          errors.push(`${path}.data.vietqrDemo: phải là object`);
        } else {
          validateNonEmptyString(
            data.vietqrDemo.bankLabel,
            `${path}.data.vietqrDemo.bankLabel`,
            80,
            errors
          );
          validateNonEmptyString(
            data.vietqrDemo.accountLabel,
            `${path}.data.vietqrDemo.accountLabel`,
            60,
            errors
          );
          validateNonEmptyString(
            data.vietqrDemo.accountName,
            `${path}.data.vietqrDemo.accountName`,
            80,
            errors
          );
          validateNonEmptyString(
            data.vietqrDemo.memoPrefix,
            `${path}.data.vietqrDemo.memoPrefix`,
            30,
            errors
          );
        }
      }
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
          validateLocalizedText(
            prod.category,
            `${path}.data.products[${i}].category`,
            60,
            false,
            errors
          );
          validateNonEmptyString(prod.price, `${path}.data.products[${i}].price`, 60, errors);
          if (prod.priceVnd !== undefined) {
            validatePositiveNumber(
              prod.priceVnd,
              `${path}.data.products[${i}].priceVnd`,
              0,
              500_000_000,
              errors
            );
          }
          validateLocalizedText(prod.unit, `${path}.data.products[${i}].unit`, 40, false, errors);
          validateOptionalImageUrl(
            prod.imageUrl,
            `${path}.data.products[${i}].imageUrl`,
            errors
          );
          validateLocalizedText(
            prod.imageAlt,
            `${path}.data.products[${i}].imageAlt`,
            160,
            false,
            errors
          );
          validateLocalizedText(
            prod.summary,
            `${path}.data.products[${i}].summary`,
            220,
            false,
            errors
          );
        });
      }
      break;
    }
    case 'qrMenu': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 300, false, errors);
      validateLocalizedText(data.tableLabel, `${path}.data.tableLabel`, 80, false, errors);
      validateOptionalString(data.zaloDisplay, `${path}.data.zaloDisplay`, 60, errors);
      validateLocalizedText(
        data.callWaiterLabel,
        `${path}.data.callWaiterLabel`,
        80,
        false,
        errors
      );
      if (
        !Array.isArray(data.categories) ||
        data.categories.length < 1 ||
        data.categories.length > 8
      ) {
        errors.push(`${path}.data.categories: cần 1–8 danh mục`);
      } else {
        data.categories.forEach((cat, i) => {
          if (!isPlainObject(cat)) {
            errors.push(`${path}.data.categories[${i}]: phải là object`);
            return;
          }
          validateNonEmptyString(cat.id, `${path}.data.categories[${i}].id`, 40, errors);
          validateLocalizedText(
            cat.label,
            `${path}.data.categories[${i}].label`,
            80,
            true,
            errors
          );
        });
      }
      if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > 24) {
        errors.push(`${path}.data.items: cần 1–24 món`);
      } else {
        data.items.forEach((item, i) => {
          if (!isPlainObject(item)) {
            errors.push(`${path}.data.items[${i}]: phải là object`);
            return;
          }
          validateNonEmptyString(item.id, `${path}.data.items[${i}].id`, 60, errors);
          validateNonEmptyString(
            item.categoryId,
            `${path}.data.items[${i}].categoryId`,
            40,
            errors
          );
          validateLocalizedText(item.name, `${path}.data.items[${i}].name`, 120, true, errors);
          validatePositiveNumber(
            item.priceVnd,
            `${path}.data.items[${i}].priceVnd`,
            1000,
            50_000_000,
            errors
          );
          validateOptionalString(item.priceLabel, `${path}.data.items[${i}].priceLabel`, 40, errors);
          validateLocalizedText(
            item.description,
            `${path}.data.items[${i}].description`,
            200,
            false,
            errors
          );
          validateLocalizedText(item.tag, `${path}.data.items[${i}].tag`, 40, false, errors);
          validateOptionalImageUrl(item.imageUrl, `${path}.data.items[${i}].imageUrl`, errors);
        });
      }
      break;
    }
    case 'estimator': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 300, false, errors);
      validateLocalizedText(data.areaLabel, `${path}.data.areaLabel`, 100, true, errors);
      validateLocalizedText(data.unitLabel, `${path}.data.unitLabel`, 30, false, errors);
      validatePositiveNumber(data.minArea, `${path}.data.minArea`, 1, 10_000, errors);
      validatePositiveNumber(data.maxArea, `${path}.data.maxArea`, 2, 100_000, errors);
      validatePositiveNumber(data.defaultArea, `${path}.data.defaultArea`, 1, 100_000, errors);
      if (data.stepArea !== undefined) {
        validatePositiveNumber(data.stepArea, `${path}.data.stepArea`, 1, 1000, errors);
      }
      if (data.variancePct !== undefined) {
        validatePositiveNumber(data.variancePct, `${path}.data.variancePct`, 0, 50, errors);
      }
      validateLocalizedText(data.ctaLabel, `${path}.data.ctaLabel`, 80, true, errors);
      validateLocalizedText(data.note, `${path}.data.note`, 240, false, errors);
      if (
        !Array.isArray(data.categories) ||
        data.categories.length < 1 ||
        data.categories.length > 8
      ) {
        errors.push(`${path}.data.categories: cần 1–8 hạng mục`);
      } else {
        data.categories.forEach((cat, i) => {
          if (!isPlainObject(cat)) {
            errors.push(`${path}.data.categories[${i}]: phải là object`);
            return;
          }
          validateNonEmptyString(cat.id, `${path}.data.categories[${i}].id`, 60, errors);
          validateLocalizedText(
            cat.label,
            `${path}.data.categories[${i}].label`,
            120,
            true,
            errors
          );
          validatePositiveNumber(
            cat.baseRatePerSqmVnd,
            `${path}.data.categories[${i}].baseRatePerSqmVnd`,
            10_000,
            500_000_000,
            errors
          );
          validateLocalizedText(
            cat.description,
            `${path}.data.categories[${i}].description`,
            200,
            false,
            errors
          );
        });
      }
      if (!Array.isArray(data.finishes) || data.finishes.length < 1 || data.finishes.length > 6) {
        errors.push(`${path}.data.finishes: cần 1–6 mức hoàn thiện`);
      } else {
        data.finishes.forEach((fin, i) => {
          if (!isPlainObject(fin)) {
            errors.push(`${path}.data.finishes[${i}]: phải là object`);
            return;
          }
          validateNonEmptyString(fin.id, `${path}.data.finishes[${i}].id`, 60, errors);
          validateLocalizedText(fin.label, `${path}.data.finishes[${i}].label`, 100, true, errors);
          validatePositiveNumber(
            fin.multiplier,
            `${path}.data.finishes[${i}].multiplier`,
            0.2,
            10,
            errors
          );
          validateLocalizedText(
            fin.description,
            `${path}.data.finishes[${i}].description`,
            180,
            false,
            errors
          );
        });
      }
      break;
    }
    case 'multiStepQuote': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 300, false, errors);
      validateLocalizedText(data.ctaLabel, `${path}.data.ctaLabel`, 80, true, errors);
      validateLocalizedText(data.note, `${path}.data.note`, 240, false, errors);
      if (!Array.isArray(data.steps) || data.steps.length < 2 || data.steps.length > 5) {
        errors.push(`${path}.data.steps: cần 2–5 bước hỏi`);
      } else {
        data.steps.forEach((step, i) => {
          if (!isPlainObject(step)) {
            errors.push(`${path}.data.steps[${i}]: phải là object`);
            return;
          }
          validateNonEmptyString(step.id, `${path}.data.steps[${i}].id`, 60, errors);
          validateLocalizedText(
            step.title,
            `${path}.data.steps[${i}].title`,
            100,
            true,
            errors
          );
          validateLocalizedText(
            step.prompt,
            `${path}.data.steps[${i}].prompt`,
            200,
            true,
            errors
          );
          if (
            !Array.isArray(step.options) ||
            step.options.length < 2 ||
            step.options.length > 8
          ) {
            errors.push(`${path}.data.steps[${i}].options: cần 2–8 lựa chọn`);
          } else {
            step.options.forEach((opt, oi) => {
              if (!isPlainObject(opt)) {
                errors.push(`${path}.data.steps[${i}].options[${oi}]: phải là object`);
                return;
              }
              validateNonEmptyString(
                opt.id,
                `${path}.data.steps[${i}].options[${oi}].id`,
                60,
                errors
              );
              validateLocalizedText(
                opt.label,
                `${path}.data.steps[${i}].options[${oi}].label`,
                120,
                true,
                errors
              );
              validateLocalizedText(
                opt.detail,
                `${path}.data.steps[${i}].options[${oi}].detail`,
                180,
                false,
                errors
              );
              validateOptionalString(
                opt.estimateHint,
                `${path}.data.steps[${i}].options[${oi}].estimateHint`,
                80,
                errors
              );
            });
          }
        });
      }
      break;
    }
    case 'availability': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 300, false, errors);
      validateLocalizedText(data.ctaLabel, `${path}.data.ctaLabel`, 80, true, errors);
      validateLocalizedText(data.note, `${path}.data.note`, 240, false, errors);
      if (
        !Array.isArray(data.packages) ||
        data.packages.length < 1 ||
        data.packages.length > 6
      ) {
        errors.push(`${path}.data.packages: cần 1–6 gói`);
      } else {
        data.packages.forEach((pkg, i) => {
          if (!isPlainObject(pkg)) {
            errors.push(`${path}.data.packages[${i}]: phải là object`);
            return;
          }
          validateNonEmptyString(pkg.id, `${path}.data.packages[${i}].id`, 60, errors);
          validateLocalizedText(
            pkg.name,
            `${path}.data.packages[${i}].name`,
            120,
            true,
            errors
          );
          validateNonEmptyString(
            pkg.priceLabel,
            `${path}.data.packages[${i}].priceLabel`,
            60,
            errors
          );
          validateLocalizedText(
            pkg.capacityLabel,
            `${path}.data.packages[${i}].capacityLabel`,
            80,
            false,
            errors
          );
          if (pkg.highlights !== undefined) {
            if (!Array.isArray(pkg.highlights) || pkg.highlights.length > 6) {
              errors.push(`${path}.data.packages[${i}].highlights: tối đa 6 mục`);
            } else {
              pkg.highlights.forEach((hl, hi) =>
                validateLocalizedText(
                  hl,
                  `${path}.data.packages[${i}].highlights[${hi}]`,
                  120,
                  true,
                  errors
                )
              );
            }
          }
        });
      }
      break;
    }
    case 'loyalty': {
      validateLocalizedText(data.heading, `${path}.data.heading`, 160, true, errors);
      validateLocalizedText(data.subheading, `${path}.data.subheading`, 300, false, errors);
      validateLocalizedText(data.programName, `${path}.data.programName`, 100, true, errors);
      validateLocalizedText(data.unitLabel, `${path}.data.unitLabel`, 40, true, errors);
      validatePositiveNumber(data.targetPoints, `${path}.data.targetPoints`, 5, 100_000, errors);
      validateLocalizedText(data.rewardLabel, `${path}.data.rewardLabel`, 160, true, errors);
      validateLocalizedText(data.note, `${path}.data.note`, 240, false, errors);
      if (!Array.isArray(data.tiers) || data.tiers.length < 1 || data.tiers.length > 5) {
        errors.push(`${path}.data.tiers: cần 1–5 hạng thành viên`);
      } else {
        data.tiers.forEach((tier, i) => {
          if (!isPlainObject(tier)) {
            errors.push(`${path}.data.tiers[${i}]: phải là object`);
            return;
          }
          validateLocalizedText(tier.name, `${path}.data.tiers[${i}].name`, 80, true, errors);
          validatePositiveNumber(
            tier.minPoints,
            `${path}.data.tiers[${i}].minPoints`,
            0,
            100_000,
            errors
          );
          validateLocalizedText(tier.perk, `${path}.data.tiers[${i}].perk`, 160, true, errors);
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
