import {
  CatalogConfig,
  ContactChannel,
  LocalizedText,
  PublicPlaybookConfig,
  PublicSiteSettings,
  SeasonalThemeConfig,
} from '../types/ideaForm';
import { DEFAULT_SEO_CONFIG, sanitizeSeoConfig } from '../edge/seoEngine';
import {
  DEFAULT_FRONTEND_CMS_CONFIG,
  mergeFrontendCmsConfig,
} from './frontendCmsDefaults';

export const CURRENT_SCHEMA_VERSION = 4;

export interface ContactChannelOption {
  id: ContactChannel;
  label: LocalizedText;
  placeholder: LocalizedText;
}

export const CONTACT_CHANNEL_OPTIONS: ContactChannelOption[] = [
  {
    id: 'zalo',
    label: { vi: 'Zalo', en: 'Zalo' },
    placeholder: { vi: 'Ví dụ: 0908 456 789', en: 'e.g., 0908 456 789' },
  },
  {
    id: 'messenger',
    label: { vi: 'Messenger', en: 'Messenger' },
    placeholder: { vi: 'Link m.me/... hoặc tên Facebook', en: 'm.me/username or Facebook name' },
  },
  {
    id: 'telegram',
    label: { vi: 'Telegram', en: 'Telegram' },
    placeholder: { vi: 'Ví dụ: @ten_telegram hoặc SĐT', en: 'e.g., @yourhandle or phone' },
  },
  {
    id: 'whatsapp',
    label: { vi: 'WhatsApp', en: 'WhatsApp' },
    placeholder: { vi: 'Ví dụ: +84 908 456 789', en: 'e.g., +84 908 456 789' },
  },
  {
    id: 'phone',
    label: { vi: 'Gọi điện', en: 'Phone Call' },
    placeholder: { vi: 'Ví dụ: 0908 456 789', en: 'e.g., +84 908 456 789' },
  },
];

export interface AiAutomationSubtaskOption {
  id: string;
  label: LocalizedText;
  desc: LocalizedText;
}

export const AI_AUTOMATION_SUBTASKS: AiAutomationSubtaskOption[] = [
  {
    id: 'ai_auto_blog',
    label: {
      vi: 'Tự biên tập & đăng bài mới theo lịch ngành',
      en: 'Scheduled editorial & industry articles',
    },
    desc: {
      vi: 'Hệ thống tự lên dàn ý, biên soạn bài chuẩn thương hiệu và lưu nháp/đăng định kỳ mỗi tuần.',
      en: 'Drafts and schedules brand-aligned news & blog posts automatically each week.',
    },
  },
  {
    id: 'ai_auto_seo',
    label: {
      vi: 'Tự tối ưu hoá SEO On-page, Meta & Schema',
      en: 'Automated On-page SEO, Meta & Schema',
    },
    desc: {
      vi: 'Tự động tối ưu tiêu đề, mô tả tìm kiếm, thẻ Alt ảnh và cấu trúc từ khóa Google.',
      en: 'Continuously tunes titles, meta descriptions, image alt tags, and structured data.',
    },
  },
  {
    id: 'ai_auto_content_report',
    label: {
      vi: 'Tự cập nhật khuyến mãi & tóm tắt báo cáo khách',
      en: 'Automated promo updates & lead digests',
    },
    desc: {
      vi: 'Tự làm mới banner/ưu đãi theo mùa và gửi tóm tắt yêu cầu khách hàng về Zalo/Email.',
      en: 'Refreshes seasonal offers and delivers concise weekly lead summaries.',
    },
  },
];

export const DEFAULT_SITE_SETTINGS: PublicSiteSettings = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  contactZalo: '0908 000 000',
  contactEmail: 'duyvothucduong@gmail.com',
  defaultLanguage: 'vi',
  enableImageUpload: true,
  enableBudgetSection: true,
  enableAiChatbotOption: true,
  enableDemoShowcase: true,
  maxImageSizeMB: 2,
  maxReferenceLinks: 3,
  compression: {
    enabled: true,
    maxFiles: 5,
    maxDimensionPx: 1024,
    jpegQuality: 0.78,
    aiVisionOptimize: true,
  },
  security: {
    enableHoneypot: true,
    enableTimeTrap: true,
    minFormSeconds: 4,
    enableTurnstile: false,
    turnstileSiteKey: '1x00000000000000000000AA',
    enablePiiEncryption: true,
    enableAntiScraper: true,
    enableEmailVerification: true,
    submissionCooldownHours: 24,
  },
  analytics: {
    enabled: true,
    respectDnt: true,
    provider: 'privacy_first',
    ga4MeasurementId: '',
    plausibleDomain: '',
  },
  seasonalTheme: {
    enabled: true,
    mode: 'time_schedule',
    intervalMinutes: 1,
    enabledSeasons: ['spring', 'summer', 'autumn', 'winter'],
    fixedSeason: 'spring',
    timeWindows: [
      { season: 'spring', startTime: '05:00', endTime: '10:59' },
      { season: 'summer', startTime: '11:00', endTime: '15:59' },
      { season: 'autumn', startTime: '16:00', endTime: '20:59' },
      { season: 'winter', startTime: '21:00', endTime: '04:59' },
    ],
    timezone: 'Asia/Ho_Chi_Minh',
    allowManualSwitch: true,
    enableAmbientParticles: false,
    syncWithCloudflareEdge: true,
    cycleAnchorMs: 1735689600000,
  },
  seo: DEFAULT_SEO_CONFIG,
  completedProjects: [],
  frontendCms: DEFAULT_FRONTEND_CMS_CONFIG,
  customFlags: [
    {
      id: 'cfg-demo-eta',
      key: 'demo_turnaround_hours',
      value: '24-48',
      description: 'Thời gian cam kết gửi bản Demo hiển thị / Demo turnaround window (hours)',
    },
    {
      id: 'cfg-primary-channel',
      key: 'primary_contact_channel',
      value: 'Zalo / WhatsApp',
      description: 'Kênh gửi link Demo ưu tiên / Preferred channel for Demo delivery',
    },
  ],
};

export const DEFAULT_CATALOG: CatalogConfig = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  websiteTypes: [
    {
      id: 'company_profile',
      label: { vi: 'Giới thiệu Doanh nghiệp', en: 'Corporate & Brand Website' },
      desc: {
        vi: 'Hồ sơ năng lực, dịch vụ, dự án nổi bật giúp tăng độ tin cậy với đối tác.',
        en: 'Company profile, services, and flagship projects to build strong partner trust.',
      },
      enabled: true,
      demoStyleId: 'corporate_pro',
      customDemoUrl: '',
    },
    {
      id: 'ecommerce',
      label: { vi: 'Web Bán hàng / E-commerce', en: 'Online Store / E-commerce' },
      desc: {
        vi: 'Trưng bày danh mục sản phẩm, giỏ hàng, đặt đơn và quản lý khuyến mãi.',
        en: 'Product catalog, shopping cart, streamlined checkout, and promotional offers.',
      },
      enabled: true,
      demoStyleId: 'friendly_creative',
      customDemoUrl: '',
    },
    {
      id: 'landing_page',
      label: { vi: 'Landing Page Chạy quảng cáo', en: 'Campaign Landing Page' },
      desc: {
        vi: 'Trang đơn tập trung chuyển đổi khách hàng cho chiến dịch hoặc sản phẩm mới.',
        en: 'Focused single-page funnel designed to convert ad traffic and product launches.',
      },
      enabled: true,
      demoStyleId: 'minimal_modern',
      customDemoUrl: '',
    },
    {
      id: 'booking_service',
      label: { vi: 'Web Đặt lịch & Dịch vụ', en: 'Booking & Service Portal' },
      desc: {
        vi: 'Phù hợp Spa, phòng khám, nhà hàng, du lịch, tư vấn cần đặt hẹn trực tuyến.',
        en: 'Ideal for hospitality, clinics, spas, retreats, and service appointment scheduling.',
      },
      enabled: true,
      demoStyleId: 'luxury_premium',
      customDemoUrl: '',
    },
    {
      id: 'custom_webapp',
      label: { vi: 'Webapp Quản lý / Hệ thống riêng', en: 'Custom Webapp / SaaS Tool' },
      desc: {
        vi: 'Cổng khách hàng, quản lý đơn hàng, học trực tuyến hoặc công cụ vận hành nội bộ.',
        en: 'Client portal, internal operations dashboard, CRM, or tailored SaaS application.',
      },
      enabled: true,
      demoStyleId: 'tech_dark',
      customDemoUrl: '',
    },
    {
      id: 'nail_spa',
      label: { vi: 'Website Dịch vụ Làm Nail & Spa', en: 'Nail Salon & Wellness Spa' },
      desc: {
        vi: 'Bảng giá dịch vụ Nail & Spa, bộ sưu tập mẫu nail, chọn kỹ thuật viên và đặt lịch hẹn online.',
        en: 'Treatment menu & pricing, nail art lookbook, specialist picker, and instant appointment booking.',
      },
      enabled: true,
      demoStyleId: 'nail_spa_beauty',
      customDemoUrl: '',
    },
    {
      id: 'unsure',
      label: { vi: 'Chưa rõ / Nhờ tư vấn', en: 'Not sure / Need advice' },
      desc: {
        vi: 'Bạn chỉ cần chia sẻ mô hình kinh doanh, chúng tôi sẽ đề xuất cấu trúc phù hợp.',
        en: 'Simply describe your business and we will recommend the best web architecture.',
      },
      enabled: true,
      customDemoUrl: '',
    },
  ],
  primaryGoals: [
    {
      id: 'grow_leads',
      label: {
        vi: 'Tăng khách hàng tiềm năng & đơn hàng online',
        en: 'Generate qualified leads & online orders',
      },
      enabled: true,
    },
    {
      id: 'brand_trust',
      label: {
        vi: 'Xây dựng hình ảnh thương hiệu chuyên nghiệp, uy tín',
        en: 'Build a trustworthy, elevated brand presence',
      },
      enabled: true,
    },
    {
      id: 'automate_booking',
      label: {
        vi: 'Tự động hóa đặt lịch & chăm sóc khách hàng',
        en: 'Automate bookings & customer inquiries',
      },
      enabled: true,
    },
    {
      id: 'internal_ops',
      label: {
        vi: 'Số hóa quy trình quản lý / làm việc nội bộ',
        en: 'Digitize internal operations & workflows',
      },
      enabled: true,
    },
    {
      id: 'product_launch',
      label: {
        vi: 'Ra mắt sản phẩm hoặc dịch vụ mới',
        en: 'Launch a new product or service line',
      },
      enabled: true,
    },
    {
      id: 'goal_other',
      label: { vi: 'Nhu cầu khác (tự mô tả chi tiết)', en: 'Other goal (describe details)' },
      enabled: true,
    },
    {
      id: 'goal_unsure',
      label: { vi: 'Chưa rõ / Nhờ tư vấn', en: 'Not sure / Need advice' },
      enabled: true,
    },
  ],
  timelines: [
    {
      id: 'asap',
      label: { vi: 'Nhanh nhất có thể', en: 'As soon as possible (ASAP)' },
      enabled: true,
    },
    {
      id: 'urgent_1_2w',
      label: { vi: 'Gấp (trong 1 – 2 tuần)', en: 'Urgent (1 – 2 weeks)' },
      enabled: true,
    },
    {
      id: 'standard_3_4w',
      label: { vi: 'Tiêu chuẩn (trong 3 – 4 tuần)', en: 'Standard (3 – 4 weeks)' },
      enabled: true,
    },
    {
      id: 'flexible_1_2m',
      label: { vi: 'Thoải mái (1 – 2 tháng)', en: 'Flexible (1 – 2 months)' },
      enabled: true,
    },
    {
      id: 'demo_first',
      label: {
        vi: 'Chưa gấp / Cần tham khảo Demo trước',
        en: 'No rush / Review Demo first',
      },
      enabled: true,
    },
  ],
  features: [
    {
      id: 'contact_booking',
      label: { vi: 'Form liên hệ / Đặt lịch', en: 'Contact & Booking Form' },
      desc: {
        vi: 'Khách để lại thông tin hoặc chọn ngày giờ hẹn trực tiếp trên web.',
        en: 'Allow visitors to submit inquiries or reserve appointment dates online.',
      },
      enabled: true,
      demoStyleId: 'luxury_premium',
    },
    {
      id: 'cart_payment',
      label: { vi: 'Giỏ hàng & Thanh toán online', en: 'Shopping Cart & Online Payment' },
      desc: {
        vi: 'Chọn sản phẩm, tính tổng tiền, hỗ trợ chuyển khoản QR hoặc cổng thanh toán.',
        en: 'Add items to cart, calculate totals, and pay via QR bank transfer or gateways.',
      },
      enabled: true,
      demoStyleId: 'friendly_creative',
    },
    {
      id: 'cms',
      label: { vi: 'Quản trị bài viết (CMS)', en: 'Content Management (CMS)' },
      desc: {
        vi: 'Tự đăng tin tức, blog, cập nhật sản phẩm dễ dàng không cần biết lập trình.',
        en: 'Publish news, blogs, and update prices easily without writing code.',
      },
      enabled: true,
      tooltipKey: 'cms',
    },
    {
      id: 'zalo_messenger',
      label: { vi: 'Nút chat Zalo / Messenger', en: 'Zalo / Messenger Quick Chat' },
      desc: {
        vi: 'Nút nổi góc màn hình giúp khách nhắn tin trực tiếp với bạn chỉ với 1 chạm.',
        en: 'One-tap floating chat button connecting visitors directly to your sales team.',
      },
      enabled: true,
    },
    {
      id: 'basic_seo',
      label: { vi: 'Tối ưu SEO cơ bản', en: 'Core SEO Optimization' },
      desc: {
        vi: 'Cấu trúc chuẩn giúp Google dễ nhận diện và khách dễ tìm thấy thương hiệu.',
        en: 'Clean metadata, semantic headings, and fast load speed for Google discovery.',
      },
      enabled: true,
      tooltipKey: 'seo',
    },
    {
      id: 'multilingual',
      label: { vi: 'Đa ngôn ngữ', en: 'Multilingual (VI / EN)' },
      desc: {
        vi: 'Chuyển đổi linh hoạt Tiếng Việt / Tiếng Anh hoặc ngôn ngữ khác.',
        en: 'Seamless switching between Vietnamese, English, or additional languages.',
      },
      enabled: true,
    },
    {
      id: 'ai_chatbot',
      label: { vi: 'Tư vấn khách hàng tự động 24/7', en: '24/7 Smart Customer Assistant' },
      desc: {
        vi: 'Hộp thoại tự động giải đáp câu hỏi thường gặp và ghi nhận nhu cầu khách hàng 24/7.',
        en: 'Automated 24/7 assistant answering FAQs and qualifying customer requests.',
      },
      enabled: true,
      demoStyleId: 'tech_dark',
    },
    {
      id: 'ai_web_automation',
      label: {
        vi: 'Tự động hoá nội dung & SEO định kỳ (Auto-Pilot)',
        en: 'Automated Content & SEO Ops (Auto-Pilot)',
      },
      desc: {
        vi: 'Tự biên tập & đăng bài mới định kỳ, tối ưu hoá SEO On-page và cập nhật khuyến mãi tự động.',
        en: 'Scheduled content publishing, continuous On-page SEO optimization, and automated updates.',
      },
      enabled: true,
      demoStyleId: 'tech_dark',
    },
    {
      id: 'unsure_features',
      label: { vi: 'Chưa rõ / Nhờ tư vấn', en: 'Not sure / Need advice' },
      desc: {
        vi: 'Chuyên gia sẽ gợi ý bộ tính năng cần thiết nhất theo ngành nghề của bạn.',
        en: 'Let our team propose the highest-impact feature set for your industry.',
      },
      enabled: true,
    },
  ],
  visualStyles: [
    {
      id: 'minimal_modern',
      label: { vi: 'Tối giản & Hiện đại', en: 'Minimal & Modern' },
      desc: {
        vi: 'Bố cục thoáng đãng, tập trung vào nội dung và hình ảnh sắc nét.',
        en: 'Airy grid spacing, crisp typography, and laser focus on product clarity.',
      },
      swatches: ['#FFFFFF', '#F1F5F9', '#0F172A', '#2563EB'],
      demoStyleId: 'minimal_modern',
      customDemoUrl: '',
      enabled: true,
    },
    {
      id: 'luxury_premium',
      label: { vi: 'Sang trọng & Cao cấp', en: 'Luxury & Editorial' },
      desc: {
        vi: 'Tinh tế, điểm nhấn màu trầm quý phái, phù hợp nghỉ dưỡng, bất động sản, thẩm mỹ.',
        en: 'Refined serif accents and warm neutrals crafted for hospitality and luxury brands.',
      },
      swatches: ['#FAF8F5', '#1C1917', '#B45309', '#78350F'],
      demoStyleId: 'luxury_premium',
      customDemoUrl: '',
      enabled: true,
    },
    {
      id: 'tech_dark',
      label: { vi: 'Công nghệ (Dark Mode)', en: 'Tech & SaaS (Dark Mode)' },
      desc: {
        vi: 'Nền tối cá tính, tương phản cao, ấn tượng cho phần mềm và sản phẩm số.',
        en: 'High-contrast dark workspace aesthetic tailored for SaaS, cloud platforms, and digital products.',
      },
      swatches: ['#090D16', '#161F30', '#38BDF8', '#E2E8F0'],
      demoStyleId: 'tech_dark',
      customDemoUrl: '',
      enabled: true,
    },
    {
      id: 'friendly_creative',
      label: { vi: 'Thân thiện & Sáng tạo', en: 'Friendly & Vibrant' },
      desc: {
        vi: 'Màu sắc giàu năng lượng, gần gũi, dễ gây thiện cảm cho F&B, bán lẻ, giáo dục.',
        en: 'Approachable layout with energetic accents suited for retail, F&B, and education.',
      },
      swatches: ['#FFFBF5', '#0D9488', '#EA580C', '#1E293B'],
      demoStyleId: 'friendly_creative',
      customDemoUrl: '',
      enabled: true,
    },
    {
      id: 'corporate_pro',
      label: { vi: 'Chuyên nghiệp kiểu Doanh nghiệp', en: 'Executive Corporate' },
      desc: {
        vi: 'Chuẩn mực, rõ ràng, tạo niềm tin vững chắc cho B2B, tài chính, dịch vụ.',
        en: 'Structured navy-and-crimson authority designed for B2B firms and consulting.',
      },
      swatches: ['#FFFFFF', '#0B192C', '#C8102E', '#475569'],
      demoStyleId: 'corporate_pro',
      customDemoUrl: '',
      enabled: true,
    },
    {
      id: 'nail_spa_beauty',
      label: { vi: 'Nail & Spa Thanh lịch', en: 'Nail Salon & Botanical Spa' },
      desc: {
        vi: 'Nền đá sáng dịu nhẹ phối sắc hồng đất tôn ảnh mẫu nail, bảng giá rõ ràng và đặt lịch nhanh.',
        en: 'Soft alabaster and muted rosewood palette crafted for nail art lookbooks, menus, and bookings.',
      },
      swatches: ['#FDFBF9', '#F4ECE6', '#8C5E58', '#2C2220'],
      demoStyleId: 'nail_spa_beauty',
      customDemoUrl: '',
      enabled: true,
    },
    {
      id: 'unsure_style',
      label: { vi: 'Nhờ tư vấn', en: 'Need Style Advice' },
      desc: {
        vi: 'Để chúng tôi đề xuất phong cách dựa trên bộ nhận diện và khách hàng của bạn.',
        en: 'Allow our designers to propose the ideal aesthetic based on your audience.',
      },
      swatches: ['#F8FAFC', '#CBD5E1', '#64748B', '#0B192C'],
      customDemoUrl: '',
      enabled: true,
    },
  ],
  presetColors: [
    { hex: '#0B192C', name: { vi: 'Xanh Navy Đậm', en: 'Deep Navy' } },
    { hex: '#C8102E', name: { vi: 'Đỏ Thẫm Nổi Bật', en: 'Editorial Crimson' } },
    { hex: '#2563EB', name: { vi: 'Xanh Dương Tin Cậy', en: 'Cobalt Blue' } },
    { hex: '#0D9488', name: { vi: 'Xanh Ngọc Hiện Đại', en: 'Modern Teal' } },
    { hex: '#15803D', name: { vi: 'Xanh Lá Tự Nhiên', en: 'Forest Green' } },
    { hex: '#B45309', name: { vi: 'Vàng Đồng Sang Trọng', en: 'Warm Amber Gold' } },
    { hex: '#8C5E58', name: { vi: 'Hồng Đất Nail & Spa', en: 'Rosewood Blush' } },
    { hex: '#5F7467', name: { vi: 'Xanh Thảo Mộc Spa', en: 'Botanical Sage' } },
    { hex: '#4F46E5', name: { vi: 'Chàm Sáng Tạo', en: 'Studio Indigo' } },
    { hex: '#1E293B', name: { vi: 'Xám Than Tối Giản', en: 'Charcoal Slate' } },
  ],
  domainOptions: [
    {
      id: 'have_domain',
      label: { vi: 'Đã có sẵn tên miền', en: 'I already own a domain' },
      desc: {
        vi: 'Bạn đã mua tên miền và muốn gắn vào website mới.',
        en: 'You already registered a domain and want to connect it to the new site.',
      },
      enabled: true,
    },
    {
      id: 'need_advice',
      label: { vi: 'Chưa có (nhờ tư vấn mua)', en: 'No domain yet (need advice)' },
      desc: {
        vi: 'Chúng tôi sẽ kiểm tra và gợi ý tên miền đẹp, dễ nhớ nhất.',
        en: 'We will check availability and recommend memorable domain names.',
      },
      enabled: true,
    },
    {
      id: 'unsure',
      label: { vi: 'Chưa rõ', en: 'Not sure' },
      desc: {
        vi: 'Cần giải thích thêm về cách hoạt động của tên miền trước khi chọn.',
        en: 'Need a quick explanation of how domains work before choosing.',
      },
      enabled: true,
    },
  ],
  designBudgets: [
    { id: 'under_5m', label: { vi: 'Dưới 5 triệu', en: 'Under 5M VND (~$200)' }, enabled: true },
    { id: '5_10m', label: { vi: '5 – 10 triệu', en: '5M – 10M VND ($200–$400)' }, enabled: true },
    { id: '10_20m', label: { vi: '10 – 20 triệu', en: '10M – 20M VND ($400–$800)' }, enabled: true },
    { id: 'over_20m', label: { vi: 'Trên 20 triệu', en: 'Over 20M VND ($800+)' }, enabled: true },
    {
      id: 'budget_unsure',
      label: { vi: 'Chưa rõ / Nhờ tư vấn', en: 'Not sure / Need estimate' },
      enabled: true,
    },
  ],
  maintenanceBudgets: [
    {
      id: 'econ_under_2m',
      label: { vi: 'Gói tiết kiệm (dưới 2 triệu/năm)', en: 'Essential (< 2M VND/yr)' },
      enabled: true,
    },
    {
      id: 'standard_2_5m',
      label: { vi: 'Gói tiêu chuẩn (2 – 5 triệu/năm)', en: 'Standard (2M – 5M VND/yr)' },
      enabled: true,
    },
    {
      id: 'maint_unsure',
      label: { vi: 'Chưa rõ / Nhờ tư vấn', en: 'Not sure / Need advice' },
      enabled: true,
    },
  ],
  industrySuggestions: [
    { vi: 'Làm Nail / Chăm sóc Móng & Spa', en: 'Nail Salon & Wellness Spa' },
    { vi: 'Spa / Thẩm mỹ / Nha khoa', en: 'Spa / Clinic / Dental' },
    { vi: 'Du lịch & Nghỉ dưỡng', en: 'Travel & Hospitality' },
    { vi: 'Nhà hàng / Quán cà phê', en: 'Restaurant & Cafe' },
    { vi: 'Thời trang / Bán lẻ', en: 'Fashion & Retail' },
    { vi: 'Bất động sản / Nội thất', en: 'Real Estate & Interior' },
    { vi: 'Giáo dục / Đào tạo', en: 'Education & Training' },
    { vi: 'Dịch vụ Doanh nghiệp (B2B)', en: 'B2B Services & Consulting' },
  ],
};

export const DEFAULT_PUBLIC_PLAYBOOK: PublicPlaybookConfig = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  pages: {
    frontend_step1: {
      pageTitle: {
        vi: 'Cẩm nang Bước 1 · Xác định mục tiêu nhanh',
        en: 'Step 1 Guide · Define Your Core Direction',
      },
      intro: {
        vi: 'Chỉ cần 60 giây điền đúng 3 thông tin cốt lõi để chúng tôi hiểu ngành nghề và dựng bản Demo sát nhu cầu nhất.',
        en: 'Share your contact details, website category, and business goal in 60 seconds so we can tailor an accurate interactive Demo.',
      },
      entries: [
        {
          id: 's1-type',
          title: { vi: 'Cách chọn đúng loại hình Webapp', en: 'Choosing the right website type' },
          quickSummary: {
            vi: 'Hãy chọn theo hành động quan trọng nhất bạn muốn khách làm trên web (xem thông tin, mua hàng hay đặt lịch).',
            en: 'Pick based on the #1 action visitors should take (explore services, buy products, or book a slot).',
          },
          example: {
            vi: 'Spa / Du lịch cần chọn ngày giờ → chọn "Web Đặt lịch & Dịch vụ". Bán sản phẩm có giỏ hàng → "Web Bán hàng".',
            en: 'A resort taking date reservations → "Booking & Service Portal". An online shop → "Online Store".',
          },
          tip: {
            vi: 'Phân vân giữa 2 loại? Cứ chọn "Chưa rõ / Nhờ tư vấn", chúng tôi sẽ đề xuất phương án tối ưu chi phí nhất.',
            en: 'Torn between two? Pick "Not sure / Need advice" and we will recommend the cleanest structure.',
          },
          demoStyleId: 'corporate_pro',
        },
        {
          id: 's1-summary',
          title: { vi: 'Viết mô tả dịch vụ thế nào cho hiệu quả?', en: 'How to describe your business briefly' },
          quickSummary: {
            vi: 'Chỉ cần 2–3 câu tự nhiên: bạn bán gì, khách hàng là ai và điểm khác biệt của bạn.',
            en: 'Two plain sentences are plenty: what you sell, who buys it, and what makes you stand out.',
          },
          example: {
            vi: '“Tổ chức tour nghỉ dưỡng riêng cho gia đình tại Phú Quốc & Đà Lạt, muốn khách xem lịch trình và giữ chỗ qua Zalo.”',
            en: '“Boutique private retreats in Phu Quoc for families; visitors should browse itineraries and reserve dates quickly.”',
          },
          tip: {
            vi: 'Càng cụ thể ngành nghề, nội dung chữ và hình ảnh trong bản Demo chúng tôi gửi bạn càng giống thực tế.',
            en: 'More concrete context means our first Demo will include realistic copy tailored to your brand.',
          },
        },
      ],
    },
    frontend_step2: {
      pageTitle: {
        vi: 'Cẩm nang Bước 2 · Tính năng, Phong cách & Ngân sách',
        en: 'Step 2 Guide · Features, Visual Style & Budget',
      },
      intro: {
        vi: 'Toàn bộ mục ở Bước 2 đều linh hoạt. Bạn có thể bấm "Xem mẫu trực tiếp" ngay trên từng thẻ phong cách để nhìn tận mắt trước khi chọn.',
        en: 'Everything in Step 2 is optional. Tap "Live Demo" on any visual style card to inspect a real interactive layout before selecting.',
      },
      entries: [
        {
          id: 's2-style',
          title: { vi: 'Xem trước 6 phong cách giao diện thực tế', en: 'Preview 6 live interface styles' },
          quickSummary: {
            vi: 'Không cần tưởng tượng bằng chữ — bấm "Xem mẫu trực tiếp" để trải nghiệm ngay 5 giao diện mẫu trên cùng tên miền ytuongkh.duyvo.win.',
            en: 'Skip guesswork — tap "Live Demo" to preview all 5 interactive layouts right on ytuongkh.duyvo.win without losing your draft.',
          },
          example: {
            vi: 'Thích sự tinh tế sang trọng cho resort/thẩm mỹ? Hãy bấm thử mẫu "Sang trọng & Cao cấp".',
            en: 'Need refined hospitality elegance? Preview "Luxury & Editorial" and click Apply.',
          },
          tip: {
            vi: 'Bạn chỉ nên chọn tối đa 2 màu chủ đạo (1 màu nền/chính + 1 màu nút nhấn) để website nhìn sang và dễ đọc.',
            en: 'Stick to 1–2 dominant colors (primary + accent CTA) for crisp visual hierarchy.',
          },
          demoStyleId: 'luxury_premium',
        },
        {
          id: 's2-cms-seo',
          title: { vi: 'Hiểu nhanh CMS, SEO và Tên miền', en: 'CMS, SEO & Domain in plain English' },
          quickSummary: {
            vi: 'CMS giúp bạn tự đăng bài như Facebook; SEO giúp Google dễ tìm thấy; Tên miền là địa chỉ trang web (ví dụ: tencongty.vn).',
            en: 'CMS lets you edit posts without code; SEO helps Google index you; Domain is your web address (e.g., yourbrand.com).',
          },
          example: {
            vi: 'Nếu chưa mua tên miền, chọn "Chưa có (nhờ tư vấn mua)" để chúng tôi tra cứu tên đẹp chính chủ giúp bạn.',
            en: 'No domain yet? Choose "No domain yet" and we will check available names for you.',
          },
          tip: {
            vi: 'Ảnh tải lên nên dưới 2MB để trình duyệt lưu nháp mượt trên điện thoại.',
            en: 'Keep uploaded reference images under 2MB for snappy mobile preview and draft saving.',
          },
        },
      ],
    },
    frontend_step3: {
      pageTitle: {
        vi: 'Cẩm nang Bước 3 · Ghi chú & Hoàn tất gửi',
        en: 'Step 3 Guide · Final Notes & Confirmation',
      },
      intro: {
        vi: 'Kiểm tra nhanh các lựa chọn trước khi gửi. Sau khi gửi thành công, bạn có thể tải file tóm tắt về máy và chúng tôi sẽ gửi link Demo qua Zalo hoặc email.',
        en: 'Review your summary before submitting. You can download a clean .txt summary right away while we prepare your Demo link.',
      },
      entries: [
        {
          id: 's3-notes',
          title: { vi: 'Nên ghi gì vào ô Ghi chú tự do?', en: 'What helps most in Freeform Notes?' },
          quickSummary: {
            vi: 'Chia sẻ điều khiến bạn chưa hài lòng ở website cũ (nếu có) hoặc 1 chi tiết quan trọng nhất bạn muốn thấy trên bản Demo.',
            en: 'Mention pain points with your current website or the #1 thing customers keep asking you on chat.',
          },
          example: {
            vi: '“Khách hay mở link từ Zalo trên điện thoại, muốn nút gọi và bảng giá nằm ngay đầu trang.”',
            en: '“Most visitors open links from mobile chat — keep pricing and the booking button immediately visible.”',
          },
          tip: {
            vi: 'Gửi yêu cầu hoàn toàn miễn phí và không ràng buộc chi phí cho tới khi bạn xem và ưng ý bản Demo.',
            en: 'Submitting this brief is completely free with zero obligation until you review your Demo.',
          },
        },
      ],
    },
    frontend_thankyou: {
      pageTitle: {
        vi: 'Bước tiếp theo sau khi gửi yêu cầu',
        en: 'What Happens Next',
      },
      intro: {
        vi: 'Yêu cầu của bạn đã được lưu an toàn vào hệ thống. Đây là lộ trình nhận bản Demo giao diện:',
        en: 'Your brief is safely stored. Here is how you will receive your interactive Demo:',
      },
      entries: [
        {
          id: 'ty-next',
          title: { vi: 'Nhận link bản Demo trong 24–48 giờ', en: 'Interactive Demo within 24–48 hours' },
          quickSummary: {
            vi: 'Chúng tôi sẽ gửi đường link xem thử trực tiếp qua Zalo hoặc email bạn đã đăng ký để bạn bấm trải nghiệm ngay trên điện thoại.',
            en: 'We will reach out via Zalo or email with a live interactive link you can test on mobile and desktop.',
          },
          example: {
            vi: 'Bạn có thể lưu lại Mã hồ sơ hoặc bấm "Tải bản tóm tắt yêu cầu" để tiện đối chiếu khi trao đổi.',
            en: 'Keep your Request Code or download the .txt summary for easy reference during our follow-up.',
          },
          tip: {
            vi: 'Nếu muốn bổ sung thêm ý tưởng mới, bạn chỉ cần nhắn kèm Mã hồ sơ qua Zalo.',
            en: 'Need to add details later? Just reference your Request Code when we message you.',
          },
        },
      ],
    },
  },
  tooltips: {
    websiteType: {
      title: { vi: 'Loại hình Website / Webapp là gì?', en: 'What is Website / Webapp Type?' },
      explanation: {
        vi: 'Đây là kiểu trang web chính giúp phục vụ mục tiêu kinh doanh của bạn. Nếu chưa chắc hợp kiểu nào, cứ chọn "Chưa rõ / Nhờ tư vấn".',
        en: 'The primary structure that fits your business goal. If unsure, pick "Not sure / Need advice".',
      },
      example: {
        vi: 'Quán spa cần khách chọn giờ hẹn → chọn "Web Đặt lịch & Dịch vụ". Shop bán hàng online → chọn "Web Bán hàng".',
        en: 'A spa taking appointments → "Booking & Service Portal". An online shop → "Online Store".',
      },
    },
    features: {
      title: { vi: 'Chọn tính năng mong muốn', en: 'Choosing Desired Features' },
      explanation: {
        vi: 'Tích chọn nhiều tiện ích bạn muốn khách dùng được trên web. Đừng lo nếu chọn thiếu — chúng tôi sẽ rà soát lại cùng bạn.',
        en: 'Select any capabilities you want visitors to use. We will review and refine the list with you.',
      },
      example: {
        vi: 'Hầu hết website dịch vụ đều cần "Form liên hệ / Đặt lịch" và "Nút chat Zalo / Messenger".',
        en: 'Most service websites start with "Contact & Booking Form" and "Quick Chat".',
      },
    },
    cms: {
      title: { vi: 'Quản trị bài viết (CMS) là gì?', en: 'What is Content Management (CMS)?' },
      explanation: {
        vi: 'Là trang quản lý riêng giúp bạn tự đăng bài mới, đổi ảnh, sửa bảng giá dễ như đăng Facebook mà không cần biết lập trình.',
        en: 'A simple admin panel so you can publish posts, swap photos, and edit prices yourself without coding.',
      },
      example: {
        vi: 'Cuối tuần bạn muốn đăng tin khuyến mãi mới hoặc thêm 1 sản phẩm lên trang chủ chỉ trong 2 phút.',
        en: 'Publish a weekend promotion or add a new service package to your homepage in two minutes.',
      },
    },
    seo: {
      title: { vi: 'Tối ưu SEO cơ bản là gì?', en: 'What is Core SEO Optimization?' },
      explanation: {
        vi: 'Sắp xếp tiêu đề, mô tả và tốc độ tải trang đúng chuẩn để khi khách tìm tên dịch vụ trên Google, web của bạn dễ xuất hiện hơn.',
        en: 'Clean page titles, meta descriptions, and fast loading so Google indexes your brand cleanly.',
      },
      example: {
        vi: 'Khi khách tìm tên thương hiệu hoặc dịch vụ của bạn trên Google, trang web hiển thị rõ tiêu đề và ảnh đại diện đẹp.',
        en: 'When clients search your brand name on Google, your site appears with a clean title and preview.',
      },
    },
    visualStyle: {
      title: { vi: 'Phong cách giao diện & Tông màu', en: 'Visual Style & Brand Colors' },
      explanation: {
        vi: 'Là cảm giác đầu tiên khi khách mở website. Bạn có thể bấm "Xem mẫu trực tiếp" trên từng thẻ để xem giao diện thật trước khi chọn.',
        en: 'The first visual impression of your brand. Click "Live Demo" on any card to preview a real interactive layout.',
      },
      example: {
        vi: 'Logo của bạn màu xanh navy và đỏ đô → chọn 2 màu này để tiêu đề và nút bấm đồng bộ nhận diện.',
        en: 'If your logo uses navy and crimson, selecting both keeps headlines and CTAs cohesive.',
      },
    },
    referenceLinks: {
      title: { vi: 'Link web mẫu yêu thích để làm gì?', en: 'Why share Reference Websites?' },
      explanation: {
        vi: 'Gửi 1–3 trang web bất kỳ bạn thấy đẹp hoặc dễ dùng (không cần cùng ngành), kèm 1 câu ngắn bạn thích điểm gì ở đó.',
        en: 'Share 1–3 sites whose look or usability you admire (any industry) plus one short note on what you like.',
      },
      example: {
        vi: 'Gửi link một trang web nước ngoài kèm ghi chú "Thích ảnh lớn rõ nét và nút đặt lịch rất dễ thấy".',
        en: 'Paste a hotel site URL and note "Love the spacious photos and easy booking bar".',
      },
    },
    domain: {
      title: { vi: 'Tên miền (Domain) là gì?', en: 'What is a Domain Name?' },
      explanation: {
        vi: 'Tên miền là địa chỉ của website trên internet — dòng chữ khách gõ vào trình duyệt để mở trang web của bạn.',
        en: 'Your website address on the internet that people type into their browser to visit you.',
      },
      example: {
        vi: 'ytuongkh.duyvo.win hoặc tencongty.vn. Nếu chưa mua, chúng tôi hỗ trợ kiểm tra tên đẹp và hướng dẫn đăng ký chính chủ.',
        en: 'ytuongkh.duyvo.win or yourcompany.com. If you need one, we help check availability.',
      },
    },
    maintenanceBudget: {
      title: { vi: 'Ngân sách duy trì hằng năm dùng làm gì?', en: 'What does Annual Maintenance cover?' },
      explanation: {
        vi: 'Giống phí duy trì cửa hàng, website cần khoản nhỏ mỗi năm cho tên miền, chỗ lưu trữ (Hosting) chạy 24/7 và bảo trì kỹ thuật.',
        en: 'Covers annual domain renewal, 24/7 cloud hosting, SSL security, and ongoing technical upkeep.',
      },
      example: {
        vi: 'Gói dưới 2 triệu/năm hợp web giới thiệu nhỏ; gói 2–5 triệu/năm hợp web bán hàng cần sao lưu định kỳ.',
        en: 'Essential (<2M/yr) fits brochure sites; Standard (2–5M/yr) suits active stores with backups.',
      },
    },
    freeformNotes: {
      title: { vi: 'Bạn có thể ghi gì ở mục này?', en: 'What can you write here?' },
      explanation: {
        vi: 'Mọi mong muốn riêng, vấn đề đang gặp với web cũ hoặc ý tưởng đặc biệt — cứ viết tự nhiên như đang nhắn tin.',
        en: 'Any custom workflow, frustration with your old site, or special feature request in plain words.',
      },
      example: {
        vi: '“Web cũ mở trên điện thoại bị vỡ chữ, muốn web mới tải nhanh khi gửi link qua Zalo.”',
        en: '“Our old site is slow on mobile; we need fast loading when sharing links over chat.”',
      },
    },
  },
};

export function mergeSiteSettings(
  remote?: Partial<PublicSiteSettings> | null
): PublicSiteSettings {
  if (!remote) return DEFAULT_SITE_SETTINGS;
  return {
    ...DEFAULT_SITE_SETTINGS,
    ...remote,
    compression: {
      ...DEFAULT_SITE_SETTINGS.compression,
      ...(remote.compression || {}),
    },
    security: {
      ...DEFAULT_SITE_SETTINGS.security,
      ...(remote.security || {}),
    },
    analytics: {
      ...DEFAULT_SITE_SETTINGS.analytics!,
      ...(remote.analytics || {}),
    },
    seasonalTheme: mergeSeasonalThemeConfig(remote.seasonalTheme),
    seo: sanitizeSeoConfig(remote.seo),
    completedProjects: Array.isArray(remote.completedProjects)
      ? remote.completedProjects
      : DEFAULT_SITE_SETTINGS.completedProjects,
    frontendCms: mergeFrontendCmsConfig(remote.frontendCms),
    customFlags: Array.isArray(remote.customFlags)
      ? remote.customFlags
      : DEFAULT_SITE_SETTINGS.customFlags,
  };
}

export function mergeSeasonalThemeConfig(
  remote?: Partial<SeasonalThemeConfig> | null
): SeasonalThemeConfig {
  const base = DEFAULT_SITE_SETTINGS.seasonalTheme!;
  if (!remote) return base;
  const validSeasons = new Set(['spring', 'summer', 'autumn', 'winter']);
  const filteredSeasons = Array.isArray(remote.enabledSeasons)
    ? remote.enabledSeasons.filter((s): s is SeasonalThemeConfig['fixedSeason'] =>
        validSeasons.has(s)
      )
    : base.enabledSeasons;
  const parsedInterval = Number(remote.intervalMinutes);
  const clampedInterval =
    Number.isFinite(parsedInterval) && parsedInterval >= 0.25 && parsedInterval <= 1440
      ? Math.round(parsedInterval * 100) / 100
      : base.intervalMinutes;

  return {
    ...base,
    ...remote,
    intervalMinutes: clampedInterval,
    enabledSeasons: filteredSeasons.length > 0 ? filteredSeasons : base.enabledSeasons,
    fixedSeason: validSeasons.has(remote.fixedSeason || '')
      ? (remote.fixedSeason as SeasonalThemeConfig['fixedSeason'])
      : base.fixedSeason,
    timeWindows:
      Array.isArray(remote.timeWindows) && remote.timeWindows.length > 0
        ? remote.timeWindows
        : base.timeWindows,
  };
}

export function mergeCatalog(remote?: Partial<CatalogConfig> | null): CatalogConfig {
  if (!remote) return DEFAULT_CATALOG;

  const mergedWebsiteTypes =
    Array.isArray(remote.websiteTypes) && remote.websiteTypes.length > 0
      ? [...remote.websiteTypes]
      : [...DEFAULT_CATALOG.websiteTypes];
  if (!mergedWebsiteTypes.some((w) => w.id === 'nail_spa')) {
    const defNailSpa = DEFAULT_CATALOG.websiteTypes.find((w) => w.id === 'nail_spa');
    if (defNailSpa) {
      const unsureIdx = mergedWebsiteTypes.findIndex((w) => w.id === 'unsure');
      if (unsureIdx >= 0) mergedWebsiteTypes.splice(unsureIdx, 0, defNailSpa);
      else mergedWebsiteTypes.push(defNailSpa);
    }
  }

  const mergedGoals =
    Array.isArray(remote.primaryGoals) && remote.primaryGoals.length > 0
      ? [...remote.primaryGoals]
      : [...DEFAULT_CATALOG.primaryGoals];
  if (!mergedGoals.some((g) => g.id === 'goal_other')) {
    const defOther = DEFAULT_CATALOG.primaryGoals.find((g) => g.id === 'goal_other');
    if (defOther) {
      const unsureIdx = mergedGoals.findIndex((g) => g.id === 'goal_unsure');
      if (unsureIdx >= 0) mergedGoals.splice(unsureIdx, 0, defOther);
      else mergedGoals.push(defOther);
    }
  }

  const mergedTimelines =
    Array.isArray(remote.timelines) && remote.timelines.length > 0
      ? [...remote.timelines]
      : [...DEFAULT_CATALOG.timelines];
  if (!mergedTimelines.some((item) => item.id === 'asap')) {
    const defAsap = DEFAULT_CATALOG.timelines.find((item) => item.id === 'asap');
    if (defAsap) mergedTimelines.unshift(defAsap);
  }

  const mergedFeatures =
    Array.isArray(remote.features) && remote.features.length > 0
      ? [...remote.features]
      : [...DEFAULT_CATALOG.features];
  if (!mergedFeatures.some((f) => f.id === 'ai_web_automation')) {
    const defAuto = DEFAULT_CATALOG.features.find((f) => f.id === 'ai_web_automation');
    if (defAuto) {
      const unsureIdx = mergedFeatures.findIndex((f) => f.id === 'unsure_features');
      if (unsureIdx >= 0) mergedFeatures.splice(unsureIdx, 0, defAuto);
      else mergedFeatures.push(defAuto);
    }
  }

  const mergedVisualStyles =
    Array.isArray(remote.visualStyles) && remote.visualStyles.length > 0
      ? [...remote.visualStyles]
      : [...DEFAULT_CATALOG.visualStyles];
  if (!mergedVisualStyles.some((s) => s.id === 'nail_spa_beauty')) {
    const defNailStyle = DEFAULT_CATALOG.visualStyles.find((s) => s.id === 'nail_spa_beauty');
    if (defNailStyle) {
      const unsureIdx = mergedVisualStyles.findIndex((s) => s.id === 'unsure_style');
      if (unsureIdx >= 0) mergedVisualStyles.splice(unsureIdx, 0, defNailStyle);
      else mergedVisualStyles.push(defNailStyle);
    }
  }

  const mergedIndustries =
    Array.isArray(remote.industrySuggestions) && remote.industrySuggestions.length > 0
      ? [...remote.industrySuggestions]
      : [...DEFAULT_CATALOG.industrySuggestions];
  if (!mergedIndustries.some((ind) => ind.vi.toLowerCase().includes('nail'))) {
    mergedIndustries.unshift(DEFAULT_CATALOG.industrySuggestions[0]);
  }

  return {
    ...DEFAULT_CATALOG,
    ...remote,
    websiteTypes: mergedWebsiteTypes,
    primaryGoals: mergedGoals,
    timelines: mergedTimelines,
    features: mergedFeatures,
    visualStyles: mergedVisualStyles,
    presetColors:
      Array.isArray(remote.presetColors) && remote.presetColors.length > 0
        ? remote.presetColors
        : DEFAULT_CATALOG.presetColors,
    domainOptions:
      Array.isArray(remote.domainOptions) && remote.domainOptions.length > 0
        ? remote.domainOptions
        : DEFAULT_CATALOG.domainOptions,
    designBudgets:
      Array.isArray(remote.designBudgets) && remote.designBudgets.length > 0
        ? remote.designBudgets
        : DEFAULT_CATALOG.designBudgets,
    maintenanceBudgets:
      Array.isArray(remote.maintenanceBudgets) && remote.maintenanceBudgets.length > 0
        ? remote.maintenanceBudgets
        : DEFAULT_CATALOG.maintenanceBudgets,
    industrySuggestions: mergedIndustries,
  };
}

export function mergePublicPlaybook(
  remote?: Partial<PublicPlaybookConfig> | null
): PublicPlaybookConfig {
  if (!remote) return DEFAULT_PUBLIC_PLAYBOOK;
  return {
    schemaVersion: remote.schemaVersion ?? DEFAULT_PUBLIC_PLAYBOOK.schemaVersion,
    pages: {
      ...DEFAULT_PUBLIC_PLAYBOOK.pages,
      ...(remote.pages || {}),
    },
    tooltips: {
      ...DEFAULT_PUBLIC_PLAYBOOK.tooltips,
      ...(remote.tooltips || {}),
    },
  };
}

