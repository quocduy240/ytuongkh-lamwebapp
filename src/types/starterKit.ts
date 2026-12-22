/**
 * Commercial Instant Starter Kit ($10 USD) + Admin Packaging Studio Types & Pure Helpers
 * 100% Web Standards / isomorphic (safe for Cloudflare Workers, Node, and Browser).
 */

export type StarterKitOrderStatus = 'pending' | 'paid' | 'refunded' | 'expired';

export type StarterKitPaymentProvider =
  | 'stripe'
  | 'lemonsqueezy'
  | 'paypal'
  | 'vietqr';

export type StarterKitCompressionMode = 'deflate' | 'store';

export type StarterKitBindingsPreset =
  | 'minimal_worker'
  | 'worker_d1_kv'
  | 'fullstack_d1_kv_r2';

export type StarterKitGuideLanguageMode =
  | 'match_client'
  | 'vi'
  | 'en'
  | 'bilingual';

export interface StarterKitExtraEnvVar {
  key: string;
  sampleValue: string;
  commentVi: string;
}

export interface StarterKitDomainRegistrarLink {
  providerName: string;
  urlWithRefCode: string;
  noteVi: string;
  recommended?: boolean;
}

export interface StarterKitPackagingRules {
  compressionMode: StarterKitCompressionMode;
  cfBindingsPreset: StarterKitBindingsPreset;
  includeGitHubActionsCi: boolean;
  includeAiStudioPrompt: boolean;
  includeGmailGuide: boolean;
  guideLanguageMode: StarterKitGuideLanguageMode;
  includeCommercialLicense: boolean;
  includeTurnstileReady: boolean;
  sanitizeClientPhoneInZip: boolean;
  defaultIncludedModules: string[];
  extraEnvVars: StarterKitExtraEnvVar[];
  customReadmeFooterNoteVi: string;
}

export interface StarterKitAdminConfig {
  // 1. Master Kill Switch & Route Placement
  enabled: boolean;
  showOnDemoRoute: boolean;
  showOnSketchRoute: boolean;

  // 2. Pricing, Limits & File Naming
  priceUsdCents: number;
  vndExchangeRate: number;
  maxDownloads: number;
  linkExpiryDays: number;
  zipFilenamePrefix: string;
  zipNamingPattern: string;

  // 3. Payment Gateways
  gateways: {
    stripe: boolean;
    lemonsqueezy: boolean;
    paypal: boolean;
    vietqr: boolean;
  };

  // 4. Pure-Code Packaging Rules (directly controls generated .zip output)
  packagingRules: StarterKitPackagingRules;

  // 5. Domain Affiliate Reference-Code & Credit Upgrade
  affiliate: {
    includeDomainAffiliateSection: boolean;
    cloudflarePartnerRefUrl: string;
    domainRegistrarLinks: StarterKitDomainRegistrarLink[];
  };
  creditBackEnabled: boolean;
  creditCodePrefix: string;
}

export interface StarterKitPublicConfig {
  enabled: boolean;
  showOnDemoRoute: boolean;
  showOnSketchRoute: boolean;
  priceUsdCents: number;
  priceVnd: number;
  maxDownloads: number;
  linkExpiryDays: number;
  gateways: {
    stripe: boolean;
    lemonsqueezy: boolean;
    paypal: boolean;
    vietqr: boolean;
  };
  creditBackEnabled: boolean;
  creditCodePrefix: string;
  zipFilenamePrefix: string;
  zipNamingPattern: string;
  zipNamingPreview: string;
  cfBindingsPreset: StarterKitBindingsPreset;
  includeGmailGuide: boolean;
  includeAiStudioPrompt: boolean;
  includeGitHubActionsCi: boolean;
}

export interface StarterKitSnapshot {
  brandName: string;
  industrySlug: string;
  industryLabel?: string;
  themeId: string;
  accentHex?: string;
  tagline?: string;
  heroHeadline?: string;
  heroSubheadline?: string;
  city?: string;
  phone?: string;
  lang?: 'vi' | 'en';
  sourceRoute?: 'demo' | 'sketch' | 'admin_preview';
  sketchToken?: string;
  selectedFeatureIds?: string[];
  selectedFeatureTitles?: string[];
}

export interface StarterKitOrderRecord {
  id: string;
  orderCode: string;
  downloadToken: string;
  brandName: string;
  industrySlug: string;
  themeId: string;
  customerEmail: string;
  customerPhone: string;
  paymentProvider: StarterKitPaymentProvider;
  providerSessionId: string;
  amountCents: number;
  currency: string;
  status: StarterKitOrderStatus;
  snapshot: StarterKitSnapshot;
  packagingConfig: StarterKitAdminConfig;
  downloadCount: number;
  maxDownloads: number;
  expiresAt: string;
  paidAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface StarterKitKpiSummary {
  totalOrders: number;
  paidOrders: number;
  pendingOrders: number;
  refundedOrExpiredOrders: number;
  totalRevenueUsdCents: number;
  totalRevenueVnd: number;
  totalDownloads: number;
}

export const STARTER_KIT_CONFIG_KV_KEY = 'site:starter_kit_config:v1';

export const AVAILABLE_PACKAGING_MODULES: ReadonlyArray<{
  id: string;
  labelVi: string;
  labelEn: string;
  descVi: string;
}> = [
  {
    id: 'seo_edge',
    labelVi: 'SEO First-Byte & Sitemap',
    labelEn: 'SEO First-Byte & Sitemap',
    descVi: 'Tự sinh thẻ OpenGraph, robots.txt và sitemap cơ bản trong Worker.',
  },
  {
    id: 'mobile_dock',
    labelVi: 'Mobile Thumb Action Dock',
    labelEn: 'Mobile Thumb Action Dock',
    descVi: 'Thanh hành động gọi/Zalo ghim đáy màn hình điện thoại (safe-area).',
  },
  {
    id: 'contact_lead_api',
    labelVi: 'API Thu Lead & Gửi Telegram',
    labelEn: 'Lead Intake API & Telegram Alert',
    descVi: 'Endpoint /api/lead mẫu lưu D1 và bắn cảnh báo Telegram tức thì.',
  },
  {
    id: 'security_headers',
    labelVi: 'Edge Security Headers (CSP/HSTS)',
    labelEn: 'Edge Security Headers (CSP/HSTS)',
    descVi: 'Bộ HTTP header chống clickjacking, sniffing và CORS allowlist.',
  },
];

export const DEFAULT_STARTER_KIT_CONFIG: StarterKitAdminConfig = {
  enabled: true,
  showOnDemoRoute: true,
  showOnSketchRoute: true,
  priceUsdCents: 1000,
  vndExchangeRate: 25500,
  maxDownloads: 5,
  linkExpiryDays: 7,
  zipFilenamePrefix: 'demoweb0d',
  zipNamingPattern: '{prefix}-{brandSlug}-starter-kit.zip',
  gateways: {
    stripe: true,
    lemonsqueezy: true,
    paypal: true,
    vietqr: true,
  },
  packagingRules: {
    compressionMode: 'deflate',
    cfBindingsPreset: 'worker_d1_kv',
    includeGitHubActionsCi: true,
    includeAiStudioPrompt: true,
    includeGmailGuide: true,
    guideLanguageMode: 'bilingual',
    includeCommercialLicense: true,
    includeTurnstileReady: true,
    sanitizeClientPhoneInZip: true,
    defaultIncludedModules: ['seo_edge', 'mobile_dock', 'security_headers'],
    extraEnvVars: [
      {
        key: 'TELEGRAM_BOT_TOKEN',
        sampleValue: '',
        commentVi: 'Tùy chọn: Token bot Telegram nhận thông báo khách mới',
      },
      {
        key: 'TELEGRAM_CHAT_ID',
        sampleValue: '',
        commentVi: 'Tùy chọn: Chat ID nhận thông báo trên Telegram',
      },
    ],
    customReadmeFooterNoteVi:
      'Cần đội ngũ DemoWeb0đ nâng cấp bản Fullstack chạy thật 24/7 hoặc kết nối thanh toán? Nhắn Zalo kèm mã Credit bên trên để được trừ thẳng 100% phí gói Starter Kit này.',
  },
  affiliate: {
    includeDomainAffiliateSection: true,
    cloudflarePartnerRefUrl: 'https://dash.cloudflare.com/sign-up?ref=demoweb0d',
    domainRegistrarLinks: [
      {
        providerName: 'Cloudflare Registrar',
        urlWithRefCode: 'https://www.cloudflare.com/products/registrar/?ref=demoweb0d',
        noteVi: 'Mua domain giá gốc không tăng giá gia hạn, 1-click trỏ thẳng vào Worker & miễn phí SSL.',
        recommended: true,
      },
      {
        providerName: 'Namecheap',
        urlWithRefCode: 'https://www.namecheap.com/?aff=demoweb0d',
        noteVi: 'Nhiều đuôi .com / .io / .store ưu đãi năm đầu, dễ quản lý DNS và hỗ trợ thẻ VN.',
        recommended: false,
      },
      {
        providerName: 'Porkbun',
        urlWithRefCode: 'https://porkbun.com/?ref=demoweb0d',
        noteVi: 'Giao diện đơn giản, miễn phí WHOIS privacy trọn đời, giá gia hạn cạnh tranh.',
        recommended: false,
      },
    ],
  },
  creditBackEnabled: true,
  creditCodePrefix: 'KIT10',
};

/**
 * Pure Vietnamese slugifier (Web-Standards only, zero Node deps).
 */
export function slugifyVietnamese(input: string, fallback = 'brand'): string {
  const normalized = String(input || '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 64);
  return normalized || fallback;
}

/**
 * Builds a strictly sanitized, path-traversal-proof & header-injection-proof `.zip` filename
 * following the Admin-configured `zipNamingPattern`.
 */
export function buildStarterKitZipFilename(
  config: Pick<StarterKitAdminConfig, 'zipFilenamePrefix' | 'zipNamingPattern'>,
  tokens: {
    brandName: string;
    industrySlug?: string;
    orderCode?: string;
    themeId?: string;
  }
): string {
  const prefix = slugifyVietnamese(config.zipFilenamePrefix || 'demoweb0d', 'demoweb0d').slice(0, 24);
  const brandSlug = slugifyVietnamese(tokens.brandName || 'brand', 'brand').slice(0, 44);
  const industrySlug = slugifyVietnamese(tokens.industrySlug || 'web', 'web').slice(0, 32);
  const orderCode = slugifyVietnamese(tokens.orderCode || 'preview', 'preview').slice(0, 24);
  const themeId = slugifyVietnamese(tokens.themeId || 'minimal', 'minimal').slice(0, 24);

  const rawPattern = (config.zipNamingPattern || '{prefix}-{brandSlug}-starter-kit.zip').trim();
  const interpolated = rawPattern
    .replace(/\{prefix\}/gi, prefix)
    .replace(/\{brandSlug\}/gi, brandSlug)
    .replace(/\{industrySlug\}/gi, industrySlug)
    .replace(/\{orderCode\}/gi, orderCode)
    .replace(/\{themeId\}/gi, themeId);

  // Strip path separators, control chars, quotes, and dots traversal
  const stripped = interpolated
    .replace(/\.zip$/i, '')
    .replace(/[\\/\r\n\t"'<>|:*?]+/g, '-')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);

  return `${stripped || `${prefix}-${brandSlug}-starter-kit`}.zip`;
}

export function sanitizeExternalAffiliateUrl(raw: string | undefined): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 320);
    }
  } catch {
    // Reject malformed or non-http(s) URLs (blocks javascript:, data:, etc.)
  }
  return '';
}

export function computeStarterKitPriceVnd(
  config: Pick<StarterKitAdminConfig, 'priceUsdCents' | 'vndExchangeRate'>
): number {
  const usd = Math.max(100, Math.round(config.priceUsdCents || 1000)) / 100;
  const rate = Math.max(10000, Math.round(config.vndExchangeRate || 25500));
  // Round neatly to nearest 1,000 VND
  return Math.max(10000, Math.round((usd * rate) / 1000) * 1000);
}

export function normalizeStarterKitConfig(
  raw?: Partial<StarterKitAdminConfig> | null
): StarterKitAdminConfig {
  const d = DEFAULT_STARTER_KIT_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return structuredClone(d);
  }

  const rawRules: Partial<StarterKitPackagingRules> =
    raw.packagingRules && typeof raw.packagingRules === 'object' ? raw.packagingRules : {};
  const rawGateways: Partial<StarterKitAdminConfig['gateways']> =
    raw.gateways && typeof raw.gateways === 'object' ? raw.gateways : {};
  const rawAff: Partial<StarterKitAdminConfig['affiliate']> =
    raw.affiliate && typeof raw.affiliate === 'object' ? raw.affiliate : {};

  const priceUsdCents = Math.max(
    100,
    Math.min(50_000, Math.round(Number(raw.priceUsdCents ?? d.priceUsdCents) || d.priceUsdCents))
  );
  const vndExchangeRate = Math.max(
    15_000,
    Math.min(50_000, Math.round(Number(raw.vndExchangeRate ?? d.vndExchangeRate) || d.vndExchangeRate))
  );
  const maxDownloads = Math.max(
    1,
    Math.min(50, Math.round(Number(raw.maxDownloads ?? d.maxDownloads) || d.maxDownloads))
  );
  const linkExpiryDays = Math.max(
    1,
    Math.min(90, Math.round(Number(raw.linkExpiryDays ?? d.linkExpiryDays) || d.linkExpiryDays))
  );

  const cfBindingsPreset: StarterKitBindingsPreset =
    rawRules.cfBindingsPreset === 'minimal_worker' ||
    rawRules.cfBindingsPreset === 'worker_d1_kv' ||
    rawRules.cfBindingsPreset === 'fullstack_d1_kv_r2'
      ? rawRules.cfBindingsPreset
      : d.packagingRules.cfBindingsPreset;

  const guideLanguageMode: StarterKitGuideLanguageMode =
    rawRules.guideLanguageMode === 'match_client' ||
    rawRules.guideLanguageMode === 'vi' ||
    rawRules.guideLanguageMode === 'en' ||
    rawRules.guideLanguageMode === 'bilingual'
      ? rawRules.guideLanguageMode
      : d.packagingRules.guideLanguageMode;

  const compressionMode: StarterKitCompressionMode =
    rawRules.compressionMode === 'store' ? 'store' : 'deflate';

  const defaultIncludedModules = Array.isArray(rawRules.defaultIncludedModules)
    ? Array.from(
        new Set(
          rawRules.defaultIncludedModules
            .map((m) => String(m || '').trim().replace(/[^a-z0-9_-]/gi, '').slice(0, 48))
            .filter(Boolean)
        )
      ).slice(0, 16)
    : [...d.packagingRules.defaultIncludedModules];

  const extraEnvVars: StarterKitExtraEnvVar[] = Array.isArray(rawRules.extraEnvVars)
    ? rawRules.extraEnvVars
        .filter((v): v is StarterKitExtraEnvVar => Boolean(v && typeof v === 'object'))
        .map((v) => ({
          key: String(v.key || '')
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9_]/g, '_')
            .slice(0, 64),
          sampleValue: String(v.sampleValue || '').replace(/[\r\n]/g, '').slice(0, 140),
          commentVi: String(v.commentVi || '').replace(/[\r\n]/g, ' ').trim().slice(0, 220),
        }))
        .filter((v) => v.key.length > 0)
        .slice(0, 20)
    : d.packagingRules.extraEnvVars.map((item) => ({ ...item }));

  const domainRegistrarLinks: StarterKitDomainRegistrarLink[] = Array.isArray(
    rawAff.domainRegistrarLinks
  )
    ? rawAff.domainRegistrarLinks
        .filter((l): l is StarterKitDomainRegistrarLink => Boolean(l && typeof l === 'object'))
        .map((l) => ({
          providerName: String(l.providerName || '').replace(/[\r\n]/g, ' ').trim().slice(0, 64),
          urlWithRefCode: sanitizeExternalAffiliateUrl(l.urlWithRefCode),
          noteVi: String(l.noteVi || '').replace(/[\r\n]/g, ' ').trim().slice(0, 260),
          recommended: Boolean(l.recommended),
        }))
        .filter((l) => l.providerName.length > 0 && l.urlWithRefCode.length > 0)
        .slice(0, 12)
    : d.affiliate.domainRegistrarLinks.map((item) => ({ ...item }));

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : d.enabled,
    showOnDemoRoute:
      typeof raw.showOnDemoRoute === 'boolean' ? raw.showOnDemoRoute : d.showOnDemoRoute,
    showOnSketchRoute:
      typeof raw.showOnSketchRoute === 'boolean' ? raw.showOnSketchRoute : d.showOnSketchRoute,
    priceUsdCents,
    vndExchangeRate,
    maxDownloads,
    linkExpiryDays,
    zipFilenamePrefix:
      slugifyVietnamese(raw.zipFilenamePrefix ?? d.zipFilenamePrefix, d.zipFilenamePrefix).slice(
        0,
        24
      ),
    zipNamingPattern:
      String(raw.zipNamingPattern || d.zipNamingPattern)
        .replace(/[\r\n]/g, '')
        .trim()
        .slice(0, 96) || d.zipNamingPattern,
    gateways: {
      stripe: typeof rawGateways.stripe === 'boolean' ? rawGateways.stripe : d.gateways.stripe,
      lemonsqueezy:
        typeof rawGateways.lemonsqueezy === 'boolean'
          ? rawGateways.lemonsqueezy
          : d.gateways.lemonsqueezy,
      paypal: typeof rawGateways.paypal === 'boolean' ? rawGateways.paypal : d.gateways.paypal,
      vietqr: typeof rawGateways.vietqr === 'boolean' ? rawGateways.vietqr : d.gateways.vietqr,
    },
    packagingRules: {
      compressionMode,
      cfBindingsPreset,
      includeGitHubActionsCi:
        typeof rawRules.includeGitHubActionsCi === 'boolean'
          ? rawRules.includeGitHubActionsCi
          : d.packagingRules.includeGitHubActionsCi,
      includeAiStudioPrompt:
        typeof rawRules.includeAiStudioPrompt === 'boolean'
          ? rawRules.includeAiStudioPrompt
          : d.packagingRules.includeAiStudioPrompt,
      includeGmailGuide:
        typeof rawRules.includeGmailGuide === 'boolean'
          ? rawRules.includeGmailGuide
          : d.packagingRules.includeGmailGuide,
      guideLanguageMode,
      includeCommercialLicense:
        typeof rawRules.includeCommercialLicense === 'boolean'
          ? rawRules.includeCommercialLicense
          : d.packagingRules.includeCommercialLicense,
      includeTurnstileReady:
        typeof rawRules.includeTurnstileReady === 'boolean'
          ? rawRules.includeTurnstileReady
          : d.packagingRules.includeTurnstileReady,
      sanitizeClientPhoneInZip:
        typeof rawRules.sanitizeClientPhoneInZip === 'boolean'
          ? rawRules.sanitizeClientPhoneInZip
          : d.packagingRules.sanitizeClientPhoneInZip,
      defaultIncludedModules,
      extraEnvVars,
      customReadmeFooterNoteVi: String(
        rawRules.customReadmeFooterNoteVi ?? d.packagingRules.customReadmeFooterNoteVi
      )
        .trim()
        .slice(0, 600),
    },
    affiliate: {
      includeDomainAffiliateSection:
        typeof rawAff.includeDomainAffiliateSection === 'boolean'
          ? rawAff.includeDomainAffiliateSection
          : d.affiliate.includeDomainAffiliateSection,
      cloudflarePartnerRefUrl:
        sanitizeExternalAffiliateUrl(rawAff.cloudflarePartnerRefUrl) ||
        d.affiliate.cloudflarePartnerRefUrl,
      domainRegistrarLinks,
    },
    creditBackEnabled:
      typeof raw.creditBackEnabled === 'boolean' ? raw.creditBackEnabled : d.creditBackEnabled,
    creditCodePrefix:
      String(raw.creditCodePrefix || d.creditCodePrefix)
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 12) || d.creditCodePrefix,
  };
}

export function toStarterKitPublicConfig(config: StarterKitAdminConfig): StarterKitPublicConfig {
  return {
    enabled: config.enabled,
    showOnDemoRoute: config.showOnDemoRoute,
    showOnSketchRoute: config.showOnSketchRoute,
    priceUsdCents: config.priceUsdCents,
    priceVnd: computeStarterKitPriceVnd(config),
    maxDownloads: config.maxDownloads,
    linkExpiryDays: config.linkExpiryDays,
    gateways: { ...config.gateways },
    creditBackEnabled: config.creditBackEnabled,
    creditCodePrefix: config.creditCodePrefix,
    zipFilenamePrefix: config.zipFilenamePrefix,
    zipNamingPattern: config.zipNamingPattern,
    zipNamingPreview: buildStarterKitZipFilename(config, {
      brandName: 'Nha Khoa An Tâm',
      industrySlug: 'nha-khoa',
      orderCode: 'KIT-A1B2C3',
      themeId: 'minimal_modern',
    }),
    cfBindingsPreset: config.packagingRules.cfBindingsPreset,
    includeGmailGuide: config.packagingRules.includeGmailGuide,
    includeAiStudioPrompt: config.packagingRules.includeAiStudioPrompt,
    includeGitHubActionsCi: config.packagingRules.includeGitHubActionsCi,
  };
}
