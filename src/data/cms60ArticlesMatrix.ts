/**
 * SSOT Matrix: 60 Articles (3 Phases × 20 Articles) & 210 Unique R2 Media Blueprints ("DemoWeb0đ")
 * 100% Pure Deterministic TypeScript — Zero LLM / Zero Node.js built-ins.
 * Shared across Cloudflare Workers Edge (D1 auto-seed, R2 blueprint fallback, SEO) & React Admin/Frontend.
 */

import type {
  CoreCmsFaqItem,
  CoreCmsMediaRole,
  CoreCmsPost,
} from '../types/corePlatform.ts';
import {
  PHASE1_BATCH_PACK,
  type Phase1BatchPostItem,
  type Phase1MediaManifestItem,
} from './phase1ArticlesPack.ts';
import { PHASE2_BATCH_PACK } from './phase2ArticlesPack.ts';
import { PHASE3_BATCH_PACK } from './phase3ArticlesPack.ts';

const VERIFIED_POST_BY_SLUG = new Map<string, Phase1BatchPostItem>(
  [
    ...PHASE1_BATCH_PACK.posts,
    ...PHASE2_BATCH_PACK.posts,
    ...PHASE3_BATCH_PACK.posts,
  ].map((p) => [p.slug, p]),
);

export const VERIFIED_190_MEDIA_MANIFEST: readonly Phase1MediaManifestItem[] = [
  ...(PHASE1_BATCH_PACK.media_manifest || []),
  ...(PHASE2_BATCH_PACK.media_manifest || []),
  ...(PHASE3_BATCH_PACK.media_manifest || []),
];

const VERIFIED_MEDIA_BY_KEY = new Map<string, Phase1MediaManifestItem>(
  VERIFIED_190_MEDIA_MANIFEST.map((m) => [m.r2_key, m]),
);

export type CmsTopicClusterId =
  | 'edge-speed'
  | 'iceberg-arch'
  | 'security-seo'
  | 'ecommerce-pos'
  | 'service-booking'
  | 'edtech-webapp';

export type CmsVisualArchetype =
  | 'speed-gauge'
  | 'edge-network'
  | 'mobile-compare'
  | 'iceberg-layers'
  | 'architecture-blocks'
  | 'security-shield'
  | 'seo-bot'
  | 'ecommerce-funnel'
  | 'vietqr-pos'
  | 'booking-calendar'
  | 'case-study-browser'
  | 'pricing-matrix'
  | 'roadmap-steps'
  | 'faq-checklist';

export interface CmsMediaSlotSpec {
  role: CoreCmsMediaRole;
  fileName: 'cover.webp' | 'fig-01.webp' | 'fig-02.webp' | 'fig-03.webp';
  sceneVi: string;
  captionVi: string;
  archetype: CmsVisualArchetype;
}

export interface Cms210MediaBlueprint {
  index: number; // 1..210
  r2Key: string;
  postOrder: number; // 1..60
  postSlug: string;
  postTitle: string;
  phase: 1 | 2 | 3;
  topicCluster: CmsTopicClusterId;
  role: CoreCmsMediaRole;
  width: number;
  height: number;
  sceneVi: string;
  altText: string;
  caption: string;
  archetype: CmsVisualArchetype;
  isDay1Flagship: boolean;
}

export interface CmsArticleMatrixEntry {
  order: number; // 1..60
  phase: 1 | 2 | 3;
  slug: string;
  title: string;
  topicCluster: CmsTopicClusterId;
  ctaPreset: 'upgrade' | 'corporate' | 'ecommerce' | 'spa' | 'travel' | 'edtech';
  category: string;
  relatedOrders: number[];
  tokens: string[];
  blocks: string[];
  coverScene: string;
  fig1Scene: string;
  fig2Scene: string;
  fig3Scene?: string;
  archetype: CmsVisualArchetype;
  keyTakeawayVi: string;
  seoTags: string[];
}

export const CMS_TOPIC_CLUSTERS: Record<
  CmsTopicClusterId,
  {
    id: CmsTopicClusterId;
    labelVi: string;
    labelEn: string;
    defaultPreset: 'upgrade' | 'corporate' | 'ecommerce' | 'spa' | 'travel' | 'edtech';
    badgeClass: string;
  }
> = {
  'edge-speed': {
    id: 'edge-speed',
    labelVi: 'Tốc độ Edge & Tối ưu Web cũ',
    labelEn: 'Edge Speed & Upgrade',
    defaultPreset: 'upgrade',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  'iceberg-arch': {
    id: 'iceberg-arch',
    labelVi: 'Kiến trúc Tảng băng 3/7 & Clean Arch',
    labelEn: 'Iceberg 3/7 & Clean Architecture',
    defaultPreset: 'corporate',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  'security-seo': {
    id: 'security-seo',
    labelVi: 'SEO First-Byte & Bảo mật Edge',
    labelEn: 'First-Byte SEO & Security',
    defaultPreset: 'corporate',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  'ecommerce-pos': {
    id: 'ecommerce-pos',
    labelVi: 'Bán hàng, VietQR, Stripe & POS',
    labelEn: 'E-Commerce, VietQR & POS',
    defaultPreset: 'ecommerce',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  'service-booking': {
    id: 'service-booking',
    labelVi: 'Đặt lịch Spa, Du lịch & B2B',
    labelEn: 'Booking, Travel & B2B',
    defaultPreset: 'spa',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  'edtech-webapp': {
    id: 'edtech-webapp',
    labelVi: 'Giáo dục, EdTech & Webapp',
    labelEn: 'EdTech & Custom Webapps',
    defaultPreset: 'edtech',
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
  },
};

/**
 * Day-1 Flagship Published Posts (12 posts per Section 5 Drip Publishing Spec):
 * - Phase 1 (6 pillar posts): 01, 05, 09, 13, 16, 19
 * - Phase 2 (3 live case studies): 35, 38, 39
 * - Phase 3 (3 conversion anchors): 41, 43, 60
 */
export const DAY_1_FLAGSHIP_ORDERS = new Set<number>([
  1, 5, 9, 13, 16, 19,
  35, 38, 39,
  41, 43, 60,
]);

export const CMS_60_ARTICLE_MATRIX: readonly CmsArticleMatrixEntry[] = [
  // =========================================================================
  // PHASE 1 (01–20): Nhận thức & Nền tảng Kỹ thuật Mới (70 unique images)
  // =========================================================================
  {
    order: 1,
    phase: 1,
    slug: 'tai-sao-web-tai-cham-mat-khach',
    title: 'Tại sao website tải quá 5 giây làm rớt hơn nửa khách hàng ngay giây đầu?',
    topicCluster: 'edge-speed',
    ctaPreset: 'upgrade',
    category: 'Tốc độ & Hiệu năng Edge',
    relatedOrders: [21, 41, 2],
    tokens: ['{{var.lcp_old}}', '{{var.lcp_new}}', '{{var.mobile_score}}'],
    blocks: ['[block:before-after]', '[block:cta-form preset="upgrade"]'],
    coverScene: 'Đồng hồ bấm giờ 5.4s vs 0.7s LCP trên điện thoại di động',
    fig1Scene: 'Biểu đồ tỷ lệ thoát trang tăng vọt theo từng giây tải từ 1s đến 6s',
    fig2Scene: 'Bóc tách 4 nguyên nhân khiến website cũ nặng: ảnh chưa nén, JS phình, hosting xa',
    fig3Scene: 'Bảng so sánh chỉ số Core Web Vitals xanh đạt 98/100 Mobile trên Cloudflare Edge',
    archetype: 'speed-gauge',
    keyTakeawayVi: 'Rút ngắn thời gian hiển thị chính từ {{var.lcp_old}} xuống {{var.lcp_new}} giúp giữ lại hơn 53% khách truy cập từ 4G và tăng trực tiếp tỷ lệ gửi yêu cầu.',
    seoTags: ['tốc độ website', 'LCP 0.7s', 'Core Web Vitals', 'Cloudflare Edge', 'nâng cấp web cũ'],
  },
  {
    order: 2,
    phase: 1,
    slug: 'cloudflare-edge-nhanh-hon-hosting',
    title: 'Cloudflare Edge là gì? Vì sao web chạy tại Edge nhanh gấp 5 lần hosting truyền thống?',
    topicCluster: 'edge-speed',
    ctaPreset: 'corporate',
    category: 'Tốc độ & Hiệu năng Edge',
    relatedOrders: [22, 42, 1],
    tokens: ['{{var.lcp_new}}', '{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Bản đồ mạng lưới điểm biên Cloudflare Edge toàn cầu phát sáng kết nối tức thì',
    fig1Scene: 'Sơ đồ đường đi request Hosting đơn lẻ phải vòng xa vs Cloudflare Workers chạy sát người dùng',
    fig2Scene: 'Biểu đồ đo độ trễ TTFB dưới 50ms đồng đều tại Việt Nam, Singapore và Mỹ',
    archetype: 'edge-network',
    keyTakeawayVi: 'Phản hồi tại hơn 300 điểm biên toàn cầu giúp website đạt {{var.lcp_new}} và ổn định {{var.uptime_sla}} mà không cần thuê VPS đắt đỏ.',
    seoTags: ['Cloudflare Edge', 'Cloudflare Workers', 'TTFB dưới 50ms', 'hosting truyền thống'],
  },
  {
    order: 3,
    phase: 1,
    slug: 'web-vo-khung-mobile-sai-lam',
    title: 'Web vỡ khung trên điện thoại: Sai lầm thiết kế Mobile-First cần tránh',
    topicCluster: 'edge-speed',
    ctaPreset: 'upgrade',
    category: 'Trải nghiệm Mobile-First',
    relatedOrders: [23, 43, 1],
    tokens: ['{{var.mobile_score}}', '{{var.lcp_new}}'],
    blocks: ['[block:before-after]', '[block:cta-form preset="upgrade"]'],
    coverScene: '2 màn hình điện thoại đối chiếu: bên trái tràn chữ vỡ khung, bên phải chuẩn 98/100',
    fig1Scene: 'Checklist 5 lỗi vỡ layout phổ biến trên màn hình 390px khiến khách bỏ đi',
    fig2Scene: 'Sơ đồ vùng ngón tay cái (Thumb Zone) tối ưu vị trí nút CTA và điều hướng',
    fig3Scene: 'Mockup khung kiểm thử đa thiết bị Desktop 1280px – Tablet – Mobile 390px',
    archetype: 'mobile-compare',
    keyTakeawayVi: 'Hơn 78% khách hàng mở website lần đầu bằng điện thoại; thiết kế chuẩn {{var.mobile_score}} là điều kiện tối thiểu để chốt đơn.',
    seoTags: ['Mobile-First', 'web vỡ khung điện thoại', 'UX mobile', 'responsive 390px'],
  },
  {
    order: 4,
    phase: 1,
    slug: 'chi-phi-an-website-gia-re',
    title: 'Chi phí ẩn của một website giá rẻ: Bảo trì, chậm, lỗi vặt và phụ thuộc Dev',
    topicCluster: 'edge-speed',
    ctaPreset: 'upgrade',
    category: 'Tư duy Đầu tư Web',
    relatedOrders: [21, 41, 46],
    tokens: ['{{var.starter_price}}', '{{var.demo_cost}}'],
    blocks: ['[block:cta-form preset="upgrade"]'],
    coverScene: 'Tảng băng chi phí: phần nổi giá rẻ ban đầu, phần chìm phí sửa lỗi và mất đơn hàng',
    fig1Scene: 'Biểu đồ Tổng chi phí sở hữu (TCO) 24 tháng giữa web giá rẻ vá víu và web Clean Architecture',
    fig2Scene: 'Infographic 4 rủi ro lớn khi không nắm quyền quản trị tên miền và mã nguồn',
    archetype: 'iceberg-layers',
    keyTakeawayVi: 'Thay vì đánh cược vào web giá rẻ nhanh xuống cấp, hãy xem trước Demo {{var.demo_cost}} rồi mới quyết định đầu tư minh bạch ({{var.starter_price}}).',
    seoTags: ['chi phí ẩn website', 'TCO website', 'làm web giá rẻ', 'sở hữu mã nguồn'],
  },
  {
    order: 5,
    phase: 1,
    slug: 'nguyen-ly-tang-bang-3-7-thiet-ke-web',
    title: 'Nguyên lý Tảng băng 3/10 Phần nổi & 7/10 Phần chìm trong thiết kế web hiện đại',
    topicCluster: 'iceberg-arch',
    ctaPreset: 'corporate',
    category: 'Kiến trúc Tảng băng 3/7',
    relatedOrders: [24, 44, 6],
    tokens: ['{{var.uptime_sla}}', '{{var.lcp_new}}'],
    blocks: ['[block:iceberg-3-7]', '[block:cta-form preset="corporate"]'],
    coverScene: 'Tảng băng 3/7 cắt lớp hiển thị 30% giao diện đẹp trên mặt nước & 70% hạ tầng lõi bên dưới',
    fig1Scene: 'Phân rã 3 yếu tố phần nổi giữ chân cảm xúc khách hàng trong 5 giây đầu',
    fig2Scene: 'Phân rã 7 trụ cột phần chìm đảm bảo tốc độ, SEO, bảo mật và tự chủ vận hành',
    fig3Scene: 'Bảng so sánh web chỉ vẽ phần nổi vs hệ thống Fullstack chuẩn Tảng băng 3/7',
    archetype: 'iceberg-layers',
    keyTakeawayVi: 'Giao diện đẹp chỉ chiếm 30% thành công; 70% phần chìm quyết định độ bền {{var.uptime_sla}}, thứ hạng Google và khả năng mở rộng lâu dài.',
    seoTags: ['Tảng băng 3/7', 'kiến trúc website', 'fullstack edge', 'thiết kế web bền vững'],
  },
  {
    order: 6,
    phase: 1,
    slug: 'clean-architecture-web-doanh-nghiep',
    title: 'Clean Architecture cho Web doanh nghiệp: Nâng cấp không bao giờ phải đập đi làm lại',
    topicCluster: 'iceberg-arch',
    ctaPreset: 'corporate',
    category: 'Kiến trúc Tảng băng 3/7',
    relatedOrders: [25, 45, 5],
    tokens: ['{{var.process_stages}}', '{{var.uptime_sla}}'],
    blocks: ['[block:iceberg-3-7]', '[block:cta-form preset="corporate"]'],
    coverScene: 'Các khối module lắp ghép sạch sẽ theo 4 tầng độc lập không chồng chéo',
    fig1Scene: 'Sơ đồ 4 lớp tách biệt: UI Presentation – Domain Logic – Edge API – Database D1',
    fig2Scene: 'Minh họa thay áo giao diện mới mà không chạm vào dữ liệu khách hàng hay đơn hàng',
    fig3Scene: 'Lộ trình nâng cấp mô-đun theo từng quý từ Web giới thiệu sang CRM và Bán hàng',
    archetype: 'architecture-blocks',
    keyTakeawayVi: 'Tách bạch giao diện khỏi lõi nghiệp vụ giúp doanh nghiệp thêm tính năng theo {{var.process_stages}} mà không bao giờ vỡ hệ thống đang chạy.',
    seoTags: ['Clean Architecture', 'nâng cấp website', 'kiến trúc module', 'web doanh nghiệp'],
  },
  {
    order: 7,
    phase: 1,
    slug: 'phan-tach-code-thuan-va-ai-webapp',
    title: 'Phân tách Code Thuần vs. AI trong Webapp: Đâu là ranh giới an toàn tuyệt đối?',
    topicCluster: 'iceberg-arch',
    ctaPreset: 'corporate',
    category: 'Kiến trúc Tảng băng 3/7',
    relatedOrders: [26, 46, 40],
    tokens: ['{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Cán cân kỹ thuật giữa bánh răng Code Thuần chính xác 100% và lõi AI hỗ trợ sáng tạo',
    fig1Scene: 'Bảng phân quyền rõ ràng: Bảo mật, Giá, Kho, Thuế = 100% Code Thuần; Gợi ý, Tóm tắt = AI',
    fig2Scene: 'Sơ đồ cơ chế Timeout 3000ms & Graceful Fallback tự lùi về Code Thuần khi AI bận',
    archetype: 'architecture-blocks',
    keyTakeawayVi: 'Mọi phép tính tiền, tồn kho, bảo mật phải chạy 100% Code Thuần xác định; AI chỉ đứng ở lớp tăng tốc có rào chắn dự phòng.',
    seoTags: ['Code Thuần vs AI', 'an toàn AI webapp', 'deterministic core', 'graceful fallback'],
  },
  {
    order: 8,
    phase: 1,
    slug: 'kien-truc-dual-store-d1-kv-r2',
    title: 'Kiến trúc Dual-Store (D1 + Firestore + KV + R2): Bí quyết vừa nhanh vừa linh hoạt',
    topicCluster: 'iceberg-arch',
    ctaPreset: 'corporate',
    category: 'Hạ tầng Cloudflare Edge',
    relatedOrders: [25, 45, 6],
    tokens: ['{{var.lcp_new}}', '{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: '4 kho lưu trữ Edge (D1, KV, R2, Firestore) hội tụ qua 1 lõi Cloudflare Worker trung tâm',
    fig1Scene: 'Vai trò từng lớp lưu trữ: D1 quan hệ chuẩn SQL, KV cache siêu tốc, R2 ảnh WebP 0đ egress',
    fig2Scene: 'Luồng đồng bộ dữ liệu thời gian thực từ AdminPortal ra toàn mạng biên chỉ trong 50ms',
    fig3Scene: 'Biểu đồ tối ưu chi phí vận hành hạ tầng cho SME so với cụm server truyền thống',
    archetype: 'edge-network',
    keyTakeawayVi: 'Phân tầng đúng nơi lưu trữ giúp website vừa tải {{var.lcp_new}}, vừa đồng bộ tức thì mà chi phí vận hành gần như bằng 0 ở quy mô SME.',
    seoTags: ['Cloudflare D1', 'Cloudflare R2', 'Cloudflare KV', 'Dual-Store Architecture'],
  },
  {
    order: 9,
    phase: 1,
    slug: 'seo-first-byte-htmlrewriter-react',
    title: 'SEO First-Byte bằng HTMLRewriter: Tại sao web React thông thường khó lên Top Google?',
    topicCluster: 'security-seo',
    ctaPreset: 'corporate',
    category: 'SEO Kỹ thuật & Bảo mật',
    relatedOrders: [27, 47, 12],
    tokens: ['{{var.lcp_new}}', '{{var.brand_name}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Googlebot đọc trọn vẹn thẻ Title, OG Image và JSON-LD ngay ở byte HTML đầu tiên',
    fig1Scene: 'So sánh SPA rỗng <div id="root"> khiến bot chờ đợi vs HTMLRewriter bơm sẵn SEO tại Edge',
    fig2Scene: 'Cấu trúc thẻ Canonical, Hreflang VI/EN và OpenGraph chuẩn chia sẻ Zalo/Facebook',
    fig3Scene: 'Bảng kiểm định điểm SEO 100/100 trực tiếp tại Edge Studio',
    archetype: 'seo-bot',
    keyTakeawayVi: 'HTMLRewriter tại biên Cloudflare biến ứng dụng React mượt mà thành trang HTML giàu siêu dữ liệu ngay từ byte đầu tiên cho Googlebot.',
    seoTags: ['SEO First-Byte', 'HTMLRewriter', 'React SEO', 'JSON-LD', 'Cloudflare Workers'],
  },
  {
    order: 10,
    phase: 1,
    slug: 'bao-ve-du-lieu-aes-256-chong-spam',
    title: 'Bảo vệ dữ liệu khách hàng chuẩn AES-256-GCM & Chống Spam Form trên Website',
    topicCluster: 'security-seo',
    ctaPreset: 'corporate',
    category: 'SEO Kỹ thuật & Bảo mật',
    relatedOrders: [28, 48, 11],
    tokens: ['{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Ổ khóa mã hóa AES-256-GCM bọc kín dữ liệu khách hàng gửi qua biểu mẫu',
    fig1Scene: '4 lớp khiên chống bot spam: Turnstile, Honeypot tàng hình, Time-Trap và Rate Limit',
    fig2Scene: 'Luồng mã hóa PII ngay tại Worker trước khi ghi D1 và giải mã 1-Click chỉ cho Admin',
    fig3Scene: 'Nhật ký kiểm soát truy cập & xác thực Firebase Bearer Token ở tầng Edge',
    archetype: 'security-shield',
    keyTakeawayVi: 'Thông tin số điện thoại và yêu cầu kinh doanh của khách hàng được mã hóa chuẩn ngân hàng AES-256-GCM trước khi chạm đĩa lưu trữ.',
    seoTags: ['AES-256-GCM', 'bảo mật website', 'chống spam form', 'Cloudflare Turnstile'],
  },
  {
    order: 11,
    phase: 1,
    slug: 'chong-ai-scraper-bao-ve-noi-dung',
    title: 'Chống AI Scraper & Bảo vệ nội dung độc quyền cho Website doanh nghiệp',
    topicCluster: 'security-seo',
    ctaPreset: 'corporate',
    category: 'SEO Kỹ thuật & Bảo mật',
    relatedOrders: [28, 48, 10],
    tokens: ['{{var.brand_name}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Tường lửa Edge thông minh chặn bot cào dữ liệu trái phép nhưng mở cửa cho Googlebot',
    fig1Scene: 'Cơ chế robots.txt động & gắn thẻ noindex, noarchive bảo vệ toàn bộ tuyến riêng tư',
    fig2Scene: 'Quy trình đóng dấu bản quyền hình ảnh WebP + Watermark {{var.brand_name}} tự động',
    archetype: 'security-shield',
    keyTakeawayVi: 'Vừa bảo vệ tài sản trí tuệ khỏi AI Scraper, vừa giữ trọn quyền lập chỉ mục cho Google Search để kéo khách hàng thật.',
    seoTags: ['chống AI scraper', 'bảo vệ nội dung web', 'watermark ảnh R2', 'robots.txt động'],
  },
  {
    order: 12,
    phase: 1,
    slug: 'sitemap-dong-schema-json-ld-tu-dong',
    title: 'Sitemap động & Schema JSON-LD tự động: Cách Google tự cập nhật bài viết mới mỗi ngày',
    topicCluster: 'security-seo',
    ctaPreset: 'corporate',
    category: 'SEO Kỹ thuật & Bảo mật',
    relatedOrders: [27, 47, 9],
    tokens: ['{{var.brand_name}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Cây sơ đồ XML Sitemap tự động phát tín hiệu cập nhật bài viết mới tới Google Search',
    fig1Scene: 'Chu trình khép kín: Xuất bản bài CMS → Tự cập nhật /sitemap.xml → Sinh Article & FAQPage Schema',
    fig2Scene: 'Minh họa kết quả tìm kiếm nổi bật Rich Snippet kèm câu hỏi FAQ trên Google',
    archetype: 'seo-bot',
    keyTakeawayVi: 'Mỗi khi bài viết mới xuất bản qua lịch nhỏ giọt Cron, `/sitemap.xml` và Schema JSON-LD tự cập nhật tức thì không cần thao tác tay.',
    seoTags: ['sitemap động', 'Schema JSON-LD', 'FAQPage Schema', 'SEO tự động'],
  },
  {
    order: 13,
    phase: 1,
    slug: 'ly-do-shop-ban-hang-khong-chot-don',
    title: '5 lý do shop bán hàng online chạy Ads tốn tiền nhưng khách không chốt đơn trên web',
    topicCluster: 'ecommerce-pos',
    ctaPreset: 'ecommerce',
    category: 'Bán hàng & Thương mại Điện tử',
    relatedOrders: [30, 50, 14],
    tokens: ['{{var.lcp_old}}', '{{var.lcp_new}}', '{{var.mobile_score}}'],
    blocks: ['[block:before-after]', '[block:cta-form preset="ecommerce"]'],
    coverScene: 'Phễu chuyển đổi quảng cáo bị rò rỉ vì trang web tải 5.4s và giỏ hàng rườm rà',
    fig1Scene: 'Bản đồ 5 điểm nghẽn khiến khách rời trang ngay bước xem sản phẩm và thanh toán',
    fig2Scene: 'Cấu trúc trang chi tiết sản phẩm tối ưu 3 chạm đặt hàng mượt trên điện thoại',
    fig3Scene: 'So sánh tỷ lệ chuyển đổi trước và sau khi nâng tốc độ tải xuống 0.7s LCP',
    archetype: 'ecommerce-funnel',
    keyTakeawayVi: 'Tối ưu lại trang đích bán hàng xuống {{var.lcp_new}} và rút gọn bước đặt hàng giúp giảm ngay 30–45% chi phí trên mỗi đơn hàng chạy Ads.',
    seoTags: ['web bán hàng không ra đơn', 'tối ưu chuyển đổi ecommerce', 'chạy ads web chậm'],
  },
  {
    order: 14,
    phase: 1,
    slug: 'thanh-toan-vietqr-doi-soat-tu-dong-stripe',
    title: 'Thanh toán VietQR đối soát tự động & Stripe quốc tế: Hết cảnh check bill thủ công',
    topicCluster: 'ecommerce-pos',
    ctaPreset: 'ecommerce',
    category: 'Bán hàng & Thương mại Điện tử',
    relatedOrders: [31, 51, 13],
    tokens: ['{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="ecommerce"]'],
    coverScene: 'Mã VietQR động quét xong tự động báo "Đã thanh toán" tức thì trên màn hình khách',
    fig1Scene: 'Luồng Webhook VietQR xác thực chữ ký HMAC-SHA256 tự khớp mã đơn DVW-/ORD-',
    fig2Scene: 'So sánh trải nghiệm thanh toán nội địa VND (VietQR) và khách quốc tế USD (Stripe)',
    archetype: 'vietqr-pos',
    keyTakeawayVi: 'Loại bỏ hoàn toàn sai sót chụp màn hình chuyển khoản giả và tiết kiệm hàng giờ kiểm tra sao kê mỗi tuần cho chủ shop.',
    seoTags: ['VietQR tự động', 'đối soát thanh toán', 'Stripe quốc tế', 'webhook HMAC-SHA256'],
  },
  {
    order: 15,
    phase: 1,
    slug: 'dong-bo-pos-ton-kho-thue-tt78',
    title: 'Đồng bộ POS, Tồn kho và Thuế điện tử TT78 ngay trên nền tảng Website',
    topicCluster: 'ecommerce-pos',
    ctaPreset: 'ecommerce',
    category: 'Bán hàng & Thương mại Điện tử',
    relatedOrders: [32, 52, 14],
    tokens: ['{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="ecommerce"]'],
    coverScene: 'Giao diện bán hàng POS tại quầy đồng bộ tồn kho tức thời với website bán online',
    fig1Scene: 'Sơ đồ trừ kho tự động 1 nguồn duy nhất và xuất sổ cái Google Sheets (DoanhThu_POS, TonKho_SKU)',
    fig2Scene: 'Minh họa bảng tính VAT chuẩn Thông tư 78 rõ ràng, không lệch số liệu cuối tháng',
    archetype: 'vietqr-pos',
    keyTakeawayVi: 'Chủ shop không cần trả phí hàng tháng cho 3 phần mềm rời rạc; đơn online, POS tại quầy và tồn kho hợp nhất trên 1 kho D1.',
    seoTags: ['POS đồng bộ website', 'quản lý tồn kho SKU', 'thuế điện tử TT78', 'Google Sheets POS'],
  },
  {
    order: 16,
    phase: 1,
    slug: 'website-dat-lich-hen-spa-nail-phong-kham',
    title: 'Website Đặt lịch hẹn cho Spa, Nail & Phòng khám: Giảm 70% cuộc gọi hỏi giờ trống',
    topicCluster: 'service-booking',
    ctaPreset: 'spa',
    category: 'Dịch vụ, Đặt lịch & Du lịch',
    relatedOrders: [34, 54, 18],
    tokens: ['{{var.demo_time}}', '{{var.demo_cost}}'],
    blocks: ['[block:cta-form preset="spa"]'],
    coverScene: 'Giao diện chọn dịch vụ và khung giờ trống trực quan 24/7 trên điện thoại khách hàng',
    fig1Scene: 'So sánh quy trình chốt lịch qua tin nhắn thủ công dễ sót vs Đặt lịch tự động 24/7',
    fig2Scene: 'Luồng tự đồng bộ lịch hẹn về Google Calendar nhân viên và gửi thông báo nhắc lịch',
    fig3Scene: 'Bảng giá dịch vụ minh bạch và thư viện ảnh thực tế tạo niềm tin ngay trước khi đặt',
    archetype: 'booking-calendar',
    keyTakeawayVi: 'Khách hàng bận rộn có thể đặt lịch lúc 11 giờ đêm trong 20 giây mà không cần đợi nhân viên trực điện thoại.',
    seoTags: ['website đặt lịch spa', 'web tiệm nail', 'booking phòng khám', 'Google Calendar booking'],
  },
  {
    order: 17,
    phase: 1,
    slug: 'website-du-lich-dat-tour-hien-dai',
    title: 'Website Du lịch & Đặt Tour hiện đại: Biến bài viết trải nghiệm thành đơn đặt chỗ',
    topicCluster: 'service-booking',
    ctaPreset: 'travel',
    category: 'Dịch vụ, Đặt lịch & Du lịch',
    relatedOrders: [35, 55, 16],
    tokens: ['{{project.langthangboston.name}}', '{{var.lcp_new}}'],
    blocks: ['[block:cta-form preset="travel"]'],
    coverScene: 'Giao diện cẩm nang du lịch giàu cảm xúc kết hợp lịch trình và nút đặt tour tức thì',
    fig1Scene: 'Cách bố trí điểm nhấn hình ảnh, lịch trình ngày-đêm và nút giữ chỗ ngay trong bài viết',
    fig2Scene: 'Tối ưu thư viện ảnh du lịch chuẩn WebP trên R2 vừa sắc nét vừa tải nhanh trên 4G',
    archetype: 'case-study-browser',
    keyTakeawayVi: 'Tham chiếu trực tiếp từ mô hình {{project.langthangboston.name}}, nội dung du lịch chất lượng kết hợp luồng đặt chỗ mượt tạo chuyển đổi tự nhiên.',
    seoTags: ['website du lịch', 'web đặt tour', 'Lang Thang Boston', 'tối ưu ảnh du lịch R2'],
  },
  {
    order: 18,
    phase: 1,
    slug: 'website-doanh-nghiep-b2b-ho-so-nang-luc',
    title: 'Website Giới thiệu Doanh nghiệp B2B: Xây hồ sơ năng lực sống thay vì PDF tĩnh',
    topicCluster: 'service-booking',
    ctaPreset: 'corporate',
    category: 'Website Doanh nghiệp B2B',
    relatedOrders: [36, 56, 16],
    tokens: ['{{var.demo_cost}}', '{{var.demo_time}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'So sánh tập hồ sơ PDF tĩnh nặng nề vs Website năng lực sống tương tác đa thiết bị',
    fig1Scene: '5 khối nội dung bắt buộc giúp đối tác B2B đánh giá năng lực và tin tưởng sau 30 giây',
    fig2Scene: 'Tích hợp biểu mẫu thu thập yêu cầu báo giá song ngữ VI/EN chuyên nghiệp',
    archetype: 'case-study-browser',
    keyTakeawayVi: 'Hồ sơ năng lực sống luôn cập nhật dự án mới nhất theo thời gian thực và sẵn sàng chia sẻ qua 1 đường link gọn nhẹ.',
    seoTags: ['website doanh nghiệp B2B', 'hồ sơ năng lực online', 'web song ngữ VI EN'],
  },
  {
    order: 19,
    phase: 1,
    slug: 'website-trung-tam-giao-duc-quan-tri-hoc-vu',
    title: 'Trung tâm Giáo dục cần gì ở một Website: Không chỉ giới thiệu mà phải quản trị học vụ',
    topicCluster: 'edtech-webapp',
    ctaPreset: 'edtech',
    category: 'Giáo dục & EdTech Webapp',
    relatedOrders: [38, 57, 20],
    tokens: ['{{project.daythemnhantri.name}}', '{{var.demo_cost}}'],
    blocks: ['[block:cta-form preset="edtech"]'],
    coverScene: 'Cổng thông tin giáo dục hiện đại kết nối phụ huynh, giáo viên và bộ phận học vụ',
    fig1Scene: '4 tính năng cốt lõi của web trung tâm: Lịch khai giảng, CMS bài giảng, Đăng ký & Thông báo',
    fig2Scene: 'Trải nghiệm phụ huynh tra cứu khóa học và lịch học mượt mà ngay trên điện thoại',
    fig3Scene: 'Bảng điều khiển học vụ tinh gọn giúp giáo viên tự cập nhật thông báo trong 2 phút',
    archetype: 'case-study-browser',
    keyTakeawayVi: 'Như cách {{project.daythemnhantri.name}} vận hành, website trung tâm phải vừa tuyển sinh hiệu quả vừa giảm tải công việc hành chính học vụ.',
    seoTags: ['website trung tâm giáo dục', 'cổng học vụ CMS', 'Dạy Thêm Nhân Trí', 'tuyển sinh online'],
  },
  {
    order: 20,
    phase: 1,
    slug: 'xu-huong-webapp-edtech-khong-can-tai-app',
    title: 'Xu hướng Webapp EdTech & Lớp học trực tuyến chạy mượt trên mọi thiết bị không cần tải App',
    topicCluster: 'edtech-webapp',
    ctaPreset: 'edtech',
    category: 'Giáo dục & EdTech Webapp',
    relatedOrders: [39, 58, 19],
    tokens: ['{{project.toankhaisang.name}}', '{{var.lcp_new}}'],
    blocks: ['[block:cta-form preset="edtech"]'],
    coverScene: 'Học sinh mở thẳng lớp học tương tác Webapp trên trình duyệt iPad, Laptop & Mobile',
    fig1Scene: 'So sánh chi phí phát triển và rào cản cài đặt giữa Native App (iOS/Android) vs Webapp Edge',
    fig2Scene: 'Kiến trúc tải tức thì giúp bài giảng toán học và tương tác lớp học không bị giật lag',
    archetype: 'case-study-browser',
    keyTakeawayVi: 'Học viên vào lớp chỉ qua 1 đường link như {{project.toankhaisang.name}}, bỏ qua rào cản tải App Store và cập nhật tính năng tức thì.',
    seoTags: ['Webapp EdTech', 'lớp học trực tuyến', 'Toán Khai Sáng', 'không cần tải app'],
  },

  // =========================================================================
  // PHASE 2 (21–40): Thực chiến, Giải pháp Ngành & Bằng chứng Sống (70 unique images)
  // =========================================================================
  {
    order: 21,
    phase: 2,
    slug: 'lot-xac-web-cu-tu-5-4s-xuong-0-7s-lcp',
    title: 'Cách chúng tôi "lột xác" website cũ từ 5.4s xuống 0.7s LCP mà không mất thứ hạng SEO',
    topicCluster: 'edge-speed',
    ctaPreset: 'upgrade',
    category: 'Thực chiến Tối ưu Tốc độ',
    relatedOrders: [1, 41, 22],
    tokens: ['{{var.lcp_old}}', '{{var.lcp_new}}', '{{var.mobile_score}}'],
    blocks: ['[block:before-after]', '[block:cta-form preset="upgrade"]'],
    coverScene: 'Bảng đo tốc độ nhảy vọt từ vùng đỏ 5.4s sang vùng xanh 0.7s LCP thực chiến',
    fig1Scene: 'Quy trình 4 bước giữ nguyên cấu trúc URL và bản đồ Redirect 301 bảo toàn thứ hạng Google',
    fig2Scene: 'So sánh kích thước gói tải trang trước và sau khi chuyển ảnh sang WebP trên Cloudflare R2',
    fig3Scene: 'Kết quả kiểm định thực tế đạt 98/100 điểm hiệu năng trên thiết bị di động',
    archetype: 'speed-gauge',
    keyTakeawayVi: 'Nâng cấp từ web cũ sang nền tảng Edge giúp giảm tải từ {{var.lcp_old}} xuống {{var.lcp_new}} mà vẫn giữ nguyên 100% đường link SEO đã lên top.',
    seoTags: ['nâng cấp web cũ', 'tối ưu LCP 0.7s', 'Redirect 301 SEO', 'chuyển đổi Cloudflare'],
  },
  {
    order: 22,
    phase: 2,
    slug: 'chinh-sach-demo-0d-24-48-gio-hoat-dong',
    title: 'Chính sách Demo 0đ trong 24–48 giờ hoạt động như thế nào? Vì sao chúng tôi dám cam kết?',
    topicCluster: 'edge-speed',
    ctaPreset: 'corporate',
    category: 'Quy trình Demo 0đ Thực chiến',
    relatedOrders: [2, 42, 43],
    tokens: ['{{var.demo_cost}}', '{{var.demo_time}}', '{{var.promo_current}}'],
    blocks: ['[block:roadmap-6-steps]', '[block:cta-form preset="corporate"]'],
    coverScene: 'Đồng hồ cam kết 24–48 giờ đi kèm tem chứng nhận Demo 0đ chạy thật trước khi cọc',
    fig1Scene: 'Quy trình kỹ thuật nội bộ chuẩn hóa giúp dựng bản Demo chạy thật siêu tốc trên Edge',
    fig2Scene: 'Ảnh minh họa đường link theo dõi tiến độ 24–48 giờ khách nhận ngay sau khi gửi ý tưởng',
    fig3Scene: 'Trải nghiệm khách hàng bấm thử bản Demo thật trên điện thoại của chính mình trước khi chốt',
    archetype: 'roadmap-steps',
    keyTakeawayVi: 'Nhờ kiến trúc lõi tái sử dụng sạch sẽ, khách nhận bản Demo chạy thật với chi phí {{var.demo_cost}} trong {{var.demo_time}} — hài lòng mới triển khai.',
    seoTags: ['Demo 0đ', 'làm web demo miễn phí', 'dựng demo 24-48 giờ', 'không cần cọc trước'],
  },
  {
    order: 23,
    phase: 2,
    slug: 'ghim-gop-y-truc-tiep-pin-to-comment',
    title: 'Ghim góp ý trực tiếp lên Demo (Pin-to-Comment): Tạm biệt cảnh chụp màn hình gửi Zalo rối rắm',
    topicCluster: 'edge-speed',
    ctaPreset: 'corporate',
    category: 'Quy trình Demo 0đ Thực chiến',
    relatedOrders: [3, 43, 22],
    tokens: ['{{var.demo_time}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Giao diện bản Demo có các chấm ghim góp ý trực quan theo đúng tọa độ (x%, y%)',
    fig1Scene: 'So sánh cách gửi chỉnh sửa rời rạc qua chụp màn hình Zalo vs Ghim trực tiếp từng điểm',
    fig2Scene: 'Luồng tự động gom các điểm góp ý thành đợt tinh chỉnh cập nhật nhanh chỉ trong vài giờ',
    archetype: 'mobile-compare',
    keyTakeawayVi: 'Khách hàng chỉ cần chạm đúng vị trí muốn sửa trên bản Demo để để lại ghi chú — không hiểu nhầm, không sót yêu cầu.',
    seoTags: ['Pin-to-Comment', 'góp ý trực tiếp website', 'tinh chỉnh demo nhanh'],
  },
  {
    order: 24,
    phase: 2,
    slug: 'vong-lap-nang-cap-dan-kaizen-loop',
    title: 'Vòng lặp Nâng cấp dần (Kaizen Loop): Biến bản Demo thành hệ thống lớn mà không gián đoạn',
    topicCluster: 'iceberg-arch',
    ctaPreset: 'upgrade',
    category: 'Kiến trúc & Vận hành Thực chiến',
    relatedOrders: [5, 44, 6],
    tokens: ['{{var.process_stages}}', '{{var.uptime_sla}}'],
    blocks: ['[block:iceberg-3-7]', '[block:cta-form preset="upgrade"]'],
    coverScene: 'Vòng tròn Kaizen V1 → V2 → V3 tăng trưởng tính năng liên tục không dừng hệ thống',
    fig1Scene: 'Sơ đồ 4 bước nâng cấp có rào chắn Anti-Regression bảo vệ dữ liệu D1 và trải nghiệm đang chạy',
    fig2Scene: 'Lộ trình thực tế mở rộng từ Web giới thiệu sang Webapp có CRM, Đặt lịch và Bán hàng',
    fig3Scene: 'Biểu đồ giữ nguyên 99.9% thời gian hoạt động xuyên suốt các đợt phát hành phiên bản mới',
    archetype: 'architecture-blocks',
    keyTakeawayVi: 'Bạn không phải bỏ tiền làm tất cả ngay ngày đầu; bắt đầu tinh gọn và mở rộng đều đặn qua vòng lặp Kaizen an toàn.',
    seoTags: ['Kaizen Loop', 'nâng cấp web không gián đoạn', 'anti-regression', 'mở rộng webapp'],
  },
  {
    order: 25,
    phase: 2,
    slug: 'quan-tri-du-lieu-dong-bo-ssot-backend',
    title: 'Quản trị Dữ liệu Đồng bộ (Single Source of Truth): Sửa giá 1 lần, đổi toàn bộ website',
    topicCluster: 'iceberg-arch',
    ctaPreset: 'corporate',
    category: 'Kiến trúc & Vận hành Thực chiến',
    relatedOrders: [6, 8, 45],
    tokens: ['{{var.starter_price}}', '{{var.demo_cost}}'],
    blocks: ['[block:pricing-cards category="all"]', '[block:cta-form preset="corporate"]'],
    coverScene: '1 bảng điều khiển SSOT trung tâm phát tín hiệu cập nhật đồng loạt ra 60 trang bài viết',
    fig1Scene: 'Sơ đồ Biến Toàn cục tự động đồng bộ giá gói và danh mục dự án ra trang chủ, bài viết và báo giá',
    fig2Scene: 'Giao diện quản trị Backend trực quan dành cho chủ doanh nghiệp không cần biết lập trình',
    archetype: 'architecture-blocks',
    keyTakeawayVi: 'Nhờ kiến trúc Single Source of Truth trên D1 + KV, mọi thông số giá {{var.starter_price}} hay ưu đãi luôn nhất quán 100% trên toàn website.',
    seoTags: ['Single Source of Truth', 'CMS dữ liệu động', 'quản trị backend không cần code'],
  },
  {
    order: 26,
    phase: 2,
    slug: 'dien-nhanh-y-tuong-web-30-giay-ai-autofill',
    title: 'Điền nhanh Ý tưởng Web trong 30 giây bằng AI AutoFill & Sơ đồ tư duy chọn loại hình',
    topicCluster: 'iceberg-arch',
    ctaPreset: 'corporate',
    category: 'Trải nghiệm Gửi Ý tưởng',
    relatedOrders: [7, 46, 60],
    tokens: ['{{var.demo_cost}}', '{{var.demo_time}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Thanh điền nhanh AI chuyển 3 câu mô tả ngắn thành bản phác thảo nhu cầu hoàn chỉnh',
    fig1Scene: 'Hướng dẫn 3 nguồn nhập nhanh: Câu mô tả ngắn, Link web tham khảo, hoặc Ảnh mẫu rút bảng màu',
    fig2Scene: 'Giao diện Sơ đồ tư duy & Thẻ ảnh trực quan giúp chọn đúng loại hình website ở Bước 1',
    archetype: 'mobile-compare',
    keyTakeawayVi: 'Không cần biết thuật ngữ kỹ thuật; chỉ cần mô tả tự nhiên hoặc dán 1 đường link yêu thích để bắt đầu nhận Demo {{var.demo_cost}}.',
    seoTags: ['AI AutoFill ý tưởng web', 'sơ đồ tư duy chọn web', 'gửi ý tưởng 30 giây'],
  },
  {
    order: 27,
    phase: 2,
    slug: 'hau-truong-seo-studio-100-diem-edge',
    title: 'Hậu trường SEO Studio 100 điểm trên Cloudflare Edge: Cách chúng tôi tối ưu từng trang con',
    topicCluster: 'security-seo',
    ctaPreset: 'corporate',
    category: 'Thực chiến SEO & QA',
    relatedOrders: [9, 12, 47],
    tokens: ['{{var.lcp_new}}', '{{var.brand_name}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Bảng chấm điểm SEO Studio 100/100 với 6 tiêu chí kỹ thuật xanh tuyệt đối tại Edge',
    fig1Scene: 'Cách hệ thống tự sinh robots.txt, sitemap.xml động và thẻ hreflang song ngữ VI/EN',
    fig2Scene: 'Quản lý ảnh đại diện OpenGraph 1200×630 trên R2 giúp link chia sẻ Zalo/Facebook luôn sắc nét',
    fig3Scene: 'Kiểm tra hiển thị cấu trúc dữ liệu Article và FAQPage JSON-LD không lỗi cú pháp',
    archetype: 'seo-bot',
    keyTakeawayVi: 'Mọi bài viết và trang dịch vụ đều tự động đạt chuẩn SEO First-Byte mà chủ doanh nghiệp không cần cài thêm plugin nặng máy.',
    seoTags: ['SEO Studio 100 điểm', 'tối ưu trang con', 'OpenGraph 1200x630', 'Cloudflare Edge SEO'],
  },
  {
    order: 28,
    phase: 2,
    slug: 'kiem-dinh-qa-6-tru-cot-truoc-ban-giao',
    title: 'Kiểm định QA 6 Trụ cột trước khi bàn giao: Tiêu chuẩn chất lượng bắt buộc ở mọi dự án',
    topicCluster: 'security-seo',
    ctaPreset: 'corporate',
    category: 'Thực chiến SEO & QA',
    relatedOrders: [10, 11, 48],
    tokens: ['{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: '6 tấm khiên QA bắt buộc: Bảo mật, Responsive, Logic, Dữ liệu, SEO, Trải nghiệm',
    fig1Scene: 'Danh sách kiểm tra tự động Preflight QA Code Thuần chạy trước mỗi lần xuất bản',
    fig2Scene: 'Bảng điểm QA công khai hiển thị trong Deal Room để khách hàng tự tay nghiệm thu',
    archetype: 'security-shield',
    keyTakeawayVi: 'Mọi dự án chỉ được bàn giao khi vượt qua đủ 6 trụ cột QA với kết quả minh bạch, giảm tối đa lỗi phát sinh sau khi vận hành.',
    seoTags: ['QA 6 trụ cột', 'kiểm định chất lượng web', 'nghiệm thu website', 'Preflight QA'],
  },
  {
    order: 29,
    phase: 2,
    slug: 'xem-thu-du-an-live-da-thiet-bi',
    title: 'Xem thử Dự án Live Đa thiết bị ngay trên trình duyệt: Không dùng ảnh chụp cắt ghép',
    topicCluster: 'security-seo',
    ctaPreset: 'corporate',
    category: 'Bằng chứng Sản phẩm Sống',
    relatedOrders: [11, 49, 35],
    tokens: ['{{project.count}}', '{{var.mobile_score}}'],
    blocks: ['[block:portfolio-showcase id="all"]', '[block:cta-form preset="corporate"]'],
    coverScene: 'Khung mô phỏng chuyển đổi mượt Desktop 1280px – Tablet 768px – Mobile 390px ngay trên trình duyệt',
    fig1Scene: 'Cơ chế Live Preview cô lập giúp xem thật, cuộn thật và bấm thật trên sản phẩm đang chạy',
    fig2Scene: 'Cách khách bấm "Làm tương tự" từ dự án yêu thích để rút ngắn 50% thời gian mô tả ý tưởng',
    fig3Scene: 'Danh mục {{project.count}} đang chạy thực tế trên hạ tầng Cloudflare được cập nhật tự động',
    archetype: 'case-study-browser',
    keyTakeawayVi: 'Trăm lời quảng cáo không bằng 1 phút tự tay trải nghiệm {{project.count}} ngay trên khung mô phỏng đa thiết bị.',
    seoTags: ['xem thử dự án live', 'mô phỏng đa thiết bị', 'portfolio chạy thật'],
  },
  {
    order: 30,
    phase: 2,
    slug: 'giai-phap-website-ban-hang-shop-online',
    title: 'Giải pháp Website Bán hàng & Shop Online chuẩn chuyển đổi cao chạy trên Cloudflare',
    topicCluster: 'ecommerce-pos',
    ctaPreset: 'ecommerce',
    category: 'Giải pháp Ngành Bán hàng',
    relatedOrders: [13, 50, 31],
    tokens: ['{{var.starter_price}}', '{{var.lcp_new}}'],
    blocks: ['[block:pricing-cards category="ecommerce"]', '[block:cta-form preset="ecommerce"]'],
    coverScene: 'Mockup cửa hàng bán hàng online tốc độ 0.7s sắc nét trên điện thoại & laptop',
    fig1Scene: 'Kiến trúc giỏ hàng phản hồi tức thì, lọc danh mục và biến thể không tải lại trang',
    fig2Scene: 'Bố cục trang sản phẩm tối ưu niềm tin: ảnh WebP nhẹ, thông số rõ, đánh giá khách hàng',
    fig3Scene: 'Tích hợp mã giảm giá linh hoạt và cổng tra cứu tiến trình đơn hàng tự động',
    archetype: 'ecommerce-funnel',
    keyTakeawayVi: 'Website bán hàng chạy trên Cloudflare vừa nhanh {{var.lcp_new}}, vừa đồng bộ sẵn bảng giá & đơn hàng với khung đầu tư rõ ràng {{var.starter_price}}.',
    seoTags: ['giải pháp web bán hàng', 'shop online Cloudflare', 'giỏ hàng tốc độ cao'],
  },
  {
    order: 31,
    phase: 2,
    slug: 'trien-khai-vietqr-tu-dong-va-stripe',
    title: 'Triển khai cổng thanh toán VietQR tự động + Stripe cho shop bán hàng xuyên biên giới',
    topicCluster: 'ecommerce-pos',
    ctaPreset: 'ecommerce',
    category: 'Giải pháp Ngành Bán hàng',
    relatedOrders: [14, 51, 30],
    tokens: ['{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="ecommerce"]'],
    coverScene: 'Màn hình thanh toán 2 chế độ: Quét VietQR nội địa VND & Thẻ quốc tế Stripe USD',
    fig1Scene: 'Giao diện khách quét mã QR tự điền số tiền và nội dung, tự chuyển trạng thái "Đã thanh toán"',
    fig2Scene: 'Nhật ký đối soát giao dịch minh bạch lưu tập trung ngay trong trang Quản trị đơn hàng',
    archetype: 'vietqr-pos',
    keyTakeawayVi: 'Bán hàng thuận tiện cho cả khách tại Việt Nam lẫn Việt kiều/khách quốc tế trên cùng 1 hệ thống thanh toán bảo mật.',
    seoTags: ['triển khai VietQR', 'cổng thanh toán Stripe', 'bán hàng xuyên biên giới'],
  },
  {
    order: 32,
    phase: 2,
    slug: 'ket-hop-website-ban-hang-pos-quan-ly-kho',
    title: 'Kết hợp Website Bán hàng với POS & Quản lý Kho: Giải pháp gọn nhẹ cho chủ shop',
    topicCluster: 'ecommerce-pos',
    ctaPreset: 'ecommerce',
    category: 'Giải pháp Ngành Bán hàng',
    relatedOrders: [15, 52, 30],
    tokens: ['{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="ecommerce"]'],
    coverScene: 'Chủ shop thao tác bán hàng POS trên iPad đồng bộ tức thời với đơn hàng online',
    fig1Scene: 'Luồng 1 kho duy nhất: khách mua trên web hay tại cửa hàng đều tự động cập nhật tồn SKU',
    fig2Scene: 'Báo cáo doanh thu, lợi nhuận và thuế TT78 đẩy thẳng về Google Sheets quen thuộc',
    archetype: 'vietqr-pos',
    keyTakeawayVi: 'Hết cảnh bán trùng hàng hết kho; toàn bộ kênh online và tại quầy nhìn chung một con số tồn kho chính xác.',
    seoTags: ['POS quản lý kho', 'bán hàng đa kênh gọn nhẹ', 'đồng bộ SKU'],
  },
  {
    order: 33,
    phase: 2,
    slug: 'landing-page-chay-ads-tai-duoi-1-giay',
    title: 'Landing Page chạy Quảng cáo (Ads) tải dưới 1 giây: Tối ưu điểm chất lượng & giảm giá Click',
    topicCluster: 'ecommerce-pos',
    ctaPreset: 'ecommerce',
    category: 'Giải pháp Ngành Bán hàng',
    relatedOrders: [13, 53, 21],
    tokens: ['{{var.lcp_new}}', '{{var.demo_time}}'],
    blocks: ['[block:before-after]', '[block:cta-form preset="ecommerce"]'],
    coverScene: 'Chỉ số giá click CPC giảm và tỷ lệ chuyển đổi tăng vọt nhờ Landing Page tải dưới 1 giây',
    fig1Scene: 'Cấu trúc 6 khối tâm lý thuyết phục chuẩn mực trên 1 trang Landing Page bán hàng',
    fig2Scene: 'Tối ưu Form đăng ký rút gọn và thanh gọi/Zalo nổi gọn gàng trên màn hình điện thoại',
    archetype: 'speed-gauge',
    keyTakeawayVi: 'Trang đích tải {{var.lcp_new}} nâng điểm chất lượng quảng cáo Google/Meta Ads và nhận bản Demo chạy thật chỉ sau {{var.demo_time}}.',
    seoTags: ['Landing Page chạy Ads', 'Landing Page dưới 1 giây', 'giảm giá CPC'],
  },
  {
    order: 34,
    phase: 2,
    slug: 'giai-phap-website-dat-lich-spa-nail',
    title: 'Giải pháp Website Đặt lịch cho Spa, Nail, Salon: Tự động hóa từ chọn dịch vụ đến nhắc hẹn',
    topicCluster: 'service-booking',
    ctaPreset: 'spa',
    category: 'Giải pháp Ngành Dịch vụ',
    relatedOrders: [16, 54, 37],
    tokens: ['{{var.demo_time}}', '{{var.demo_cost}}'],
    blocks: ['[block:cta-form preset="spa"]'],
    coverScene: 'Giao diện website Spa & Nail sang trọng kèm menu dịch vụ rõ giá và lịch đặt giờ trống',
    fig1Scene: 'Hành trình đặt lịch 3 bước dưới 20 giây giúp khách chọn thợ và khung giờ ngay trên Mobile',
    fig2Scene: 'Bảng điều phối lịch hẹn đồng bộ Google Calendar giúp lễ tân quản lý ca làm gọn gàng',
    fig3Scene: 'Tích hợp đánh giá khách hàng thật và ưu đãi khung giờ vàng tăng tỷ lệ lấp đầy ghế',
    archetype: 'booking-calendar',
    keyTakeawayVi: 'Nâng tầm hình ảnh tiệm Spa/Nail chuyên nghiệp và tự động nhận lịch 24/7 với bản Demo {{var.demo_cost}} sẵn sàng trong {{var.demo_time}}.',
    seoTags: ['giải pháp web Spa', 'web đặt lịch tiệm Nail', 'tự động nhắc hẹn Salon'],
  },
  {
    order: 35,
    phase: 2,
    slug: 'case-study-lang-thang-boston-du-lich',
    title: 'Case Study Thực tế: {{project.langthangboston.name}} — Kiến trúc Web Du lịch, Nội dung & Đặt Tour',
    topicCluster: 'service-booking',
    ctaPreset: 'travel',
    category: 'Case Study Thực tế',
    relatedOrders: [17, 55, 38],
    tokens: ['{{project.langthangboston.name}}', '{{project.langthangboston.url}}'],
    blocks: [
      '[block:portfolio-showcase id="langthangboston"]',
      '[block:live-preview id="langthangboston" device="desktop"]',
      '[block:cta-form preset="travel"]',
    ],
    coverScene: 'Mockup thực tế langthangboston.com trên Laptop & Mobile kèm nhãn Case Study Production',
    fig1Scene: 'Phân tích kiến trúc kết hợp bài viết trải nghiệm bản địa với luồng đặt tour trực tiếp',
    fig2Scene: 'Cách tối ưu thư viện ảnh du lịch sắc nét chuẩn WebP giữ tốc độ tải mượt trên mọi vùng mạng',
    fig3Scene: 'Kết quả trải nghiệm đọc bài và đặt lịch trình thuận tiện trên màn hình di động',
    archetype: 'case-study-browser',
    keyTakeawayVi: 'Trải nghiệm trực tiếp {{project.langthangboston.name}} ({{project.langthangboston.url}}) ngay trong bài viết để thấy rõ chuẩn chất lượng thực chiến.',
    seoTags: ['Case Study Lang Thang Boston', 'website du lịch Mỹ', 'langthangboston.com'],
  },
  {
    order: 36,
    phase: 2,
    slug: 'giai-phap-website-doanh-nghiep-song-ngu',
    title: 'Giải pháp Website Doanh nghiệp & Hồ sơ Năng lực Song ngữ VI/EN chuyên nghiệp',
    topicCluster: 'service-booking',
    ctaPreset: 'corporate',
    category: 'Giải pháp Doanh nghiệp B2B',
    relatedOrders: [18, 56, 37],
    tokens: ['{{var.demo_cost}}', '{{var.lcp_new}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Giao diện website doanh nghiệp B2B tinh gọn với nút chuyển đổi song ngữ VI/EN tức thì',
    fig1Scene: 'Kiến trúc SEO song ngữ chuẩn hreflang giúp tiếp cận đồng thời khách hàng Việt Nam và quốc tế',
    fig2Scene: 'Hệ thống CMS trực quan cho phép nhân sự tự đăng tin tức, dự án và tuyển dụng trong 5 phút',
    archetype: 'case-study-browser',
    keyTakeawayVi: 'Xây dựng uy tín thương hiệu B2B sắc nét ở cả hai ngôn ngữ Việt – Anh và thử nghiệm bản Demo {{var.demo_cost}} trước khi ký hợp đồng.',
    seoTags: ['website doanh nghiệp song ngữ', 'hồ sơ năng lực B2B', 'hreflang VI EN'],
  },
  {
    order: 37,
    phase: 2,
    slug: 'tich-hop-google-workspace-vao-website',
    title: 'Tích hợp Google Workspace (Sheets & Calendar) vào Website: Quản trị quen tay, 0đ phí phần mềm',
    topicCluster: 'service-booking',
    ctaPreset: 'corporate',
    category: 'Tự động hóa Vận hành',
    relatedOrders: [16, 56, 34],
    tokens: ['{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Website kết nối trực tiếp hai chiều với Google Sheets và Google Calendar quen thuộc',
    fig1Scene: 'Cơ chế xác thực OAuth an toàn phía trình duyệt, bảo vệ dữ liệu tuyệt đối trên tài khoản chủ shop',
    fig2Scene: 'Ứng dụng thực tế: tự động đẩy đơn hàng mới vào Google Sheets và lịch tư vấn vào Calendar',
    archetype: 'architecture-blocks',
    keyTakeawayVi: 'Nhân viên không phải học công cụ phức tạp mới; mọi đơn hàng và lịch hẹn tự đổ thẳng vào Google Sheets & Calendar hằng ngày.',
    seoTags: ['tích hợp Google Sheets', 'tích hợp Google Calendar', 'tự động hóa website SME'],
  },
  {
    order: 38,
    phase: 2,
    slug: 'case-study-trung-tam-day-them-nhan-tri',
    title: 'Case Study Thực tế: {{project.daythemnhantri.name}} — Cổng Học vụ CMS cho Trung tâm Giáo dục',
    topicCluster: 'edtech-webapp',
    ctaPreset: 'edtech',
    category: 'Case Study Thực tế',
    relatedOrders: [19, 57, 39],
    tokens: ['{{project.daythemnhantri.name}}', '{{project.daythemnhantri.url}}'],
    blocks: [
      '[block:portfolio-showcase id="daythemnhantri"]',
      '[block:live-preview id="daythemnhantri" device="desktop"]',
      '[block:cta-form preset="edtech"]',
    ],
    coverScene: 'Mockup thực tế daythemnhantri.com hiển thị cổng học vụ giáo dục rõ ràng, thân thiện',
    fig1Scene: 'Bài toán tổ chức thông tin khóa học ban đầu và giải pháp CMS học vụ tinh gọn',
    fig2Scene: 'Trải nghiệm phụ huynh tra cứu lịch khai giảng, học phí và đăng ký lớp ngay trên điện thoại',
    fig3Scene: 'Hiệu quả vận hành thực tế giúp trung tâm giảm tải khâu tư vấn lặp lại mỗi mùa tuyển sinh',
    archetype: 'case-study-browser',
    keyTakeawayVi: 'Khám phá trực tiếp {{project.daythemnhantri.name}} ({{project.daythemnhantri.url}}) — hình mẫu gọn nhẹ, thực dụng cho các trung tâm giáo dục.',
    seoTags: ['Case Study Dạy Thêm Nhân Trí', 'daythemnhantri.com', 'web trung tâm giáo dục'],
  },
  {
    order: 39,
    phase: 2,
    slug: 'case-study-toan-hoc-khai-sang-edtech',
    title: 'Case Study Thực tế: {{project.toankhaisang.name}} — Webapp EdTech & Lớp học Tương tác',
    topicCluster: 'edtech-webapp',
    ctaPreset: 'edtech',
    category: 'Case Study Thực tế',
    relatedOrders: [20, 58, 38],
    tokens: ['{{project.toankhaisang.name}}', '{{project.toankhaisang.url}}'],
    blocks: [
      '[block:portfolio-showcase id="toankhaisang"]',
      '[block:live-preview id="toankhaisang" device="desktop"]',
      '[block:cta-form preset="edtech"]',
    ],
    coverScene: 'Mockup thực tế toankhaisang.app trên màn hình Desktop & Tablet hiển thị lớp học tương tác',
    fig1Scene: 'Kiến trúc Webapp Edge phản hồi nhanh cho bài tập tương tác và lớp học trực tuyến',
    fig2Scene: 'Tối ưu giao diện tập trung cho học sinh học tốt trên cả máy tính bảng lẫn điện thoại',
    fig3Scene: 'Khả năng mở rộng tính năng sư phạm liên tục theo vòng lặp Kaizen không gián đoạn lớp học',
    archetype: 'case-study-browser',
    keyTakeawayVi: 'Xem trực tiếp {{project.toankhaisang.name}} ({{project.toankhaisang.url}}) để kiểm chứng năng lực xây dựng Webapp giáo dục phức tạp.',
    seoTags: ['Case Study Toán Khai Sáng', 'toankhaisang.app', 'Webapp EdTech Cloudflare'],
  },
  {
    order: 40,
    phase: 2,
    slug: 'tu-thiet-ke-webapp-ai-coding-dong-hanh',
    title: 'Tự thiết kế Webapp AI-Coding kết hợp Kiến trúc sư đồng hành: Dành cho Founder muốn đi nhanh',
    topicCluster: 'edtech-webapp',
    ctaPreset: 'edtech',
    category: 'Giải pháp Webapp & Founder',
    relatedOrders: [7, 59, 58],
    tokens: ['{{var.demo_time}}', '{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="edtech"]'],
    coverScene: 'Nhà sáng lập kết hợp bản đặc tả Clean Architecture để phát triển nhanh và làm chủ sản phẩm',
    fig1Scene: 'So sánh tự viết code bằng AI thiếu kiến trúc (dễ vỡ) vs dùng Blueprint chuẩn Cloudflare Edge',
    fig2Scene: 'Quy trình kiểm định bảo mật, tối ưu D1/R2 và đưa sản phẩm ra vận hành ổn định 99.9%',
    archetype: 'architecture-blocks',
    keyTakeawayVi: 'Kết hợp tốc độ AI-Coding với kỷ luật Kiến trúc sư giúp Founder ra mắt sản phẩm thật trong vài ngày mà vẫn an toàn để mở rộng.',
    seoTags: ['AI-Coding có kiến trúc sư', 'MVP Webapp cho Founder', 'đưa bản nháp AI lên production'],
  },

  // =========================================================================
  // PHASE 3 (41–60): Minh bạch Giá, Lộ trình 6 Giai đoạn & Chốt đơn An toàn (70 unique images)
  // =========================================================================
  {
    order: 41,
    phase: 3,
    slug: 'bang-gia-thiet-ke-website-webapp-moi-nhat',
    title: 'Bảng giá Thiết kế Website & Webapp trọn gói mới nhất (Cập nhật đồng bộ theo thời gian thực)',
    topicCluster: 'edge-speed',
    ctaPreset: 'corporate',
    category: 'Bảng giá & Dự toán Minh bạch',
    relatedOrders: [1, 21, 42],
    tokens: ['{{var.starter_price}}', '{{var.demo_cost}}', '{{var.demo_time}}'],
    blocks: ['[block:pricing-cards category="all"]', '[block:cta-form preset="corporate"]'],
    coverScene: 'Bảng cấu trúc giá trọn gói minh bạch kèm huy hiệu cam kết Demo 0đ Trước Khi Cọc',
    fig1Scene: 'Giải thích rõ 3 yếu tố cấu thành chi phí: Giao diện, Nghiệp vụ chuyên sâu và Hạ tầng',
    fig2Scene: 'Hướng dẫn dùng công cụ Dự toán chi phí tức thì ngay tại Bước 2 biểu mẫu ý tưởng',
    fig3Scene: 'Cam kết không phát sinh chi phí ẩn và đối chiếu hạng mục rõ ràng trước khi ký hợp đồng',
    archetype: 'pricing-matrix',
    keyTakeawayVi: 'Mọi gói giải pháp từ {{var.starter_price}} đều bắt đầu bằng bản Demo chạy thật {{var.demo_cost}} trong {{var.demo_time}} để bạn đánh giá tận mắt.',
    seoTags: ['bảng giá thiết kế website', 'báo giá webapp fullstack', 'giá làm web 2026'],
  },
  {
    order: 42,
    phase: 3,
    slug: 'so-sanh-lam-web-agency-truyen-thong-freelancer',
    title: 'So sánh chi tiết: Làm Web tại {{var.brand_name}} vs. Agency truyền thống vs. Freelancer',
    topicCluster: 'edge-speed',
    ctaPreset: 'corporate',
    category: 'So sánh & Ra quyết định',
    relatedOrders: [2, 22, 41],
    tokens: ['{{var.brand_name}}', '{{var.demo_time}}', '{{var.demo_cost}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Biểu đồ đối chiếu 3 mô hình làm web trên 5 tiêu chí: Tốc độ, Rủi ro cọc, Giá, Kỹ thuật, Hậu mãi',
    fig1Scene: 'Bảng phân tích rủi ro đặt cọc 30–50% trước khi thấy sản phẩm ở mô hình truyền thống',
    fig2Scene: 'Lợi thế khi sở hữu trực tiếp hạ tầng Cloudflare sạch, mã nguồn mở rộng và hỗ trợ trực tiếp',
    fig3Scene: 'Khi nào doanh nghiệp nên chọn Agency lớn, Freelancer hay mô hình Demo 0đ tinh gọn',
    archetype: 'pricing-matrix',
    keyTakeawayVi: 'Khác biệt cốt lõi của {{var.brand_name}} là đảo ngược rủi ro: bạn xem sản phẩm chạy thật với chi phí {{var.demo_cost}} trước khi chi trả.',
    seoTags: ['so sánh agency và freelancer', 'nên thuê ai làm website', 'mô hình DemoWeb0đ'],
  },
  {
    order: 43,
    phase: 3,
    slug: 'lo-trinh-6-giai-doan-thiet-ke-web-khep-kin',
    title: 'Lộ trình 6 Giai đoạn Khép kín: Từ lúc gửi ý tưởng 30 giây đến khi bàn giao & bảo hành',
    topicCluster: 'edge-speed',
    ctaPreset: 'corporate',
    category: 'Quy trình & Cam kết',
    relatedOrders: [3, 23, 60],
    tokens: ['{{var.process_stages}}', '{{var.demo_time}}', '{{var.demo_cost}}'],
    blocks: ['[block:roadmap-6-steps]', '[block:cta-form preset="corporate"]'],
    coverScene: 'Bản đồ lộ trình 6 trạm nối tiếp rõ ràng từ Tiếp nhận ý tưởng đến Bàn giao & Bảo hành',
    fig1Scene: 'Chi tiết mốc thời gian và sản phẩm đầu ra khách nhận ở từng giai đoạn 1 đến 6',
    fig2Scene: 'Ảnh minh họa đường link theo dõi tiến độ 6 giai đoạn công khai cập nhật theo thời gian thực',
    fig3Scene: 'Bảng phân định trách nhiệm rõ ràng giúp khách hàng chỉ tốn tối đa 15 phút phối hợp',
    archetype: 'roadmap-steps',
    keyTakeawayVi: 'Quy trình {{var.process_stages}} minh bạch từng bước giúp bạn luôn biết chính xác dự án đang ở đâu và ngày nào lên sóng.',
    seoTags: ['quy trình thiết kế website 6 bước', 'lộ trình làm web', 'theo dõi tiến độ dự án'],
  },
  {
    order: 44,
    phase: 3,
    slug: 'deal-room-1-link-chot-don-minh-bach',
    title: 'Deal Room 1-Link: Trải nghiệm xem Demo, đối chiếu QA và chốt đơn minh bạch trong 1 trang',
    topicCluster: 'iceberg-arch',
    ctaPreset: 'corporate',
    category: 'Quy trình & Cam kết',
    relatedOrders: [5, 24, 45],
    tokens: ['{{var.demo_cost}}', '{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Giao diện Phòng Chốt đơn 1-Link tích hợp bản Demo thật, bảng điểm QA và mã VietQR cọc',
    fig1Scene: '4 thông tin minh bạch trong Deal Room giúp chủ doanh nghiệp quyết định nhẹ nhàng, không áp lực',
    fig2Scene: 'Luồng xác nhận thanh toán cọc tự động qua VietQR / Stripe và kích hoạt ngay hợp đồng',
    fig3Scene: 'Lịch sử chốt hạng mục được đóng dấu thời gian rõ ràng bảo vệ quyền lợi hai bên',
    archetype: 'case-study-browser',
    keyTakeawayVi: 'Tất cả từ bản Demo thật, kết quả QA 6 trụ cột đến điều khoản chốt đơn đều nằm gọn trong 1 đường link duy nhất.',
    seoTags: ['Deal Room 1-Link', 'chốt đơn làm web minh bạch', 'nghiệm thu QA'],
  },
  {
    order: 45,
    phase: 3,
    slug: 'client-portal-hop-dong-hoa-don-bao-hanh',
    title: 'Client Portal riêng cho từng khách hàng: Ký hợp đồng, xem hóa đơn & yêu cầu nâng cấp',
    topicCluster: 'iceberg-arch',
    ctaPreset: 'corporate',
    category: 'Hậu mãi & Sở hữu Số',
    relatedOrders: [6, 25, 44],
    tokens: ['{{var.process_stages}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Cổng Khách hàng Client Portal riêng tư bảo mật bằng mã truy cập cá nhân',
    fig1Scene: 'Xem, tải và lưu trữ Hợp đồng song ngữ cùng Hóa đơn thanh toán tập trung tại 1 nơi duy nhất',
    fig2Scene: 'Gửi yêu cầu nâng cấp tính năng mới và theo dõi lịch chăm sóc định kỳ trong CRM 360°',
    archetype: 'case-study-browser',
    keyTakeawayVi: 'Không bao giờ phải lục lại email cũ tìm hợp đồng hay hóa đơn; mọi hồ sơ dự án và lịch bảo hành luôn sẵn sàng 24/7.',
    seoTags: ['Client Portal', 'hợp đồng thiết kế web song ngữ', 'hóa đơn điện tử dự án'],
  },
  {
    order: 46,
    phase: 3,
    slug: 'chi-phi-duy-tri-website-hang-nam-thuc-te',
    title: 'Chi phí duy trì Website hằng năm thực tế là bao nhiêu? (Tên miền, Cloudflare, Bảo trì)',
    topicCluster: 'iceberg-arch',
    ctaPreset: 'corporate',
    category: 'Bảng giá & Dự toán Minh bạch',
    relatedOrders: [7, 26, 4],
    tokens: ['{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Biểu đồ bóc tách từng khoản chi phí duy trì website hằng năm siêu tiết kiệm trên Edge',
    fig1Scene: 'So sánh chi phí duy trì VPS/Hosting truyền thống 3–8 triệu/năm vs Cloudflare Edge Free/Pro',
    fig2Scene: 'Cam kết minh bạch tài sản: khách hàng đứng tên trực tiếp tài khoản tên miền và Cloudflare',
    archetype: 'pricing-matrix',
    keyTakeawayVi: 'Nhờ chạy trên Cloudflare Workers + D1 + R2, chi phí duy trì hằng năm của doanh nghiệp SME gần như chỉ còn phí gia hạn tên miền.',
    seoTags: ['chi phí duy trì website hàng năm', 'phí tên miền Cloudflare', 'tiết kiệm hosting'],
  },
  {
    order: 47,
    phase: 3,
    slug: 'quyen-so-huu-ma-nguon-ten-mien-du-lieu',
    title: 'Quyền sở hữu Mã nguồn, Tên miền & Dữ liệu: 5 điều khoản bảo vệ khách hàng bằng hợp đồng',
    topicCluster: 'security-seo',
    ctaPreset: 'corporate',
    category: 'Hậu mãi & Sở hữu Số',
    relatedOrders: [9, 27, 48],
    tokens: ['{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Hợp đồng song ngữ kèm dấu xác nhận 100% quyền sở hữu tài sản số thuộc về khách hàng',
    fig1Scene: 'Danh mục 4 tài sản bàn giao toàn quyền: Tên miền, Kho GitHub, Tài khoản Cloudflare, Dữ liệu D1',
    fig2Scene: 'Cách tránh bẫy "thuê web trọn đời" bị khóa mã nguồn hoặc mất dữ liệu khi muốn mở rộng',
    fig3Scene: 'Quy trình bàn giao chìa khóa quản trị từng bước có biên bản nghiệm thu rõ ràng',
    archetype: 'security-shield',
    keyTakeawayVi: 'Bạn trả tiền xây tài sản cho doanh nghiệp mình — 100% mã nguồn, tên miền và cơ sở dữ liệu thuộc quyền sở hữu hợp pháp của bạn.',
    seoTags: ['quyền sở hữu mã nguồn web', 'bàn giao source code', 'hợp đồng bảo vệ khách hàng'],
  },
  {
    order: 48,
    phase: 3,
    slug: 'chinh-sach-bao-hanh-sao-luu-cham-soc-web',
    title: 'Chính sách Bảo hành kỹ thuật, Sao lưu D1 JSON & Chăm sóc chủ động sau bàn giao',
    topicCluster: 'security-seo',
    ctaPreset: 'corporate',
    category: 'Hậu mãi & Sở hữu Số',
    relatedOrders: [10, 28, 47],
    tokens: ['{{var.uptime_sla}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Tấm khiên bảo hành kỹ thuật dài hạn kết hợp hệ thống sao lưu dữ liệu D1 JSON tự động',
    fig1Scene: 'Quy trình Backup & Restore toàn bộ dữ liệu D1 sang JSON sạch chỉ trong vài giây',
    fig2Scene: 'Lịch nhắc chăm sóc chủ động định kỳ giúp website luôn giữ độ ổn định {{var.uptime_sla}}',
    archetype: 'security-shield',
    keyTakeawayVi: 'Không bỏ mặc khách sau khi bàn giao; hệ thống có cơ chế sao lưu 1-Click và đội kỹ thuật đồng hành xử lý sự cố tức thời.',
    seoTags: ['bảo hành website', 'sao lưu dữ liệu D1', 'chăm sóc website sau bàn giao'],
  },
  {
    order: 49,
    phase: 3,
    slug: 'khi-nao-nen-nang-cap-web-cu-hay-lam-moi',
    title: 'Khi nào nên nâng cấp Website cũ thay vì làm mới hoàn toàn? Bảng tiêu chí tự đánh giá',
    topicCluster: 'security-seo',
    ctaPreset: 'upgrade',
    category: 'So sánh & Ra quyết định',
    relatedOrders: [11, 29, 21],
    tokens: ['{{var.lcp_old}}', '{{var.lcp_new}}'],
    blocks: ['[block:before-after]', '[block:cta-form preset="upgrade"]'],
    coverScene: 'Biển chỉ dẫn 2 ngã rẽ kỹ thuật: Tối ưu cải tạo web cũ vs Chuyển đổi lên Fullstack Edge',
    fig1Scene: 'Bảng tự chấm điểm 5 dấu hiệu cho thấy website cũ đang âm thầm làm rơi doanh thu mỗi ngày',
    fig2Scene: 'Lộ trình chuyển đổi dữ liệu êm ái giữ nguyên SEO và không gián đoạn đơn hàng đang chạy',
    archetype: 'speed-gauge',
    keyTakeawayVi: 'Đừng vội bỏ website cũ nếu chưa kiểm định kỹ; gửi đường link web hiện tại để nhận bản Demo nâng cấp 0đ đối chiếu trực tiếp.',
    seoTags: ['nên nâng cấp hay làm mới web', 'đánh giá website cũ', 'chuyển đổi web sang Edge'],
  },
  {
    order: 50,
    phase: 3,
    slug: 'chi-phi-lam-website-ban-hang-online',
    title: 'Chi phí làm Website Bán hàng Online trọn gói: Gói Cơ bản vs. Gói Nâng cao có POS/CRM',
    topicCluster: 'ecommerce-pos',
    ctaPreset: 'ecommerce',
    category: 'Bảng giá & Dự toán Minh bạch',
    relatedOrders: [13, 30, 51],
    tokens: ['{{var.starter_price}}', '{{var.demo_cost}}'],
    blocks: ['[block:pricing-cards category="ecommerce"]', '[block:cta-form preset="ecommerce"]'],
    coverScene: '2 gói giải pháp Website Bán hàng đặt cạnh nhau với hạng mục tính năng minh bạch 100%',
    fig1Scene: 'Hướng dẫn chọn gói tối ưu theo số lượng SKU sản phẩm và lượng đơn trung bình mỗi ngày',
    fig2Scene: 'Tính toán điểm hòa vốn khi chủ shop sở hữu kênh bán hàng riêng không phụ thuộc phí sàn',
    fig3Scene: 'Danh sách tính năng tặng kèm mặc định: SEO First-Byte, ảnh WebP R2 và VietQR tự động',
    archetype: 'pricing-matrix',
    keyTakeawayVi: 'Với mức đầu tư rõ ràng ({{var.starter_price}}) và không phí hoa hồng trên mỗi đơn hàng, website bán hàng riêng nhanh chóng tự hoàn vốn.',
    seoTags: ['chi phí làm web bán hàng', 'gói web ecommerce có POS', 'báo giá shop online'],
  },
  {
    order: 51,
    phase: 3,
    slug: 'cach-tinh-roi-website-ban-hang-vietqr-seo',
    title: 'Cách tính ROI khi đầu tư Website có VietQR tự động & SEO bền vững cho chủ shop',
    topicCluster: 'ecommerce-pos',
    ctaPreset: 'ecommerce',
    category: 'Bảng giá & Dự toán Minh bạch',
    relatedOrders: [14, 31, 50],
    tokens: ['{{var.starter_price}}'],
    blocks: ['[block:cta-form preset="ecommerce"]'],
    coverScene: 'Biểu đồ tăng trưởng đơn hàng tự nhiên từ SEO so với chi phí chạy quảng cáo hằng tháng',
    fig1Scene: 'Bài toán tiết kiệm giờ công chốt đơn và đối soát chuyển khoản mỗi tháng nhờ VietQR tự động',
    fig2Scene: 'Công thức ước lượng thời gian hoàn vốn thực tế chỉ sau 3–6 tháng vận hành ổn định',
    archetype: 'ecommerce-funnel',
    keyTakeawayVi: 'Website chuẩn SEO + VietQR tự động không phải khoản chi phí mà là nhân viên bán hàng làm việc 24/7 giúp giảm lệ thuộc ngân sách Ads.',
    seoTags: ['tính ROI website bán hàng', 'hoàn vốn làm web', 'hiệu quả SEO và VietQR'],
  },
  {
    order: 52,
    phase: 3,
    slug: 'lo-trinh-trien-khai-web-ban-hang-pos',
    title: 'Lộ trình triển khai Website Bán hàng + POS + Tồn kho trong 7–14 ngày không gián đoạn shop',
    topicCluster: 'ecommerce-pos',
    ctaPreset: 'ecommerce',
    category: 'Lộ trình Triển khai Ngành',
    relatedOrders: [15, 32, 50],
    tokens: ['{{var.demo_time}}', '{{var.process_stages}}'],
    blocks: ['[block:roadmap-6-steps]', '[block:cta-form preset="ecommerce"]'],
    coverScene: 'Dòng thời gian triển khai chi tiết từ Ngày 1 (Demo 0đ) đến Ngày 14 bàn giao vận hành',
    fig1Scene: 'Cách nhập hàng loạt danh sách sản phẩm và bảng giá từ Excel/Sheets không cần gõ tay từng món',
    fig2Scene: 'Checklist đào tạo nhân viên cửa hàng làm chủ POS và xử lý đơn online chỉ trong 30 phút',
    archetype: 'roadmap-steps',
    keyTakeawayVi: 'Cửa hàng vẫn bán bình thường mỗi ngày trong khi hệ thống mới được dựng song song và chuyển đổi êm ái trong 1 buổi tối.',
    seoTags: ['lộ trình làm web bán hàng POS', 'triển khai web trong 7 ngày', 'nhập sản phẩm hàng loạt'],
  },
  {
    order: 53,
    phase: 3,
    slug: 'bang-gia-lam-landing-page-chay-ads',
    title: 'Bảng giá & Thời gian làm Landing Page Chạy Ads chuyên nghiệp nhận Demo sau 24–48h',
    topicCluster: 'ecommerce-pos',
    ctaPreset: 'ecommerce',
    category: 'Bảng giá & Dự toán Minh bạch',
    relatedOrders: [13, 33, 41],
    tokens: ['{{var.demo_cost}}', '{{var.demo_time}}', '{{var.lcp_new}}'],
    blocks: ['[block:pricing-cards category="ecommerce"]', '[block:cta-form preset="ecommerce"]'],
    coverScene: 'Thẻ báo giá Landing Page tốc độ 0.7s kèm cam kết nhận Demo 0đ trong 24–48 giờ',
    fig1Scene: 'So sánh Landing Page kéo thả nặng script vs Landing Page Code thuần tối ưu điểm chất lượng Ads',
    fig2Scene: '3 thông tin đơn giản cần chuẩn bị để nhận bản Demo chạy thật sẵn sàng thử nghiệm chỉ sau 24h',
    archetype: 'pricing-matrix',
    keyTakeawayVi: 'Ra mắt chiến dịch quảng cáo thần tốc với Landing Page tải {{var.lcp_new}} và xem trước bản chạy thật {{var.demo_cost}} trong {{var.demo_time}}.',
    seoTags: ['bảng giá Landing Page', 'làm Landing Page chạy Ads nhanh', 'Demo Landing Page 0đ'],
  },
  {
    order: 54,
    phase: 3,
    slug: 'chi-phi-lo-trinh-website-dat-lich-spa',
    title: 'Chi phí & Lộ trình xây dựng Website Đặt lịch cho Spa, Salon, Nha khoa & Dịch vụ',
    topicCluster: 'service-booking',
    ctaPreset: 'spa',
    category: 'Lộ trình Triển khai Ngành',
    relatedOrders: [16, 34, 41],
    tokens: ['{{var.starter_price}}', '{{var.demo_time}}'],
    blocks: ['[block:pricing-cards category="service"]', '[block:cta-form preset="spa"]'],
    coverScene: 'Bảng lộ trình & gói chi phí thiết kế website đặt lịch thẩm mỹ, spa và dịch vụ chuyên nghiệp',
    fig1Scene: 'Danh mục tính năng trọn gói: Bảng giá dịch vụ, Đặt lịch 24/7, Thư viện ảnh & Google Maps',
    fig2Scene: 'Cách thiết kế ưu đãi đặt lịch trước trực tuyến để tăng tỷ lệ khách giữ chỗ đều mỗi tuần',
    fig3Scene: 'Lộ trình 7 ngày hoàn thiện website và kết nối đồng bộ lịch làm việc cho toàn bộ kỹ thuật viên',
    archetype: 'booking-calendar',
    keyTakeawayVi: 'Chủ tiệm Spa/Salon/Phòng khám nắm rõ trọn chi phí ngay từ đầu và duyệt bản Demo chạy thật trong {{var.demo_time}}.',
    seoTags: ['chi phí web đặt lịch spa', 'báo giá website thẩm mỹ viện', 'lộ trình web booking'],
  },
  {
    order: 55,
    phase: 3,
    slug: 'dau-tu-website-du-lich-dat-tour-quoc-te',
    title: 'Đầu tư Website Du lịch & Đặt Tour chuẩn quốc tế: Bài học từ {{project.langthangboston.name}}',
    topicCluster: 'service-booking',
    ctaPreset: 'travel',
    category: 'Lộ trình Triển khai Ngành',
    relatedOrders: [17, 35, 41],
    tokens: ['{{project.langthangboston.name}}', '{{var.starter_price}}'],
    blocks: ['[block:portfolio-showcase id="langthangboston"]', '[block:cta-form preset="travel"]'],
    coverScene: 'Bức tranh tổng thể chi phí và tính năng cốt lõi cho website du lịch & đặt tour quốc tế',
    fig1Scene: 'Những hạng mục giao diện và nội dung quyết định tỷ lệ đặt tour trên thiết bị di động',
    fig2Scene: 'Lộ trình tích hợp cổng thanh toán USD (Stripe) và song ngữ VI/EN cho khách du lịch quốc tế',
    archetype: 'case-study-browser',
    keyTakeawayVi: 'Học hỏi trực tiếp cấu trúc tinh gọn từ {{project.langthangboston.name}} để đầu tư đúng trọng tâm, không lãng phí vào tính năng thừa.',
    seoTags: ['đầu tư website du lịch', 'chi phí web đặt tour quốc tế', 'Lang Thang Boston'],
  },
  {
    order: 56,
    phase: 3,
    slug: 'bao-gia-website-doanh-nghiep-chuan-seo',
    title: 'Báo giá Website Doanh nghiệp chuẩn SEO & Song ngữ VI/EN: Tối ưu ngân sách SME',
    topicCluster: 'service-booking',
    ctaPreset: 'corporate',
    category: 'Bảng giá & Dự toán Minh bạch',
    relatedOrders: [18, 36, 37],
    tokens: ['{{var.starter_price}}', '{{var.demo_cost}}'],
    blocks: ['[block:pricing-cards category="all"]', '[block:cta-form preset="corporate"]'],
    coverScene: 'Khung ngân sách minh bạch tối ưu cho doanh nghiệp vừa và nhỏ (SME) cần website chuyên nghiệp',
    fig1Scene: 'So sánh chi tiết gói Doanh nghiệp Cơ bản (1 ngôn ngữ) và gói Mở rộng (Song ngữ + CMS + CRM)',
    fig2Scene: 'Checklist chuẩn bị nội dung hồ sơ năng lực nhanh gọn chỉ trong 1 buổi làm việc',
    fig3Scene: 'Cam kết đồng bộ SEO First-Byte và bàn giao hướng dẫn tự quản trị bài viết dễ hiểu',
    archetype: 'pricing-matrix',
    keyTakeawayVi: 'Doanh nghiệp SME sở hữu ngay bộ mặt số chuyên nghiệp chuẩn SEO quốc tế trong khung ngân sách hợp lý ({{var.starter_price}}).',
    seoTags: ['báo giá website doanh nghiệp', 'làm web công ty chuẩn SEO', 'ngân sách web SME'],
  },
  {
    order: 57,
    phase: 3,
    slug: 'ngan-sach-website-trung-tam-giao-duc',
    title: 'Ngân sách & Lộ trình làm Website Trung tâm Giáo dục: Tham chiếu từ {{project.daythemnhantri.name}}',
    topicCluster: 'edtech-webapp',
    ctaPreset: 'edtech',
    category: 'Lộ trình Triển khai Ngành',
    relatedOrders: [19, 38, 58],
    tokens: ['{{project.daythemnhantri.name}}', '{{var.starter_price}}'],
    blocks: [
      '[block:portfolio-showcase id="daythemnhantri"]',
      '[block:pricing-cards category="edtech"]',
      '[block:cta-form preset="edtech"]',
    ],
    coverScene: 'Bảng cấu phần chi phí minh bạch cho website trung tâm giáo dục và cổng học vụ CMS',
    fig1Scene: '3 giai đoạn nâng cấp linh hoạt phù hợp từ trung tâm 1 cơ sở đến hệ thống nhiều chi nhánh',
    fig2Scene: 'Quy trình bàn giao đơn giản giúp nhân viên học vụ tự đăng lịch học và tin tức mỗi tuần',
    archetype: 'pricing-matrix',
    keyTakeawayVi: 'Tham chiếu trực tiếp từ {{project.daythemnhantri.name}}, trung tâm có thể bắt đầu tinh gọn và mở rộng thêm quản lý lớp học theo đà tăng trưởng.',
    seoTags: ['ngân sách web trung tâm giáo dục', 'chi phí cổng học vụ', 'Dạy Thêm Nhân Trí'],
  },
  {
    order: 58,
    phase: 3,
    slug: 'xay-webapp-edtech-can-chuan-bi-gi',
    title: 'Xây Webapp EdTech & Lớp học trực tuyến cần chuẩn bị gì? Kinh nghiệm từ {{project.toankhaisang.name}}',
    topicCluster: 'edtech-webapp',
    ctaPreset: 'edtech',
    category: 'Lộ trình Triển khai Ngành',
    relatedOrders: [20, 39, 57],
    tokens: ['{{project.toankhaisang.name}}', '{{var.uptime_sla}}'],
    blocks: [
      '[block:portfolio-showcase id="toankhaisang"]',
      '[block:cta-form preset="edtech"]',
    ],
    coverScene: 'Checklist 5 bước chuẩn bị trước khi khởi tạo Webapp EdTech & Lớp học trực tuyến',
    fig1Scene: 'Cách chia nhỏ phạm vi bản V1 tinh gọn để đưa lớp học thật vào chạy sớm và thu hồi vốn nhanh',
    fig2Scene: 'Dự trù khả năng chịu tải tự động trên Cloudflare Edge khi lượng học viên tăng gấp 10 lần',
    archetype: 'roadmap-steps',
    keyTakeawayVi: 'Kinh nghiệm thực chiến từ {{project.toankhaisang.name}} cho thấy thành công đến từ kiến trúc sạch và ra mắt từng bước bám sát lớp học thật.',
    seoTags: ['xây dựng Webapp EdTech', 'chuẩn bị làm lớp học online', 'Toán Khai Sáng'],
  },
  {
    order: 59,
    phase: 3,
    slug: 'cau-hoi-thuong-gap-truoc-khi-lam-web-faq',
    title: 'Câu hỏi thường gặp (FAQ) trước khi làm Web: Demo 0đ có ràng buộc không? Sửa mấy lần?',
    topicCluster: 'edtech-webapp',
    ctaPreset: 'corporate',
    category: 'Giải đáp & Cam kết Minh bạch',
    relatedOrders: [40, 43, 60],
    tokens: ['{{var.demo_cost}}', '{{var.demo_time}}', '{{var.promo_current}}'],
    blocks: ['[block:cta-form preset="corporate"]'],
    coverScene: 'Bảng tổng hợp 10 câu hỏi thực tế nhất khách hàng quan tâm trước khi đặt làm website',
    fig1Scene: 'Minh họa Quy tắc 3 KHÔNG: Không cọc trước Demo, Không phí ẩn, Không khóa mã nguồn',
    fig2Scene: 'Chính sách chỉnh sửa minh bạch qua Pin-to-Comment giúp khách hoàn toàn yên tâm trước khi chốt',
    fig3Scene: 'Cam kết thời gian phản hồi kỹ thuật và bảo hành rõ ràng bằng văn bản',
    archetype: 'faq-checklist',
    keyTakeawayVi: '{{var.promo_current}} — không ràng buộc ký kết nếu bản Demo chưa làm bạn hài lòng.',
    seoTags: ['FAQ làm website', 'Demo 0đ có ràng buộc không', 'chính sách sửa bản demo'],
  },
  {
    order: 60,
    phase: 3,
    slug: 'huong-dan-gui-y-tuong-nhan-demo-0d',
    title: 'Hướng dẫn gửi Ý tưởng Web trong 2 phút để nhận Bản Demo 0đ chạy thật sau 24–48 giờ',
    topicCluster: 'edtech-webapp',
    ctaPreset: 'corporate',
    category: 'Bắt đầu Nhận Demo 0đ',
    relatedOrders: [41, 43, 59],
    tokens: ['{{var.demo_cost}}', '{{var.demo_time}}', '{{var.promo_current}}'],
    blocks: ['[block:roadmap-6-steps]', '[block:cta-form preset="corporate"]'],
    coverScene: 'Nút khởi động hành trình 3 bước → Bản Demo chạy thật 0đ sau 24–48 giờ',
    fig1Scene: 'Minh họa trực quan 3 bước điền Form tinh gọn (không yêu cầu nhập SĐT ở Bước 1–2)',
    fig2Scene: 'Cách dùng thanh AI AutoFill hoặc gửi 1 ảnh mẫu để hoàn tất toàn bộ mô tả trong 30 giây',
    fig3Scene: 'Ảnh màn hình Link theo dõi tiến độ 24–48 giờ khách nhận tức thì ngay sau khi bấm gửi',
    archetype: 'roadmap-steps',
    keyTakeawayVi: 'Chỉ cần 2 phút chia sẻ ý tưởng, bạn sẽ có ngay đường link bản Demo chạy thật với chi phí {{var.demo_cost}} trong {{var.demo_time}}.',
    seoTags: ['hướng dẫn gửi ý tưởng web', 'nhận Demo 0đ 24-48h', 'bắt đầu làm website'],
  },
] as const;

const ENTRY_BY_ORDER = new Map<number, CmsArticleMatrixEntry>(
  CMS_60_ARTICLE_MATRIX.map((entry) => [entry.order, entry])
);

/**
 * Generates the exact 210 Unique R2 Media Blueprints:
 * 60 Covers (1200×630) + 150 Inline Figures (1280×720) = 210 unique R2 keys (70 per Phase, 0% overlap).
 */
function build210MediaBlueprints(): Cms210MediaBlueprint[] {
  const list: Cms210MediaBlueprint[] = [];
  let idx = 1;

  for (const entry of CMS_60_ARTICLE_MATRIX) {
    const isFlagship = DAY_1_FLAGSHIP_ORDERS.has(entry.order);
    const pPrefix = `cms/p${entry.phase}/${entry.slug}`;

    const p1Cover = VERIFIED_MEDIA_BY_KEY.get(`${pPrefix}/cover.webp`);
    const p1Fig1 = VERIFIED_MEDIA_BY_KEY.get(`${pPrefix}/fig-01.webp`);
    const p1Fig2 = VERIFIED_MEDIA_BY_KEY.get(`${pPrefix}/fig-02.webp`);
    const p1Fig3 = VERIFIED_MEDIA_BY_KEY.get(`${pPrefix}/fig-03.webp`);
    const verifiedTitle = VERIFIED_POST_BY_SLUG.get(entry.slug)?.title || entry.title;

    // 1. Cover (1200x630)
    list.push({
      index: idx++,
      r2Key: `${pPrefix}/cover.webp`,
      postOrder: entry.order,
      postSlug: entry.slug,
      postTitle: verifiedTitle,
      phase: entry.phase,
      topicCluster: entry.topicCluster,
      role: 'cover',
      width: p1Cover?.width || 1200,
      height: p1Cover?.height || 630,
      sceneVi: p1Cover?.caption || entry.coverScene,
      altText:
        p1Cover?.alt_text ||
        `Ảnh bìa Bài ${String(entry.order).padStart(2, '0')}: ${entry.coverScene} — DemoWeb0đ`,
      caption:
        p1Cover?.caption ||
        `Minh họa chủ đề Bài ${String(entry.order).padStart(2, '0')}: ${entry.coverScene}`,
      archetype: entry.archetype,
      isDay1Flagship: isFlagship,
    });

    // 2. Inline Fig-01 (1280x720)
    list.push({
      index: idx++,
      r2Key: `${pPrefix}/fig-01.webp`,
      postOrder: entry.order,
      postSlug: entry.slug,
      postTitle: verifiedTitle,
      phase: entry.phase,
      topicCluster: entry.topicCluster,
      role: 'inline_1',
      width: p1Fig1?.width || 1280,
      height: p1Fig1?.height || 720,
      sceneVi: p1Fig1?.caption || entry.fig1Scene,
      altText: p1Fig1?.alt_text || `${entry.fig1Scene} — DemoWeb0đ`,
      caption: p1Fig1?.caption || `Hình 1: ${entry.fig1Scene}`,
      archetype: entry.archetype,
      isDay1Flagship: isFlagship,
    });

    // 3. Inline Fig-02 (1280x720)
    list.push({
      index: idx++,
      r2Key: `${pPrefix}/fig-02.webp`,
      postOrder: entry.order,
      postSlug: entry.slug,
      postTitle: verifiedTitle,
      phase: entry.phase,
      topicCluster: entry.topicCluster,
      role: 'inline_2',
      width: p1Fig2?.width || 1280,
      height: p1Fig2?.height || 720,
      sceneVi: p1Fig2?.caption || entry.fig2Scene,
      altText: p1Fig2?.alt_text || `${entry.fig2Scene} — DemoWeb0đ`,
      caption: p1Fig2?.caption || `Hình 2: ${entry.fig2Scene}`,
      archetype: entry.archetype,
      isDay1Flagship: isFlagship,
    });

    // 4. Optional Inline Fig-03 (ensures every fig-03 in matrix or verified phase manifests is indexed)
    if (entry.fig3Scene || p1Fig3) {
      const fig3Scene = p1Fig3?.caption || entry.fig3Scene || 'Minh họa kỹ thuật bổ sung';
      list.push({
        index: idx++,
        r2Key: `${pPrefix}/fig-03.webp`,
        postOrder: entry.order,
        postSlug: entry.slug,
        postTitle: verifiedTitle,
        phase: entry.phase,
        topicCluster: entry.topicCluster,
        role: 'inline_3',
        width: p1Fig3?.width || 1280,
        height: p1Fig3?.height || 720,
        sceneVi: fig3Scene,
        altText: p1Fig3?.alt_text || `${fig3Scene} — DemoWeb0đ`,
        caption: p1Fig3?.caption || `Hình 3: ${fig3Scene}`,
        archetype: entry.archetype,
        isDay1Flagship: isFlagship,
      });
    }
  }

  return list;
}

export const CMS_210_MEDIA_BLUEPRINTS: readonly Cms210MediaBlueprint[] = build210MediaBlueprints();

const BLUEPRINT_BY_KEY = new Map<string, Cms210MediaBlueprint>(
  CMS_210_MEDIA_BLUEPRINTS.map((bp) => [bp.r2Key, bp])
);

export function lookupCms210MediaBlueprint(r2Key: string): Cms210MediaBlueprint | null {
  if (!r2Key) return null;
  return BLUEPRINT_BY_KEY.get(r2Key.trim()) || null;
}

function phaseCoverTone(phase: 1 | 2 | 3): string {
  if (phase === 1) return 'from-[#0B192C] via-[#13294B] to-[#C8102E]';
  if (phase === 2) return 'from-[#102A43] via-[#1E3A8A] to-[#0284C7]';
  return 'from-[#0F172A] via-[#7F1D1D] to-[#C8102E]';
}

function buildArticleMarkdown(entry: CmsArticleMatrixEntry): string {
  const clusterMeta = CMS_TOPIC_CLUSTERS[entry.topicCluster];
  const pPrefix = `cms/p${entry.phase}/${entry.slug}`;
  const nonCtaBlocks = entry.blocks.filter((b) => !b.startsWith('[block:cta-form'));
  const ctaBlock =
    entry.blocks.find((b) => b.startsWith('[block:cta-form')) ||
    `[block:cta-form preset="${entry.ctaPreset}"]`;

  const phaseHeading =
    entry.phase === 1
      ? 'Bối cảnh thực tế & Vì sao doanh nghiệp dễ đánh mất khách hàng'
      : entry.phase === 2
        ? 'Giải pháp triển khai thực chiến & Bằng chứng chạy thật trên Edge'
        : 'Minh bạch chi phí, Lộ trình triển khai & Tiêu chí ra quyết định an toàn';

  const section2Heading =
    entry.phase === 1
      ? 'Phân tích kiến trúc kỹ thuật theo chuẩn Cloudflare Edge'
      : entry.phase === 2
        ? 'Cấu trúc vận hành thực tế & Trải nghiệm đa thiết bị'
        : 'Checklist triển khai chi tiết & Cam kết bảo vệ quyền lợi khách hàng';

  const section3Heading =
    entry.phase === 1
      ? 'Tiêu chuẩn áp dụng ngay cho website của bạn'
      : entry.phase === 2
        ? 'Kết quả đo lường thực tế & Khả năng mở rộng theo vòng lặp Kaizen'
        : 'Bước tiếp theo để kiểm chứng trực tiếp trước khi đầu tư';

  const safeAlt1 = entry.fig1Scene.replace(/"/g, "'");
  const safeAlt2 = entry.fig2Scene.replace(/"/g, "'");
  const safeAlt3 = entry.fig3Scene ? entry.fig3Scene.replace(/"/g, "'") : '';

  const lines: string[] = [
    `> **Tóm tắt nhanh (${clusterMeta.labelVi}):** ${entry.keyTakeawayVi}`,
    '',
    `## 1. ${phaseHeading}`,
    '',
    `Trong cụm chuyên đề **${clusterMeta.labelVi}** (Bài ${String(entry.order).padStart(2, '0')}/60 thuộc Giai đoạn ${entry.phase}), bài toán lớn nhất mà chủ doanh nghiệp và chủ cửa hàng gặp phải không nằm ở việc "có một đường link website", mà nằm ở tốc độ chuyển đổi thật khi khách hàng bấm vào từ điện thoại 4G hoặc tìm kiếm trên Google.`,
    '',
    `- **Thực trạng phổ biến:** Phần lớn website dựng theo lối cũ vẫn tải ở mức **{{var.lcp_old}}**, cấu trúc dữ liệu rời rạc và khiến chủ doanh nghiệp phải đặt cọc trước khi nhìn thấy sản phẩm chạy thật.`,
    `- **Chuẩn vận hành mới tại {{var.brand_name}}:** Toàn bộ hệ thống được thiết kế theo kỷ luật Clean Architecture trên hạ tầng Cloudflare Edge, hướng tới mốc **{{var.lcp_new}}**, độ ổn định **{{var.uptime_sla}}** và tối ưu **{{var.mobile_score}}**.`,
    `- **Cơ chế giảm thiểu rủi ro về 0:** Bạn luôn được xem trước bản Demo chạy thật với chi phí **{{var.demo_cost}}** trong **{{var.demo_time}}** trước khi đưa ra quyết định triển khai chính thức.`,
    '',
    `[img:r2 key="${pPrefix}/fig-01.webp" alt="${safeAlt1}" caption="Hình 1: ${safeAlt1}"]`,
    '',
  ];

  // Insert primary interactive block (e.g., before-after, iceberg-3-7, portfolio-showcase, pricing-cards, roadmap-6-steps)
  if (nonCtaBlocks.length > 0) {
    lines.push(nonCtaBlocks[0], '');
  }

  lines.push(
    `## 2. ${section2Heading}`,
    '',
    `Điểm khác biệt cốt lõi khi triển khai đúng ngay từ kiến trúc nền tảng là mọi thông số quan trọng (từ bảng giá, danh mục dự án thực tế **{{project.count}}** cho tới lịch xuất bản nội dung) đều được quản trị tập trung tại một nguồn chân lý duy nhất (Single Source of Truth trên Cloudflare D1 & KV).`,
    '',
    `### Những điểm kiểm soát kỹ thuật bắt buộc`,
    `- **Tách bạch phần nổi và phần chìm:** Giao diện trực quan, dễ dùng cho khách hàng nhưng phần lõi phía sau được bảo vệ bằng xác thực Edge, truy vấn SQL tham số hóa và bộ nhớ đệm thông minh.`,
    `- **Ảnh và tài nguyên siêu nhẹ trên R2:** Toàn bộ hình ảnh minh họa được chuẩn hóa định dạng WebP, đóng dấu thương hiệu tự động và lưu phân tán trên Cloudflare R2 giúp tải nhanh trên mọi thiết bị.`,
    `- **Sẵn sàng cho Google tìm thấy ngay từ byte đầu tiên:** Thẻ Meta, Canonical, OpenGraph và cấu trúc dữ liệu JSON-LD được bơm trực tiếp ở tầng biên Edge thay vì đợi trình duyệt tải xong script.`,
    '',
    `[img:r2 key="${pPrefix}/fig-02.webp" alt="${safeAlt2}" caption="Hình 2: ${safeAlt2}"]`,
    '',
  );

  // Insert any additional interactive blocks (e.g., live-preview or second pricing block on Case Studies)
  for (let i = 1; i < nonCtaBlocks.length; i += 1) {
    lines.push(nonCtaBlocks[i], '');
  }

  lines.push(
    `## 3. ${section3Heading}`,
    '',
    `Thay vì phải tưởng tượng qua bản vẽ tĩnh hoặc hợp đồng mù mờ, lộ trình **{{var.process_stages}}** cho phép bạn kiểm chứng từng chi tiết trên chính điện thoại của mình và góp ý trực tiếp ngay trên bản chạy thật.`,
    '',
    `- **Minh bạch ngân sách ngay từ đầu:** Khung đầu tư tham chiếu rõ ràng ({{var.starter_price}}), bàn giao đầy đủ quyền sở hữu tên miền, mã nguồn và dữ liệu.`,
    `- **Dễ dàng mở rộng theo tăng trưởng:** Khi doanh nghiệp mở thêm sản phẩm, đặt lịch hoặc bán hàng đa kênh, hệ thống chỉ cần gắn thêm module mà không phải đập đi làm lại.`,
    `- **Ưu đãi hiện hành:** {{var.promo_current}}.`,
    '',
  );

  if (entry.fig3Scene) {
    lines.push(
      `[img:r2 key="${pPrefix}/fig-03.webp" alt="${safeAlt3}" caption="Hình 3: ${safeAlt3}"]`,
      '',
    );
  }

  lines.push(ctaBlock);
  return lines.join('\n');
}

function buildArticleFaq(entry: CmsArticleMatrixEntry): CoreCmsFaqItem[] {
  const clusterMeta = CMS_TOPIC_CLUSTERS[entry.topicCluster];
  return [
    {
      q: `Áp dụng giải pháp trong bài "${entry.title.replace(/\{\{[^}]+\}\}/g, '').trim()}" mất bao lâu để có bản xem thử?`,
      a: `Bạn sẽ nhận được đường link bản Demo chạy thật tương tác trên điện thoại và máy tính với chi phí {{var.demo_cost}} trong vòng {{var.demo_time}} ngay sau khi gửi ý tưởng.`,
    },
    {
      q: `Giải pháp thuộc nhóm ${clusterMeta.labelVi} có đảm bảo tốc độ và dễ tự quản trị sau bàn giao không?`,
      a: `Có. Toàn bộ hệ thống vận hành trên Cloudflare Edge hướng tới tốc độ {{var.lcp_new}}, ổn định {{var.uptime_sla}}, kèm trang Quản trị trực quan để bạn tự sửa chữ, giá bán và bài viết mà không cần biết lập trình.`,
    },
    {
      q: `Nếu xem bản Demo 0đ chưa ưng ý thì tôi có bị ràng buộc chi phí hay đặt cọc không?`,
      a: `Hoàn toàn không. {{var.promo_current}} — bạn có thể ghim góp ý chỉnh sửa trực tiếp trên Demo và chỉ quyết định triển khai khi thực sự hài lòng.`,
    },
  ];
}

/**
 * Builds the Drip Publishing 25-day interleaved queue for the 48 non-flagship posts:
 * Day 1: 12 Flagship Posts (status = 'published')
 * Days 2..25 (24 days × 2 posts/day = 48 posts, status = 'scheduled' at 01:00 UTC = 08:00 VN):
 * Interleaved cleanly across Phase 1 → Phase 2 → Phase 3.
 */
function buildDripDayMap(): Map<number, number> {
  const dayMap = new Map<number, number>();
  for (const order of DAY_1_FLAGSHIP_ORDERS) {
    dayMap.set(order, 1);
  }

  const p1Queue = CMS_60_ARTICLE_MATRIX.filter(
    (e) => e.phase === 1 && !DAY_1_FLAGSHIP_ORDERS.has(e.order)
  ).map((e) => e.order);
  const p2Queue = CMS_60_ARTICLE_MATRIX.filter(
    (e) => e.phase === 2 && !DAY_1_FLAGSHIP_ORDERS.has(e.order)
  ).map((e) => e.order);
  const p3Queue = CMS_60_ARTICLE_MATRIX.filter(
    (e) => e.phase === 3 && !DAY_1_FLAGSHIP_ORDERS.has(e.order)
  ).map((e) => e.order);

  const interleaved: number[] = [];
  const maxLen = Math.max(p1Queue.length, p2Queue.length, p3Queue.length);
  for (let i = 0; i < maxLen; i += 1) {
    if (i < p1Queue.length) interleaved.push(p1Queue[i]);
    if (i < p2Queue.length) interleaved.push(p2Queue[i]);
    if (i < p3Queue.length) interleaved.push(p3Queue[i]);
  }

  interleaved.forEach((order, idx) => {
    const dayOffset = 2 + Math.floor(idx / 2); // Days 2..25 (2 posts per day)
    dayMap.set(order, dayOffset);
  });

  return dayMap;
}

const DRIP_DAY_BY_ORDER = buildDripDayMap();

export function getDripDayForOrder(order: number): number {
  return DRIP_DAY_BY_ORDER.get(order) || 1;
}

/**
 * Generates all 60 complete CoreCmsPost records ready for Cloudflare D1 upsert.
 */
export function buildAll60CmsArticles(
  options?: {
    baseDateIso?: string;
    mode?: 'drip_25_days' | 'publish_all_now';
  }
): CoreCmsPost[] {
  const mode = options?.mode || 'drip_25_days';
  const baseDate = options?.baseDateIso ? new Date(options.baseDateIso) : new Date();
  const baseUtcMidnight = Date.UTC(
    baseDate.getUTCFullYear(),
    baseDate.getUTCMonth(),
    baseDate.getUTCDate(),
    1, // 01:00 UTC = 08:00 AM Vietnam (matches Cron "0 1 * * *")
    0,
    0,
    0
  );
  const nowIso = baseDate.toISOString();

  return CMS_60_ARTICLE_MATRIX.map((entry) => {
    const p1 = VERIFIED_POST_BY_SLUG.get(entry.slug);
    const prevEntry = ENTRY_BY_ORDER.get(entry.order - 1);
    const nextEntry = ENTRY_BY_ORDER.get(entry.order + 1);
    const defaultRelatedSlugs = entry.relatedOrders
      .map((o) => ENTRY_BY_ORDER.get(o)?.slug)
      .filter((s): s is string => Boolean(s));

    const p1Related = Array.isArray(p1?.related_slugs_json)
      ? p1.related_slugs_json.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const relatedSlugs = p1Related.length > 0 ? p1Related : defaultRelatedSlugs;

    const p1Faq: CoreCmsFaqItem[] = Array.isArray(p1?.faq_json)
      ? p1.faq_json
          .map((f) => ({
            q: String(f.q ?? f.question ?? '').trim(),
            a: String(f.a ?? f.answer ?? '').trim(),
          }))
          .filter((f) => f.q && f.a)
      : [];

    const dripDay = getDripDayForOrder(entry.order);
    const isPublishedNow =
      mode === 'publish_all_now' ||
      (p1 ? p1.status === 'published' : dripDay === 1);
    const scheduledIso = isPublishedNow
      ? null
      : p1?.scheduled_at
        ? p1.scheduled_at
        : new Date(baseUtcMidnight + (dripDay - 1) * 24 * 60 * 60 * 1000).toISOString();

    const pPrefix = `cms/p${entry.phase}/${entry.slug}`;
    const coverMediaKey = p1?.cover_media_key || `${pPrefix}/cover.webp`;
    const content = p1?.content_md || buildArticleMarkdown(entry);
    const faqItems = p1Faq.length > 0 ? p1Faq : buildArticleFaq(entry);
    const readMins = p1?.reading_minutes || (entry.fig3Scene ? 7 : 5);
    const p1Tokens = Array.isArray(p1?.tokens_used_json)
      ? p1.tokens_used_json.map((t) => String(t).replace(/\]+$/, '').trim()).filter(Boolean)
      : [];

    return {
      id: p1?.id || `cms-60-${String(entry.order).padStart(2, '0')}`,
      slug: entry.slug,
      title: p1?.title || entry.title,
      excerpt: p1?.excerpt || entry.keyTakeawayVi,
      content,
      category: p1?.category || entry.category,
      coverTone: phaseCoverTone(entry.phase),
      readMinutes: readMins,
      readingMinutes: readMins,
      status: isPublishedNow ? 'published' : 'scheduled',
      seoTags: entry.seoTags,
      authorName: 'Duy Võ Studio',
      createdAt: nowIso,
      updatedAt: nowIso,
      isSample: false,
      phase: entry.phase,
      seriesOrder: entry.order,
      topicCluster: entry.topicCluster,
      prevSlug: p1?.prev_slug !== undefined ? String(p1.prev_slug || '') : prevEntry?.slug || '',
      nextSlug: p1?.next_slug !== undefined ? String(p1.next_slug || '') : nextEntry?.slug || '',
      relatedSlugs,
      ctaPreset: p1?.cta_preset || entry.ctaPreset,
      coverMediaKey,
      faqItems,
      tokensUsed: p1Tokens.length > 0 ? p1Tokens : [...entry.tokens, ...entry.blocks],
      scheduledAt: scheduledIso,
      publishedAt: isPublishedNow ? p1?.published_at || nowIso : null,
      lang: p1?.lang === 'en' ? 'en' : 'vi',
    };
  });
}
