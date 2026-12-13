import type { FrontendCmsConfig } from '../types/ideaForm';
import { PUBLIC_IMAGE_ASSETS } from '../utils/responsiveImages';

export const DEFAULT_FRONTEND_CMS_CONFIG: FrontendCmsConfig = {
  sectionVisibility: {
    showHero: true,
    showTrustStrip: true,
    showCompletedProjects: true,
    showIceberg: true,
    showIdeaForm: true,
    showPricing: true,
    showTestimonials: true,
    showMetricsStrip: true,
    showDemoGallery: true,
    showExpertiseShowcase: true,
    showFaq: true,
    showPublicCaseStudies: true,
    showCustomBlocks: true,
  },
  trustStrip: {
    projectCountOverride: null,
    projectLabelVi: 'dự án đang chạy',
    projectLabelEn: 'live projects running',
    demoEtaVi: 'Demo 24–48h',
    demoEtaEn: 'Demo in 24–48h',
    noDepositVi: 'Không đặt cọc',
    noDepositEn: 'No deposit upfront',
    ownershipVi: 'Bàn giao 100% mã nguồn',
    ownershipEn: '100% source code ownership',
    clientNames: [],
  },
  pricingTiers: [],
  testimonials: [],
  heroSlides: [
    {
      id: 'slide-infinite-build',
      tabVi: 'Webapp mới 100%',
      tabEn: '100% New Webapp',
      kickerVi: '',
      kickerEn: '',
      headlineBeforeVi: 'Làm website & app riêng cho bạn — ',
      headlineAccentVi: 'xem Demo chạy thật trước, 0đ',
      headlineAfterVi: '',
      headlineBeforeEn: 'Your own website or app — ',
      headlineAccentEn: 'see a working demo first, free',
      headlineAfterEn: '',
      subheadVi: 'Mô tả nhu cầu 2 phút. Nhận Demo qua Zalo trong 24–48h. Ưng mới làm.',
      subheadEn:
        'Describe your needs in 2 minutes. Get a working Demo via Zalo in 24–48h. Pay only if you love it.',
      ctaVi: 'Nhận Demo 0đ — chỉ 2 phút',
      ctaEn: 'Get a free demo — 2 minutes',
      captionVi: 'Thiết kế riêng theo nhu cầu · Demo chạy thật 24–48h · Không đặt cọc',
      captionEn: 'Tailored to your business · Working Demo in 24–48h · Zero deposit',
      quoteVi: '“Xem trước bản chạy thật trên điện thoại và máy tính, ưng mới triển khai.”',
      quoteEn: '“Inspect a live working demo on phone and desktop before committing.”',
      image: PUBLIC_IMAGE_ASSETS.heroInfiniteBuild.src,
      altVi: 'Không gian thiết kế và phát triển website & ứng dụng web riêng cho doanh nghiệp',
      altEn: 'Daylight studio designing bespoke websites and business web apps',
      solutionNeed: 'new_custom_webapp',
      enabled: true,
    },
    {
      id: 'slide-upgrade-old',
      tabVi: 'Nâng cấp Web cũ',
      tabEn: 'Upgrade Old Site',
      kickerVi: 'Giải pháp 02 · Tái thiết Website cũ & Tăng tốc Cloudflare Edge',
      kickerEn: 'Track 02 · Modernize Legacy Sites on Cloudflare Edge',
      headlineBeforeVi: 'Nâng cấp Website cũ — ',
      headlineAccentVi: 'mở trang dưới 1 giây',
      headlineAfterVi: ', bảo toàn SEO & dữ liệu.',
      headlineBeforeEn: 'Upgrade your existing site — ',
      headlineAccentEn: 'sub-1s mobile speed',
      headlineAfterEn: ', zero SEO loss.',
      subheadVi:
        'Web cũ mở chậm trên điện thoại, khó tự cập nhật hay thiếu bảo mật? Chúng tôi tái thiết toàn diện trên hạ tầng Cloudflare Edge, giữ nguyên thứ hạng tìm kiếm và bứt phá tỷ lệ chuyển đổi.',
      subheadEn:
        'Slow on phones, dated layout, or painful to edit? We rebuild on Cloudflare Edge while preserving search authority and lifting mobile conversions.',
      ctaVi: 'Nhận Demo 0đ — chỉ 2 phút',
      ctaEn: 'Get a free demo — 2 minutes',
      captionVi: 'Bảo toàn URL & SEO cũ · Tối ưu mọi smartphone · Nâng cấp không gián đoạn',
      captionEn: 'SEO URL Preservation · Multi-Device Mobile UX · Zero-Downtime Migration',
      quoteVi: '“Giữ lại toàn bộ giá trị thương hiệu tích luỹ, nâng tầm tốc độ và bảo mật lên chuẩn mới.”',
      quoteEn: '“Preserve every ounce of brand equity while elevating speed and security.”',
      image: PUBLIC_IMAGE_ASSETS.heroUpgradeModern.src,
      altVi: 'Website doanh nghiệp được nâng cấp hiện đại hiển thị sắc nét trên laptop và điện thoại',
      altEn: 'Modernized business website displayed crisply across laptop and smartphone',
      solutionNeed: 'upgrade_existing',
      enabled: true,
    },
    {
      id: 'slide-ai-coding-env',
      tabVi: 'Tự thiết kế AI-Coding',
      tabEn: 'AI-Coding Studio',
      kickerVi: 'Giải pháp 03 · Môi trường tự thiết kế chuyên nghiệp bằng ngôn ngữ tự nhiên',
      kickerEn: 'Track 03 · Natural-Language AI-Coding Workspace',
      headlineBeforeVi: 'Môi trường tự thiết kế — ',
      headlineAccentVi: 'AI-Coding thấu hiểu ngôn ngữ tự nhiên',
      headlineAfterVi: '.',
      headlineBeforeEn: 'Your own design workspace — ',
      headlineAccentEn: 'pro AI-Coding in plain language',
      headlineAfterEn: '.',
      subheadVi:
        'Thiết lập sẵn bộ khung kiến trúc sạch, bảo mật và quy trình triển khai để chính bạn tự mô tả ý tưởng bằng tiếng Việt tự nhiên, chủ động tinh chỉnh giao diện với sự đồng hành của kỹ sư Fullstack.',
      subheadEn:
        'Pre-wired Clean Architecture, security rules, and one-click deploy so you can direct changes in plain natural language backed by senior engineers.',
      ctaVi: 'Nhận Demo 0đ — chỉ 2 phút',
      ctaEn: 'Get a free demo — 2 minutes',
      captionVi: 'Kiến trúc chuẩn sẵn sàng · Điều khiển ngôn ngữ tự nhiên · Chuyên gia kèm cặp',
      captionEn: 'Pre-Engineered Architecture · Natural Language Control · Senior Oversight',
      quoteVi: '“Trao quyền sáng tạo trực tiếp vào tay chủ doanh nghiệp trên nền tảng kỹ thuật vững chắc.”',
      quoteEn: '“Empowering founders to shape live software directly in plain natural language.”',
      image: PUBLIC_IMAGE_ASSETS.heroAiCodingStudio.src,
      altVi: 'Chủ doanh nghiệp tự thiết kế giao diện bằng ngôn ngữ tự nhiên trong môi trường AI-Coding chuyên nghiệp',
      altEn: 'Founder shaping a live website in natural language inside a clean split-screen AI-Coding studio',
      solutionNeed: 'ai_coding_workspace',
      enabled: true,
    },
  ],
  icebergHeader: {
    kickerVi: 'TƯ DUY KIẾN TRÚC BỀN VỮNG · TẢNG BĂNG 3 PHẦN NỔI — 7 PHẦN CHÌM',
    kickerEn: 'ENGINEERING TRUTH · THE 3/10 – 7/10 WEB ICEBERG',
    headingVi:
      'Giao diện đẹp chỉ chiếm 3/10. 7/10 phần chìm mới là sức mạnh vận hành thực sự của doanh nghiệp.',
    headingEn:
      'Visual UI is only 3/10. The hidden 7/10 is what runs, protects, and scales your business.',
    subtitleVi:
      'Không phải đơn vị làm web nào cũng đủ tâm và tầm để tư vấn cặn kẽ 7 phần chìm ngay từ ngày đầu. Trước khi bạn điền phiếu ý tưởng bên dưới, hãy bấm vào từng tầng của tảng băng để thấy rõ những yếu tố kỹ thuật quyết định hiệu quả đầu tư của bạn.',
    subtitleEn:
      'Many designers stop at surface visuals. We counsel you honestly on the full 7/10 operational foundation — custom logic, Edge speed, customer data security, anti-AI-scraper protection, backend control, and automation — so your web app saves costs and compounds trust for years.',
    trustTitleVi: 'TÂM & TẦM CỦA NGƯỜI TƯ VẤN KỸ THUẬT TẬN TÂM',
    trustTitleEn: 'WHY CLIENTS TRUST OUR PROCESS',
    trustBodyVi:
      'Mỗi phiếu ý tưởng bạn chia sẻ ngay bên dưới đều được Kiến trúc sư Fullstack đọc kỹ để tư vấn cả 3 phần nổi lẫn 7 phần chìm: từ luồng dữ liệu, bảo mật thông tin khách hàng, chống AI cào dữ liệu đến tự động hóa giúp tiết kiệm nhân công và chi phí vận hành. Bạn được trải nghiệm bản Demo chạy thật sau 24–48h hoàn toàn 0đ.',
    trustBodyEn:
      'Every project brief you submit below is reviewed directly by a Fullstack Architect — not just for colors, but for your exact dataflow, security boundaries, automation hooks, and long-term cost efficiency. You receive a live working Demo in 24–48h ($0) to verify both the 3/10 look and the 7/10 engineering.',
  },
  icebergLayers: [
    {
      id: 'ui_surface',
      zone: 'above',
      weight: '3/10',
      iconKey: 'layers',
      titleVi: 'Giao diện Hiển thị & Trải nghiệm Thị giác (3/10 Phần nổi)',
      titleEn: 'Visual Interface & Responsive UI (3/10 Above Water)',
      shortVi: '3/10 · Giao diện & Thương hiệu',
      shortEn: '3/10 · Visual UI & Branding',
      summaryVi:
        'Ấn tượng ban đầu giúp khách hàng ở lại 5 giây đầu tiên: bố cục sáng rõ, màu sắc nhận diện, hình ảnh sắc nét và thao tác mượt trên mọi màn hình smartphone.',
      summaryEn:
        'The first impression that earns trust in the opening 5 seconds: crisp layout, brand palette, sharp typography, and smooth thumb-friendly smartphone ergonomics.',
      impactVi: 'Tạo thiện cảm tức thì — nhưng chỉ là điểm khởi đầu, chưa đủ để vận hành bền vững.',
      impactEn: 'Creates immediate credibility — yet only marks the surface of a durable web product.',
      bulletsVi: [
        'Chuẩn responsive đa thiết bị (iPhone, Android, Tablet, Desktop)',
        'Tối ưu trải nghiệm đọc, nút bấm chuyển đổi rõ ràng không rối mắt',
        'Thẩm mỹ sáng sủa, hiện đại, thể hiện đúng định vị thương hiệu',
      ],
      bulletsEn: [
        'Responsive across iPhone, Android, Tablet, and Desktop viewports',
        'Clear conversion hierarchy and distraction-free reading flow',
        'Cohesive visual craft tailored to your brand positioning',
      ],
    },
    {
      id: 'business_logic',
      zone: 'below',
      weight: '1.5/10',
      iconKey: 'workflow',
      titleVi: 'Logic Vận hành Chuyên biệt của Doanh nghiệp',
      titleEn: 'Bespoke Business Operations Logic',
      shortVi: 'Logic nghiệp vụ đặc thù',
      shortEn: 'Custom Business Logic',
      summaryVi:
        'Mỗi doanh nghiệp có cách chốt đơn, tính báo giá, đặt lịch và phân quyền riêng. Chúng tôi lập trình đúng quy trình thật của bạn thay vì ép bạn chạy theo mẫu có sẵn.',
      summaryEn:
        'Every business sells, quotes, books, and delivers differently. We engineer your exact operational rules instead of forcing your team into rigid templates.',
      impactVi: 'Giảm 70% thao tác thủ công và sai sót của nhân sự khi xử lý đơn hàng.',
      impactEn: 'Cuts manual coordination and operational errors by up to 70%.',
      bulletsVi: [
        'Quy trình báo giá, đặt lịch, phân chia gói dịch vụ sát thực tế ngành nghề',
        'Phân quyền rạch ròi giữa Khách hàng — Nhân viên — Quản trị viên',
        'Xử lý chuẩn xác bằng mã nguồn thuần, không lỗi vặt khi mở rộng quy mô',
      ],
      bulletsEn: [
        'Pricing calculators, booking rules, and order flows tailored to your domain',
        'Strict role separation across Customers, Staff, and Administrators',
        'Deterministic pure-code business rules that stay reliable at scale',
      ],
    },
    {
      id: 'infra_edge',
      zone: 'below',
      weight: '1.2/10',
      iconKey: 'cpu',
      titleVi: 'Tối ưu Hạ tầng Cloudflare Edge & Tốc độ Tải',
      titleEn: 'Cloudflare Edge Infrastructure & Speed Optimization',
      shortVi: 'Hạ tầng Edge & Tốc độ < 1s',
      shortEn: 'Cloudflare Edge & Sub-1s Speed',
      summaryVi:
        'Triển khai trên mạng lưới biên Cloudflare (Workers, D1, KV, R2) giúp trang mở dưới 1 giây ngay cả trên 4G, tự động nén ảnh WebP/JPEG và chịu tải cao không sập.',
      summaryEn:
        'Deployed across Cloudflare Edge (Workers, D1, KV, R2) for sub-second 4G loads, automatic asset optimization, and resilient zero-downtime concurrency.',
      impactVi: 'Tăng tỷ lệ giữ chân khách trên di động và tối ưu điểm Core Web Vitals cho SEO.',
      impactEn: 'Maximizes mobile retention and Core Web Vitals search ranking.',
      bulletsVi: [
        'Tách biệt lưu trữ ảnh R2, bộ nhớ đệm KV và cơ sở dữ liệu D1 tốc độ cao',
        'Không cần thuê VPS cồng kềnh hay lo bảo trì máy chủ mỗi tháng',
        'Tối ưu SEO kỹ thuật từ tầng máy chủ (SSR metadata, Sitemap, Robots động)',
      ],
      bulletsEn: [
        'Separated R2 object storage, KV edge cache, and D1 relational database',
        'No bulky VPS maintenance or monthly server babysitting',
        'Server-level technical SEO injection, dynamic Sitemap, and Robots control',
      ],
    },
    {
      id: 'security_anti_ai',
      zone: 'below',
      weight: '1.3/10',
      iconKey: 'shield',
      titleVi: 'Bảo mật Đa tầng, Mã hóa Dữ liệu & Chống AI Cào Dữ liệu',
      titleEn: 'Multi-Layer Security, PII Encryption & Anti-AI-Scraper Shield',
      shortVi: 'Bảo mật & Chống AI cào dữ liệu',
      shortEn: 'Security & Anti-AI-Scraper Shield',
      summaryVi:
        'Bảo vệ tài sản quý nhất của doanh nghiệp là danh sách khách hàng và nội dung độc quyền bằng mã hóa AES-256-GCM, chặn bot/AI cào dữ liệu trái phép và kiểm soát tốc độ truy cập.',
      summaryEn:
        'Protects your most valuable asset — customer records and proprietary content — via AES-256-GCM PII encryption, anti-AI-scraper filtering, and sliding-window rate limits.',
      impactVi: 'An tâm tuyệt đối: không rò rỉ SĐT/Email khách hàng, không bị đối thủ dùng bot sao chép.',
      impactEn: 'Complete peace of mind: zero leaked customer contacts or automated content theft.',
      bulletsVi: [
        'Mã hóa AES-256-GCM số điện thoại, email khách hàng ngay tại máy chủ biên',
        'Lớp tường lửa chặn bot tự động và các trình thu thập dữ liệu AI trái phép',
        'Xác thực chữ ký HMAC-SHA256 cho thanh toán & giới hạn chống spam biểu mẫu',
      ],
      bulletsEn: [
        'AES-256-GCM encryption for sensitive customer phone and email records at the Edge',
        'Edge bot guard blocking unauthorized AI scrapers and automated harvesters',
        'HMAC-SHA256 signature verification for payment webhooks and form rate limiting',
      ],
    },
    {
      id: 'backend_dataflow',
      zone: 'below',
      weight: '1.1/10',
      iconKey: 'database',
      titleVi: 'Luồng Dữ liệu Sạch & Quản trị Backend Chủ động',
      titleEn: 'Clean Dataflow & Self-Service Backend Admin',
      shortVi: 'Quản trị Backend & Luồng dữ liệu',
      shortEn: 'Backend Admin & Clean Dataflow',
      summaryVi:
        'Mọi yêu cầu khách gửi, hình ảnh, bài viết, bảng giá và lịch sử chăm sóc đều đổ về một hệ thống quản trị trực quan — giúp chủ doanh nghiệp tự cập nhật trong 30 giây mà không cần biết code.',
      summaryEn:
        'Every lead, media asset, article, price list, and client milestone flows into one intuitive admin cockpit — letting owners update content in 30 seconds without touching code.',
      impactVi: 'Chủ động hoàn toàn dữ liệu khách hàng, dễ tra cứu, dễ xuất báo cáo, không phụ thuộc kỹ thuật.',
      impactEn: 'Full ownership of customer data with effortless updates and zero vendor lock-in.',
      bulletsVi: [
        'Quản lý bài viết, sản phẩm, dự án, SEO và hồ sơ khách hàng tập trung 1 nơi',
        'Lưu vết đầy đủ lịch sử yêu cầu, nâng cấp và tiến độ từng khách hàng 360°',
        'Cập nhật thông tin tức thì lên website thật không cần chờ đơn vị ngoài sửa tay',
      ],
      bulletsEn: [
        'Unified management for articles, products, SEO rules, and 360° client profiles',
        'Full chronological history of revisions, upgrades, and client care touchpoints',
        'Instant publishing to live site without waiting on external developers',
      ],
    },
    {
      id: 'automation_ops',
      zone: 'below',
      weight: '1.0/10',
      iconKey: 'sparkles',
      titleVi: 'Tích hợp Tự động hóa Vận hành 24/7',
      titleEn: '24/7 Automated Operational Workflows',
      shortVi: 'Tự động hóa & Tích hợp',
      shortEn: 'Workflow Automation',
      summaryVi:
        'Kết nối liền mạch biểu mẫu khách hàng với Zalo, Email, Google Sheets, CRM và đối soát chuyển khoản VietQR tự động — hệ thống làm việc cần mẫn ngay cả khi bạn đang nghỉ ngơi.',
      summaryEn:
        'Connects client intake seamlessly with Zalo, Email, Google Sheets, CRM, and automated VietQR reconciliation — keeping operations running smoothly around the clock.',
      impactVi: 'Phản hồi khách hàng trong vài giây, không bỏ sót cơ hội bán hàng nào.',
      impactEn: 'Responds to leads within seconds so zero sales opportunities slip through.',
      bulletsVi: [
        'Gửi thông báo & phân loại hồ sơ khách hàng tự động ngay khi khách bấm gửi',
        'Đối soát mã chuyển khoản VietQR & cập nhật tiến độ đơn hàng tự động',
        'Lịch nhắc chăm sóc khách hàng định kỳ giúp tăng tỷ lệ khách quay lại',
      ],
      bulletsEn: [
        'Instant lead triage and structured handoff alerts on every submission',
        'Automated VietQR deposit matching and live client progress updates',
        'Scheduled follow-up reminders to nurture repeat business effortlessly',
      ],
    },
    {
      id: 'cost_ownership',
      zone: 'below',
      weight: '0.9/10',
      iconKey: 'piggybank',
      titleVi: 'Tiết kiệm Chi phí Dài hạn & Sở hữu Độc lập 100%',
      titleEn: 'Long-Term Cost Savings & 100% Ownership',
      shortVi: 'Tiết kiệm chi phí & Mở rộng',
      shortEn: 'Cost Efficiency & Ownership',
      summaryVi:
        'Thay vì trả phí thuê bao đắt đỏ mỗi tháng hoặc phải đập đi xây lại sau 1 năm vì web quá yếu, kiến trúc chuẩn ngay từ đầu giúp chi phí vận hành cực thấp và mở rộng tính năng mượt mà.',
      summaryEn:
        'Instead of paying escalating monthly SaaS rents or rebuilding from scratch next year, clean Edge architecture keeps running costs minimal while scaling cleanly.',
      impactVi: 'Tiết kiệm hàng chục triệu đồng phí hạ tầng, bảo trì và nhân công mỗi năm.',
      impactEn: 'Saves significant annual hosting, maintenance, and manual labor expenses.',
      bulletsVi: [
        'Tận dụng hạn mức hào phóng của hạ tầng Cloudflare Edge, chi phí duy trì tối ưu',
        'Bàn giao mã nguồn và dữ liệu minh bạch, doanh nghiệp toàn quyền làm chủ',
        'Dễ dàng cắm thêm module mới (CRM, POS, đặt lịch, cổng thành viên) khi lớn mạnh',
      ],
      bulletsEn: [
        'Edge-native architecture minimizes recurring hosting overhead',
        'Transparent source and data ownership with zero platform captivity',
        'Modular design lets you plug in CRM, POS, or booking modules as you grow',
      ],
    },
  ],
  metrics: [
    {
      id: 'metric-01',
      value: '0đ',
      labelVi: 'Phí trước khi có Demo',
      labelEn: 'Cost Until Demo',
      detailVi: 'Không đặt cọc, xem trực tiếp bản chạy thật hài lòng mới chốt triển khai',
      detailEn: 'Zero deposit — test your working Demo first before deciding to proceed',
    },
    {
      id: 'metric-02',
      value: '24–48 giờ',
      labelVi: 'Bàn giao bản Demo sống',
      labelEn: 'Live Interactive Demo',
      detailVi: 'Nhanh gọn — gửi link bấm thử mượt trên cả điện thoại và máy tính qua Zalo hoặc email',
      detailEn: 'Delivered directly via Zalo or email for mobile & desktop inspection',
    },
    {
      id: 'metric-03',
      value: '6 giai đoạn',
      labelVi: 'Quy trình Fullstack & DevOps',
      labelEn: 'Fullstack & DevOps Lifecycle',
      detailVi: 'Tương tác 2 chiều chặt chẽ từ tiếp nhận, hoàn chỉnh đến bảo trì & nâng cấp',
      detailEn: 'Transparent two-way co-creation from blueprint to launch & upgrades',
    },
    {
      id: 'metric-04',
      value: '99.9%',
      labelVi: 'Vận hành & Hậu mãi 1:1',
      labelEn: 'Uptime & 1:1 Care',
      detailVi: 'Giám sát ổn định, sao lưu định kỳ, hỗ trợ kỹ thuật nhanh và có trách nhiệm',
      detailEn: 'Proactive backups, security hardening, and responsive technical support',
    },
  ],
  faqs: [
    {
      id: 'faq-demo-terms',
      qVi: 'Demo 0đ có ràng buộc gì không?',
      qEn: 'Is the free $0 Demo binding in any way?',
      aVi: '',
      aEn: '',
    },
    {
      id: 'faq-cost',
      qVi: 'Sau khi xem Demo, chi phí làm thật khoảng bao nhiêu?',
      qEn: 'After reviewing the Demo, how much does the full build cost?',
      aVi: '',
      aEn: '',
    },
    {
      id: 'faq-ownership',
      qVi: 'Tôi có sở hữu tên miền và mã nguồn không?',
      qEn: 'Do I own my domain name and source code?',
      aVi: '',
      aEn: '',
    },
    {
      id: 'faq-maintenance',
      qVi: 'Phí duy trì hằng năm gồm những gì?',
      qEn: 'What does the annual maintenance fee cover?',
      aVi: '',
      aEn: '',
    },
    {
      id: 'faq-timeline',
      qVi: 'Bao lâu thì web chạy chính thức?',
      qEn: 'How long until the website goes live?',
      aVi: '',
      aEn: '',
    },
    {
      id: 'faq-upgrade',
      qVi: 'Tôi đã có web cũ, có nâng cấp được không?',
      qEn: 'I already have an existing website — can you upgrade it?',
      aVi: '',
      aEn: '',
    },
  ],
  customBlocks: [],
  footer: {
    taglineVi:
      'Thiết kế Website & Webapp chuẩn Fullstack · Nhanh gọn · 0đ đến khi có Demo · Hậu mãi trách nhiệm cao.',
    taglineEn:
      'Fullstack Website & Webapp Studio · Fast · $0 Until Demo · Accountable Long-Term Care.',
    copyrightNoteVi: 'Kiến trúc Web Fullstack & Vận hành DevOps cho Doanh nghiệp.',
    copyrightNoteEn: 'Fullstack Web Architecture & DevOps Operations for Businesses.',
    links: [
      { id: 'fl-form', labelVi: 'Gửi ý tưởng', labelEn: 'Submit Brief', href: '#bieu-mau' },
      { id: 'fl-proj', labelVi: 'Dự án đã làm', labelEn: 'Live Projects', href: '#du-an-da-lam' },
      { id: 'fl-exp', labelVi: '3 Giải pháp', labelEn: '3 Solutions', href: '#giai-phap' },
      { id: 'fl-blog', labelVi: 'Kiến thức (60 bài)', labelEn: 'Knowledge (60)', href: '/bai-viet' },
      { id: 'fl-demo', labelVi: 'Mẫu Demo', labelEn: 'Live Demos', href: '#mau-demo' },
      { id: 'fl-proc', labelVi: 'Quy trình', labelEn: 'Process', href: '#quy-trinh' },
      { id: 'fl-faq', labelVi: 'Giải đáp', labelEn: 'FAQ', href: '#ho-tro' },
    ],
  },
};

export function mergeFrontendCmsConfig(
  remote?: Partial<FrontendCmsConfig> | null
): FrontendCmsConfig {
  if (!remote) return DEFAULT_FRONTEND_CMS_CONFIG;
  const defaultSlide0 = DEFAULT_FRONTEND_CMS_CONFIG.heroSlides[0];
  return {
    sectionVisibility: {
      ...DEFAULT_FRONTEND_CMS_CONFIG.sectionVisibility,
      ...(remote.sectionVisibility || {}),
    },
    trustStrip: {
      ...DEFAULT_FRONTEND_CMS_CONFIG.trustStrip,
      ...(remote.trustStrip || {}),
      clientNames: Array.isArray(remote.trustStrip?.clientNames)
        ? remote.trustStrip!.clientNames
        : DEFAULT_FRONTEND_CMS_CONFIG.trustStrip?.clientNames || [],
    },
    pricingTiers: Array.isArray(remote.pricingTiers) ? remote.pricingTiers : [],
    testimonials: Array.isArray(remote.testimonials) ? remote.testimonials : [],
    heroSlides: Array.isArray(remote.heroSlides)
      ? remote.heroSlides.map((slide, idx) => {
          const isLegacySlide0 =
            idx === 0 &&
            (slide.headlineBeforeVi === 'Build bất kỳ Webapp nào — ' ||
              slide.kickerVi === '3/10 Giao diện đẹp · 7/10 Vận hành & Bảo mật · 0đ Demo 24–48h');
          return {
            ...slide,
            ...(isLegacySlide0
              ? {
                  kickerVi: defaultSlide0.kickerVi,
                  kickerEn: defaultSlide0.kickerEn,
                  headlineBeforeVi: defaultSlide0.headlineBeforeVi,
                  headlineAccentVi: defaultSlide0.headlineAccentVi,
                  headlineAfterVi: defaultSlide0.headlineAfterVi,
                  headlineBeforeEn: defaultSlide0.headlineBeforeEn,
                  headlineAccentEn: defaultSlide0.headlineAccentEn,
                  headlineAfterEn: defaultSlide0.headlineAfterEn,
                  subheadVi: defaultSlide0.subheadVi,
                  subheadEn: defaultSlide0.subheadEn,
                }
              : {}),
            ctaVi:
              slide.ctaVi === 'Tạo bản nháp 30 giây (0đ)'
                ? 'Nhận Demo 0đ — chỉ 2 phút'
                : slide.ctaVi,
            ctaEn:
              slide.ctaEn === 'Create 30s Draft ($0)'
                ? 'Get a free demo — 2 minutes'
                : slide.ctaEn,
          };
        })
      : DEFAULT_FRONTEND_CMS_CONFIG.heroSlides,
    icebergHeader: {
      ...DEFAULT_FRONTEND_CMS_CONFIG.icebergHeader,
      ...(remote.icebergHeader || {}),
    },
    icebergLayers: Array.isArray(remote.icebergLayers)
      ? remote.icebergLayers
      : DEFAULT_FRONTEND_CMS_CONFIG.icebergLayers,
    metrics: Array.isArray(remote.metrics) ? remote.metrics : DEFAULT_FRONTEND_CMS_CONFIG.metrics,
    faqs: Array.isArray(remote.faqs) ? remote.faqs : DEFAULT_FRONTEND_CMS_CONFIG.faqs,
    customBlocks: Array.isArray(remote.customBlocks) ? remote.customBlocks : [],
    footer: {
      ...DEFAULT_FRONTEND_CMS_CONFIG.footer,
      ...(remote.footer || {}),
      links: Array.isArray(remote.footer?.links)
        ? remote.footer!.links
        : DEFAULT_FRONTEND_CMS_CONFIG.footer.links,
    },
  };
}
