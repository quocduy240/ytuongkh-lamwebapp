/**
 * Pure Web-Standard Full-Stack SEO Engine (Frontend + Cloudflare Workers Edge)
 * Zero Node.js built-ins — safe across Cloudflare Workers, HTMLRewriter, Express, and Browser.
 *
 * Capabilities:
 * 1. Sanitized bilingual (VI/EN) SEO configuration & Cloudflare KV persistence
 * 2. Route-aware metadata resolution (canonical, robots, hreflang, OpenGraph, Twitter, JSON-LD)
 * 3. Automatic noindex enforcement on private/admin portals (/admin, /client, /deal, /preview)
 * 4. Dynamic standards-compliant /robots.txt and /sitemap.xml generation
 * 5. Deterministic 100-point Technical & On-Page SEO Audit engine
 */

import type {
  Language,
  PublicSeoConfig,
  SeoChangeFreq,
  SeoFaqItem,
  SeoRouteRule,
} from '../types/ideaForm.ts';

export const SEO_CONFIG_KV_KEY = 'site:seo_config:v1';

export interface EdgeSeoKvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export const BUILTIN_DEMO_SITEMAP_IDS: readonly string[] = [
  'minimal_modern',
  'luxury_premium',
  'vibrant_creative',
  'warm_friendly',
  'nail_spa_luxe',
  'corporate_pro',
  'atelier_editorial',
  'artisan_cafe',
  'precision_clinic',
  'aurora_saas',
  'heritage_realty',
  'noir_commerce',
];

export const BUILTIN_DEMO_PACK_SITEMAP_SLUGS: readonly string[] = [
  'nail-spa',
  'medical-clinic',
  'edtech-academy',
  'organic-store',
  'cafe-fnb',
  'nha-khoa',
  'gym-yoga',
  'garage-oto',
  'ke-toan-luat',
  'noi-that-xay-dung',
  'nong-san-thuc-duong',
  'tiec-cuoi-su-kien',
  'bat-dong-san',
  'khach-san-homestay',
  'du-lich-tour',
  'thu-y-petshop',
  'salon-toc-barber',
  'thoi-trang-localbrand',
  'my-pham-skincare',
  'nha-thuoc-tpcn',
  'vat-lieu-xay-dung',
  'dien-lanh-sua-chua',
  'van-tai-logistics',
  'in-an-bao-bi',
  'studio-chup-anh',
  'hoa-tuoi-qua-tang',
  'nha-hang-lau-nuong',
  'tiem-banh-kem',
  'trung-tam-ngoai-ngu',
  'cong-ty-phan-mem-saas',
];

export const DEFAULT_SEO_CONFIG: PublicSeoConfig = {
  enabled: true,
  siteName: 'ytuongkh.duyvo.win',
  canonicalOrigin: 'https://ytuongkh.duyvo.win',
  defaultTitle: {
    vi: 'ytuongkh.duyvo.win — Thiết kế Website & Webapp · 0đ Có Demo',
    en: 'ytuongkh.duyvo.win — Bespoke Web & Webapp · Free Live Demo',
  },
  defaultDescription: {
    vi: 'Thiết kế website & webapp chuẩn Fullstack & DevOps, nâng cấp web cũ và dựng không gian tự thiết kế. 0đ đến khi nhận Demo chạy thật sau 24–48 giờ.',
    en: 'Fullstack & DevOps website and custom webapp studio. Modernize legacy sites or launch bespoke webapps with a $0 interactive demo delivered in 24–48 hours.',
  },
  defaultKeywords: {
    vi: 'thiết kế website chuyên nghiệp, thiết kế webapp theo yêu cầu, làm web 0đ có demo, nâng cấp website cũ, thiết kế web fullstack cloudflare, duyvo studio',
    en: 'custom web design, bespoke webapp development, free live demo website, modernize legacy website, fullstack cloudflare studio, duyvo studio',
  },
  ogImageUrl: '/og-cover.jpg',
  ogImageAlt: {
    vi: 'ytuongkh.duyvo.win — Studio thiết kế Website & Webapp chuẩn Fullstack & DevOps',
    en: 'ytuongkh.duyvo.win — Fullstack & DevOps Website & Webapp Engineering Studio',
  },
  twitterHandle: '',
  twitterCard: 'summary_large_image',
  allowIndexing: true,
  enableHreflang: true,
  enableJsonLd: true,
  enableEdgeHtmlRewriter: true,
  enableDynamicSitemap: true,
  includeDemoTemplatesInSitemap: true,
  includeCoreCmsInSitemap: true,
  blockAiScrapersInRobots: true,
  customRobotsDisallow: [],
  googleSiteVerification: '',
  bingSiteVerification: '',
  organizationName: 'Duy Vo Web & Webapp Studio',
  organizationLogoUrl: '/og-cover.jpg',
  organizationPhone: '0908 000 000',
  organizationEmail: 'duyvothucduong@gmail.com',
  serviceArea: 'VN',
  priceRange: '₫₫',
  sameAsUrls: [],
  routeRules: [
    {
      id: 'route-home',
      pathPattern: '/',
      labelVi: 'Trang chủ & Biểu mẫu Tiếp nhận Ý tưởng',
      labelEn: 'Homepage & Project Brief Intake',
      title: {
        vi: 'ytuongkh.duyvo.win — Thiết kế Website & Webapp · 0đ Có Demo',
        en: 'ytuongkh.duyvo.win — Bespoke Web & Webapp · Free Live Demo',
      },
      description: {
        vi: 'Chia sẻ ý tưởng trong 2 phút, nhận bản Demo chạy thật 0đ sau 24–48 giờ. Nâng cấp web cũ, dựng webapp mới 100% và bảo trì DevOps trọn đời.',
        en: 'Share your vision in 2 minutes and receive a live interactive Demo in 24–48 hours at $0 upfront. Legacy upgrades, bespoke webapps, and DevOps care.',
      },
      keywords: {
        vi: 'thiết kế website, làm webapp theo yêu cầu, bản demo miễn phí, nâng cấp web cũ, thiết kế web chuyên nghiệp',
        en: 'website design, custom webapp, free demo prototype, website upgrade, fullstack devops agency',
      },
      indexable: true,
      changefreq: 'weekly',
      priority: 1.0,
      includeInSitemap: true,
    },
    {
      id: 'route-core',
      pathPattern: '/core',
      labelVi: 'Không gian Trải nghiệm Core CMS & Thương mại',
      labelEn: 'Live Core CMS & Commerce Workspace',
      title: {
        vi: 'Trải nghiệm Lõi Webapp CMS & Bán hàng | ytuongkh.duyvo.win',
        en: 'Live Core CMS & E-Commerce Workspace | ytuongkh.duyvo.win',
      },
      description: {
        vi: 'Trải nghiệm thực tế hệ thống bán hàng, quản trị bài viết CMS và theo dõi đơn hàng tốc độ cao vận hành trên hạ tầng Cloudflare Edge.',
        en: 'Explore our live storefront, headless CMS, and real-time order workflow powered by Cloudflare Edge infrastructure.',
      },
      keywords: {
        vi: 'webapp bán hàng, hệ thống cms cloudflare, demo thương mại điện tử, webapp doanh nghiệp',
        en: 'cloudflare ecommerce webapp, headless cms demo, order management webapp',
      },
      indexable: true,
      changefreq: 'weekly',
      priority: 0.85,
      includeInSitemap: true,
    },
    {
      id: 'route-demo',
      pathPattern: '/demo/*',
      labelVi: 'Thư viện Demo Tương tác Đa ngành',
      labelEn: 'Interactive Industry Demo Showcase',
      title: {
        vi: 'Xem Bản Demo Website Tương tác Trực tiếp | ytuongkh.duyvo.win',
        en: 'Interactive Live Website Demo Preview | ytuongkh.duyvo.win',
      },
      description: {
        vi: 'Trải nghiệm giao diện Demo chạy thật trên điện thoại & máy tính, tuỳ biến màu sắc thương hiệu và gửi yêu cầu thiết kế 0đ.',
        en: 'Preview interactive mobile & desktop website demos, customize brand palette live, and request your bespoke prototype at $0 upfront.',
      },
      keywords: {
        vi: 'mẫu website đẹp, demo giao diện web, thư viện mẫu thiết kế website',
        en: 'interactive website demo, web design showcase, responsive website templates',
      },
      indexable: true,
      changefreq: 'monthly',
      priority: 0.75,
      includeInSitemap: true,
    },
  ],
  faqItems: [
    {
      id: 'faq-zero-fee',
      question: {
        vi: 'Tôi có phải đặt cọc hay trả phí trước khi xem bản Demo không?',
        en: 'Do I need to pay any deposit before seeing the live Demo?',
      },
      answer: {
        vi: 'Hoàn toàn không. Bạn được thiết kế và trải nghiệm bản Demo chạy thật 0đ sau 24–48 giờ; chỉ thanh toán khi ưng ý và quyết định triển khai chính thức.',
        en: 'Not at all. You receive a live, clickable Demo in 24–48 hours at $0 cost and only commit once you love the result.',
      },
      enabled: true,
    },
    {
      id: 'faq-upgrade-old-web',
      question: {
        vi: 'Website cũ của tôi có thể nâng cấp giao diện mà vẫn giữ nguyên SEO không?',
        en: 'Can my legacy website be modernized without losing SEO rankings?',
      },
      answer: {
        vi: 'Có. Chúng tôi rà soát cấu trúc URL, thiết lập chuyển hướng 301, giữ trọn dữ liệu bài viết/sản phẩm cũ và tối ưu tốc độ tải trang trên hạ tầng Cloudflare.',
        en: 'Yes. We preserve URL structures, configure 301 redirects, migrate all existing content, and accelerate page speed on Cloudflare Edge.',
      },
      enabled: true,
    },
    {
      id: 'faq-custom-webapp',
      question: {
        vi: 'Studio có nhận làm Webapp tính năng đặc thù riêng theo quy trình công ty không?',
        en: 'Can you build a 100% custom webapp tailored to our internal workflow?',
      },
      answer: {
        vi: 'Có. Chúng tôi xây dựng mọi loại Webapp từ đặt lịch, bán hàng, CRM, cổng khách hàng đến quản trị nội bộ, tích hợp API & thanh toán theo đúng ý tưởng bạn chia sẻ.',
        en: 'Yes. We engineer bespoke booking, commerce, CRM, client portals, and internal automation webapps with custom API and payment integrations.',
      },
      enabled: true,
    },
  ],
};

// AI Training scrapers: blocked when blockAiScrapersInRobots is enabled
export const AI_TRAINING_SCRAPER_AGENTS = [
  'GPTBot',
  'CCBot',
  'Bytespider',
  'Claude-Web',
  'anthropic-ai',
  'Google-Extended',
  'Amazonbot',
  'Applebot-Extended',
  'Meta-ExternalAgent',
] as const;

// AI Search & citation bots: explicitly allowed on public pages & /llms.txt, disallowed on private routes
export const AI_SEARCH_BOT_AGENTS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'ClaudeBot',
] as const;

const ALWAYS_PRIVATE_ROBOTS_PATHS = [
  '/api/',
  '/admin',
  '/client/',
  '/deal/',
  '/preview/',
  '/phac-thao/',
  '/audit/',
  '/*?admin=true',
  '/*?client=',
  '/*?deal=',
  '/*?preview=',
];

let cachedEdgeSeoConfig: PublicSeoConfig = DEFAULT_SEO_CONFIG;

export function escapeHtmlAttr(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeXml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeJsonLdStringify(payload: unknown): string {
  return JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function sanitizeOrigin(raw: unknown, fallback = 'https://ytuongkh.duyvo.win'): string {
  const str = typeof raw === 'string' ? raw.trim() : '';
  if (!str) return fallback;
  try {
    const u = new URL(str);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return fallback;
    return `${u.protocol}//${u.host}`.replace(/\/+$/, '');
  } catch {
    return fallback;
  }
}

export function sanitizeSafeAssetUrl(raw: unknown, fallback = '/og-cover.jpg'): string {
  const str = typeof raw === 'string' ? raw.trim() : '';
  if (!str) return fallback;
  if (str.startsWith('/') && !str.startsWith('//')) {
    return str.replace(/[\r\n\t"'<>]/g, '').slice(0, 300);
  }
  try {
    const u = new URL(str);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return u.toString().slice(0, 500);
    }
  } catch {
    // Reject invalid URLs
  }
  return fallback;
}

function sanitizeText(raw: unknown, fallback: string, maxLen = 320): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, maxLen) : fallback;
}

function sanitizeOptionalText(raw: unknown, maxLen = 160): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function sanitizeRouteRules(raw: unknown): SeoRouteRule[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_SEO_CONFIG.routeRules;
  }
  const validFreqs = new Set<SeoChangeFreq>(['daily', 'weekly', 'monthly']);
  const cleaned: SeoRouteRule[] = [];
  for (let i = 0; i < Math.min(raw.length, 30); i++) {
    const item = raw[i] as Partial<SeoRouteRule> | null;
    if (!item || typeof item !== 'object') continue;
    const rawPath = typeof item.pathPattern === 'string' ? item.pathPattern.trim() : '';
    if (!rawPath || !rawPath.startsWith('/')) continue;
    const pathPattern = rawPath.replace(/[\r\n\t\s"'<>]/g, '').slice(0, 120);
    const numPriority = Number(item.priority);
    const priority =
      Number.isFinite(numPriority) && numPriority >= 0.1 && numPriority <= 1
        ? Math.round(numPriority * 100) / 100
        : 0.7;
    const freq: SeoChangeFreq = validFreqs.has(item.changefreq as SeoChangeFreq)
      ? (item.changefreq as SeoChangeFreq)
      : 'weekly';
    cleaned.push({
      id: sanitizeText(item.id, `route-${i + 1}`, 48),
      pathPattern,
      labelVi: sanitizeText(item.labelVi, pathPattern, 120),
      labelEn: sanitizeText(item.labelEn, pathPattern, 120),
      title: {
        vi: sanitizeText(item.title?.vi, DEFAULT_SEO_CONFIG.defaultTitle.vi, 120),
        en: sanitizeText(item.title?.en, DEFAULT_SEO_CONFIG.defaultTitle.en, 120),
      },
      description: {
        vi: sanitizeText(item.description?.vi, DEFAULT_SEO_CONFIG.defaultDescription.vi, 260),
        en: sanitizeText(item.description?.en, DEFAULT_SEO_CONFIG.defaultDescription.en, 260),
      },
      keywords: {
        vi: sanitizeOptionalText(item.keywords?.vi, 300),
        en: sanitizeOptionalText(item.keywords?.en, 300),
      },
      ogImageUrl: item.ogImageUrl ? sanitizeSafeAssetUrl(item.ogImageUrl, '') : '',
      indexable: item.indexable !== false,
      changefreq: freq,
      priority,
      includeInSitemap: item.includeInSitemap !== false,
    });
  }
  return cleaned.length > 0 ? cleaned : DEFAULT_SEO_CONFIG.routeRules;
}

function sanitizeFaqItems(raw: unknown): SeoFaqItem[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_SEO_CONFIG.faqItems;
  }
  const cleaned: SeoFaqItem[] = [];
  for (let i = 0; i < Math.min(raw.length, 20); i++) {
    const item = raw[i] as Partial<SeoFaqItem> | null;
    if (!item || typeof item !== 'object') continue;
    const qVi = sanitizeOptionalText(item.question?.vi, 220);
    const qEn = sanitizeOptionalText(item.question?.en, 220);
    const aVi = sanitizeOptionalText(item.answer?.vi, 600);
    const aEn = sanitizeOptionalText(item.answer?.en, 600);
    if (!qVi && !qEn) continue;
    cleaned.push({
      id: sanitizeText(item.id, `faq-${i + 1}`, 48),
      question: { vi: qVi || qEn, en: qEn || qVi },
      answer: { vi: aVi || aEn, en: aEn || aVi },
      enabled: item.enabled !== false,
    });
  }
  return cleaned;
}

export function sanitizeSeoConfig(raw?: Partial<PublicSeoConfig> | null): PublicSeoConfig {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_SEO_CONFIG;
  }

  const customRobotsDisallow = Array.isArray(raw.customRobotsDisallow)
    ? raw.customRobotsDisallow
        .map((p) => (typeof p === 'string' ? p.trim().replace(/[\r\n\t\s]/g, '') : ''))
        .filter((p) => p.startsWith('/') && p.length <= 120)
        .slice(0, 30)
    : DEFAULT_SEO_CONFIG.customRobotsDisallow;

  const sameAsUrls = Array.isArray(raw.sameAsUrls)
    ? raw.sameAsUrls
        .map((u) => sanitizeSafeAssetUrl(u, ''))
        .filter((u) => u.startsWith('https://'))
        .slice(0, 12)
    : DEFAULT_SEO_CONFIG.sameAsUrls;

  return {
    enabled: raw.enabled !== false,
    siteName: sanitizeText(raw.siteName, DEFAULT_SEO_CONFIG.siteName, 80),
    canonicalOrigin: sanitizeOrigin(raw.canonicalOrigin, DEFAULT_SEO_CONFIG.canonicalOrigin),
    defaultTitle: {
      vi: sanitizeText(raw.defaultTitle?.vi, DEFAULT_SEO_CONFIG.defaultTitle.vi, 120),
      en: sanitizeText(raw.defaultTitle?.en, DEFAULT_SEO_CONFIG.defaultTitle.en, 120),
    },
    defaultDescription: {
      vi: sanitizeText(raw.defaultDescription?.vi, DEFAULT_SEO_CONFIG.defaultDescription.vi, 260),
      en: sanitizeText(raw.defaultDescription?.en, DEFAULT_SEO_CONFIG.defaultDescription.en, 260),
    },
    defaultKeywords: {
      vi: sanitizeText(raw.defaultKeywords?.vi, DEFAULT_SEO_CONFIG.defaultKeywords.vi, 320),
      en: sanitizeText(raw.defaultKeywords?.en, DEFAULT_SEO_CONFIG.defaultKeywords.en, 320),
    },
    ogImageUrl: sanitizeSafeAssetUrl(raw.ogImageUrl, DEFAULT_SEO_CONFIG.ogImageUrl),
    ogImageAlt: {
      vi: sanitizeText(raw.ogImageAlt?.vi, DEFAULT_SEO_CONFIG.ogImageAlt.vi, 160),
      en: sanitizeText(raw.ogImageAlt?.en, DEFAULT_SEO_CONFIG.ogImageAlt.en, 160),
    },
    twitterHandle: sanitizeOptionalText(raw.twitterHandle, 40).replace(/^([^@])/, '@$1'),
    twitterCard: raw.twitterCard === 'summary' ? 'summary' : 'summary_large_image',
    allowIndexing: raw.allowIndexing !== false,
    enableHreflang: raw.enableHreflang !== false,
    enableJsonLd: raw.enableJsonLd !== false,
    enableEdgeHtmlRewriter: raw.enableEdgeHtmlRewriter !== false,
    enableDynamicSitemap: raw.enableDynamicSitemap !== false,
    includeDemoTemplatesInSitemap: raw.includeDemoTemplatesInSitemap !== false,
    includeCoreCmsInSitemap: raw.includeCoreCmsInSitemap !== false,
    blockAiScrapersInRobots: raw.blockAiScrapersInRobots !== false,
    customRobotsDisallow,
    googleSiteVerification: sanitizeOptionalText(raw.googleSiteVerification, 120),
    bingSiteVerification: sanitizeOptionalText(raw.bingSiteVerification, 120),
    organizationName: sanitizeText(raw.organizationName, DEFAULT_SEO_CONFIG.organizationName, 100),
    organizationLogoUrl: sanitizeSafeAssetUrl(
      raw.organizationLogoUrl,
      DEFAULT_SEO_CONFIG.organizationLogoUrl
    ),
    organizationPhone: sanitizeOptionalText(raw.organizationPhone, 40) || DEFAULT_SEO_CONFIG.organizationPhone,
    organizationEmail: sanitizeOptionalText(raw.organizationEmail, 100) || DEFAULT_SEO_CONFIG.organizationEmail,
    serviceArea: sanitizeOptionalText(raw.serviceArea, 40) || DEFAULT_SEO_CONFIG.serviceArea,
    priceRange: sanitizeOptionalText(raw.priceRange, 20) || DEFAULT_SEO_CONFIG.priceRange,
    sameAsUrls,
    routeRules: sanitizeRouteRules(raw.routeRules),
    faqItems: sanitizeFaqItems(raw.faqItems),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

export function isPrivateOrAdminUrl(url: URL): boolean {
  const pathname = url.pathname.replace(/\/+$/, '').toLowerCase() || '/';
  const params = url.searchParams;
  if (params.get('admin') === 'true') return true;
  if (params.has('client') || params.has('deal') || params.has('preview')) return true;
  if (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname.startsWith('/client/') ||
    pathname.startsWith('/deal/') ||
    pathname.startsWith('/preview/') ||
    pathname.startsWith('/phac-thao/') ||
    pathname.startsWith('/snap/') ||
    pathname === '/audit' ||
    pathname.startsWith('/audit/')
  ) {
    return true;
  }
  return false;
}

function matchRouteRule(pathname: string, rules: SeoRouteRule[]): SeoRouteRule | null {
  const norm = pathname.replace(/\/+$/, '') || '/';
  for (const rule of rules) {
    const pattern = rule.pathPattern.replace(/\/+$/, '') || '/';
    if (pattern === norm) return rule;
  }
  for (const rule of rules) {
    const pattern = rule.pathPattern.trim();
    if (pattern.endsWith('/*')) {
      const prefix = pattern.slice(0, -1); // keeps trailing slash
      if (norm.startsWith(prefix) || norm === prefix.slice(0, -1)) {
        return rule;
      }
    }
  }
  return null;
}

function toAbsoluteUrl(assetUrl: string, origin: string): string {
  if (/^https?:\/\//i.test(assetUrl)) return assetUrl;
  const cleanPath = assetUrl.startsWith('/') ? assetUrl : `/${assetUrl}`;
  return `${origin.replace(/\/+$/, '')}${cleanPath}`;
}

export interface ResolvedSeoMetadata {
  lang: Language;
  title: string;
  description: string;
  keywords: string;
  robots: string;
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogType: 'website';
  ogUrl: string;
  ogSiteName: string;
  ogImage: string;
  ogImageAlt: string;
  ogLocale: string;
  twitterCard: 'summary_large_image' | 'summary';
  twitterSite?: string;
  googleSiteVerification?: string;
  bingSiteVerification?: string;
  hreflangLinks: Array<{ hreflang: string; href: string }>;
  jsonLdGraph: Record<string, unknown> | null;
  isPrivateRoute: boolean;
}

export function resolveSeoForUrl(
  urlInput: string | URL,
  rawConfig?: Partial<PublicSeoConfig> | null,
  langOverride?: Language
): ResolvedSeoMetadata {
  const config = sanitizeSeoConfig(rawConfig);
  const url = typeof urlInput === 'string' ? new URL(urlInput, config.canonicalOrigin) : urlInput;
  const queryLang = url.searchParams.get('lang');
  const lang: Language =
    langOverride || (queryLang === 'en' ? 'en' : 'vi');

  const isPrivate = isPrivateOrAdminUrl(url);
  const demoParam = url.searchParams.get('demo');
  const coreParam = url.searchParams.get('core');

  const effectivePath = demoParam
    ? `/demo/${demoParam.replace(/[^a-z0-9_-]/gi, '')}`
    : coreParam
      ? coreParam === 'true' || coreParam === '1'
        ? '/core'
        : `/core/${coreParam.replace(/[^a-z0-9_-]/gi, '')}`
      : url.pathname.replace(/\/+$/, '') || '/';

  const matchedRule = isPrivate ? null : matchRouteRule(effectivePath, config.routeRules);

  const title = isPrivate
    ? lang === 'en'
      ? `Private Workspace | ${config.siteName}`
      : `Không gian Riêng tư | ${config.siteName}`
    : matchedRule?.title[lang] || config.defaultTitle[lang];

  const description = isPrivate
    ? lang === 'en'
      ? 'Authenticated studio workspace.'
      : 'Không gian quản trị và cộng tác riêng tư.'
    : matchedRule?.description[lang] || config.defaultDescription[lang];

  const keywords = isPrivate
    ? ''
    : matchedRule?.keywords[lang] || config.defaultKeywords[lang];

  const shouldIndex = !isPrivate && config.allowIndexing && (matchedRule ? matchedRule.indexable : true);
  const robots = shouldIndex
    ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    : 'noindex, nofollow, noarchive';

  const origin = config.canonicalOrigin;
  const canonicalPath = effectivePath === '/' ? '' : effectivePath;
  const canonicalBase = `${origin}${canonicalPath || '/'}`;
  const canonicalUrl =
    !isPrivate && lang === 'en'
      ? `${canonicalBase}${canonicalBase.includes('?') ? '&' : '?'}lang=en`
      : canonicalBase;

  const ogImageRel = matchedRule?.ogImageUrl || config.ogImageUrl || '/og-cover.jpg';
  const ogImage = toAbsoluteUrl(ogImageRel, origin);
  const logoAbs = toAbsoluteUrl(config.organizationLogoUrl || config.ogImageUrl, origin);

  const hreflangLinks =
    !isPrivate && config.enableHreflang
      ? [
          { hreflang: 'vi', href: canonicalBase },
          {
            hreflang: 'en',
            href: `${canonicalBase}${canonicalBase.includes('?') ? '&' : '?'}lang=en`,
          },
          { hreflang: 'x-default', href: canonicalBase },
        ]
      : [];

  let jsonLdGraph: Record<string, unknown> | null = null;
  if (!isPrivate && config.enableJsonLd) {
    const graph: Array<Record<string, unknown>> = [
      {
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        name: config.organizationName,
        url: origin,
        logo: logoAbs,
        email: config.organizationEmail,
        telephone: config.organizationPhone,
        ...(config.sameAsUrls.length > 0 ? { sameAs: config.sameAsUrls } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        url: origin,
        name: config.siteName,
        inLanguage: ['vi', 'en'],
        publisher: { '@id': `${origin}/#organization` },
      },
      {
        '@type': 'ProfessionalService',
        '@id': `${origin}/#service`,
        name: config.organizationName,
        url: origin,
        image: ogImage,
        description: config.defaultDescription[lang],
        email: config.organizationEmail,
        telephone: config.organizationPhone,
        areaServed: config.serviceArea,
        priceRange: config.priceRange,
        provider: { '@id': `${origin}/#organization` },
      },
      {
        '@type': 'WebApplication',
        '@id': `${origin}/#webapp`,
        name: config.siteName,
        url: canonicalUrl,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'All',
        description,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'VND',
          description:
            lang === 'en'
              ? 'Free interactive live demo delivered in 24-48 hours before commitment.'
              : 'Thiết kế bản Demo chạy thật 0đ sau 24–48 giờ trước khi quyết định triển khai.',
        },
        provider: { '@id': `${origin}/#organization` },
      },
    ];

    const activeFaqs = config.faqItems.filter((f) => f.enabled);
    if (effectivePath === '/' && activeFaqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        '@id': `${origin}/#faq`,
        mainEntity: activeFaqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question[lang],
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer[lang],
          },
        })),
      });
    }

    jsonLdGraph = {
      '@context': 'https://schema.org',
      '@graph': graph,
    };
  }

  return {
    lang,
    title,
    description,
    keywords,
    robots,
    canonicalUrl,
    ogTitle: title,
    ogDescription: description,
    ogType: 'website',
    ogUrl: canonicalUrl,
    ogSiteName: config.siteName,
    ogImage,
    ogImageAlt: config.ogImageAlt[lang],
    ogLocale: lang === 'en' ? 'en_US' : 'vi_VN',
    twitterCard: config.twitterCard,
    twitterSite: config.twitterHandle || undefined,
    googleSiteVerification: config.googleSiteVerification || undefined,
    bingSiteVerification: config.bingSiteVerification || undefined,
    hreflangLinks,
    jsonLdGraph,
    isPrivateRoute: isPrivate,
  };
}

export function buildRobotsTxt(
  rawConfig?: Partial<PublicSeoConfig> | null,
  originOverride?: string
): string {
  const config = sanitizeSeoConfig(rawConfig);
  const origin = sanitizeOrigin(originOverride || config.canonicalOrigin, config.canonicalOrigin);
  const lines: string[] = [
    `# ${config.siteName} — Dynamic Edge SEO & Route Protection`,
  ];

  if (!config.allowIndexing) {
    lines.push('User-agent: *', 'Disallow: /');
    return `${lines.join('\n')}\n`;
  }

  const disallowSet = new Set<string>([
    ...ALWAYS_PRIVATE_ROBOTS_PATHS,
    ...config.customRobotsDisallow,
  ]);

  lines.push(`# LLMs.txt: ${origin}/llms.txt`);

  // Explicitly allow AI Search & citation bots on public pages while protecting private routes
  lines.push('', '# AI Search & Citation Bots (GEO/AEO Enabled)');
  for (const searchBot of AI_SEARCH_BOT_AGENTS) {
    lines.push(`User-agent: ${searchBot}`, 'Allow: /');
    for (const pathItem of disallowSet) {
      lines.push(`Disallow: ${pathItem}`);
    }
    lines.push('');
  }

  if (config.blockAiScrapersInRobots) {
    lines.push('# AI Training Scrapers (Blocked)');
    for (const bot of AI_TRAINING_SCRAPER_AGENTS) {
      lines.push(`User-agent: ${bot}`, 'Disallow: /', '');
    }
  }

  lines.push('User-agent: *', 'Allow: /');
  for (const pathItem of disallowSet) {
    lines.push(`Disallow: ${pathItem}`);
  }

  if (config.enableDynamicSitemap) {
    lines.push('', `Sitemap: ${origin}/sitemap.xml`);
  }

  return `${lines.join('\n')}\n`;
}

export interface SitemapCmsPost {
  slug: string;
  updatedAt?: string;
}

export function buildSitemapXml(
  rawConfig?: Partial<PublicSeoConfig> | null,
  originOverride?: string,
  options?: {
    demoTemplateIds?: readonly string[];
    cmsPosts?: SitemapCmsPost[];
  }
): string {
  const config = sanitizeSeoConfig(rawConfig);
  const origin = sanitizeOrigin(originOverride || config.canonicalOrigin, config.canonicalOrigin);
  const todayIso = new Date().toISOString().slice(0, 10);

  interface SitemapEntry {
    loc: string;
    lastmod: string;
    changefreq: SeoChangeFreq;
    priority: string;
  }

  const entriesMap = new Map<string, SitemapEntry>();

  const addEntry = (pathStr: string, lastmod: string, changefreq: SeoChangeFreq, priority: number) => {
    const cleanPath = pathStr === '/' ? '/' : pathStr.replace(/\/+$/, '');
    const loc = cleanPath === '/' ? `${origin}/` : `${origin}${cleanPath}`;
    if (!entriesMap.has(loc)) {
      entriesMap.set(loc, {
        loc,
        lastmod: lastmod || todayIso,
        changefreq,
        priority: Math.max(0.1, Math.min(1, priority)).toFixed(2),
      });
    }
  };

  if (config.allowIndexing && config.enableDynamicSitemap) {
    // 1. Static / explicit route rules
    for (const rule of config.routeRules) {
      if (!rule.indexable || !rule.includeInSitemap) continue;
      if (rule.pathPattern.includes('*')) continue;
      addEntry(rule.pathPattern, config.updatedAt?.slice(0, 10) || todayIso, rule.changefreq, rule.priority);
    }

    // Ensure homepage is always present when indexing is allowed
    addEntry('/', config.updatedAt?.slice(0, 10) || todayIso, 'weekly', 1.0);

    // 2. Interactive Demo Template pages & 30 Industry Demo Packs (/mau/:slug)
    if (config.includeDemoTemplatesInSitemap) {
      const demoRule = config.routeRules.find((r) => r.pathPattern.startsWith('/demo'));
      const ids = options?.demoTemplateIds || BUILTIN_DEMO_SITEMAP_IDS;
      for (const id of ids) {
        const cleanId = id.replace(/[^a-z0-9_-]/gi, '');
        if (!cleanId) continue;
        addEntry(
          `/demo/${cleanId}`,
          todayIso,
          demoRule?.changefreq || 'monthly',
          demoRule?.priority || 0.75
        );
      }

      const packSlugs = BUILTIN_DEMO_PACK_SITEMAP_SLUGS;
      for (const slug of packSlugs) {
        addEntry(`/mau/${slug}`, todayIso, 'weekly', 0.8);
      }
    }

    // 3. Published Core CMS pages/articles (when D1 posts are available)
    if (config.includeCoreCmsInSitemap && Array.isArray(options?.cmsPosts)) {
      addEntry('/bai-viet', todayIso, 'daily', 0.85);
      for (const post of options.cmsPosts.slice(0, 200)) {
        const cleanSlug = String(post.slug || '').replace(/[^a-z0-9_-]/gi, '');
        if (!cleanSlug) continue;
        addEntry(
          `/bai-viet/${encodeURIComponent(cleanSlug)}`,
          post.updatedAt?.slice(0, 10) || todayIso,
          'weekly',
          0.75
        );
      }
    }
  }

  const urlNodes = Array.from(entriesMap.values()).map((entry) => {
    const locEsc = escapeXml(entry.loc);
    const enHref = escapeXml(
      `${entry.loc}${entry.loc.includes('?') ? '&' : '?'}lang=en`
    );
    const hreflangXml = config.enableHreflang
      ? [
          `    <xhtml:link rel="alternate" hreflang="vi" href="${locEsc}" />`,
          `    <xhtml:link rel="alternate" hreflang="en" href="${enHref}" />`,
          `    <xhtml:link rel="alternate" hreflang="x-default" href="${locEsc}" />`,
        ].join('\n')
      : '';
    return [
      '  <url>',
      `    <loc>${locEsc}</loc>`,
      ...(hreflangXml ? [hreflangXml] : []),
      `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`,
      `    <changefreq>${entry.changefreq}</changefreq>`,
      `    <priority>${entry.priority}</priority>`,
      '  </url>',
    ].join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urlNodes,
    '</urlset>',
    '',
  ].join('\n');
}

export interface SeoAuditCheck {
  id: string;
  status: 'pass' | 'warn' | 'fail';
  weight: number;
  labelVi: string;
  labelEn: string;
  detailVi: string;
  detailEn: string;
}

export interface SeoAuditReport {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C';
  checks: SeoAuditCheck[];
}

export function runDeterministicSeoAudit(rawConfig?: Partial<PublicSeoConfig> | null): SeoAuditReport {
  const c = sanitizeSeoConfig(rawConfig);
  const checks: SeoAuditCheck[] = [];

  const titleViLen = c.defaultTitle.vi.length;
  const titleEnLen = c.defaultTitle.en.length;
  const titleOk = titleViLen >= 28 && titleViLen <= 65 && titleEnLen >= 28 && titleEnLen <= 65;
  checks.push({
    id: 'title_length',
    status: titleOk ? 'pass' : titleViLen >= 15 && titleViLen <= 78 ? 'warn' : 'fail',
    weight: 14,
    labelVi: 'Độ dài thẻ Title song ngữ (VI & EN)',
    labelEn: 'Bilingual Title Tag Length (VI & EN)',
    detailVi: `VI: ${titleViLen} ký tự · EN: ${titleEnLen} ký tự (chuẩn tối ưu 30–65 ký tự).`,
    detailEn: `VI: ${titleViLen} chars · EN: ${titleEnLen} chars (optimal 30–65 chars).`,
  });

  const descViLen = c.defaultDescription.vi.length;
  const descEnLen = c.defaultDescription.en.length;
  const descOk = descViLen >= 110 && descViLen <= 165 && descEnLen >= 110 && descEnLen <= 165;
  checks.push({
    id: 'description_length',
    status: descOk ? 'pass' : descViLen >= 70 && descViLen <= 200 ? 'warn' : 'fail',
    weight: 14,
    labelVi: 'Độ dài Meta Description song ngữ',
    labelEn: 'Bilingual Meta Description Length',
    detailVi: `VI: ${descViLen} ký tự · EN: ${descEnLen} ký tự (chuẩn hiển thị Google 115–160 ký tự).`,
    detailEn: `VI: ${descViLen} chars · EN: ${descEnLen} chars (ideal SERP range 115–160 chars).`,
  });

  const canonicalHttps = c.canonicalOrigin.startsWith('https://');
  checks.push({
    id: 'canonical_https',
    status: canonicalHttps ? 'pass' : 'fail',
    weight: 12,
    labelVi: 'Tên miền Canonical chuẩn HTTPS',
    labelEn: 'HTTPS Canonical Origin',
    detailVi: canonicalHttps
      ? `Đang dùng ${c.canonicalOrigin} chuẩn HTTPS chống trùng lặp nội dung.`
      : 'Canonical origin chưa sử dụng HTTPS.',
    detailEn: canonicalHttps
      ? `Using ${c.canonicalOrigin} over HTTPS to prevent duplicate indexing.`
      : 'Canonical origin should use HTTPS.',
  });

  const hasOg = Boolean(c.ogImageUrl && c.ogImageAlt.vi);
  checks.push({
    id: 'open_graph_card',
    status: hasOg ? 'pass' : 'warn',
    weight: 12,
    labelVi: 'Thẻ OpenGraph & Social Share Card (Zalo / FB / X)',
    labelEn: 'OpenGraph & Social Share Card',
    detailVi: hasOg
      ? `Ảnh chia sẻ ${c.ogImageUrl} + thẻ ${c.twitterCard} đã sẵn sàng.`
      : 'Thiếu ảnh og:image hoặc mô tả thay thế Alt.',
    detailEn: hasOg
      ? `Share cover ${c.ogImageUrl} + ${c.twitterCard} configured.`
      : 'Missing og:image URL or image alt text.',
  });

  checks.push({
    id: 'json_ld_schema',
    status: c.enableJsonLd ? 'pass' : 'fail',
    weight: 12,
    labelVi: 'Dữ liệu có cấu trúc Schema.org JSON-LD',
    labelEn: 'Schema.org JSON-LD Structured Data',
    detailVi: c.enableJsonLd
      ? 'Đang phát Organization, WebSite, ProfessionalService, WebApplication & FAQPage.'
      : 'JSON-LD đang tắt — Google sẽ không hiển thị Rich Snippets.',
    detailEn: c.enableJsonLd
      ? 'Emitting Organization, WebSite, ProfessionalService, WebApplication & FAQPage.'
      : 'JSON-LD is disabled.',
  });

  const activeFaqCount = c.faqItems.filter((f) => f.enabled).length;
  checks.push({
    id: 'faq_rich_results',
    status: activeFaqCount >= 2 ? 'pass' : activeFaqCount === 1 ? 'warn' : 'warn',
    weight: 8,
    labelVi: 'Câu hỏi thường gặp FAQPage Rich Results',
    labelEn: 'FAQPage Rich Results Coverage',
    detailVi: `Đang kích hoạt ${activeFaqCount} cặp câu hỏi chuẩn Schema FAQPage.`,
    detailEn: `${activeFaqCount} active FAQ items published in Schema.org graph.`,
  });

  checks.push({
    id: 'hreflang_i18n',
    status: c.enableHreflang ? 'pass' : 'warn',
    weight: 8,
    labelVi: 'Đa ngôn ngữ Hreflang (vi / en / x-default)',
    labelEn: 'Multilingual Hreflang Tags',
    detailVi: c.enableHreflang
      ? 'Đã gắn liên kết hreflang vi, en và x-default trên cả HTML & Sitemap XML.'
      : 'Hreflang đang tắt.',
    detailEn: c.enableHreflang
      ? 'Alternate vi, en, and x-default links active in HTML and XML Sitemap.'
      : 'Hreflang alternates disabled.',
  });

  checks.push({
    id: 'dynamic_sitemap_robots',
    status: c.allowIndexing && c.enableDynamicSitemap ? 'pass' : c.allowIndexing ? 'warn' : 'fail',
    weight: 10,
    labelVi: 'Sitemap XML động & Robots.txt bảo vệ trang riêng tư',
    labelEn: 'Dynamic XML Sitemap & Robots Protection',
    detailVi: c.allowIndexing
      ? 'Mở lập chỉ mục công khai, tự động chặn /admin, /client, /deal, /preview và phát /sitemap.xml động.'
      : 'Đang khóa toàn trang (noindex) — Google không thể lập chỉ mục.',
    detailEn: c.allowIndexing
      ? 'Public indexing active with automatic private-route blocks and dynamic /sitemap.xml.'
      : 'Global indexing is currently disabled.',
  });

  checks.push({
    id: 'edge_html_rewriter',
    status: c.enableEdgeHtmlRewriter ? 'pass' : 'warn',
    weight: 10,
    labelVi: 'Cloudflare Edge HTMLRewriter First-Byte SEO',
    labelEn: 'Cloudflare Edge HTMLRewriter First-Byte SEO',
    detailVi: c.enableEdgeHtmlRewriter
      ? 'Bơm sẵn thẻ Title, Meta, Canonical, OG & JSON-LD ngay từ Edge trước khi JS tải.'
      : 'Đang chỉ cập nhật SEO ở trình duyệt (Client-side).',
    detailEn: c.enableEdgeHtmlRewriter
      ? 'Injects Title, Meta, Canonical, OG & JSON-LD on first byte at Cloudflare Edge.'
      : 'Edge first-byte injection is turned off.',
  });

  let earned = 0;
  let total = 0;
  for (const ch of checks) {
    total += ch.weight;
    if (ch.status === 'pass') earned += ch.weight;
    else if (ch.status === 'warn') earned += Math.round(ch.weight * 0.55);
  }
  const score = total > 0 ? Math.min(100, Math.round((earned / total) * 100)) : 0;
  const grade: SeoAuditReport['grade'] =
    score >= 95 ? 'A+' : score >= 85 ? 'A' : score >= 70 ? 'B' : 'C';

  return { score, grade, checks };
}

export async function loadSeoConfigAtEdge(
  kv?: EdgeSeoKvLike
): Promise<{ config: PublicSeoConfig; kvBacked: boolean }> {
  if (kv) {
    try {
      const raw = await kv.get(SEO_CONFIG_KV_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PublicSeoConfig>;
        const sanitized = sanitizeSeoConfig(parsed);
        cachedEdgeSeoConfig = sanitized;
        return { config: sanitized, kvBacked: true };
      }
    } catch {
      // Fallback safely to cached/default config
    }
  }
  return { config: cachedEdgeSeoConfig, kvBacked: false };
}

export async function saveSeoConfigAtEdge(
  raw: Partial<PublicSeoConfig>,
  kv?: EdgeSeoKvLike
): Promise<{ config: PublicSeoConfig; kvBacked: boolean }> {
  const sanitized: PublicSeoConfig = {
    ...sanitizeSeoConfig(raw),
    updatedAt: new Date().toISOString(),
  };
  cachedEdgeSeoConfig = sanitized;
  if (kv) {
    try {
      await kv.put(SEO_CONFIG_KV_KEY, JSON.stringify(sanitized));
      return { config: sanitized, kvBacked: true };
    } catch {
      return { config: sanitized, kvBacked: false };
    }
  }
  return { config: sanitized, kvBacked: false };
}
