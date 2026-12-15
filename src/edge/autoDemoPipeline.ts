/**
 * Dual-Speed Cloudflare Auto-Demo Provisioner & Background VIP Escalation Pipeline
 * (100% Web Standards, zero Node built-ins — compatible with Cloudflare Workers & Local Express)
 *
 * Speed 1 (< 1.5s synchronous):
 *   - For P1/P2/P3 leads: matches 1 of 12 industry packs, builds a personalized DemoSiteRecord
 *     (masking/omitting raw client PII), writes to CORE_CACHE_KV (`custom_demo:<demoId>:v1`, 30d TTL)
 *     + D1 `demo_sites` fallback + D1 Deal Room, and returns live `/preview/<demoId>` & `/?deal=<token>`.
 *   - For P4_NOISE_TEST leads: skips KV/D1 allocation completely and returns static `/mau/minimal_modern`.
 *
 * Speed 2 (asynchronous `ctx.waitUntil` — never delays client response):
 *   - P1 & P2 only: dispatches hot-lead Telegram/Webhook alert with Intent Score + Demo URL + CRM link.
 *   - P1 VIP only: optionally enriches KV demo with Gemini AI Blueprint & deploys Cloudflare sub-worker.
 *   - Valid client email + RESEND_API_KEY (P1–P3): sends automated confirmation email with Demo & Deal Room links.
 */

import { matchPack } from '../demoEngine/matchPack.ts';
import { loadSeedDemoPack } from '../data/demoPacks/index.ts';
import {
  isDemoThemeId,
  mapDemoThemeToBaseStyle,
  pickLocalizedText,
  type DemoIndustryPack,
  type DemoIndustryPackSummary,
  type DemoThemeId,
} from '../types/demoEngine.ts';
import type {
  CustomDemoBlueprint,
  DemoSiteRecord,
  IdeaFormData,
} from '../types/ideaForm.ts';
import type { EdgeExecutionContextLike } from '../services/agent/agentClient.ts';
import { sha256Hex } from './crypto.ts';
import { upsertDealRoomD1 } from './dealRoomDb.ts';
import {
  deployDemoWorkerToCloudflare,
  dispatchEmailNotification,
  generateCustomDemoBlueprintWithGemini,
} from './demoFactory.ts';
import { dispatchLeadAlert } from './leadAlertNotifier.ts';
import type { LeadIntentAssessment } from './leadIntentScorer.ts';
import { addCrmProjectEventD1, upsertCrmProjectD1 } from './projectCrmDb.ts';
import {
  type EdgeEnv,
  resolveCoreD1,
  resolveCoreKv,
} from './routes/routeContext.ts';
import { getAppRecordByIdD1, upsertAppRecordD1 } from './siteDataDb.ts';

export const CUSTOM_DEMO_ID_REGEX = /^demoweb-[a-z0-9-]{4,48}$/;
const CUSTOM_DEMO_KV_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const LOCAL_CUSTOM_DEMO_CACHE = new Map<string, EdgeCustomDemoPayload>();

export interface AutoDemoIntakeBrief {
  requestCode: string;
  fullName: string;
  brandName: string;
  industry?: string;
  websiteType?: string;
  preferredStyle?: string;
  contactChannel?: string;
  packageScope?: string;
  contractValueVnd?: number;
  clientVisionSummary?: string;
  existingDomain?: string;
  email?: string;
  phoneZalo?: string;
}

export interface EdgeCustomDemoPayload {
  demoId: string;
  requestCode: string;
  brandName: string;
  industrySlug: string;
  themeId: DemoThemeId;
  customAccentHex: string;
  dealToken?: string;
  dealRoomUrl?: string;
  aiEnriched?: boolean;
  createdAt: string;
  siteRecord: DemoSiteRecord;
}

export interface InstantAutoDemoResult {
  provisioned: boolean;
  mode: 'live_cloudflare' | 'static_fallback';
  demoId?: string;
  demoUrl: string;
  demoPath: string;
  dealToken?: string;
  dealRoomUrl?: string;
  industrySlug?: string;
  themeId?: DemoThemeId;
}

const STATIC_PACK_SUMMARIES: readonly DemoIndustryPackSummary[] = [
  { slug: 'nail-spa', industry: { vi: 'Nail & Spa', en: 'Nail & Spa' }, brandName: 'Lumina Nail & Spa', tagline: { vi: 'Đặt lịch chăm sóc sắc đẹp tức thì', en: 'Instant beauty booking' }, suggestedWebsiteType: 'nail_spa', recommendedThemes: ['nail_spa_beauty', 'luxury_premium'], status: 'published', version: 1, blockCount: 7 },
  { slug: 'medical-clinic', industry: { vi: 'Phòng khám Đa khoa', en: 'Medical Clinic' }, brandName: 'An Tâm Clinic', tagline: { vi: 'Đặt khám bác sĩ chuyên khoa', en: 'Specialist clinic booking' }, suggestedWebsiteType: 'booking_service', recommendedThemes: ['minimal_modern', 'corporate_pro'], status: 'published', version: 1, blockCount: 7 },
  { slug: 'edtech-academy', industry: { vi: 'Trung tâm Đào tạo', en: 'Academy & EdTech' }, brandName: 'Khai Sáng Academy', tagline: { vi: 'Lộ trình học & ghi danh trực tuyến', en: 'Courses & enrollment' }, suggestedWebsiteType: 'custom_webapp', recommendedThemes: ['friendly_creative', 'minimal_modern'], status: 'published', version: 1, blockCount: 7 },
  { slug: 'organic-store', industry: { vi: 'Cửa hàng Hữu cơ', en: 'Organic Store' }, brandName: 'Mộc Nhiên Organic', tagline: { vi: 'Cửa hàng thực phẩm sạch giao nhanh', en: 'Fresh organic delivery' }, suggestedWebsiteType: 'ecommerce', recommendedThemes: ['friendly_creative', 'minimal_modern'], status: 'published', version: 1, blockCount: 7 },
  { slug: 'cafe-fnb', industry: { vi: 'Quán Cà phê & F&B', en: 'Cafe & F&B' }, brandName: 'An Gia Coffee', tagline: { vi: 'Menu QR & đặt món nhanh', en: 'QR menu & quick order' }, suggestedWebsiteType: 'ecommerce', recommendedThemes: ['friendly_creative', 'luxury_premium'], status: 'published', version: 1, blockCount: 7 },
  { slug: 'nha-khoa', industry: { vi: 'Phòng khám Nha khoa', en: 'Dental Clinic' }, brandName: 'Nha khoa Minh Tâm', tagline: { vi: 'Bảng giá minh bạch & đặt lịch bác sĩ', en: 'Transparent dental booking' }, suggestedWebsiteType: 'booking_service', recommendedThemes: ['corporate_pro', 'minimal_modern'], status: 'published', version: 1, blockCount: 7 },
  { slug: 'gym-yoga', industry: { vi: 'Gym & Yoga Studio', en: 'Gym & Yoga' }, brandName: 'ZenFit Studio', tagline: { vi: 'Đặt buổi tập thử & chọn gói hội viên', en: 'Trial session & memberships' }, suggestedWebsiteType: 'booking_service', recommendedThemes: ['tech_dark', 'friendly_creative'], status: 'published', version: 1, blockCount: 7 },
  { slug: 'garage-oto', industry: { vi: 'Garage & Chăm sóc Ô tô', en: 'Auto Garage' }, brandName: 'AutoCare Pro', tagline: { vi: 'Đặt lịch bảo dưỡng theo dòng xe', en: 'Auto maintenance booking' }, suggestedWebsiteType: 'booking_service', recommendedThemes: ['tech_dark', 'corporate_pro'], status: 'published', version: 1, blockCount: 7 },
  { slug: 'ke-toan-luat', industry: { vi: 'Kế toán & Tư vấn Luật', en: 'Accounting & Legal' }, brandName: 'Tín Phát Advisory', tagline: { vi: 'Tư vấn doanh nghiệp & báo giá nhanh', en: 'Corporate legal & tax' }, suggestedWebsiteType: 'company_profile', recommendedThemes: ['corporate_pro', 'luxury_premium'], status: 'published', version: 1, blockCount: 7 },
  { slug: 'noi-that-xay-dung', industry: { vi: 'Nội thất & Xây dựng', en: 'Interior & Construction' }, brandName: 'Kiến An Interior', tagline: { vi: 'Dự toán chi phí thi công theo m²', en: 'Interior estimator & portfolio' }, suggestedWebsiteType: 'company_profile', recommendedThemes: ['luxury_premium', 'minimal_modern'], status: 'published', version: 1, blockCount: 7 },
  { slug: 'nong-san-thuc-duong', industry: { vi: 'Nông sản & Thực dưỡng', en: 'Farm & Wholefoods' }, brandName: 'Vườn Xanh Thực Dưỡng', tagline: { vi: 'Đặt hàng nông sản & thanh toán VietQR', en: 'Farm goods & VietQR checkout' }, suggestedWebsiteType: 'ecommerce', recommendedThemes: ['friendly_creative', 'minimal_modern'], status: 'published', version: 1, blockCount: 7 },
  { slug: 'tiec-cuoi-su-kien', industry: { vi: 'Tiệc cưới & Sự kiện', en: 'Wedding & Events' }, brandName: 'Lệ Hằng Events', tagline: { vi: 'Kiểm tra ngày trống & chọn gói tiệc', en: 'Event date check & packages' }, suggestedWebsiteType: 'booking_service', recommendedThemes: ['luxury_premium', 'nail_spa_beauty'], status: 'published', version: 1, blockCount: 7 },
];

const THEME_PALETTE_MAP: Record<
  DemoThemeId,
  { primary: string; accent: string; surface: 'light' | 'warm' | 'dark' }
> = {
  minimal_modern: { primary: '#0B192C', accent: '#C8102E', surface: 'light' },
  luxury_premium: { primary: '#18181B', accent: '#B45309', surface: 'warm' },
  nail_spa_beauty: { primary: '#4A2B36', accent: '#BE185D', surface: 'warm' },
  tech_dark: { primary: '#0F172A', accent: '#2563EB', surface: 'dark' },
  friendly_creative: { primary: '#1E293B', accent: '#EA580C', surface: 'warm' },
  corporate_pro: { primary: '#0F2942', accent: '#0D9488', surface: 'light' },
  real_estate_gold: { primary: '#0E1726', accent: '#D4AF37', surface: 'dark' },
  ocean_resort: { primary: '#102A43', accent: '#0D9488', surface: 'light' },
  streetwear_bold: { primary: '#111111', accent: '#E11D48', surface: 'light' },
  tech_dark_pro: { primary: '#09090B', accent: '#10B981', surface: 'dark' },
};

export function buildCustomDemoKvKey(demoId: string): string {
  return `custom_demo:${demoId.toLowerCase()}:v1`;
}

function storeLocalCustomDemo(payload: EdgeCustomDemoPayload): void {
  if (LOCAL_CUSTOM_DEMO_CACHE.size >= 120) {
    const oldest = LOCAL_CUSTOM_DEMO_CACHE.keys().next().value;
    if (oldest) LOCAL_CUSTOM_DEMO_CACHE.delete(oldest);
  }
  LOCAL_CUSTOM_DEMO_CACHE.set(payload.demoId, payload);
}

function extractPackServices(pack: DemoIndustryPack | null): CustomDemoBlueprint['services'] {
  if (!pack) {
    return [
      {
        id: 'svc-brand-ui',
        title: 'Thiết kế giao diện chuẩn thương hiệu',
        subtitle: 'Bố cục tối ưu trải nghiệm di động, nhấn mạnh uy tín và chuyển đổi nhanh.',
        priceHint: 'Theo cấu hình gói',
        highlights: ['Chuẩn Mobile-First & Zalo In-App', 'Tùy chỉnh màu sắc theo logo'],
      },
      {
        id: 'svc-interactive',
        title: 'Tích hợp đặt lịch & báo giá tự động',
        subtitle: 'Khách hàng đặt hẹn hoặc nhận báo giá chỉ trong 30 giây, đồng bộ về Zalo.',
        priceHint: 'Tích hợp sẵn',
        highlights: ['Gửi thông báo ngay về Zalo/Telegram', 'Không bỏ sót khách hỏi ngoài giờ'],
      },
      {
        id: 'svc-cloudflare',
        title: 'Tối ưu tốc độ Cloudflare Edge & SEO',
        subtitle: 'Tải trang dưới 1 giây, chuẩn dữ liệu cấu trúc Google và AI Search.',
        priceHint: 'Chuẩn triển khai',
        highlights: ['Chứng chỉ SSL tự động & chống spam', 'Dữ liệu cấu trúc JSON-LD chuẩn SEO'],
      },
    ];
  }

  const out: CustomDemoBlueprint['services'] = [];
  for (const block of pack.blocks) {
    if (block.type === 'services' && Array.isArray(block.data?.items)) {
      block.data.items.slice(0, 6).forEach((item, idx) => {
        const highlights: string[] = [];
        if (item.duration) highlights.push(`Thời lượng: ${item.duration}`);
        if (item.priceLabel) highlights.push(`Mức giá tham khảo: ${item.priceLabel}`);
        if (highlights.length === 0) highlights.push('Tư vấn & triển khai theo nhu cầu thực tế');
        out.push({
          id: `svc-${idx + 1}`,
          title: pickLocalizedText(item.title, 'vi') || 'Dịch vụ chuyên biệt',
          subtitle: pickLocalizedText(item.description, 'vi') || 'Triển khai bài bản theo nhu cầu thực tế.',
          priceHint: item.priceLabel || 'Liên hệ báo giá',
          highlights,
        });
      });
      if (out.length > 0) return out;
    }
    if (block.type === 'productGrid' && Array.isArray(block.data?.products)) {
      block.data.products.slice(0, 6).forEach((item, idx) => {
        const highlights: string[] = [];
        if (item.category) highlights.push(pickLocalizedText(item.category, 'vi'));
        if (item.unit) highlights.push(`Đơn vị: ${pickLocalizedText(item.unit, 'vi')}`);
        if (highlights.length === 0) highlights.push('Đặt hàng trực tuyến nhanh chóng');
        out.push({
          id: item.id || `prod-${idx + 1}`,
          title: pickLocalizedText(item.name, 'vi') || 'Sản phẩm nổi bật',
          subtitle: item.summary
            ? pickLocalizedText(item.summary, 'vi')
            : 'Đặt hàng nhanh trực tuyến và giao tận nơi.',
          priceHint:
            item.price ||
            (typeof item.priceVnd === 'number'
              ? `${Math.round(item.priceVnd).toLocaleString('vi-VN')}đ`
              : 'Giá niêm yết'),
          highlights,
        });
      });
      if (out.length > 0) return out;
    }
  }

  return extractPackServices(null);
}

function extractPackFaqs(pack: DemoIndustryPack | null, brandName: string): CustomDemoBlueprint['faqs'] {
  if (pack) {
    for (const block of pack.blocks) {
      if (block.type === 'faq' && Array.isArray(block.data?.items) && block.data.items.length > 0) {
        return block.data.items.slice(0, 5).map((item) => ({
          question: pickLocalizedText(item.question, 'vi') || 'Câu hỏi thường gặp',
          answer: pickLocalizedText(item.answer, 'vi') || `${brandName} luôn sẵn sàng tư vấn chi tiết qua Zalo.`,
        }));
      }
    }
  }
  return [
    {
      question: `Tôi có thể tùy chỉnh nội dung và hình ảnh cho ${brandName} không?`,
      answer:
        'Hoàn toàn được. Toàn bộ tiêu đề, bảng giá, hình ảnh và nút Zalo đều có thể chỉnh trực tiếp trong trang quản trị hoặc yêu cầu Studio tinh chỉnh miễn phí trước khi bàn giao.',
    },
    {
      question: 'Thời gian hoàn thiện bản chính thức mất bao lâu?',
      answer:
        'Từ 5–10 ngày làm việc sau khi chốt giao diện Demo, bao gồm cấu hình tên miền riêng, SSL bảo mật và tối ưu tốc độ trên Cloudflare Edge.',
    },
    {
      question: 'Website có chạy tốt trên điện thoại và dễ lên top Google không?',
      answer:
        'Mọi khối giao diện đều thiết kế ưu tiên màn hình di động (Mobile-First), tốc độ tải dưới 1 giây và tích hợp sẵn dữ liệu cấu trúc SEO.',
    },
  ];
}

function buildPersonalizedBlueprintFromPack(params: {
  brief: AutoDemoIntakeBrief;
  pack: DemoIndustryPack | null;
  industrySlug: string;
  themeId: DemoThemeId;
}): CustomDemoBlueprint {
  const { brief, pack, themeId } = params;
  const brandName = (brief.brandName || brief.fullName || 'Thương hiệu của bạn').trim().slice(0, 120);
  const industryLabel =
    (brief.industry || '').trim() ||
    (pack ? pickLocalizedText(pack.industry, 'vi') : 'Website Doanh nghiệp & Dịch vụ');
  const palette = THEME_PALETTE_MAP[themeId] || THEME_PALETTE_MAP.minimal_modern;
  const visionClean = (brief.clientVisionSummary || '').trim().slice(0, 260);
  const services = extractPackServices(pack);
  const faqs = extractPackFaqs(pack, brandName);

  const isEcommerce =
    brief.websiteType === 'ecommerce' ||
    [
      'organic-store',
      'cafe-fnb',
      'nong-san-thuc-duong',
      'thoi-trang-localbrand',
      'my-pham-skincare',
      'nha-thuoc-tpcn',
      'hoa-tuoi-qua-tang',
      'tiem-banh-kem',
      'vat-lieu-xay-dung',
    ].includes(params.industrySlug);
  const widgetType: 'booking' | 'quote' | 'order' = isEcommerce
    ? 'order'
    : brief.websiteType === 'company_profile'
      ? 'quote'
      : 'booking';

  return {
    brandName,
    tagline:
      visionClean ||
      `${brandName} — Giải pháp ${industryLabel} chuyên nghiệp, minh bạch & trải nghiệm nhanh trên di động.`,
    industry: industryLabel,
    visualStyle: mapDemoThemeToBaseStyle(themeId),
    language: 'vi',
    primaryColor: palette.primary,
    accentColor: palette.accent,
    surfaceTone: palette.surface,
    hero: {
      eyebrow: `${industryLabel.toUpperCase()} · BẢN DEMO SỐNG CLOUDFLARE EDGE`,
      headline: `${brandName} — Nâng tầm trải nghiệm khách hàng & tăng chuyển đổi trực tuyến`,
      subheadline:
        visionClean ||
        `Bản phác thảo tương tác dựng riêng cho ${brandName}: tải trang siêu tốc trên điện thoại, cấu trúc dịch vụ rõ ràng và nút kết nối Zalo tức thì.`,
      primaryCta: isEcommerce ? 'Đặt hàng / Xem bảng giá' : 'Đặt lịch & Tư vấn ngay',
      secondaryCta: 'Khám phá dịch vụ nổi bật',
      trustMetrics: [
        { value: '< 1s', label: 'Tốc độ tải Cloudflare Edge' },
        { value: '100%', label: 'Chuẩn hiển thị Mobile' },
        { value: '24/7', label: 'Tiếp nhận yêu cầu tự động' },
      ],
    },
    services,
    interactiveWidget: {
      type: widgetType,
      title: isEcommerce
        ? `Đặt nhanh dịch vụ / sản phẩm từ ${brandName}`
        : `Đặt lịch tư vấn nhanh cùng ${brandName}`,
      subtitle:
        'Tương tác thử ngay quy trình tiếp nhận khách hàng — dữ liệu thử nghiệm chỉ hiển thị trên trình duyệt.',
      primaryOptionLabel: isEcommerce ? 'Chọn hạng mục quan tâm' : 'Chọn dịch vụ cần tư vấn',
      options: services.slice(0, 4).map((s) => s.title),
      submitLabel: isEcommerce ? 'Gửi yêu cầu đặt thử' : 'Xác nhận lịch hẹn thử',
      confirmationNote: `Cảm ơn bạn đã thử quy trình của ${brandName}! Khi vận hành chính thức, thông tin sẽ báo ngay về Zalo & Telegram quản trị.`,
    },
    designRationale: [
      {
        title: 'Ưu tiên di động & Tốc độ Edge',
        clientNeed: 'Khách hàng truy cập chủ yếu qua Zalo/Facebook trên điện thoại và thoát ngay nếu web tải chậm.',
        designDecision:
          'Bố cục rõ ràng chuẩn Mobile-First chạy trên Cloudflare Edge, tải nhanh dưới 1 giây không giật lag.',
      },
      {
        title: 'Khớp đúng mô hình ngành hàng',
        clientNeed: `Thể hiện đúng dịch vụ cốt lõi và điểm tin cậy của lĩnh vực ${industryLabel}.`,
        designDecision: `Cấu trúc nội dung và khối chuyển đổi được chọn tự động theo ngành ${industryLabel}.`,
      },
      {
        title: 'Sẵn sàng mở rộng lâu dài',
        clientNeed: 'Dễ cập nhật bảng giá, bài viết SEO và sở hữu toàn quyền mà không bị khóa nền tảng.',
        designDecision: 'Chạy trên hạ tầng Cloudflare Workers + D1 + R2 giúp dễ dàng mở rộng CMS và thanh toán VietQR.',
      },
    ],
    roadmap: [
      {
        phase: 'Giai đoạn 1 · Chốt bố cục & Nhận diện',
        duration: 'Ngày 1–2',
        deliverables: 'Áp dụng logo, màu sắc, hình ảnh thật và rà soát danh mục dịch vụ / bảng giá.',
      },
      {
        phase: 'Giai đoạn 2 · Tính năng & Quản trị nội dung',
        duration: 'Ngày 3–6',
        deliverables: 'Kết nối form đặt lịch / báo giá về Zalo & Telegram, tích hợp CMS tự đăng bài SEO.',
      },
      {
        phase: 'Giai đoạn 3 · Tên miền riêng & Bàn giao',
        duration: 'Ngày 7',
        deliverables: 'Trỏ tên miền chính thức lên Cloudflare Edge, kiểm tra tốc độ Mobile & bàn giao tài liệu.',
      },
    ],
    pricingReference: {
      estimatedRange: brief.packageScope || 'Từ 6.500.000đ – 14.500.000đ (Trọn gói)',
      maintenanceHint: 'Miễn phí hạ tầng Cloudflare Edge năm đầu, không khóa nền tảng.',
      ownershipGuarantees: [
        'Bàn giao toàn quyền quản trị nội dung & dữ liệu khách hàng',
        'Hỗ trợ tinh chỉnh giao diện trực quan trước khi triển khai',
        'Bảo hành kỹ thuật và theo dõi ổn định sau bàn giao',
      ],
    },
    faqs,
  };
}

/**
 * Step 1 (Synchronous < 1.5s):
 * Generates & persists a personalized live Cloudflare demo for P1/P2/P3 leads,
 * or returns a zero-cost static showcase path for P4_NOISE_TEST leads.
 */
export async function provisionInstantCloudflareDemo(params: {
  env: EdgeEnv;
  brief: AutoDemoIntakeBrief;
  intent: LeadIntentAssessment;
  origin: string;
}): Promise<InstantAutoDemoResult> {
  const { env, brief, intent, origin } = params;
  const cleanOrigin = (env.APP_URL || origin || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '');

  // P4_NOISE_TEST: save 100% of KV/D1/Worker resources
  if (!intent.autoProvisionAllowed) {
    const fallbackPath = '/mau/minimal_modern';
    return {
      provisioned: false,
      mode: 'static_fallback',
      demoPath: fallbackPath,
      demoUrl: `${cleanOrigin}${fallbackPath}`,
    };
  }

  // Match industry pack + theme purely deterministically
  const matched = matchPack(
    {
      websiteType: brief.websiteType,
      industry: brief.industry,
      businessSummary: brief.clientVisionSummary,
      visualStyle: brief.preferredStyle,
    },
    [...STATIC_PACK_SUMMARIES]
  );

  const industrySlug = matched.slug || 'medical-clinic';
  const themeId: DemoThemeId =
    brief.preferredStyle && isDemoThemeId(brief.preferredStyle)
      ? brief.preferredStyle
      : matched.themeId;

  const pack = await loadSeedDemoPack(industrySlug).catch(() => null);
  const hashHex = await sha256Hex(`${brief.requestCode}:${brief.brandName}:${industrySlug}`);
  const demoId = `demoweb-${hashHex.slice(0, 10)}`;
  const demoPath = `/preview/${demoId}`;
  const demoUrl = `${cleanOrigin}${demoPath}`;

  const nowIso = new Date().toISOString();
  const expiresAtIso = new Date(Date.now() + CUSTOM_DEMO_KV_TTL_SECONDS * 1000).toISOString();
  const palette = THEME_PALETTE_MAP[themeId] || THEME_PALETTE_MAP.minimal_modern;

  const blueprint = buildPersonalizedBlueprintFromPack({
    brief,
    pack,
    industrySlug,
    themeId,
  });

  // Create matching Deal Room in D1 (best-effort, non-fatal if D1 unbound)
  let dealToken: string | undefined;
  let dealRoomUrl: string | undefined;
  const { db } = resolveCoreD1(env);
  if (db) {
    try {
      const room = await upsertDealRoomD1(db, {
        requestCode: brief.requestCode,
        brandName: brief.brandName || brief.fullName,
        clientName: brief.fullName || brief.brandName,
        industry: brief.industry || industrySlug,
        tierName: brief.packageScope || 'Gói Website Chuẩn Chuyển Đổi',
        totalVnd:
          typeof brief.contractValueVnd === 'number' && brief.contractValueVnd >= 1_000_000
            ? brief.contractValueVnd
            : 9_500_000,
        demoUrl,
        oldSiteUrl: brief.existingDomain || '',
      });
      dealToken = room.dealToken;
      dealRoomUrl = `${cleanOrigin}/?deal=${encodeURIComponent(room.dealToken)}`;
    } catch {
      // Non-fatal: demo still works without Deal Room
    }
  }

  // Strictly avoid placing raw client phone/email inside public KV demo payload
  const siteRecord: DemoSiteRecord = {
    id: demoId,
    demoId,
    submissionId: brief.requestCode,
    requestCode: brief.requestCode,
    brandName: blueprint.brandName,
    subdomainUrl: `https://${demoId}.duyvo.win`,
    fallbackPreviewUrl: demoUrl,
    gitBranchName: `demo/${demoId}`,
    status: 'active',
    createdAt: nowIso,
    expiresAt: expiresAtIso,
    blueprint,
    source: 'mock',
  };

  const payload: EdgeCustomDemoPayload = {
    demoId,
    requestCode: brief.requestCode,
    brandName: blueprint.brandName,
    industrySlug,
    themeId,
    customAccentHex: palette.accent,
    dealToken,
    dealRoomUrl,
    aiEnriched: false,
    createdAt: nowIso,
    siteRecord,
  };

  storeLocalCustomDemo(payload);

  const kv = resolveCoreKv(env);
  const persistTasks: Promise<unknown>[] = [];
  if (kv) {
    persistTasks.push(
      kv
        .put(buildCustomDemoKvKey(demoId), JSON.stringify(payload), {
          expirationTtl: CUSTOM_DEMO_KV_TTL_SECONDS,
        })
        .catch(() => undefined)
    );
  }
  if (db) {
    persistTasks.push(
      upsertAppRecordD1(db, 'demo_sites', demoId, {
        ...siteRecord,
        industrySlug,
        themeId,
        dealToken: dealToken || '',
        dealRoomUrl: dealRoomUrl || '',
      }).catch(() => undefined)
    );
  }

  if (persistTasks.length > 0) {
    await Promise.allSettled(persistTasks);
  }

  return {
    provisioned: true,
    mode: 'live_cloudflare',
    demoId,
    demoUrl,
    demoPath,
    dealToken,
    dealRoomUrl,
    industrySlug,
    themeId,
  };
}

/**
 * Retrieves an instant Cloudflare Custom Demo by `demoId` from KV -> Memory -> D1 fallback.
 */
export async function loadCustomDemoFromEdge(
  env: EdgeEnv,
  demoId: string
): Promise<EdgeCustomDemoPayload | null> {
  const cleanId = String(demoId || '').trim().toLowerCase();
  if (!CUSTOM_DEMO_ID_REGEX.test(cleanId)) return null;

  const kv = resolveCoreKv(env);
  if (kv) {
    try {
      const raw = await kv.get(buildCustomDemoKvKey(cleanId));
      if (raw) {
        const parsed = JSON.parse(raw) as EdgeCustomDemoPayload;
        if (parsed && parsed.demoId === cleanId && parsed.siteRecord) {
          return parsed;
        }
      }
    } catch {
      // Fallback below
    }
  }

  const localHit = LOCAL_CUSTOM_DEMO_CACHE.get(cleanId);
  if (localHit) return localHit;

  const { db } = resolveCoreD1(env);
  if (db) {
    try {
      const row = await getAppRecordByIdD1(db, 'demo_sites', cleanId);
      if (row && typeof row.blueprint === 'object' && row.blueprint) {
        const siteRecord = row as unknown as DemoSiteRecord;
        return {
          demoId: cleanId,
          requestCode: String(row.requestCode || ''),
          brandName: String(row.brandName || ''),
          industrySlug: String(row.industrySlug || 'medical-clinic'),
          themeId: isDemoThemeId(row.themeId) ? row.themeId : 'minimal_modern',
          customAccentHex: '#C8102E',
          dealToken: typeof row.dealToken === 'string' ? row.dealToken : undefined,
          dealRoomUrl: typeof row.dealRoomUrl === 'string' ? row.dealRoomUrl : undefined,
          createdAt: String(row.createdAt || new Date().toISOString()),
          siteRecord,
        };
      }
    } catch {
      // Non-fatal
    }
  }

  return null;
}

/**
 * Step 2 (Asynchronous Background Escalation via `ctx.waitUntil`, never blocks client HTTP 200):
 *  - P1 & P2: Hot-lead Telegram/Webhook alert with Intent Score + Demo URL + Deal Room URL.
 *  - P1 VIP: Optional Gemini AI Blueprint upgrade in-place (same URL) + optional Cloudflare sub-worker deploy.
 *  - Valid client email + RESEND_API_KEY (P1–P3): Instant email delivery with Demo & Deal Room links.
 */
export function scheduleAutoDemoBackgroundEscalation(params: {
  ctx?: EdgeExecutionContextLike;
  env: EdgeEnv;
  brief: AutoDemoIntakeBrief;
  intent: LeadIntentAssessment;
  demoResult: InstantAutoDemoResult;
  crmProjectId?: string;
}): void {
  const { ctx, env, brief, intent, demoResult, crmProjectId } = params;

  const task = (async () => {
    const jobs: Promise<unknown>[] = [];

    // 1. Hot-Lead Alert to Admin (ONLY for P1_URGENT and P2_GENUINE; suppresses P3 & P4 noise)
    if (intent.shouldAlertAdmin) {
      jobs.push(
        dispatchLeadAlert(env, {
          eventType: 'new_intake_submission',
          requestCode: brief.requestCode,
          brandName: brief.brandName || brief.fullName,
          clientName: brief.fullName,
          industry: brief.industry || demoResult.industrySlug,
          contactChannel: brief.contactChannel || 'zalo',
          demoUrl: demoResult.demoUrl,
          dealUrl: demoResult.dealRoomUrl,
          intentScore: intent.score,
          intentTier: intent.tier,
          intentSummary: intent.summaryReasonVi,
        }).catch(() => undefined)
      );
    }

    // 2. Automated Client Confirmation Email (P1–P3 when valid email & RESEND_API_KEY exist)
    const cleanEmail = (brief.email || '').trim();
    if (
      intent.autoProvisionAllowed &&
      demoResult.provisioned &&
      cleanEmail.includes('@') &&
      env.RESEND_API_KEY
    ) {
      const safeBrand = (brief.brandName || brief.fullName || 'Quý khách').replace(/</g, '&lt;');
      const safeCode = brief.requestCode.replace(/</g, '&lt;');
      jobs.push(
        dispatchEmailNotification({
          to: cleanEmail,
          subject: `[${brief.requestCode}] Bản Demo sống cho ${brief.brandName || brief.fullName} đã sẵn sàng!`,
          textBody: [
            `Chào ${brief.fullName || 'anh/chị'},`,
            ``,
            `Bản Demo tương tác riêng cho ${brief.brandName || brief.fullName} (Mã hồ sơ: ${brief.requestCode}) đã được khởi tạo trên Cloudflare Edge:`,
            `• Link xem Demo ngay: ${demoResult.demoUrl}`,
            ...(demoResult.dealRoomUrl ? [`• Phòng duyệt & báo giá (Deal Room): ${demoResult.dealRoomUrl}`] : []),
            ``,
            `Studio sẽ sớm kết nối qua Zalo để tinh chỉnh thêm theo góp ý của anh/chị.`,
          ].join('\n'),
          htmlBody: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#0B192C;">
            <h2 style="margin:0 0 12px;">Bản Demo sống cho ${safeBrand} đã sẵn sàng!</h2>
            <p style="font-size:14px;line-height:1.6;">Mã hồ sơ: <strong>${safeCode}</strong></p>
            <p style="margin:16px 0;"><a href="${demoResult.demoUrl}" style="display:inline-block;background:#C8102E;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:700;">Mở xem bản Demo ngay →</a></p>
            ${demoResult.dealRoomUrl ? `<p style="font-size:13px;">Hoặc xem báo giá &amp; lộ trình tại <a href="${demoResult.dealRoomUrl}">Phòng Chốt Deal riêng</a>.</p>` : ''}
          </div>`,
          provider: 'resend',
          resendApiKey: env.RESEND_API_KEY,
        }).catch(() => undefined)
      );
    }

    // 3. P1 VIP Background AI Blueprint Enrichment + Optional Cloudflare Sub-Worker Provision
    if (intent.tier === 'P1_URGENT' && demoResult.provisioned && demoResult.demoId) {
      jobs.push(
        (async () => {
          const existing = await loadCustomDemoFromEdge(env, demoResult.demoId!);
          if (!existing) return;

          let enrichedBlueprint = existing.siteRecord.blueprint;
          let aiUpgraded = false;

          if (env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 10) {
            try {
              const minimalForm = {
                fullName: brief.fullName,
                brandName: brief.brandName || brief.fullName,
                industry: brief.industry || existing.industrySlug,
                websiteType: brief.websiteType || 'company_profile',
                visualStyle: existing.themeId,
                brandColors: [existing.siteRecord.blueprint.primaryColor || '#0B192C', existing.customAccentHex || '#C8102E'],
                businessSummary: brief.clientVisionSummary || '',
                existingDomain: brief.existingDomain || '',
                contactChannel: brief.contactChannel || 'zalo',
              } as unknown as IdeaFormData;

              const aiBlueprint = await generateCustomDemoBlueprintWithGemini({
                geminiApiKey: env.GEMINI_API_KEY,
                formData: minimalForm,
                lang: 'vi',
                requestCode: brief.requestCode,
              });
              if (aiBlueprint && aiBlueprint.hero?.headline) {
                enrichedBlueprint = aiBlueprint;
                aiUpgraded = true;
              }
            } catch {
              // Keep deterministic pack blueprint intact
            }
          }

          if (aiUpgraded) {
            const updatedPayload: EdgeCustomDemoPayload = {
              ...existing,
              aiEnriched: true,
              siteRecord: {
                ...existing.siteRecord,
                blueprint: enrichedBlueprint,
              },
            };
            storeLocalCustomDemo(updatedPayload);
            const kv = resolveCoreKv(env);
            if (kv) {
              await kv
                .put(buildCustomDemoKvKey(existing.demoId), JSON.stringify(updatedPayload), {
                  expirationTtl: CUSTOM_DEMO_KV_TTL_SECONDS,
                })
                .catch(() => undefined);
            }
            const { db } = resolveCoreD1(env);
            if (db) {
              await upsertAppRecordD1(db, 'demo_sites', existing.demoId, {
                ...updatedPayload.siteRecord,
                industrySlug: existing.industrySlug,
                themeId: existing.themeId,
                aiEnriched: true,
              }).catch(() => undefined);
            }
          }

          // Optional Sub-worker deploy when Cloudflare deploy tokens are configured
          if (
            env.CLOUDFLARE_API_TOKEN &&
            env.CLOUDFLARE_ACCOUNT_ID &&
            env.CLOUDFLARE_API_TOKEN.trim().length > 10 &&
            /^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID.trim())
          ) {
            try {
              const deployed = await deployDemoWorkerToCloudflare({
                apiToken: env.CLOUDFLARE_API_TOKEN,
                accountId: env.CLOUDFLARE_ACCOUNT_ID,
                zoneId: env.CLOUDFLARE_ZONE_ID,
                workerName: existing.demoId,
                baseDomain: 'duyvo.win',
                requestCode: brief.requestCode,
                blueprint: enrichedBlueprint,
              });
              const deployedUrl = deployed.deployment?.subdomainUrl;
              const { db } = resolveCoreD1(env);
              if (deployed.ok && deployedUrl && db) {
                await upsertCrmProjectD1(db, {
                  id: crmProjectId,
                  requestCode: brief.requestCode,
                  clientName: brief.fullName || brief.brandName,
                  brandName: brief.brandName || brief.fullName,
                  cloudflareUrl: deployedUrl,
                  demoUrl: deployedUrl,
                  autoDemoUrl: deployedUrl,
                });
                if (crmProjectId) {
                  await addCrmProjectEventD1(db, crmProjectId, {
                    category: 'tech_step',
                    title: `[VIP AUTO-DEPLOY] Đã dựng Sub-worker Cloudflare riêng`,
                    content: `URL độc lập: ${deployedUrl}${aiUpgraded ? ' (đã làm giàu nội dung AI Blueprint)' : ''}`,
                    actorName: 'Auto-Demo Pipeline',
                  });
                }
              }
            } catch {
              // Non-fatal: KV preview URL remains active
            }
          }
        })().catch(() => undefined)
      );
    }

    await Promise.allSettled(jobs);
  })();

  if (ctx && typeof ctx.waitUntil === 'function') {
    try {
      ctx.waitUntil(task);
      return;
    } catch {
      // Fallback silently
    }
  }
  void task;
}
