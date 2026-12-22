import type { DomainAdvancedFeature } from '../types/ideaForm';

export type BlueprintFeatureTier = 'popular' | 'advanced';
export type BlueprintFeatureGroup =
  | 'conversion'
  | 'operations'
  | 'retention'
  | 'cloudflare_infra';
export type CloudflareBindingTag = 'D1' | 'KV' | 'R2' | 'CRON' | 'TURNSTILE';

export type AuditPillarTarget = 'speed' | 'mobile' | 'images' | 'seo_ai' | 'security';

export interface BlueprintFeatureSpec extends DomainAdvancedFeature {
  tier: BlueprintFeatureTier;
  group: BlueprintFeatureGroup;
  titleEn: string;
  shortDescVi: string;
  shortDescEn: string;
  detailExplainVi: string;
  detailExplainEn: string;
  userFlowExampleVi: string;
  userFlowExampleEn: string;
  cleanArchModule: string;
  d1TablesSql?: string;
  apiEndpoints?: string[];
  cfBindings?: CloudflareBindingTag[];
  recommendedIndustries?: string[];
  businessOutcomeVi?: string;
  estPriceDeltaVnd?: number;
  estDaysDelta?: number;
  targetAuditPillars?: AuditPillarTarget[];
}

export const FEATURE_GROUP_META: Record<
  BlueprintFeatureGroup,
  { labelVi: string; labelEn: string; hintVi: string }
> = {
  conversion: {
    labelVi: 'Tăng chốt đơn',
    labelEn: 'Conversion',
    hintVi: 'Biến khách xem web thành đơn hàng hoặc lịch hẹn tức thì',
  },
  operations: {
    labelVi: 'Vận hành thông minh',
    labelEn: 'Operations',
    hintVi: 'Giảm công trả lời tay, tự động hóa quy trình nội bộ',
  },
  retention: {
    labelVi: 'Giữ chân & quay lại',
    labelEn: 'Retention',
    hintVi: 'Chăm sóc khách cũ tự động để tăng tỷ lệ mua lặp lại',
  },
  cloudflare_infra: {
    labelVi: 'Hạ tầng Cloudflare',
    labelEn: 'Cloudflare Edge',
    hintVi: 'Tốc độ tải dưới 1 giây, bảo mật đa lớp và lưu trữ tối ưu chi phí',
  },
};

export const CF_BINDING_LABELS: Record<CloudflareBindingTag, string> = {
  D1: 'D1 Database',
  KV: 'KV Cache',
  R2: 'R2 Storage',
  CRON: 'Workers Cron',
  TURNSTILE: 'Turnstile Shield',
};

export const POPULAR_CORE_FEATURES: readonly BlueprintFeatureSpec[] = [
  {
    id: 'core-responsive-mobile',
    title: 'Giao diện Mobile-First & Đa thiết bị chuẩn 60fps',
    titleEn: '60fps Mobile-First Responsive Layout',
    category: 'UI/UX Tiêu chuẩn',
    tier: 'popular',
    group: 'conversion',
    priority: 'essential',
    selected: true,
    shortDescVi: 'Hiển thị sắc nét từ điện thoại 320px đến máy tính bảng & màn hình lớn.',
    shortDescEn: 'Fluid typography and zero-overflow layouts from 320px phones to wide desktops.',
    businessImpact:
      'Hơn 82% khách Việt truy cập từ Zalo/Facebook bằng điện thoại — nút bấm chuẩn ngón cái 44px giúp giảm tỷ lệ thoát trang tức thì.',
    implementationHint: 'Fluid clamp typography, safe-area bottom dock, aspect-ratio image frames (CLS = 0).',
    detailExplainVi:
      'Mọi phần tử đều dùng typography co giãn tự động (clamp), ảnh khóa tỷ lệ chống nhảy khung (CLS = 0) và thanh hành động vùng ngón cái giúp khách thao tác bằng một tay mượt mà.',
    detailExplainEn:
      'Uses fluid clamp typography, zero-shift aspect-ratio media containers, and thumb-zone mobile controls for effortless one-handed browsing.',
    userFlowExampleVi:
      'Khách mở link từ Zalo trên iPhone → Trang hiển thị ngay trong 0.8s → Bấm 1 chạm ở thanh đáy để gọi hoặc đặt lịch.',
    userFlowExampleEn:
      'Visitor opens link on phone → Loads under 1s → Taps thumb-zone bottom bar to book or message.',
    cleanArchModule: 'shared/ui',
    cfBindings: ['KV'],
    businessOutcomeVi: 'Giữ chân 82% khách lướt bằng điện thoại, tải mượt < 1 giây không giật khung',
    estPriceDeltaVnd: 0,
    estDaysDelta: 0,
    targetAuditPillars: ['mobile', 'speed'],
  },
  {
    id: 'core-seo-first-byte',
    title: 'SEO First-Byte (Edge HTMLRewriter, Sitemap XML, Schema JSON-LD, /llms.txt)',
    titleEn: 'First-Byte Edge SEO & AI Search Readiness',
    category: 'SEO & Tăng trưởng',
    tier: 'popular',
    group: 'cloudflare_infra',
    priority: 'essential',
    selected: true,
    shortDescVi: 'Chuẩn hóa thẻ Meta, Schema doanh nghiệp & tệp /llms.txt ngay tại Edge.',
    shortDescEn: 'Injects OpenGraph, JSON-LD LocalBusiness schema, dynamic sitemap, and /llms.txt at the Edge.',
    businessImpact:
      'Google và các công cụ tìm kiếm AI (ChatGPT, Perplexity, Gemini) đọc được đầy đủ dịch vụ & bảng giá ngay từ byte HTML đầu tiên.',
    implementationHint: 'Cloudflare HTMLRewriter + dynamic /sitemap.xml + JSON-LD LocalBusiness/FAQPage + /llms.txt.',
    detailExplainVi:
      'Thay vì chờ trình duyệt chạy JavaScript mới thấy tiêu đề, Cloudflare Workers tiêm trực tiếp thẻ SEO, ảnh chia sẻ Zalo/Facebook và dữ liệu cấu trúc JSON-LD trước khi trả HTML.',
    detailExplainEn:
      'Cloudflare Workers injects canonical meta tags, social preview cards, and JSON-LD before HTML reaches the browser.',
    userFlowExampleVi:
      'Chủ shop dán link web vào nhóm Zalo → Hiện ảnh bìa + tiêu đề chuẩn đẹp ngay lập tức; Google tự động index mọi trang dịch vụ.',
    userFlowExampleEn:
      'Share URL in messaging apps → Rich preview renders instantly; search engines crawl full metadata.',
    cleanArchModule: 'modules/seo-edge',
    apiEndpoints: ['GET /sitemap.xml', 'GET /robots.txt', 'GET /llms.txt'],
    cfBindings: ['KV'],
    businessOutcomeVi: 'Lên top Google & được ChatGPT/Gemini gợi ý thương hiệu ngay từ tháng đầu',
    estPriceDeltaVnd: 0,
    estDaysDelta: 0,
    targetAuditPillars: ['seo_ai', 'speed'],
  },
  {
    id: 'core-cloudflare-security',
    title: 'Bảo mật Cloudflare Đa lớp (HTTPS, Turnstile & Chống Spam)',
    titleEn: 'Multi-Layer Cloudflare Security & Anti-Spam',
    category: 'Bảo mật & Hạ tầng',
    tier: 'popular',
    group: 'cloudflare_infra',
    priority: 'essential',
    selected: true,
    shortDescVi: 'Khóa HTTPS tự động, chống bot spam form bằng Turnstile & giới hạn tốc độ IP.',
    shortDescEn: 'Zero-config SSL, Turnstile bot protection, and Edge IP rate limiting on every form.',
    businessImpact:
      'Ngăn chặn 99% tin nhắn rác, bot cào dữ liệu giá và bảo vệ uy tín tên miền doanh nghiệp 24/7 không cần thuê bảo trì.',
    implementationHint: 'Cloudflare Turnstile verification, Edge rate-limit buckets in KV, strict CSP & security headers.',
    detailExplainVi:
      'Mọi yêu cầu gửi form đều đi qua kiểm tra Turnstile không gây phiền khách thật, kết hợp giới hạn tần suất theo IP trên Cloudflare KV và mã hóa dữ liệu nhạy cảm.',
    detailExplainEn:
      'Combines frictionless Cloudflare Turnstile verification with KV-backed rate limits and strict HTTP security headers.',
    userFlowExampleVi:
      'Bot tự động spam 500 request/phút → Lớp Edge chặn gọn ngay tại biên mạng mà không làm chậm khách thật.',
    userFlowExampleEn:
      'Automated bots flood forms → Edge guard drops abusive traffic before touching your database.',
    cleanArchModule: 'shared/edge',
    apiEndpoints: ['POST /api/security/verify-turnstile'],
    cfBindings: ['TURNSTILE', 'KV'],
    businessOutcomeVi: 'Chặn 99% spam form & bảo vệ tên miền an toàn 24/7, 0đ phí bảo trì',
    estPriceDeltaVnd: 0,
    estDaysDelta: 0,
    targetAuditPillars: ['security'],
  },
  {
    id: 'core-zalo-hotline-maps',
    title: 'Kết nối Zalo / Hotline / Google Maps 1 chạm',
    titleEn: 'One-Tap Zalo, Hotline & Google Maps Routing',
    category: 'Chuyển đổi nhanh',
    tier: 'popular',
    group: 'conversion',
    priority: 'essential',
    selected: true,
    shortDescVi: 'Nút liên hệ thông minh dẫn thẳng về Zalo OA, cuộc gọi và chỉ đường bản đồ.',
    shortDescEn: 'Instant deep links to Zalo, phone dialer, and store directions with click tracking.',
    businessImpact:
      'Rút ngắn tối đa quãng đường từ lúc khách thích dịch vụ đến lúc nhắn tin chốt đơn — đặc biệt hiệu quả với khách di động.',
    implementationHint: 'Deep-link contact rail + lead capture fallback form persisted to D1.',
    detailExplainVi:
      'Tích hợp nút gọi trực tiếp, mở chat Zalo kèm mẫu tin nhắn gợi ý tên dịch vụ khách đang xem, cùng chỉ đường Google Maps chính xác tới chi nhánh.',
    detailExplainEn:
      'Pre-fills inquiry context into messaging links and connects visitors directly to your branch map or hotline.',
    userFlowExampleVi:
      'Khách xem bảng giá gói dịch vụ → Bấm nút Zalo → Mở ngay hội thoại có sẵn nội dung gói đang quan tâm.',
    userFlowExampleEn:
      'Visitor clicks Zalo CTA on a service card → Opens chat with context ready to confirm.',
    cleanArchModule: 'modules/contact-lead',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS contact_leads (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  channel TEXT DEFAULT 'zalo',
  message TEXT,
  source_page TEXT,
  status TEXT DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_contact_leads_status ON contact_leads(status, created_at);`,
    apiEndpoints: ['POST /api/leads/contact', 'GET /api/admin/leads'],
    cfBindings: ['D1', 'TURNSTILE'],
    businessOutcomeVi: 'Khách bấm 1 chạm mở ngay Zalo có sẵn tên dịch vụ, chốt nhanh gấp 2 lần',
    estPriceDeltaVnd: 0,
    estDaysDelta: 0,
    targetAuditPillars: ['mobile'],
  },
  {
    id: 'core-cms-d1',
    title: 'Trang Quản trị CMS cơ bản trên Cloudflare D1',
    titleEn: 'Lightweight D1 Admin CMS',
    category: 'Quản trị nội dung',
    tier: 'popular',
    group: 'operations',
    priority: 'essential',
    selected: true,
    shortDescVi: 'Tự sửa giá dịch vụ, bài viết, hình ảnh & xem danh sách khách để lại SĐT.',
    shortDescEn: 'Edit service prices, announcements, and view incoming leads in a clean dashboard.',
    businessImpact:
      'Chủ doanh nghiệp hoàn toàn chủ động cập nhật chương trình khuyến mãi trong 30 giây mà không phụ thuộc kỹ thuật viên.',
    implementationHint: 'Authenticated admin API over Cloudflare D1 with KV cache invalidation.',
    detailExplainVi:
      'Bảng quản trị tiếng Việt trực quan lưu dữ liệu vào Cloudflare D1 (SQLite phân tán), tự làm mới bộ nhớ đệm KV mỗi khi bạn bấm Lưu để web cập nhật tức thì.',
    detailExplainEn:
      'Clean admin console backed by Cloudflare D1 with automatic KV cache revalidation on save.',
    userFlowExampleVi:
      'Chủ tiệm đăng nhập Admin trên điện thoại → Cập nhật giá ưu đãi cuối tuần → Khách ngoài web thấy giá mới ngay lập tức.',
    userFlowExampleEn:
      'Owner updates weekend promo price in Admin → Live storefront reflects the change immediately.',
    cleanArchModule: 'modules/cms-core',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS cms_items (
  id TEXT PRIMARY KEY,
  section TEXT NOT NULL,
  title TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  is_published INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_cms_items_section ON cms_items(section, is_published);`,
    apiEndpoints: ['GET /api/cms/public', 'PUT /api/admin/cms/:id'],
    cfBindings: ['D1', 'KV'],
    businessOutcomeVi: 'Chủ shop tự đổi giá, ảnh & bài viết trong 30 giây, không phụ thuộc kỹ thuật',
    estPriceDeltaVnd: 0,
    estDaysDelta: 0,
    targetAuditPillars: ['seo_ai'],
  },
] as const;

export const ADVANCED_FEATURE_CATALOG: readonly BlueprintFeatureSpec[] = [
  {
    id: 'adv-booking-realtime',
    title: 'Đặt lịch chọn KTV / Bác sĩ theo khung giờ thực',
    titleEn: 'Real-Time Staff & Slot Booking Engine',
    category: 'Đặt lịch & Lịch hẹn',
    tier: 'advanced',
    group: 'conversion',
    priority: 'essential',
    selected: false,
    shortDescVi: 'Khách tự chọn dịch vụ, chuyên viên, ngày giờ trống và nhận mã xác nhận ngay.',
    shortDescEn: 'Clients pick service, specialist, and live available time slots with double-booking locks.',
    businessImpact:
      'Tăng 35–50% lượng lịch đặt ngoài giờ hành chính và loại bỏ hoàn toàn tình trạng trùng lịch khi có 2 khách cùng đặt.',
    implementationHint: 'D1 bookings table + KV atomic slot lock (TTL 15m) + slot availability API.',
    detailExplainVi:
      'Hệ thống kiểm tra lịch trống thực tế từ Cloudflare D1 và khóa tạm khung giờ bằng KV khi khách đang thao tác, đảm bảo không bao giờ trùng lịch KTV hay phòng khám.',
    detailExplainEn:
      'Checks live availability from D1 and uses short-lived KV slot locks to prevent double bookings during peak hours.',
    userFlowExampleVi:
      'Khách chọn "Bác sĩ Minh · Thứ 7 lúc 10:00" → KV khóa slot → D1 lưu lịch hẹn → Gửi thông báo tức thì về Zalo/Telegram lễ tân.',
    userFlowExampleEn:
      'Client selects specialist & 10:00 slot → KV reserves slot → D1 saves booking → Staff receives instant alert.',
    cleanArchModule: 'modules/booking',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  booking_code TEXT NOT NULL UNIQUE,
  service_id TEXT NOT NULL,
  service_name TEXT NOT NULL,
  staff_id TEXT,
  staff_name TEXT,
  slot_date TEXT NOT NULL,
  slot_time TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_bookings_slot ON bookings(slot_date, slot_time, staff_id);`,
    apiEndpoints: [
      'GET /api/booking/slots',
      'POST /api/booking/create',
      'PATCH /api/admin/booking/:id/status',
    ],
    cfBindings: ['D1', 'KV', 'TURNSTILE'],
    businessOutcomeVi: 'Tăng 35–50% lịch hẹn ngoài giờ hành chính, tuyệt đối không trùng giờ KTV/Bác sĩ',
    estPriceDeltaVnd: 2_000_000,
    estDaysDelta: 2,
    targetAuditPillars: ['mobile', 'speed'],
    recommendedIndustries: [
      'nail-spa',
      'medical-clinic',
      'nha-khoa',
      'gym-yoga',
      'garage-oto',
      'salon-toc-barber',
      'thu-y-petshop',
      'dien-lanh-sua-chua',
      'studio-chup-anh',
      'tiec-cuoi-su-kien',
    ],
  },
  {
    id: 'adv-vietqr-checkout',
    title: 'Giỏ hàng & Thanh toán VietQR Động đối soát mã đơn',
    titleEn: 'Shopping Cart & Dynamic VietQR Checkout',
    category: 'Bán hàng & Thanh toán',
    tier: 'advanced',
    group: 'conversion',
    priority: 'essential',
    selected: false,
    shortDescVi: 'Tự tính tổng tiền, phí ship và sinh mã VietQR điền sẵn số tiền + nội dung đơn.',
    shortDescEn: 'Cart totals, free-shipping threshold, and auto-filled VietQR transfer codes per order.',
    businessImpact:
      'Khách chuyển khoản trong 5 giây không cần gõ tay số tiền/mã đơn, giảm 60% đơn bỏ giỏ và đối soát kế toán siêu nhanh.',
    implementationHint: 'D1 orders + order_items tables, deterministic order code, dynamic VietQR payload.',
    detailExplainVi:
      'Mỗi đơn hàng tạo một mã duy nhất (VD: DH2026-8412) và hiển thị mã VietQR động đúng số tiền cần thanh toán để khách quét bằng mọi app ngân hàng Việt Nam.',
    detailExplainEn:
      'Generates a unique order reference and embeds exact amount + memo into a scannable VietQR payment screen.',
    userFlowExampleVi:
      'Khách thêm 3 sản phẩm vào giỏ → Nhập địa chỉ → Hệ thống tạo đơn trên D1 + hiện mã VietQR → Khách quét xong chủ shop nhận báo đơn.',
    userFlowExampleEn:
      'Shopper adds items → Submits checkout → D1 stores order & renders dynamic VietQR → Owner confirms payment.',
    cleanArchModule: 'modules/orders-vietqr',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address TEXT,
  items_json TEXT NOT NULL,
  subtotal_vnd INTEGER NOT NULL,
  shipping_fee_vnd INTEGER NOT NULL DEFAULT 0,
  total_vnd INTEGER NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'vietqr',
  payment_status TEXT NOT NULL DEFAULT 'unpaid',
  order_status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status, created_at);`,
    apiEndpoints: [
      'POST /api/orders/create',
      'GET /api/orders/:orderCode',
      'PATCH /api/admin/orders/:id/payment',
    ],
    cfBindings: ['D1', 'KV'],
    businessOutcomeVi: 'Giảm 60% đơn bỏ giỏ nhờ quét VietQR 5 giây, tự điền đúng số tiền & mã đơn',
    estPriceDeltaVnd: 2_500_000,
    estDaysDelta: 2,
    targetAuditPillars: ['mobile', 'security'],
    recommendedIndustries: [
      'organic-store',
      'nong-san-thuc-duong',
      'thoi-trang-localbrand',
      'my-pham-skincare',
      'nha-thuoc-tpcn',
      'hoa-tuoi-qua-tang',
      'tiem-banh-kem',
      'vat-lieu-xay-dung',
      'cafe-fnb',
    ],
  },
  {
    id: 'adv-quote-estimator',
    title: 'Tính Dự toán / Báo giá Tự động nhiều bước',
    titleEn: 'Interactive Multi-Step Quote Estimator',
    category: 'Báo giá thông minh',
    tier: 'advanced',
    group: 'conversion',
    priority: 'recommended',
    selected: false,
    shortDescVi: 'Khách chọn diện tích, gói vật tư hoặc hạng mục để xem ngay khung chi phí dự kiến.',
    shortDescEn: 'Interactive calculator producing instant cost ranges and saving qualified specs to CRM.',
    businessImpact:
      'Lọc sẵn khách có ngân sách phù hợp và thu thập đầy đủ yêu cầu kỹ thuật trước khi sale gọi lại tư vấn.',
    implementationHint: 'Pure domain pricing calculator + D1 quote_estimates persistence + printable PDF summary.',
    detailExplainVi:
      'Công cụ tương tác giúp khách kéo chọn quy mô/hạng mục, nhận ngay khoảng giá minh bạch theo công thức của doanh nghiệp và gửi thẳng bảng dự toán về hệ thống quản lý.',
    detailExplainEn:
      'Lets prospects configure scope parameters, view transparent price brackets immediately, and submit structured briefs.',
    userFlowExampleVi:
      'Khách chọn "Căn hộ 75m² · Gói Hiện đại" → Web hiện dự toán 185–210 triệu → Khách bấm nhận bảng chi tiết → Lưu lead chuẩn vào D1.',
    userFlowExampleEn:
      'Prospect enters 75m² + Modern finish → Sees instant estimate range → Requests breakdown → Stored in D1 CRM.',
    cleanArchModule: 'modules/quote-estimator',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS quote_estimates (
  id TEXT PRIMARY KEY,
  quote_code TEXT NOT NULL UNIQUE,
  customer_name TEXT,
  customer_phone TEXT NOT NULL,
  inputs_json TEXT NOT NULL,
  estimated_min_vnd INTEGER NOT NULL,
  estimated_max_vnd INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_quote_estimates_created ON quote_estimates(created_at);`,
    apiEndpoints: ['POST /api/quotes/calculate', 'POST /api/quotes/submit', 'GET /api/admin/quotes'],
    cfBindings: ['D1'],
    businessOutcomeVi: 'Lọc sẵn khách đúng ngân sách & nhận bảng thông số chi tiết trước khi sale gọi',
    estPriceDeltaVnd: 1_800_000,
    estDaysDelta: 2,
    targetAuditPillars: ['mobile', 'seo_ai'],
    recommendedIndustries: [
      'noi-that-xay-dung',
      'vat-lieu-xay-dung',
      'in-an-bao-bi',
      'van-tai-logistics',
      'ke-toan-luat',
      'bat-dong-san',
      'tiec-cuoi-su-kien',
      'cong-ty-phan-mem-saas',
    ],
  },
  {
    id: 'adv-qr-table-order',
    title: 'Menu QR Gọi món tại bàn / Check-in không cần tải app',
    titleEn: 'QR Table Ordering & Instant Check-In',
    category: 'F&B & Dịch vụ tại chỗ',
    tier: 'advanced',
    group: 'operations',
    priority: 'recommended',
    selected: false,
    shortDescVi: 'Quét mã QR tại bàn xem ảnh món, chọn topping và đẩy thẳng order xuống quầy.',
    shortDescEn: 'Scan table QR to browse visual menu, customize items, and push orders straight to kitchen/bar.',
    businessImpact:
      'Giảm 40% nhân sự chạy bàn giờ cao điểm, tăng 20% giá trị hóa đơn nhờ gợi ý combo trực quan ngay trên điện thoại khách.',
    implementationHint: 'Table token routing (?table=B04) + D1 table order queue + KV live menu cache.',
    detailExplainVi:
      'Mỗi bàn có 1 mã QR gắn sẵn số bàn. Khách gọi thêm món, gọi nhân viên hoặc yêu cầu thanh toán trực tiếp trên trình duyệt mà không cần cài ứng dụng.',
    detailExplainEn:
      'Each table QR encodes its table number so guests order extras or request checkout directly from mobile Safari/Chrome.',
    userFlowExampleVi:
      'Khách ngồi bàn 05 quét QR → Chọn 2 trà đào + 1 bánh → Đơn nhảy ngay lên màn hình thu ngân kèm số bàn 05.',
    userFlowExampleEn:
      'Guest at Table 05 scans QR → Orders drinks & desserts → Ticket appears instantly on counter queue.',
    cleanArchModule: 'modules/qr-table-order',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS qr_table_orders (
  id TEXT PRIMARY KEY,
  table_code TEXT NOT NULL,
  items_json TEXT NOT NULL,
  total_vnd INTEGER NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_qr_table_orders_status ON qr_table_orders(status, table_code);`,
    apiEndpoints: [
      'GET /api/qr-menu/catalog',
      'POST /api/qr-menu/order',
      'PATCH /api/admin/qr-orders/:id',
    ],
    cfBindings: ['D1', 'KV'],
    businessOutcomeVi: 'Giảm 40% nhân sự chạy bàn giờ cao điểm & tăng 20% giá trị hóa đơn nhờ combo ảnh',
    estPriceDeltaVnd: 2_200_000,
    estDaysDelta: 2,
    targetAuditPillars: ['mobile', 'speed'],
    recommendedIndustries: ['cafe-fnb', 'nha-hang-lau-nuong', 'tiem-banh-kem', 'khach-san-homestay'],
  },
  {
    id: 'adv-client-portal',
    title: 'Cổng Khách hàng — Tra cứu Bảo hành / Tiến độ Hồ sơ',
    titleEn: 'Client Portal & Warranty / Progress Lookup',
    category: 'Chăm sóc sau bán',
    tier: 'advanced',
    group: 'operations',
    priority: 'recommended',
    selected: false,
    shortDescVi: 'Khách nhập SĐT hoặc mã hồ sơ để tự tra tiến độ thi công, bảo hành, lịch sử khám.',
    shortDescEn: 'Tokenized portal where customers track project milestones, warranty dates, or service records.',
    businessImpact:
      'Nâng tầm uy tín chuyên nghiệp và giảm 70% cuộc gọi hỏi "đơn hàng/hồ sơ của tôi tới đâu rồi?".',
    implementationHint: 'Signed lookup token or phone+OTP lookup against D1 client_records.',
    detailExplainVi:
      'Mỗi khách hàng được cấp link riêng hoặc mã tra cứu bảo mật để xem các mốc tiến độ, chứng nhận bảo hành điện tử và tải hóa đơn/ảnh nghiệm thu mọi lúc.',
    detailExplainEn:
      'Provides secure tokenized links for customers to inspect live status timelines, digital warranties, and handover files.',
    userFlowExampleVi:
      'Kỹ thuật viên cập nhật trạng thái "Đã hoàn tất bảo dưỡng" → Khách mở link tra cứu thấy ngay biên bản & hạn bảo hành 12 tháng.',
    userFlowExampleEn:
      'Technician marks job complete → Customer opens portal link to view report and active 12-month warranty.',
    cleanArchModule: 'modules/client-portal',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS client_records (
  id TEXT PRIMARY KEY,
  lookup_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone_hash TEXT NOT NULL,
  service_title TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'received',
  warranty_until TEXT,
  timeline_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_client_records_lookup ON client_records(lookup_code);`,
    apiEndpoints: [
      'GET /api/portal/lookup/:code',
      'POST /api/admin/portal/records',
      'PATCH /api/admin/portal/records/:id',
    ],
    cfBindings: ['D1', 'KV'],
    businessOutcomeVi: 'Giảm 70% cuộc gọi hỏi tiến độ & nâng tầm uy tín bảo hành điện tử chuyên nghiệp',
    estPriceDeltaVnd: 2_000_000,
    estDaysDelta: 2,
    targetAuditPillars: ['security'],
    recommendedIndustries: [
      'garage-oto',
      'noi-that-xay-dung',
      'ke-toan-luat',
      'dien-lanh-sua-chua',
      'van-tai-logistics',
      'in-an-bao-bi',
      'nha-khoa',
      'bat-dong-san',
      'cong-ty-phan-mem-saas',
    ],
  },
  {
    id: 'adv-webhook-alerts',
    title: 'Cảnh báo Đơn hàng & Lịch hẹn tức thì về Telegram / Zalo OA',
    titleEn: 'Instant Telegram & Zalo OA Lead Alerts',
    category: 'Tự động hóa cảnh báo',
    tier: 'advanced',
    group: 'operations',
    priority: 'essential',
    selected: false,
    shortDescVi: 'Có khách đặt lịch hoặc để lại SĐT là điện thoại chủ shop ting-ting trong 2 giây.',
    shortDescEn: 'Dispatches structured order and lead alerts to Telegram or Zalo OA within 2 seconds.',
    businessImpact:
      'Phản hồi khách trong 3 phút đầu tiên giúp tỷ lệ chốt đơn tăng gấp 3 lần so với để khách chờ qua ngày.',
    implementationHint: 'Non-blocking ctx.waitUntil webhook dispatcher with retry & D1 notification_logs.',
    detailExplainVi:
      'Cloudflare Workers chạy tác vụ ngầm (`ctx.waitUntil`) gửi tin nhắn định dạng rõ ràng gồm tên khách, dịch vụ quan tâm, SĐT và nút mở nhanh cuộc trò chuyện.',
    detailExplainEn:
      'Background Worker hooks send formatted notifications with customer details and direct reply links without slowing page response.',
    userFlowExampleVi:
      'Khách bấm đặt lịch lúc 21:30 → 2 giây sau nhóm Telegram quản lý nhận thông báo kèm SĐT và khung giờ khách chọn.',
    userFlowExampleEn:
      'Lead submits form at 9:30 PM → Team Telegram group gets structured alert in 2 seconds.',
    cleanArchModule: 'modules/webhook-alerts',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS notification_logs (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL,
  event_type TEXT NOT NULL,
  reference_id TEXT,
  delivery_status TEXT NOT NULL,
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_notification_logs_created ON notification_logs(created_at);`,
    apiEndpoints: ['POST /api/admin/alerts/test', 'GET /api/admin/alerts/logs'],
    cfBindings: ['D1', 'KV'],
    businessOutcomeVi: 'Phản hồi khách trong 2 giây sau khi đặt lịch, tăng gấp 3 tỷ lệ chốt đơn',
    estPriceDeltaVnd: 1_000_000,
    estDaysDelta: 1,
    targetAuditPillars: ['speed', 'security'],
    recommendedIndustries: [
      'bat-dong-san',
      'khach-san-homestay',
      'du-lich-tour',
      'nha-khoa',
      'medical-clinic',
      'noi-that-xay-dung',
      'ke-toan-luat',
      'tiec-cuoi-su-kien',
    ],
  },
  {
    id: 'adv-loyalty-crm',
    title: 'CRM Mini & Tích điểm thành viên theo SĐT',
    titleEn: 'Phone-Based Loyalty & Mini CRM',
    category: 'Giữ chân khách hàng',
    tier: 'advanced',
    group: 'retention',
    priority: 'recommended',
    selected: false,
    shortDescVi: 'Khách tra điểm tích lũy, hạng thẻ VIP và đổi voucher trực tiếp bằng số điện thoại.',
    shortDescEn: 'Phone-number loyalty lookup, VIP tiers, point ledger, and instant reward redemption.',
    businessImpact:
      'Tăng 25–40% tần suất quay lại của khách cũ với chi phí marketing gần như bằng 0đ.',
    implementationHint: 'D1 loyalty_members + loyalty_ledger tables, rate-limited phone lookup endpoint.',
    detailExplainVi:
      'Không cần in thẻ giấy hay bắt khách tải app rườm rà. Mỗi hóa đơn được cộng điểm vào SĐT trên Cloudflare D1; khách tự kiểm tra hạng thành viên và ưu đãi sinh nhật ngay trên web.',
    detailExplainEn:
      'Tracks points per phone number in D1 with automatic tier upgrades and self-service reward lookup.',
    userFlowExampleVi:
      'Khách làm nail xong được cộng 50 điểm → Lần sau nhập SĐT trên web thấy đã đạt 200 điểm → Đổi ngay voucher giảm 15%.',
    userFlowExampleEn:
      'Guest earns 50 points on checkout → Checks phone number online → Redeems 200-point VIP voucher.',
    cleanArchModule: 'modules/loyalty-crm',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS loyalty_members (
  id TEXT PRIMARY KEY,
  phone TEXT NOT NULL UNIQUE,
  full_name TEXT,
  points INTEGER NOT NULL DEFAULT 0,
  tier TEXT NOT NULL DEFAULT 'member',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS loyalty_transactions (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL,
  delta_points INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_loyalty_tx_member ON loyalty_transactions(member_id, created_at);`,
    apiEndpoints: [
      'GET /api/loyalty/lookup',
      'POST /api/admin/loyalty/adjust',
      'GET /api/admin/loyalty/members',
    ],
    cfBindings: ['D1', 'KV'],
    businessOutcomeVi: 'Tăng 25–40% khách cũ quay lại mua lặp lại với chi phí marketing 0đ',
    estPriceDeltaVnd: 2_000_000,
    estDaysDelta: 2,
    targetAuditPillars: ['mobile'],
    recommendedIndustries: [
      'nail-spa',
      'salon-toc-barber',
      'cafe-fnb',
      'nha-hang-lau-nuong',
      'tiem-banh-kem',
      'gym-yoga',
      'thu-y-petshop',
      'my-pham-skincare',
      'nha-thuoc-tpcn',
      'organic-store',
    ],
  },
  {
    id: 'adv-cron-reminders',
    title: 'Nhắc lịch tái khám / chăm sóc tự động qua Cron',
    titleEn: 'Automated Follow-Up & Renewal Cron Reminders',
    category: 'Chăm sóc tự động',
    tier: 'advanced',
    group: 'retention',
    priority: 'recommended',
    selected: false,
    shortDescVi: 'Tự động quét danh sách khách đến hạn tái khám, bảo dưỡng hoặc hết gói tập mỗi sáng.',
    shortDescEn: 'Scheduled Cloudflare Workers Cron triggers follow-up queues for renewals and checkups.',
    businessImpact:
      'Không bỏ sót khách đến kỳ bảo dưỡng/tái khám, mang về nguồn doanh thu đều đặn hàng tháng.',
    implementationHint: 'Cloudflare Workers scheduled() Cron trigger scanning D1 scheduled_reminders.',
    detailExplainVi:
      'Mỗi ngày theo giờ cài sẵn, Workers Cron tự động lọc ra danh sách khách sắp đến hẹn (sau 30/90/180 ngày) để gửi nhắc lịch qua Email/Webhook cho đội CSKH.',
    detailExplainEn:
      'Daily Workers Cron scans upcoming due dates in D1 and dispatches timely reminder queues to staff or email.',
    userFlowExampleVi:
      '8:00 sáng mỗi ngày → Cron phát hiện 6 khách đến kỳ thay nhớt/tái khám → Đẩy danh sách kèm mẫu tin nhắn chăm sóc về Telegram.',
    userFlowExampleEn:
      'At 8:00 AM daily → Cron identifies 6 due customers → Sends ready-to-send follow-up list to team.',
    cleanArchModule: 'modules/retention-cron',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS scheduled_reminders (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  reminder_type TEXT NOT NULL,
  due_date TEXT NOT NULL,
  sent_at TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled'
);
CREATE INDEX IF NOT EXISTS idx_reminders_due ON scheduled_reminders(status, due_date);`,
    apiEndpoints: ['GET /api/admin/reminders', 'POST /api/admin/reminders/run-now'],
    cfBindings: ['D1', 'CRON'],
    businessOutcomeVi: 'Tự nhắc khách tái khám/bảo dưỡng đúng hạn, tạo doanh thu lặp lại đều đặn hàng tháng',
    estPriceDeltaVnd: 1_500_000,
    estDaysDelta: 1,
    targetAuditPillars: ['speed'],
    recommendedIndustries: [
      'nha-khoa',
      'medical-clinic',
      'thu-y-petshop',
      'garage-oto',
      'dien-lanh-sua-chua',
      'gym-yoga',
      'trung-tam-ngoai-ngu',
      'edtech-academy',
    ],
  },
  {
    id: 'adv-referral-affiliate',
    title: 'Mã giới thiệu khách cũ & Chia sẻ nhận ưu đãi (Referral)',
    titleEn: 'Customer Referral Links & Reward Attribution',
    category: 'Tăng trưởng truyền miệng',
    tier: 'advanced',
    group: 'retention',
    priority: 'stretch',
    selected: false,
    shortDescVi: 'Mỗi khách hàng có link giới thiệu riêng `?ref=...` tự ghi nhận hoa hồng hoặc voucher.',
    shortDescEn: 'Unique ?ref= partner links with 30-day attribution and automatic conversion tracking.',
    businessImpact:
      'Biến khách hàng hài lòng thành đội ngũ cộng tác viên truyền miệng, giảm đáng kể chi phí chạy quảng cáo.',
    implementationHint: 'URL ?ref= attribution + D1 referral_codes & referral_conversions tables.',
    detailExplainVi:
      'Khách cũ gửi link riêng cho bạn bè qua Zalo; hệ thống tự lưu mã giới thiệu trong 30 ngày và ghi nhận thưởng ngay khi người được giới thiệu phát sinh đơn.',
    detailExplainEn:
      'Persists referral codes across sessions and credits advocates automatically when referred leads convert.',
    userFlowExampleVi:
      'Chị Lan gửi link `?ref=LAN99` cho bạn → Bạn đăng ký khóa học → Hệ thống tự cộng voucher 300k cho cả hai.',
    userFlowExampleEn:
      'Client shares ?ref=CODE → Friend books a service → Both receive automatic reward credits.',
    cleanArchModule: 'modules/referral-growth',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS referral_codes (
  code TEXT PRIMARY KEY,
  owner_name TEXT NOT NULL,
  owner_phone TEXT NOT NULL,
  conversions_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS referral_conversions (
  id TEXT PRIMARY KEY,
  referral_code TEXT NOT NULL,
  referred_lead_id TEXT NOT NULL,
  reward_status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_referral_conv_code ON referral_conversions(referral_code);`,
    apiEndpoints: ['GET /api/referral/validate/:code', 'GET /api/admin/referrals'],
    cfBindings: ['D1', 'KV'],
    businessOutcomeVi: 'Biến khách hài lòng thành kênh giới thiệu truyền miệng tự động, giảm mạnh tiền quảng cáo',
    estPriceDeltaVnd: 1_500_000,
    estDaysDelta: 1,
    targetAuditPillars: ['seo_ai'],
    recommendedIndustries: [
      'edtech-academy',
      'trung-tam-ngoai-ngu',
      'du-lich-tour',
      'khach-san-homestay',
      'thoi-trang-localbrand',
      'my-pham-skincare',
      'hoa-tuoi-qua-tang',
      'studio-chup-anh',
    ],
  },
  {
    id: 'adv-r2-media-watermark',
    title: 'Thư viện Media WebP & Đóng dấu bản quyền trên Cloudflare R2',
    titleEn: 'Cloudflare R2 WebP Media & Brand Watermark Library',
    category: 'Lưu trữ & Tốc độ ảnh',
    tier: 'advanced',
    group: 'cloudflare_infra',
    priority: 'recommended',
    selected: false,
    shortDescVi: 'Upload ảnh dự án, sản phẩm lên R2 (miễn phí băng thông), tự nén nhẹ & cache toàn cầu.',
    shortDescEn: 'Zero-egress Cloudflare R2 media uploads with client-side WebP compression and edge caching.',
    businessImpact:
      'Hiển thị hàng trăm ảnh công trình/sản phẩm sắc nét mà không tốn tiền băng thông hosting hàng tháng.',
    implementationHint: 'Cloudflare R2 bucket + signed upload endpoint + Edge Cache-Control immutable headers.',
    detailExplainVi:
      'Ảnh được nén chuẩn WebP ngay trên trình duyệt trước khi đẩy lên Cloudflare R2, gắn header Cache-Control lâu dài để khách mở album ảnh nhanh như app gốc.',
    detailExplainEn:
      'Compresses uploads to WebP and serves them through Cloudflare R2 with immutable global edge caching.',
    userFlowExampleVi:
      'Chủ studio tải 20 ảnh album cưới từ điện thoại → Tự nén còn ~80KB/ảnh lên R2 → Khách xem bộ ảnh mượt mà cả trên 4G.',
    userFlowExampleEn:
      'Photographer uploads 20 portfolio shots → Compressed to WebP on R2 → Smooth gallery browsing over 4G.',
    cleanArchModule: 'modules/r2-media',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  r2_key TEXT NOT NULL UNIQUE,
  public_url TEXT NOT NULL,
  category TEXT DEFAULT 'gallery',
  alt_text TEXT,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_media_assets_cat ON media_assets(category, created_at);`,
    apiEndpoints: [
      'POST /api/admin/media/upload',
      'GET /api/media/:key',
      'DELETE /api/admin/media/:id',
    ],
    cfBindings: ['R2', 'D1', 'KV'],
    businessOutcomeVi: 'Tự nén ảnh nhẹ WebP tải siêu nhanh trên 4G & miễn phí hoàn toàn băng thông lưu ảnh',
    estPriceDeltaVnd: 1_500_000,
    estDaysDelta: 1,
    targetAuditPillars: ['images', 'speed'],
    recommendedIndustries: [
      'studio-chup-anh',
      'noi-that-xay-dung',
      'bat-dong-san',
      'thoi-trang-localbrand',
      'hoa-tuoi-qua-tang',
      'khach-san-homestay',
      'du-lich-tour',
      'tiem-banh-kem',
      'in-an-bao-bi',
    ],
  },
  {
    id: 'adv-i18n-edge-geo',
    title: 'Đa ngôn ngữ Việt – Anh động & Nhận diện vùng Edge',
    titleEn: 'Dynamic VI/EN Multi-Language & Edge Geo-Routing',
    category: 'Mở rộng quốc tế',
    tier: 'advanced',
    group: 'cloudflare_infra',
    priority: 'stretch',
    selected: false,
    shortDescVi: 'Tự nhận diện khách nước ngoài qua `request.cf.country` để hiển thị tiếng Anh mượt mà.',
    shortDescEn: 'Detects visitor locale via Cloudflare request.cf.country with instant VI/EN toggling.',
    businessImpact:
      'Tiếp cận dễ dàng khách du lịch, khách nước ngoài sinh sống tại Việt Nam hoặc đối tác xuất khẩu B2B.',
    implementationHint: 'Cloudflare request.cf.country header + KV localized dictionary cache.',
    detailExplainVi:
      'Cloudflare Edge đọc mã quốc gia không cần hỏi quyền GPS; khách quốc tế vào web thấy ngay ngôn ngữ tiếng Anh cùng đơn vị tiền tệ quy đổi tham khảo.',
    detailExplainEn:
      'Reads Cloudflare edge geo headers with zero latency to tailor default language and currency cues.',
    userFlowExampleVi:
      'Du khách Úc mở web Resort tại Đà Nẵng → Tự động hiển thị bản tiếng Anh kèm giá USD/VND tham khảo.',
    userFlowExampleEn:
      'International traveler visits resort site → Automatically defaults to English with clear pricing.',
    cleanArchModule: 'modules/i18n-edge',
    apiEndpoints: ['GET /api/i18n/locale'],
    cfBindings: ['KV'],
    businessOutcomeVi: 'Đón thêm khách quốc tế & đối tác B2B với bản dịch Việt–Anh chuyển tự động theo vùng',
    estPriceDeltaVnd: 1_500_000,
    estDaysDelta: 1,
    targetAuditPillars: ['seo_ai'],
    recommendedIndustries: [
      'khach-san-homestay',
      'du-lich-tour',
      'nha-khoa',
      'nail-spa',
      'bat-dong-san',
      'cong-ty-phan-mem-saas',
      'van-tai-logistics',
      'trung-tam-ngoai-ngu',
    ],
  },
  {
    id: 'adv-edge-analytics-ab',
    title: 'Đo lường Phễu Chuyển đổi & Thống kê Nút bấm tại Edge',
    titleEn: 'Privacy-First Edge Funnel Analytics',
    category: 'Dữ liệu tăng trưởng',
    tier: 'advanced',
    group: 'cloudflare_infra',
    priority: 'stretch',
    selected: false,
    shortDescVi: 'Biết chính xác dịch vụ nào được bấm xem nhiều nhất và nút Zalo/Đặt lịch nào chốt tốt nhất.',
    shortDescEn: 'Tracks top-viewed services and CTA conversion rates without heavy third-party scripts.',
    businessImpact:
      'Ra quyết định tối ưu giá và quảng cáo dựa trên số liệu thật thay vì đoán cảm tính, đồng thời không làm chậm web.',
    implementationHint: 'Lightweight sendBeacon endpoint -> D1 funnel_events + daily Cron rollup into KV.',
    detailExplainVi:
      'Thay vì nhúng nhiều mã theo dõi nặng nề làm chậm web, hệ thống ghi nhận sự kiện ẩn danh trực tiếp tại Cloudflare Workers và hiển thị biểu đồ gọn trong trang Admin.',
    detailExplainEn:
      'Replaces bloated analytics scripts with a 1KB edge beacon aggregated daily into fast KV summaries.',
    userFlowExampleVi:
      'Cuối tuần chủ shop mở Admin thấy "Combo Gội Dưỡng Sinh" chiếm 62% lượt bấm → Đưa ngay lên đầu trang Hero.',
    userFlowExampleEn:
      'Owner checks weekly funnel stats → Promotes top-converting service to the primary hero CTA.',
    cleanArchModule: 'modules/edge-analytics',
    d1TablesSql: `CREATE TABLE IF NOT EXISTS funnel_events (
  id TEXT PRIMARY KEY,
  event_name TEXT NOT NULL,
  target_slug TEXT,
  viewport TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_funnel_events_name ON funnel_events(event_name, created_at);`,
    apiEndpoints: ['POST /api/analytics/beacon', 'GET /api/admin/analytics/summary'],
    cfBindings: ['D1', 'KV', 'CRON'],
    businessOutcomeVi: 'Đo chính xác dịch vụ & nút chốt đơn nào hiệu quả nhất mà không làm nặng tốc độ tải trang',
    estPriceDeltaVnd: 1_200_000,
    estDaysDelta: 1,
    targetAuditPillars: ['speed', 'seo_ai'],
    recommendedIndustries: [
      'cong-ty-phan-mem-saas',
      'edtech-academy',
      'thoi-trang-localbrand',
      'my-pham-skincare',
      'bat-dong-san',
      'ke-toan-luat',
    ],
  },
] as const;

export const ALL_BLUEPRINT_FEATURES: readonly BlueprintFeatureSpec[] = [
  ...POPULAR_CORE_FEATURES,
  ...ADVANCED_FEATURE_CATALOG,
];

export function findCatalogFeatureById(id: string): BlueprintFeatureSpec | undefined {
  return ALL_BLUEPRINT_FEATURES.find((item) => item.id === id);
}

export function getPopularCoreFeatures(): readonly BlueprintFeatureSpec[] {
  return POPULAR_CORE_FEATURES;
}

export function getAdvancedFeaturesForIndustry(
  industrySlug?: string,
  websiteType?: string
): BlueprintFeatureSpec[] {
  const slug = (industrySlug || '').trim().toLowerCase();
  const type = (websiteType || '').trim().toLowerCase();

  return [...ADVANCED_FEATURE_CATALOG].sort((a, b) => {
    const aMatch = isFeatureRecommendedForIndustry(a, slug, type) ? 1 : 0;
    const bMatch = isFeatureRecommendedForIndustry(b, slug, type) ? 1 : 0;
    if (aMatch !== bMatch) return bMatch - aMatch;
    const priorityRank = { essential: 0, recommended: 1, stretch: 2 };
    return priorityRank[a.priority] - priorityRank[b.priority];
  });
}

export function isFeatureRecommendedForIndustry(
  feature: BlueprintFeatureSpec,
  industrySlug?: string,
  websiteType?: string
): boolean {
  const slug = (industrySlug || '').trim().toLowerCase();
  const type = (websiteType || '').trim().toLowerCase();
  if (slug && feature.recommendedIndustries?.includes(slug)) {
    return true;
  }
  if (type === 'ecommerce' && feature.id === 'adv-vietqr-checkout') return true;
  if ((type === 'booking_service' || type === 'nail_spa') && feature.id === 'adv-booking-realtime') {
    return true;
  }
  if (type === 'company_profile' && feature.id === 'adv-quote-estimator') return true;
  return false;
}

export function toDomainAdvancedFeature(
  spec: BlueprintFeatureSpec,
  selected: boolean
): DomainAdvancedFeature {
  return {
    id: spec.id,
    title: spec.title,
    category: spec.category,
    businessImpact: spec.businessImpact,
    implementationHint: spec.implementationHint,
    priority: spec.priority,
    selected,
  };
}

export interface CompiledSelectedFeatureItem {
  feature: DomainAdvancedFeature;
  catalogSpec?: BlueprintFeatureSpec;
  cleanArchModule: string;
  moduleFolderName: string;
  d1TablesSql?: string;
  tableNames: string[];
  apiEndpoints: string[];
  cfBindings: CloudflareBindingTag[];
  isClientRequested: boolean;
}

export interface CompiledFeatureArchitecture {
  selectedItems: CompiledSelectedFeatureItem[];
  modules: Array<{
    cleanArchModule: string;
    folderName: string;
    featureTitle: string;
    cfBindings: CloudflareBindingTag[];
  }>;
  d1TableNames: string[];
  combinedD1Sql: string;
  apiEndpoints: string[];
  cfBindings: CloudflareBindingTag[];
  needsR2: boolean;
  needsCron: boolean;
  needsTurnstile: boolean;
}

export function extractSqlTableNames(sql?: string): string[] {
  if (!sql) return [];
  const names: string[] = [];
  const regex = /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+([a-zA-Z0-9_]+)/gi;
  let match: RegExpExecArray | null = regex.exec(sql);
  while (match) {
    if (match[1] && !names.includes(match[1])) {
      names.push(match[1]);
    }
    match = regex.exec(sql);
  }
  return names;
}

function slugifyModuleSegment(input: string): string {
  const clean = input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return clean || 'custom-feature';
}

function inferIndustrySlugFromText(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('nail') || lower.includes('spa') || lower.includes('làm đẹp')) return 'nail-spa';
  if (lower.includes('nha khoa') || lower.includes('dental')) return 'nha-khoa';
  if (lower.includes('phòng khám') || lower.includes('clinic') || lower.includes('y tế')) return 'medical-clinic';
  if (lower.includes('thú y') || lower.includes('pet')) return 'thu-y-petshop';
  if (lower.includes('bất động sản') || lower.includes('real estate')) return 'bat-dong-san';
  if (lower.includes('khách sạn') || lower.includes('homestay') || lower.includes('resort')) return 'khach-san-homestay';
  if (lower.includes('du lịch') || lower.includes('tour')) return 'du-lich-tour';
  if (lower.includes('garage') || lower.includes('ô tô') || lower.includes('auto')) return 'garage-oto';
  if (lower.includes('nội thất') || lower.includes('xây dựng')) return 'noi-that-xay-dung';
  if (lower.includes('cà phê') || lower.includes('cafe') || lower.includes('f&b') || lower.includes('nhà hàng')) return 'cafe-fnb';
  if (lower.includes('bán hàng') || lower.includes('ecommerce') || lower.includes('shop') || lower.includes('thời trang')) return 'thoi-trang-localbrand';
  if (lower.includes('kế toán') || lower.includes('luật')) return 'ke-toan-luat';
  if (lower.includes('saas') || lower.includes('phần mềm')) return 'cong-ty-phan-mem-saas';
  if (lower.includes('đào tạo') || lower.includes('ngoại ngữ') || lower.includes('academy')) return 'edtech-academy';
  return '';
}

/**
 * Builds an industry-ranked DomainAdvancedFeature list synced with ADVANCED_FEATURE_CATALOG,
 * honoring any advanced feature IDs ticked by the client on the interactive Demo.
 */
export function buildDomainFeaturesFromCatalog(params: {
  industry?: string;
  businessSummary?: string;
  websiteType?: string;
  visualStyle?: string;
  selectedDemoFeatureIds?: string[];
  lang?: 'vi' | 'en';
}): DomainAdvancedFeature[] {
  const isEn = params.lang === 'en';
  const raw = `${params.industry || ''} ${params.businessSummary || ''} ${params.websiteType || ''} ${params.visualStyle || ''}`;
  const inferredSlug = inferIndustrySlugFromText(raw);
  const clientPicked = new Set(params.selectedDemoFeatureIds || []);
  const sorted = getAdvancedFeaturesForIndustry(inferredSlug, params.websiteType);

  let autoSelectedCount = 0;
  return sorted.map((spec) => {
    const pickedByClient = clientPicked.has(spec.id);
    const recommended = isFeatureRecommendedForIndustry(spec, inferredSlug, params.websiteType);
    let selected = pickedByClient;
    if (!selected && clientPicked.size === 0 && (recommended || spec.priority === 'essential') && autoSelectedCount < 3) {
      selected = true;
      autoSelectedCount += 1;
    }

    return {
      id: spec.id,
      title: isEn ? spec.titleEn : spec.title,
      category: isEn ? FEATURE_GROUP_META[spec.group].labelEn : FEATURE_GROUP_META[spec.group].labelVi,
      businessImpact: spec.businessImpact,
      implementationHint: spec.implementationHint,
      priority: spec.priority,
      selected,
    };
  });
}

function inferCatalogFallbackForLegacyFeature(
  feat: DomainAdvancedFeature
): BlueprintFeatureSpec | undefined {
  if (feat.id.startsWith('custom-') || feat.id.startsWith('custom_')) {
    return undefined;
  }
  const byId = findCatalogFeatureById(feat.id);
  if (byId) return byId;
  const hay = `${feat.id} ${feat.title} ${feat.category} ${feat.implementationHint}`.toLowerCase();
  if (hay.includes('booking') || hay.includes('đặt lịch') || hay.includes('slot') || hay.includes('chair')) {
    return findCatalogFeatureById('adv-booking-realtime');
  }
  if (hay.includes('vietqr') || hay.includes('checkout') || hay.includes('giỏ hàng') || hay.includes('thanh toán')) {
    return findCatalogFeatureById('adv-vietqr-checkout');
  }
  if (hay.includes('estimat') || hay.includes('dự toán') || hay.includes('báo giá') || hay.includes('quote')) {
    return findCatalogFeatureById('adv-quote-estimator');
  }
  if (hay.includes('loyalty') || hay.includes('tích điểm') || hay.includes('stamp') || hay.includes('membership')) {
    return findCatalogFeatureById('adv-loyalty-crm');
  }
  if (hay.includes('cron') || hay.includes('reminder') || hay.includes('nhắc lịch') || hay.includes('followup')) {
    return findCatalogFeatureById('adv-cron-reminders');
  }
  if (hay.includes('r2') || hay.includes('watermark') || hay.includes('lookbook') || hay.includes('media')) {
    return findCatalogFeatureById('adv-r2-media-watermark');
  }
  if (hay.includes('portal') || hay.includes('tra cứu') || hay.includes('bảo hành')) {
    return findCatalogFeatureById('adv-client-portal');
  }
  if (hay.includes('referral') || hay.includes('giới thiệu')) {
    return findCatalogFeatureById('adv-referral-affiliate');
  }
  if (hay.includes('qr') && (hay.includes('bàn') || hay.includes('menu') || hay.includes('table'))) {
    return findCatalogFeatureById('adv-qr-table-order');
  }
  if (hay.includes('telegram') || hay.includes('zalo') || hay.includes('alert') || hay.includes('webhook')) {
    return findCatalogFeatureById('adv-webhook-alerts');
  }
  return undefined;
}

/**
 * Deterministically compiles Admin-checked DomainAdvancedFeatures into Clean Architecture
 * Modular Monolith folders, merged D1 SQL DDL, API endpoint contracts, and Cloudflare bindings.
 */
export function compileSelectedFeaturesArchitecture(
  domainFeatures: DomainAdvancedFeature[],
  clientRequestedIds?: string[]
): CompiledFeatureArchitecture {
  const clientSet = new Set(clientRequestedIds || []);
  const selectedOnly = domainFeatures.filter((f) => f.selected);

  const selectedItems: CompiledSelectedFeatureItem[] = [];
  const moduleMap = new Map<
    string,
    { cleanArchModule: string; folderName: string; featureTitle: string; cfBindings: CloudflareBindingTag[] }
  >();
  const sqlChunks: string[] = [];
  const seenTables = new Set<string>();
  const endpointSet = new Set<string>();
  const bindingSet = new Set<CloudflareBindingTag>(['D1', 'KV']);

  for (const feat of selectedOnly) {
    const spec = inferCatalogFallbackForLegacyFeature(feat);
    const isClientRequested = clientSet.has(feat.id);

    if (spec) {
      const folderName = spec.cleanArchModule.replace(/^modules\//, '').replace(/^shared\//, '');
      const tableNames = extractSqlTableNames(spec.d1TablesSql);
      const cfBindings = spec.cfBindings || ['D1'];
      const apiEndpoints = spec.apiEndpoints || [];

      selectedItems.push({
        feature: feat,
        catalogSpec: spec,
        cleanArchModule: spec.cleanArchModule,
        moduleFolderName: folderName,
        d1TablesSql: spec.d1TablesSql,
        tableNames,
        apiEndpoints,
        cfBindings,
        isClientRequested,
      });

      if (!moduleMap.has(spec.cleanArchModule)) {
        moduleMap.set(spec.cleanArchModule, {
          cleanArchModule: spec.cleanArchModule,
          folderName,
          featureTitle: feat.title,
          cfBindings,
        });
      }

      if (spec.d1TablesSql) {
        const hasNewTable = tableNames.length === 0 || tableNames.some((t) => !seenTables.has(t));
        if (hasNewTable) {
          sqlChunks.push(`-- Module: ${spec.cleanArchModule} (${feat.title})\n${spec.d1TablesSql.trim()}`);
          tableNames.forEach((t) => seenTables.add(t));
        }
      }

      apiEndpoints.forEach((ep) => endpointSet.add(ep));
      cfBindings.forEach((b) => bindingSet.add(b));
    } else {
      // Custom Admin-added feature: synthesize clean module, D1 table & API contract
      const folderName = slugifyModuleSegment(feat.id.replace(/^custom[-_]?/, '') || feat.title);
      const cleanArchModule = `modules/${folderName}`;
      const tableName = `custom_${folderName.replace(/-/g, '_')}`;
      const hay = `${feat.title} ${feat.implementationHint}`.toLowerCase();
      const customBindings: CloudflareBindingTag[] = ['D1', 'KV'];
      if (hay.includes('r2') || hay.includes('upload') || hay.includes('ảnh') || hay.includes('media')) {
        customBindings.push('R2');
      }
      if (hay.includes('cron') || hay.includes('nhắc lịch') || hay.includes('định kỳ')) {
        customBindings.push('CRON');
      }
      const customSql = `CREATE TABLE IF NOT EXISTS ${tableName} (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_${tableName}_status ON ${tableName}(status, created_at);`;
      const customEndpoints = [
        `GET /api/${folderName}`,
        `POST /api/${folderName}`,
        `PATCH /api/admin/${folderName}/:id`,
      ];

      selectedItems.push({
        feature: feat,
        cleanArchModule,
        moduleFolderName: folderName,
        d1TablesSql: customSql,
        tableNames: [tableName],
        apiEndpoints: customEndpoints,
        cfBindings: customBindings,
        isClientRequested,
      });

      if (!moduleMap.has(cleanArchModule)) {
        moduleMap.set(cleanArchModule, {
          cleanArchModule,
          folderName,
          featureTitle: feat.title,
          cfBindings: customBindings,
        });
      }
      if (!seenTables.has(tableName)) {
        seenTables.add(tableName);
        sqlChunks.push(`-- Custom Module: ${cleanArchModule} (${feat.title})\n${customSql}`);
      }
      customEndpoints.forEach((ep) => endpointSet.add(ep));
      customBindings.forEach((b) => bindingSet.add(b));
    }
  }

  const cfBindings = Array.from(bindingSet);
  return {
    selectedItems,
    modules: Array.from(moduleMap.values()),
    d1TableNames: Array.from(seenTables),
    combinedD1Sql: sqlChunks.join('\n\n'),
    apiEndpoints: Array.from(endpointSet),
    cfBindings,
    needsR2: bindingSet.has('R2'),
    needsCron: bindingSet.has('CRON'),
    needsTurnstile: bindingSet.has('TURNSTILE'),
  };
}

export interface FeatureEstimateSummary {
  baseMinVnd: number;
  baseMaxVnd: number;
  addonTotalVnd: number;
  estimatedMinVnd: number;
  estimatedMaxVnd: number;
  estimatedDays: number;
  selectedCount: number;
}

export function estimateSelectedFeaturesPriceAndEta(
  selectedIds: readonly string[],
  baseMinVnd = 3_900_000,
  baseMaxVnd = 5_500_000,
  baseDays = 3,
): FeatureEstimateSummary {
  const uniqueIds = Array.from(new Set(selectedIds.filter(Boolean)));
  let addonTotalVnd = 0;
  let extraDays = 0;
  let counted = 0;

  for (const id of uniqueIds) {
    const spec = findCatalogFeatureById(id);
    if (!spec) continue;
    counted += 1;
    addonTotalVnd += Math.max(0, spec.estPriceDeltaVnd ?? 0);
    extraDays += Math.max(0, spec.estDaysDelta ?? 0);
  }

  const estimatedMinVnd = baseMinVnd + addonTotalVnd;
  const estimatedMaxVnd = baseMaxVnd + Math.round(addonTotalVnd * 1.15);
  const estimatedDays = Math.min(21, baseDays + Math.ceil(extraDays * 0.7));

  return {
    baseMinVnd,
    baseMaxVnd,
    addonTotalVnd,
    estimatedMinVnd,
    estimatedMaxVnd,
    estimatedDays,
    selectedCount: counted,
  };
}

export function formatCompactVndPrice(amountVnd: number): string {
  if (amountVnd <= 0) return '0đ';
  if (amountVnd >= 1_000_000) {
    const m = amountVnd / 1_000_000;
    const formatted = Number.isInteger(m) ? String(m) : m.toFixed(1).replace(/\.0$/, '');
    return `${formatted}tr`;
  }
  return `${Math.round(amountVnd / 1000)}k`;
}


