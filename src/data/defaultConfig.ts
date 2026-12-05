import {
  AdminIntegrationsSettings,
  CatalogConfig,
  ContactChannel,
  LocalizedText,
  PublicPlaybookConfig,
  PublicSiteSettings,
  SeasonalThemeConfig,
} from '../types/ideaForm';
import { DEFAULT_SEO_CONFIG, sanitizeSeoConfig } from '../edge/seoEngine';
import {
  DEFAULT_COMPLETED_PROJECTS,
  sanitizeCompletedProjectsList,
} from '../edge/portfolioScraperEngine';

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
    mode: 'interval_cycle',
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
    enableAmbientParticles: true,
    syncWithCloudflareEdge: true,
    cycleAnchorMs: 1735689600000,
  },
  seo: DEFAULT_SEO_CONFIG,
  completedProjects: DEFAULT_COMPLETED_PROJECTS,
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
        vi: 'Kiểm tra nhanh các lựa chọn trước khi gửi. Sau khi gửi thành công, bạn có thể tải file tóm tắt về máy và chúng tôi sẽ gửi link Demo qua Zalo/SĐT.',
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
            vi: 'Chúng tôi sẽ gửi đường link xem thử trực tiếp qua Zalo/SĐT bạn đã đăng ký để bạn bấm trải nghiệm ngay trên điện thoại.',
            en: 'We will reach out via your provided phone/Zalo with a live interactive link you can test on mobile and desktop.',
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

export const DEFAULT_ADMIN_SETTINGS: AdminIntegrationsSettings = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  webhookUrl: 'https://script.google.com/macros/s/DEMO-SANDBOX-TEMP-WEBHOOK/exec',
  webhookDeliveryMode: 'direct_gas',
  enableAutoWebhook: true,
  defaultPrdLanguage: 'bilingual',
  securityEdge: {
    enablePiiEncryption: true,
    enableAntiScraper: true,
    enableEdgeRateLimit: true,
    rateLimitMaxRequestsPerMinute: 20,
    enableTurnstileVerification: false,
    allowedWebhookHosts: [
      'script.google.com',
      'script.googleusercontent.com',
      'hook.eu2.make.com',
      'hook.us1.make.com',
    ],
    enableMockDataFallback: true,
    simulateAiInMockMode: true,
    simulateWebhookInMockMode: true,
    productionDomain: 'ytuongkh.duyvo.win',
    cloudflareWorkerName: 'ytuongkh-duyvo-win',
    cloudflareAccountId: 'cf-sandbox-account-demo-0001',
    cloudflareZoneId: 'cf-sandbox-zone-ytuongkh-0001',
    firebaseProjectIdRef: 'gen-lang-client-0128606853',
    geminiSecretVarName: 'GEMINI_API_KEY',
    encryptionSecretVarName: 'ENCRYPTION_MASTER_KEY',
    turnstileSecretVarName: 'TURNSTILE_SECRET_KEY',
    cronSecretVarName: 'CRON_SECRET',
  },
  demoFactory: {
    approvalMode: 'manual',
    requireEmailVerification: true,
    autoBuildMinScore: 70,
    maxFreeDemosPerContact: 1,
    demoTtlDays: 7,
    emailProvider: 'both',
    superAdminEmail: 'duyvothucduong@gmail.com',
    senderEmail: 'noreply@duyvo.win',
    wildcardBaseDomain: 'duyvo.win',
    githubEnabled: false,
    githubOwner: '',
    githubRepo: '',
    githubBaseBranch: 'main',
    autoSilentAnalysisOnLoad: true,
    aiStudioWorkspaceEmail: 'quocduy240@gmail.com',
    cloudflareAutoDeployEnabled: false,
  },
  aiOrchestration: {
    masterEnabled: true,
    budget: {
      enabled: true,
      dailyTokenLimit: 120000,
      monthlyTokenLimit: 2500000,
      autoDowngradeThresholdPct: 80,
      pauseLowPriorityOnCap: true,
      enableHashCache: true,
      cacheTtlHours: 72,
      ecoModel: 'gemini-3.1-flash-lite',
      standardModel: 'gemini-4-hydrogen',
      deepModel: 'gemini-4-hydrogen',
    },
    cron: {
      enabled: true,
      cronExpression: '0 1 * * *',
      timezone: 'Asia/Ho_Chi_Minh',
      runDigestOnCron: true,
      runBackgroundTriageOnCron: true,
      maxItemsPerCycle: 10,
    },
    agents: [
      {
        id: 'triage_spam',
        enabled: true,
        tier: 'eco',
        priority: 'low',
        backgroundEligible: true,
        name: {
          vi: 'Agent Lọc Spam & Phân loại Lead',
          en: 'Spam Filter & Lead Triage Agent',
        },
        description: {
          vi: 'Chạy nền bằng model siêu tiết kiệm để gắn nhãn độ nghiêm túc, ngành nghề và lọc nội dung rác.',
          en: 'Background eco-tier agent that flags lead intent, industry fit, and potential spam at minimal token cost.',
        },
      },
      {
        id: 'brief_analyzer',
        enabled: true,
        tier: 'standard',
        priority: 'normal',
        backgroundEligible: false,
        name: {
          vi: 'Agent Phân tích Hồ sơ & Đề xuất Giải pháp',
          en: 'Brief Analyzer & Solution Proposer',
        },
        description: {
          vi: 'Đọc toàn bộ hồ sơ khách hàng, chỉ ra điểm còn thiếu, đề xuất cấu trúc trang, báo giá sơ bộ và kịch bản nhắn Zalo.',
          en: 'Analyzes client briefs, identifies missing requirements, and proposes sitemap, estimate tier, and Zalo follow-up.',
        },
      },
      {
        id: 'executive_digest',
        enabled: true,
        tier: 'standard',
        priority: 'low',
        backgroundEligible: true,
        name: {
          vi: 'Agent Tổng hợp Báo cáo Định kỳ (Cron)',
          en: 'Scheduled Executive Digest Agent',
        },
        description: {
          vi: 'Tự động tổng hợp xu hướng khách hàng, nhóm ngành tiềm năng và tỷ lệ chuyển đổi theo lịch định kỳ.',
          en: 'Generates periodic summaries of incoming client trends, top industries, and action priorities on schedule.',
        },
      },
      {
        id: 'architecture_advisor',
        enabled: true,
        tier: 'deep',
        priority: 'high',
        backgroundEligible: false,
        name: {
          vi: 'Agent Tư vấn Kiến trúc & Lộ trình Kỹ thuật',
          en: 'Deep Architecture & Roadmap Advisor',
        },
        description: {
          vi: 'Chỉ kích hoạt theo yêu cầu Admin cho dự án webapp phức tạp để đề xuất mô hình dữ liệu, API và lộ trình sprint.',
          en: 'On-demand deep reasoning agent for complex webapps producing data models, integrations, and sprint milestones.',
        },
      },
    ],
  },
  customConfigs: [
    {
      id: 'bcfg-1',
      key: 'studio_brand_owner',
      value: 'Duy Vo Studio (ytuongkh.duyvo.win)',
      description: 'Tên đơn vị triển khai hiển thị trong tài liệu PRD xuất ra',
    },
    {
      id: 'bcfg-2',
      key: 'prd_target_stack',
      value: 'React + TypeScript + Tailwind CSS + Cloudflare Workers',
      description: 'Stack kỹ thuật mặc định chèn vào mục Chỉ dẫn triển khai của file PRD .md',
    },
  ],
  backendPlaybook: {
    submissions: {
      pageTitle: {
        vi: 'Cẩm nang Tab Hồ sơ Khách hàng',
        en: 'Submissions Tab Playbook',
      },
      intro: {
        vi: 'Quản lý toàn bộ yêu cầu khách gửi từ Frontend, cập nhật tiến độ xử lý và xuất file PRD .md để dựng bản Demo nhanh.',
        en: 'Track incoming client briefs from Firestore, update pipeline status, and export Markdown PRDs in VI, EN, or Bilingual.',
      },
      entries: [
        {
          id: 'adm-sub-1',
          title: {
            vi: 'Luồng Tốc Hành 4 Chạm: Copy .md → AI Studio → GitHub → Cloudflare → Demo Live',
            en: '4-Hop Express Flow: Copy .md → AI Studio → GitHub → Cloudflare → Live Demo',
          },
          quickSummary: {
            vi: 'Hệ thống tự đọc hồ sơ khách để cấu hình sẵn Workers + D1 + KV + R2 cùng các dịch vụ Cloudflare phù hợp dự án (Turnstile, Rate Limit, Cron, Images CDN, Queues, Durable Objects, Stream...) ngay trong file .md 1-shot kèm Clean Architecture 3 lớp & Widget Góp ý /gop-y.',
            en: 'Auto-configures Workers + D1 + KV + R2 plus project-specific Cloudflare services (Turnstile, Rate Limit, Cron, Images CDN, Queues, DO, Stream) inside a 1-shot Clean Architecture .md ready for GitHub → Cloudflare Workers Builds.',
          },
          example: {
            vi: 'Bấm "Copy .md & Mở AI Studio" → dán 1 lần → bấm Push to GitHub → nối Cloudflare Workers Builds (npm run build / npx wrangler deploy) → Worker tự bootstrap D1 là Demo WebApp chạy LIVE ngay!',
            en: 'Click "Copy .md & Open AI Studio" → paste once → Push to GitHub → connect Cloudflare Workers Builds → auto-bootstrap D1 → Demo WebApp is live immediately.',
          },
          tip: {
            vi: 'Có thể bật/tắt tùy chọn các dịch vụ Cloudflare bổ sung trực tiếp ở Bước 01 trong Modal — wrangler.jsonc và src/worker/env.ts trong file .md cập nhật tức thì.',
            en: 'Toggle any optional Cloudflare add-on in Step 01 of the Modal to instantly regenerate wrangler.jsonc and Worker Env contracts.',
          },
        },
        {
          id: 'adm-sub-2',
          title: {
            vi: 'Tùy chọn CLI song song (init-cf-project.sh) & Kiểm định QA 6 Trụ Cột',
            en: 'Optional Parallel CLI (init-cf-project.sh) & 6-Pillar QA Audit',
          },
          quickSummary: {
            vi: 'Nếu muốn điền sẵn D1_ID + KV_ID thật trước khi Push GitHub, chạy lệnh init-cf-project.sh demo-<slug> → dán log vào Bước 02 để Regex tự điền vào wrangler.jsonc; trước khi bàn giao có thể chạy nhanh QA 6 Trụ Cột (Temp 0.1–0.2).',
            en: 'Optionally run init-cf-project.sh demo-<slug> and paste terminal logs in Step 02 to inject real D1/KV/R2 IDs before deploying, then run 6-Pillar QA.',
          },
          example: {
            vi: 'Mọi dịch vụ nâng cao (Queues, Email Routing, Turnstile, Stream) đều có Adapter dự phòng an toàn (Zero-Crash Fallback) nên không bao giờ lỗi 500 trên gói Cloudflare Free.',
            en: 'All add-on services use graceful Clean Architecture adapters so deployments never crash on Cloudflare Free plans.',
          },
          tip: {
            vi: 'ADMIN_TOKEN luôn chỉ lưu cục bộ trình duyệt Dev và nạp bằng Cloudflare Secrets — tuyệt đối không ghi lên Firestore hay Git.',
            en: 'ADMIN_TOKEN stays strictly in local dev storage and Cloudflare Secrets — never exposed to public databases.',
          },
        },
        {
          id: 'adm-sub-3',
          title: {
            vi: 'Bước 05–06: Tự Quét Demo Live → Thư viện Dự án & Xuất .md Tinh chỉnh theo Góp ý Khách',
            en: 'Steps 05–06: Auto-Scan Demo → Portfolio Library & Client Feedback → Refinement .md',
          },
          quickSummary: {
            vi: 'Bấm "Quét Demo Live & Lưu Thư viện" (code thuần 100%) để gắn tự động thông tin khách + gửi Zalo. Khi khách comment góp ý trên Demo, mở Bước 05 để xuất ngay file refine-demo-...-v2-aistudio.md copy dán AI Studio cập nhật tức thì trước chốt đơn.',
            en: 'Click "Scan Demo Live & Save Library" (100% pure code) + send Zalo. When client comments arrive, open Step 05 to generate refine-demo-...-v2-aistudio.md for instant AI Studio updates.',
          },
          example: {
            vi: 'Mọi góp ý từ Comment ghim điểm, trang /gop-y và ghi chú Zalo được gom theo mức ưu tiên P0/P1/P2 kèm chỉ thị Anti-Regression để AI Studio sửa chính xác không làm hỏng code cũ.',
            en: 'Aggregates pinned comments, /gop-y entries, and Zalo notes by priority (P0/P1/P2) with strict anti-regression guardrails.',
          },
          tip: {
            vi: 'Sau khi deploy lại đợt tinh chỉnh v2/v3, bấm "Copy tin Zalo báo đã sửa" ngay dưới khung .md để báo khách duyệt và chốt chuyển sang tên miền chính thức.',
            en: 'After re-deploying each refinement round, use the 1-click Zalo update message to get final sign-off and switch to the production domain.',
          },
        },
      ],
    },
    config: {
      pageTitle: {
        vi: 'Cẩm nang Tab Cấu hình Hệ thống',
        en: 'System Config & Flags Playbook',
      },
      intro: {
        vi: 'Nơi quản lý tập trung mọi thông số vận hành, Webhook bảo mật và các cờ bật/tắt tính năng cho Frontend mà không cần sửa code.',
        en: 'Centralized place for site settings, private Webhook URL, feature toggles, and extensible key-value parameters.',
      },
      entries: [
        {
          id: 'adm-cfg-1',
          title: { vi: 'Cách gắn Webhook nhận thông báo tức thì', en: 'Connecting a Webhook (Sheets / Make / Telegram)' },
          quickSummary: {
            vi: 'Dán URL Google Apps Script hoặc Make.com vào ô Webhook URL (lưu riêng trong collection bảo mật chỉ Admin đọc được).',
            en: 'Paste your Google Apps Script or Make.com endpoint. Stored in admin-only Firestore collection so visitors never see it.',
          },
          example: {
            vi: 'URL Google Apps Script dạng: https://script.google.com/macros/s/.../exec',
            en: 'Example Make webhook: https://hook.eu2.make.com/xxxxxxxx',
          },
          tip: {
            vi: 'Khi nâng cấp thêm tính năng mới sau này, dùng mục "Thông số mở rộng (Key-Value)" để lưu cấu hình ngay mà không cần đổi cấu trúc DB.',
            en: 'Use Custom Key-Value Entries to store new flags or parameters cleanly as your platform grows.',
          },
        },
      ],
    },
    catalog: {
      pageTitle: {
        vi: 'Cẩm nang Tab Danh mục & Link Demo',
        en: 'Catalog & Demo Links Playbook',
      },
      intro: {
        vi: 'Chỉnh sửa tên/mô tả song ngữ Anh-Việt cho từng lựa chọn trên Frontend và gắn link Demo trực quan để khách bấm xem hiểu ngay.',
        en: 'Edit bilingual VI/EN labels for form options, toggle visibility, and map internal or custom live Demo URLs.',
      },
      entries: [
        {
          id: 'adm-cat-1',
          title: { vi: 'Dùng trang Demo nội bộ hay gắn link ngoài?', en: 'Built-in Demo pages vs Custom URLs' },
          quickSummary: {
            vi: 'Mặc định 6 phong cách (gồm cả Nail & Spa) đều gắn sẵn trang Demo tương tác dùng chung tên miền ytuongkh.duyvo.win. Nếu bạn có web thực tế muốn khoe, chỉ cần dán vào ô "Link Demo ngoài".',
            en: 'All 6 styles (including Nail & Spa) ship with interactive demos on ytuongkh.duyvo.win. Paste a Custom Demo URL anytime to override with a live client site.',
          },
          example: {
            vi: 'Bấm nút "Copy link Zalo" cạnh từng phong cách để lấy đường dẫn https://ytuongkh.duyvo.win/?demo=luxury_premium&lang=vi gửi thẳng cho khách.',
            en: 'Click "Copy Zalo Link" to share https://ytuongkh.duyvo.win/?demo=luxury_premium&lang=en directly with prospects.',
          },
          tip: {
            vi: 'Luôn điền đủ cả Tiếng Việt và Tiếng Anh để giao diện khách chuyển đổi ngôn ngữ không bị trống chữ.',
            en: 'Fill both VI and EN fields so switching languages stays seamless across every option.',
          },
        },
      ],
    },
    playbook: {
      pageTitle: {
        vi: 'Cẩm nang Tab Biên tập Hướng dẫn',
        en: 'Contextual Playbook Editor Guide',
      },
      intro: {
        vi: 'Cập nhật nhanh nội dung "Cẩm nang bước này" và các hộp giải thích dấu (?) ở Frontend cũng như hướng dẫn vận hành Backend.',
        en: 'Customize step-by-step client help drawers and (?) technical tooltips in both Vietnamese and English.',
      },
      entries: [
        {
          id: 'adm-pb-1',
          title: { vi: 'Nguyên tắc viết cẩm nang dễ hiểu cho khách', en: 'Writing jargon-free client help' },
          quickSummary: {
            vi: 'Mỗi mục nên viết theo công thức 3 phần ngắn: 1 câu giải thích dễ hiểu + 1 ví dụ đời thực + 1 mẹo chọn nhanh.',
            en: 'Follow the 3-part formula: 1 plain sentence + 1 real-life example + 1 quick selection tip.',
          },
          example: {
            vi: 'Thay vì nói "Headless CMS API", hãy viết: "Trang quản trị giúp bạn tự đăng bài dễ như Facebook".',
            en: 'Instead of "Headless CMS", write: "An admin panel to publish news and edit prices without coding".',
          },
          tip: {
            vi: 'Bấm "Lưu cẩm nang" sẽ cập nhật tức thì lên Frontend cho tất cả khách hàng đang truy cập.',
            en: 'Clicking Save immediately updates the live Frontend help drawer for all visitors.',
          },
        },
      ],
    },
    ai_agents: {
      pageTitle: {
        vi: 'Cẩm nang Tab AI Agents & Ngân sách Token',
        en: 'AI Agents & Token Budget Playbook',
      },
      intro: {
        vi: 'Điều phối các AI Agent theo dạng module cắm-rút, định tuyến 3 tầng model và đặt trần ngân sách để tối ưu chi phí vận hành dài hạn.',
        en: 'Orchestrate modular AI agents with 3-tier model routing, hash caching, token caps, and scheduled Cron cycles.',
      },
      entries: [
        {
          id: 'adm-ai-1',
          title: { vi: 'Nguyên tắc tiết kiệm Token tự động 3 tầng', en: 'How 3-tier Token Cost Optimization works' },
          quickSummary: {
            vi: 'Tác vụ nền/lọc spam dùng model siêu nhẹ (Eco); phân tích hồ sơ dùng model cân bằng (Standard); khi đạt ngưỡng cảnh báo (vd 80% hạn mức ngày), hệ thống tự hạ cấp xuống Eco và ưu tiên trả kết quả từ Hash Cache (0 token).',
            en: 'Background triage runs on Eco tier; brief analysis runs on Standard; above your warning threshold (e.g. 80%), non-critical tasks auto-downgrade or return 0-token cached results.',
          },
          example: {
            vi: 'Nếu Admin bấm phân tích lại cùng một hồ sơ chưa thay đổi nội dung trong vòng 72 giờ, Hash Cache trả kết quả tức thì không tốn thêm token nào.',
            en: 'Re-running an analyzer on an unchanged brief within 72h hits Hash Cache instantly at zero token cost.',
          },
          tip: {
            vi: 'Khóa GEMINI_API_KEY luôn nằm an toàn trong Cloudflare/Server Secrets — không bao giờ nhập khóa API lên trình duyệt.',
            en: 'GEMINI_API_KEY stays strictly inside server/Cloudflare Secrets and is never entered in the browser UI.',
          },
        },
      ],
    },
    security_edge: {
      pageTitle: {
        vi: 'Cẩm nang Tab Bảo mật, Nén ảnh & Hạ tầng Edge',
        en: 'Security, Compression & Edge Playbook',
      },
      intro: {
        vi: 'Quản lý tập trung mọi công tắc nén ảnh Canvas (PRD2), chế độ gửi Google Apps Script Webhook, mã hoá AES-256-GCM và lá chắn chống Bot / AI Scraper.',
        en: 'Centralized switches for PRD2 Canvas image compression, Google Apps Script webhook mode, AES-256-GCM PII encryption, and Anti-Bot / Anti-Scraper shields.',
      },
      entries: [
        {
          id: 'adm-sec-1',
          title: { vi: 'Chọn chế độ Webhook: Trực tiếp GAS hay Edge Proxy?', en: 'Webhook Mode: Direct GAS vs Edge Proxy' },
          quickSummary: {
            vi: 'Chế độ "Trực tiếp GAS (text/plain)" gửi thẳng từ trình duyệt sang Google Apps Script tránh lỗi CORS preflight (chuẩn PRD2). Chế độ "Edge Proxy" đi qua Cloudflare Worker giúp giấu hoàn toàn URL Webhook khỏi trình duyệt.',
            en: '"Direct GAS (text/plain)" posts straight to Google Apps Script without CORS preflight (PRD2). "Edge Proxy" routes through Cloudflare Worker to hide your Webhook URL completely.',
          },
          example: {
            vi: 'Khi bật mã hoá AES-256-GCM, SĐT/Zalo và Email khách hàng được mã hoá thành phong bì enc:v1:... trước khi lưu Firestore và chỉ tự động giải mã khi Admin đăng nhập.',
            en: 'With AES-256-GCM enabled, client phone and email are sealed as enc:v1:... before Firestore write and decrypted only for the signed-in Admin.',
          },
          tip: {
            vi: 'Bật đồng thời Honeypot + Time-Trap (4 giây) + Anti-AI-Scraper để chặn 95% bot tự động mà khách hàng thật không phải bấm captcha rườm rà.',
            en: 'Enable Honeypot + 4s Time-Trap + Anti-Scraper together to block automated bots invisibly without annoying real prospects.',
          },
        },
      ],
    },
    seo_studio: {
      pageTitle: {
        vi: 'Cẩm nang Tab Quản trị SEO Toàn diện (Frontend & Edge)',
        en: 'Full-Stack SEO Studio Playbook (Frontend & Edge)',
      },
      intro: {
        vi: 'Quản lý tập trung thẻ Title/Description song ngữ VI-EN, OpenGraph chia sẻ Zalo/Facebook, Schema.org JSON-LD, robots.txt và sitemap.xml động đồng bộ thẳng lên Cloudflare Edge KV.',
        en: 'Manage bilingual VI/EN meta tags, OpenGraph social cards, Schema.org JSON-LD, dynamic robots.txt, and XML sitemaps synced to Firestore and Cloudflare Edge KV.',
      },
      entries: [
        {
          id: 'adm-seo-1',
          title: {
            vi: 'Quy tắc vàng để đạt 100/100 điểm SEO chuẩn Google',
            en: 'Checklist for 100/100 Technical & On-Page SEO',
          },
          quickSummary: {
            vi: 'Giữ thẻ Title 30–60 ký tự, Meta Description 120–160 ký tự, bật Schema.org JSON-LD + FAQPage và bật Edge HTMLRewriter để bot tìm kiếm đọc được ngay từ byte đầu tiên.',
            en: 'Keep Titles 30–60 chars, Descriptions 120–160 chars, enable Schema.org JSON-LD + FAQPage, and keep Edge HTMLRewriter active for first-byte crawler visibility.',
          },
          example: {
            vi: 'Sau khi lưu, bấm kiểm tra trực tiếp /sitemap.xml và /robots.txt để xác nhận các tuyến /admin, /client, /deal luôn được khóa noindex an toàn.',
            en: 'After saving, open /sitemap.xml and /robots.txt directly to verify public URLs are listed while /admin, /client, and /deal remain blocked.',
          },
          tip: {
            vi: 'Mỗi lần bấm "Lưu & Đồng bộ Edge", cấu hình SEO sẽ cập nhật tức thì vào Firestore và Cloudflare KV mà không cần build lại code.',
            en: 'Clicking "Save & Sync Edge" updates both Firestore and Cloudflare KV instantly with zero rebuild required.',
          },
        },
      ],
    },
    portfolio_projects: {
      pageTitle: {
        vi: 'Cẩm nang Tab Dự án Web đã làm & Plugin Quét URL Code thuần',
        en: 'Completed Web Projects & Pure-Code URL Plugin Playbook',
      },
      intro: {
        vi: 'Thêm mới và biên tập các dự án web thực tế hiển thị ngoài trang chủ. Chỉ cần dán đường link web, plugin 100% code thuần tại Edge sẽ tự động bóc tách tiêu đề, mô tả, ảnh đại diện, màu thương hiệu, tính năng và kiểm tra khả năng nhúng iframe.',
        en: 'Manage live showcase websites on the homepage. Paste any HTTPS link and the 100% deterministic Edge plugin extracts title, description, cover image, theme color, headings, and iframe embed compatibility automatically.',
      },
      entries: [
        {
          id: 'adm-port-1',
          title: {
            vi: 'Thêm dự án mới trong 10 giây bằng Plugin Code thuần',
            en: 'Import a live project in 10 seconds (100% Pure Code)',
          },
          quickSummary: {
            vi: 'Dán URL (vd: https://tenmien.com/) → Bấm "Quét & Nhập bằng Code thuần" → Kiểm tra lại 4 thẻ tính năng vừa bóc tách → Bấm "Lưu lên Firestore" để xuất bản ngay ra Frontend.',
            en: 'Paste any public HTTPS URL → Click "Scrape with Pure Code" → Review the structured feature cards → Save to Firestore to publish immediately.',
          },
          example: {
            vi: 'Ba dự án mẫu chuẩn ban đầu: daythemnhantri.com, langthangboston.com, toankhaisang.app.',
            en: 'Initial live showcase projects: daythemnhantri.com, langthangboston.com, toankhaisang.app.',
          },
          tip: {
            vi: 'Plugin tự kiểm tra header X-Frame-Options & CSP frame-ancestors để bật chế độ khung xem phù hợp mà không gây lỗi khung trắng cho khách.',
            en: 'The plugin automatically inspects X-Frame-Options and CSP frame-ancestors to configure the live preview frame cleanly.',
          },
        },
      ],
    },
    refinement_hub: {
      pageTitle: {
        vi: 'Cẩm nang Quy trình Tinh chỉnh Demo & Làm việc thông minh 1-Click',
        en: 'Smart Demo Refinement & 1-Click Launchpad Playbook',
      },
      intro: {
        vi: 'Tổng hợp tự động toàn bộ ghim góp ý trực quan từ khách trên Demo Sandbox hoặc Cloudflare Worker rời theo chu kỳ phút cài đặt, sau đó kích hoạt 1-Click mở đồng loạt 3 tab + biên dịch Prompt chuẩn AI Studio + Auto-Copy.',
        en: 'Automatically batches visual feedback pins from live demos or external Cloudflare Workers on a configurable timer, then runs 1-Click Smart Launch (3 workspace tabs + AI Studio Master Prompt + Auto-Copy).',
      },
      entries: [
        {
          id: 'adm-refinement-1',
          title: {
            vi: 'Gắn 3 đường dẫn dự án & nhúng 1 dòng Script lên Worker',
            en: 'Link 3 Workspace URLs & Embed 1-Line Worker Script',
          },
          quickSummary: {
            vi: 'Nhập Link AI Studio, GitHub Repo và Cloudflare Worker vào dự án. Sao chép 1 dòng Script nhúng dán vào cuối <body> bản Worker rời để khách chấm ghim trực tiếp đổ về đây.',
            en: 'Save AI Studio, GitHub Repo, and Cloudflare Worker URLs per project. Copy the 1-line Shadow-DOM embed script into any external Worker demo to stream client pins directly here.',
          },
          example: {
            vi: 'Khi chuông thông báo báo có đợt sẵn sàng, bấm "Khởi động Làm việc thông minh" → hệ thống mở sẵn 3 tab & copy Prompt, bạn chỉ cần Ctrl+V vào AI Studio.',
            en: 'When the top-bar bell signals a ready batch, click "Start Smart Workflow" to open all 3 tabs and auto-copy the compiled AI Studio prompt.',
          },
          tip: {
            vi: 'Cho phép Pop-up 1 lần duy nhất cho domain quản trị trên trình duyệt để mở mượt đồng loạt cả 3 tab làm việc.',
            en: 'Allow pop-ups once for your Admin domain so all 3 workspace tabs open together without interruption.',
          },
        },
      ],
    },
    architect_studio: {
      pageTitle: {
        vi: 'Cẩm nang Studio Kiến trúc Clean Architecture, POS/Thuế VN & Tech Radar',
        en: 'Clean Architecture Studio, POS/VN Tax & Idle Tech Radar Playbook',
      },
      intro: {
        vi: 'Quản trị khung kiến trúc Cloudflare + Google miễn phí tối đa, kéo-thả ưu tiên Menu/Module, chạy POS + Kho + Khai báo Thuế VN bằng Code Server 0-Token, đồng bộ trực tiếp Google Sheets/Calendar và tự học công nghệ mới khi server rảnh.',
        en: 'Design zero-cost Cloudflare + Google Clean Architecture stacks, drag-and-drop navigation priorities, run 0-token POS/Inventory/VN Tax, sync live Google Sheets/Calendar, and auto-learn updates via Idle Tech Radar.',
      },
      entries: [
        {
          id: 'adm-arch-1',
          title: {
            vi: 'Kéo-thả Menu & Nạp Bộ DNA Kiến trúc vào mọi bản RPD Demo',
            en: 'Drag-and-Drop Navigation & Auto-Inject Architecture DNA into RPDs',
          },
          quickSummary: {
            vi: 'Kéo-thả thứ tự ưu tiên Menu & Module phù hợp UserFlow/DataFlow rồi bấm "Lưu Cấu hình D1". Mọi file RPD xuất cho Google AI Studio sẽ tự động đính kèm Bộ DNA này.',
            en: 'Reorder Menu & Module priorities to match UserFlow/DataFlow and save to D1. Every exported AI Studio RPD automatically injects this Clean Architecture DNA.',
          },
          example: {
            vi: 'Bật Cloudflare Workers + D1 + KV + R2, sắp xếp "POS & Kho" lên ưu tiên #2 → AI dựng Demo chuẩn Clean Architecture ngay từ lần đầu.',
            en: 'Enable Cloudflare Workers + D1 + KV + R2 and drag POS/Inventory to priority #2 to guide Demo generation cleanly.',
          },
          tip: {
            vi: 'Luôn kiểm tra Tech Radar (0-Token RSS + AI khi dư hạn mức) và bấm "Nạp vào DNA" cho các kỹ thuật mới hữu ích.',
            en: 'Review Idle Tech Radar suggestions and click "Adopt into DNA" to continuously upgrade all future client demos.',
          },
        },
      ],
    },
    demo_sandbox: {
      pageTitle: {
        vi: 'Cẩm nang Phân nhóm Khách thử Demo & Chăm sóc CRM',
        en: 'Interactive Demo Sandbox & Visitor CRM Playbook',
      },
      intro: {
        vi: 'Theo dõi hành vi khách hàng chỉnh sửa trực tiếp các mẫu web demo, tự động phân thành 4 nhóm tâm lý mua hàng (Khách vãng lai, Khách tiềm năng, Khách quay lại, Khách đã đăng ký) và áp dụng kịch bản chốt đơn phù hợp.',
        en: 'Track visitors editing interactive demo sandboxes, automatically segment them into 4 buying-intent tiers (Anonymous, Potential, Returning, Registered), and apply tailored conversion playbooks.',
      },
      entries: [
        {
          id: 'adm-sandbox-1',
          title: {
            vi: 'Quy tắc phân nhóm 4 tầng & ưu tiên liên hệ',
            en: '4-Tier Visitor Segmentation & Follow-up Priority',
          },
          quickSummary: {
            vi: 'Khách đã đăng ký (để lại tên + Email/Zalo/Messenger/SĐT) được ưu tiên gọi/nhắn trong 15 phút kèm bản nháp giao diện họ vừa tự thiết kế. Khách tiềm năng (chỉnh sửa sâu >= 3 thao tác) và Khách quay lại (>= 2 phiên) cần kích hoạt ưu đãi dùng thử hoặc mời lưu nháp đám mây.',
            en: 'Registered visitors (Name + Email/Zalo/Messenger/Phone) get top-priority outreach within 15 minutes referencing their customized draft. Potential (>= 3 edits) and Returning (>= 2 visits) visitors receive targeted cloud-save prompts.',
          },
          example: {
            vi: 'Bấm nút "Copy kịch bản chốt đơn" ngay trên từng dòng khách để lấy sẵn lời chào cá nhân hoá theo đúng mẫu web và thương hiệu khách vừa gõ thử.',
            en: 'Use "Copy outreach script" on any visitor row to copy a personalized message referencing the exact demo template and brand name they customized.',
          },
          tip: {
            vi: 'Dữ liệu khách chỉnh sửa được lưu nhẹ ở localStorage của khách và đồng bộ về Edge API /api/sandbox/sessions để không gây nặng database chính.',
            en: 'Visitor edits persist lightly in browser localStorage and sync to Edge API /api/sandbox/sessions to keep primary Firestore lean.',
          },
        },
      ],
    },
    core_hub: {
      pageTitle: {
        vi: 'Cẩm nang Lõi Core Đa Nhu Cầu (CMS, Bán hàng & Đơn hàng)',
        en: 'Multi-Purpose Core Hub Playbook (CMS, Commerce & Orders)',
      },
      intro: {
        vi: 'Điều hành tập trung bài viết CMS, danh mục sản phẩm/gói dịch vụ, duyệt trạng thái đơn hàng và đẩy bản chiếu mới lên Cloudflare Edge Cache (KV/SWR).',
        en: 'Centrally manage CMS articles, storefront products, order fulfillment statuses, and push fresh snapshots to Cloudflare Edge Cache (KV/SWR).',
      },
      entries: [
        {
          id: 'adm-core-1',
          title: {
            vi: 'Đồng bộ Hybrid Firestore → Cloudflare Edge Cache',
            en: 'Hybrid Firestore → Cloudflare Edge Cache Sync',
          },
          quickSummary: {
            vi: 'Mỗi khi Admin xuất bản bài viết CMS hoặc cập nhật sản phẩm mới, hệ thống ghi chuẩn vào Firestore và tự động gọi /api/core/public-feed/sync để làm mới bộ nhớ đệm Edge.',
            en: 'Whenever Admin publishes a CMS article or updates a product, Firestore stores the source of truth and automatically refreshes /api/core/public-feed/sync.',
          },
          example: {
            vi: 'Bấm nút "Đẩy Cloudflare Edge Cache" trên đầu trang bất cứ lúc nào để làm ấm bộ nhớ đệm cho toàn bộ khách truy cập.',
            en: 'Click "Push Edge Cache" anytime to warm the public SWR/KV feed for incoming visitors.',
          },
          tip: {
            vi: 'Các phân hệ Kế toán thu chi và Khai báo thuế VN đã được khai báo sẵn chuẩn Plugin Contract trong tab Mô-đun & Mở rộng để cắm thêm nhanh khi cần.',
            en: 'Accounting and VN Tax modules are pre-declared in the Plugin Registry contract for seamless drop-in expansion.',
          },
        },
      ],
    },
    project_crm: {
      pageTitle: {
        vi: 'Cẩm nang Quản lý Khách hàng & Dòng thời gian Dự án 360°',
        en: '360° Client & Web-Project Lifecycle Timeline Playbook',
      },
      intro: {
        vi: 'Theo dõi xuyên suốt 6 giai đoạn từ Nhận yêu cầu → Tư vấn → Demo → Cọc → Nâng cấp → Bảo hành. Lưu gọn mọi ý tưởng khách chia sẻ, yêu cầu chỉnh sửa và bước kỹ thuật đã làm trên một dòng thời gian duy nhất.',
        en: 'Track every web project across 6 stages from Intake to Warranty with a unified chronological log of client ideas, revisions, technical steps, and care touchpoints.',
      },
      entries: [
        {
          id: 'adm-pcrm-1',
          title: {
            vi: 'Ghi vết Ý tưởng → Yêu cầu sửa → Bước kỹ thuật',
            en: 'Trace Idea → Revision Request → Technical Step',
          },
          quickSummary: {
            vi: 'Ghim các ý tưởng cốt lõi khách chia sẻ để không quên gu thẩm mỹ khi nâng cấp sau này. Khi hoàn thành một yêu cầu chỉnh sửa, bấm "Xong & Ghi kỹ thuật" để tự động lưu mốc kỹ thuật.',
            en: 'Pin core client ideas so design preferences remain visible months later. Click "Done & Log Tech Step" on any revision to keep an auditable engineering log.',
          },
          example: {
            vi: 'Gõ bất kỳ từ khóa nào (tên khách, tên miền, hoặc chi tiết ý tưởng như "bảng giá", "An Cường") vào ô tìm kiếm để tìm xuyên suốt cả dự án lẫn dòng thời gian.',
            en: 'Search any keyword (client name, domain, or an idea keyword) to find matching projects across both profile fields and timeline logs.',
          },
          tip: {
            vi: 'Từ tab Hồ sơ & Demo, bấm "Mở Hồ sơ Dự án 360°" để đồng bộ tự động mọi thông tin khách gửi sang CRM mà không cần nhập lại.',
            en: 'Click "Open 360° Project CRM" from any brief in Briefs & Demos to auto-sync the client profile with one click.',
          },
        },
      ],
    },
    crm_devops: {
      pageTitle: {
        vi: 'Cẩm nang CRM 4 Giai đoạn & Sổ Kỹ thuật DevOps',
        en: '4-Stage CRM & DevOps Registry Playbook',
      },
      intro: {
        vi: 'Quản lý trọn vòng đời khách hàng từ Tiềm năng đến Mở rộng, gắn chặt hồ sơ kỹ thuật AI Studio → GitHub → Cloudflare để nâng cấp nhanh trong vài phút.',
        en: 'Track clients from Lead to Expansion alongside full AI Studio → GitHub → Cloudflare metadata, source handover, and annual upgrade quotas.',
      },
      entries: [
        {
          id: 'adm-crm-1',
          title: { vi: 'Ghi vết kỹ thuật chuẩn để dễ mở rộng sau này', en: 'Maintain clean DevOps lineage for fast upgrades' },
          quickSummary: {
            vi: 'Mỗi khi bàn giao hoặc nâng cấp, cập nhật ngay GitHub Release Tag, Cloudflare Worker và Nhật ký nâng cấp (Changelog) để đồng bộ lên Cổng Khách Hàng.',
            en: 'Update GitHub Release Tag, Cloudflare Worker name, and Changelog on every release so both Admin and Client Portal stay synchronized.',
          },
          example: {
            vi: 'Bấm "Chuyển từ Yêu cầu" để kéo hồ sơ khách đã gửi ý tưởng vào CRM kèm sẵn link Cổng Khách Hàng & mã Referral.',
            en: 'Use "Import from Submission" to convert any incoming brief into a CRM client with an instant Client Portal token and referral code.',
          },
          tip: {
            vi: 'Luôn gửi link Cổng Khách Hàng ngay sau khi Demo chạy live để khách thấy rõ tiến độ, ưu đãi 48h và sự chuyên nghiệp.',
            en: 'Share the private Client Portal URL right when the live Demo is ready to maximize 48h conversion trust.',
          },
        },
      ],
    },
    contracts_invoices: {
      pageTitle: {
        vi: 'Cẩm nang Hợp đồng Tự động & Hóa đơn chuẩn Google',
        en: 'Auto-Contract & Google-Style Billing Playbook',
      },
      intro: {
        vi: 'Tự động dựng Hợp đồng dịch vụ từ bản Demo kèm điều khoản Bảo hành Lõi Trọn đời, Bàn giao mã nguồn và xuất Hóa đơn đa kênh VN & Quốc tế.',
        en: 'Generate bilingual service contracts directly from Demo scopes with Lifetime Core Warranty, Source Handover clauses, and Google-style VND/USD invoices.',
      },
      entries: [
        {
          id: 'adm-bill-1',
          title: { vi: 'Chia mốc thanh toán & Đối soát VietQR / Apple Pay / Google Pay', en: 'Milestone billing with VietQR & Express Wallets' },
          quickSummary: {
            vi: 'Chia mốc 50/50 hoặc 40/40/20 giúp khách lớn dễ xuống tiền hơn; hệ thống tự tạo sẵn hóa đơn từng đợt kèm mã VietQR chính xác số tiền và link Stripe hỗ trợ Apple Pay / Google Pay.',
            en: 'Use 50/50 or 40/40/20 splits to lower decision friction; invoices auto-render exact VietQR codes for Vietnam and Stripe Express (Apple Pay / Google Pay) for international clients.',
          },
          example: {
            vi: 'Bấm "In / Lưu PDF" trên Hợp đồng hoặc Hóa đơn để xuất tài liệu khổ A4 sắc nét chuẩn doanh nghiệp.',
            en: 'Click "Print / Save PDF" on any Contract or Invoice for a crisp A4 Google-style billing document.',
          },
          tip: {
            vi: 'Bàn giao mã nguồn GitHub nên đặt mặc định ở mốc tất toán 100% để bảo vệ quyền lợi hai bên.',
            en: 'Keep GitHub source handover anchored to 100% final settlement for balanced protection.',
          },
        },
      ],
    },
    packages_promo: {
      pageTitle: {
        vi: 'Cẩm nang Đóng gói "Mua sỉ Big Tech — Bán lẻ Trọn gói"',
        en: 'Wholesale-to-Retail Packaging & Promotions Playbook',
      },
      intro: {
        vi: 'Tùy chỉnh linh hoạt 3 phân khúc gói chính, 4 gói dịch vụ sau bán hàng, khuyến mãi 48h/Flash Sale giới hạn suất và tài khoản thanh toán VN/Quốc tế.',
        en: 'Configure your 3 retail tiers, 4 recurring care & warranty plans, 48h/Flash Sale scarcity rules, and VN/Global payment rails.',
      },
      entries: [
        {
          id: 'adm-pkg-1',
          title: { vi: 'Biên lợi nhuận cao từ hạ tầng Cloudflare & Google Cloud', en: 'Cloudflare + Google Cloud retail margin strategy' },
          quickSummary: {
            vi: 'Chi phí hạ tầng biên chỉ ~15k–50k/tháng/web nhờ Cloudflare Edge & Firebase, cho phép biên lợi nhuận gộp 85–92% trên gói Bảo trì & Nâng cấp năm.',
            en: 'Marginal edge hosting stays near $1–$2/mo per client, yielding 85–92% gross margin on annual Maintenance & Upgrade Retainers.',
          },
          example: {
            vi: 'Giới hạn Flash Sale ở mức 3 suất/tháng theo năng lực thực tế tạo sự khan hiếm đáng tin cậy thay vì giảm giá đại trà.',
            en: 'Cap Flash Sale at 3 high-touch slots per month for authentic engineering scarcity.',
          },
          tip: {
            vi: 'Cấu hình Stripe Payment Link đã bật Apple Pay & Google Pay trong Stripe Dashboard để khách Mỹ/Âu/Úc chạm thanh toán trong 5 giây.',
            en: 'Enable Apple Pay & Google Pay on your Stripe Payment Link so international buyers pay in one tap.',
          },
        },
      ],
    },
    referrals_care: {
      pageTitle: {
        vi: 'Cẩm nang Giới thiệu 2 Chiều & Chăm sóc 4 Điểm chạm',
        en: '2-Sided Referral & Lifecycle Care Playbook',
      },
      intro: {
        vi: 'Biến mỗi khách hàng hài lòng thành đại sứ thương hiệu thông qua link giới thiệu cá nhân Zalo/Facebook và kịch bản chăm sóc chủ động.',
        en: 'Turn delighted clients into organic growth channels with personal Zalo/Facebook referral links and proactive 4-touchpoint care.',
      },
      entries: [
        {
          id: 'adm-ref-1',
          title: { vi: 'Kích hoạt Referral đúng "Điểm chạm hưng phấn"', en: 'Trigger Referrals at Peak Delight Moments' },
          quickSummary: {
            vi: 'Thời điểm khách dễ giới thiệu bạn thân nhất là ngay khi nhận Demo ấn tượng hoặc ngày thứ 7 sau khi web mới lên sóng mượt mà.',
            en: 'Clients share most willingly right after experiencing their live Demo or 7 days post-launch when results are fresh.',
          },
          example: {
            vi: 'Khách gửi link ?ref=REF-LUASPA88 cho bạn → Bạn được giảm 10% đơn đầu → Khách cũ chọn đổi 3 tháng Bảo trì, +1 lượt Nâng cấp hoặc hoa hồng tiền mặt.',
            en: 'Client shares ?ref=REF-LUASPA88 → Friend gets 10% off → Referrer chooses 3 free maintenance months, +1 upgrade slot, or cash credit.',
          },
          tip: {
            vi: 'Hệ thống tự bắt mã ?ref= trên trang chủ và hiển thị lời chào ưu đãi bạn thân ngay khi khách mới mở link.',
            en: 'The public intake portal automatically captures ?ref= URL parameters and shows a warm friend-offer banner.',
          },
        },
      ],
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
    completedProjects: sanitizeCompletedProjectsList(remote.completedProjects),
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

export function mergeAdminSettings(
  remote?: Partial<AdminIntegrationsSettings> | null
): AdminIntegrationsSettings {
  if (!remote) return DEFAULT_ADMIN_SETTINGS;
  const remoteAi = remote.aiOrchestration;
  const mergedAgents =
    Array.isArray(remoteAi?.agents) && remoteAi.agents.length > 0
      ? DEFAULT_ADMIN_SETTINGS.aiOrchestration.agents.map((defAgent) => {
          const found = remoteAi.agents.find((a) => a.id === defAgent.id);
          return found ? { ...defAgent, ...found } : defAgent;
        })
      : DEFAULT_ADMIN_SETTINGS.aiOrchestration.agents;

  return {
    ...DEFAULT_ADMIN_SETTINGS,
    ...remote,
    securityEdge: {
      ...DEFAULT_ADMIN_SETTINGS.securityEdge,
      ...(remote.securityEdge || {}),
      allowedWebhookHosts: Array.isArray(remote.securityEdge?.allowedWebhookHosts)
        ? remote.securityEdge.allowedWebhookHosts
        : DEFAULT_ADMIN_SETTINGS.securityEdge.allowedWebhookHosts,
    },
    demoFactory: {
      ...DEFAULT_ADMIN_SETTINGS.demoFactory,
      ...(remote.demoFactory || {}),
    },
    aiOrchestration: {
      ...DEFAULT_ADMIN_SETTINGS.aiOrchestration,
      ...(remoteAi || {}),
      budget: {
        ...DEFAULT_ADMIN_SETTINGS.aiOrchestration.budget,
        ...(remoteAi?.budget || {}),
      },
      cron: {
        ...DEFAULT_ADMIN_SETTINGS.aiOrchestration.cron,
        ...(remoteAi?.cron || {}),
      },
      agents: mergedAgents,
    },
    customConfigs: Array.isArray(remote.customConfigs)
      ? remote.customConfigs
      : DEFAULT_ADMIN_SETTINGS.customConfigs,
    backendPlaybook: {
      ...DEFAULT_ADMIN_SETTINGS.backendPlaybook,
      ...(remote.backendPlaybook || {}),
    },
  };
}
