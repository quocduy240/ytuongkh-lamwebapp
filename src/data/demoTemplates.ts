import type {
  DemoDraftState,
  DemoMockPack,
  DemoTemplateDefinition,
  DemoTemplateId,
  DemoThemeMode,
  ShowcaseCategoryGroup,
  VisitorSegment,
} from '../types/demoSandbox.ts';
import type { DemoStyleId, Language, LocalizedText } from '../types/ideaForm.ts';

interface TemplateSeedInput {
  templateId: DemoTemplateId;
  themeMode: DemoThemeMode;
  accentColor: string;
  brandName: { vi: string; en: string };
  industryTag: { vi: string; en: string };
  tagline: { vi: string; en: string };
  heroTitle: { vi: string; en: string };
  heroSubtitle: { vi: string; en: string };
  primaryCta: { vi: string; en: string };
  secondaryCta: { vi: string; en: string };
  metrics: Array<{ value: string; vi: string; en: string }>;
  services: Array<{
    nameVi: string;
    nameEn: string;
    catVi: string;
    catEn: string;
    price: string;
    highlightVi: string;
    highlightEn: string;
    descVi: string;
    descEn: string;
  }>;
  articles: Array<{
    titleVi: string;
    titleEn: string;
    catVi: string;
    catEn: string;
    summaryVi: string;
    summaryEn: string;
    readTime: string;
    featured?: boolean;
  }>;
  youtubeChannelName: string;
  youtubeChannelUrl: string;
  videos: Array<{
    titleVi: string;
    titleEn: string;
    youtubeUrl: string;
    duration: string;
    catVi: string;
    catEn: string;
  }>;
}

function makeDraftFromSeed(seed: TemplateSeedInput, lang: Language): DemoDraftState {
  const isEn = lang === 'en';
  const today = new Date().toISOString().slice(0, 10);

  return {
    templateId: seed.templateId,
    themeMode: seed.themeMode,
    brandName: isEn ? seed.brandName.en : seed.brandName.vi,
    industryTag: isEn ? seed.industryTag.en : seed.industryTag.vi,
    tagline: isEn ? seed.tagline.en : seed.tagline.vi,
    heroTitle: isEn ? seed.heroTitle.en : seed.heroTitle.vi,
    heroSubtitle: isEn ? seed.heroSubtitle.en : seed.heroSubtitle.vi,
    primaryCtaLabel: isEn ? seed.primaryCta.en : seed.primaryCta.vi,
    secondaryCtaLabel: isEn ? seed.secondaryCta.en : seed.secondaryCta.vi,
    accentColor: seed.accentColor,
    metrics: seed.metrics.map((m, idx) => ({
      id: `m_${idx + 1}`,
      value: m.value,
      label: isEn ? m.en : m.vi,
    })),
    services: seed.services.map((s, idx) => ({
      id: `srv_${idx + 1}`,
      name: isEn ? s.nameEn : s.nameVi,
      category: isEn ? s.catEn : s.catVi,
      priceLabel: s.price,
      highlight: isEn ? s.highlightEn : s.highlightVi,
      description: isEn ? s.descEn : s.descVi,
    })),
    articles: seed.articles.map((a, idx) => ({
      id: `art_${idx + 1}`,
      title: isEn ? a.titleEn : a.titleVi,
      category: isEn ? a.catEn : a.catVi,
      summary: isEn ? a.summaryEn : a.summaryVi,
      content: isEn
        ? `${a.summaryEn} This interactive article module demonstrates structured editorial layouts, SEO-friendly hierarchy, category filtering, and instant inline CMS editing directly inside the live preview.`
        : `${a.summaryVi} Module thư viện bài viết này trình diễn bố cục chuẩn SEO, phân loại theo chuyên mục, tìm kiếm tức thì và cho phép khách hàng tự chỉnh sửa trực diện nội dung ngay trên bản xem thử.`,
      readTime: a.readTime,
      publishedAt: today,
      featured: a.featured,
    })),
    videos: seed.videos.map((v, idx) => ({
      id: `vid_${idx + 1}`,
      title: isEn ? v.titleEn : v.titleVi,
      channelName: seed.youtubeChannelName,
      youtubeUrl: v.youtubeUrl,
      duration: v.duration,
      category: isEn ? v.catEn : v.catVi,
    })),
    youtubeChannelName: seed.youtubeChannelName,
    youtubeChannelUrl: seed.youtubeChannelUrl,
    socialLinks: [
      {
        id: 'soc_zalo',
        platform: 'zalo',
        label: 'Zalo Official',
        url: 'https://zalo.me/0909000000',
        enabled: true,
      },
      {
        id: 'soc_fb',
        platform: 'facebook',
        label: 'Facebook Fanpage',
        url: 'https://www.facebook.com',
        enabled: true,
      },
      {
        id: 'soc_yt',
        platform: 'youtube',
        label: seed.youtubeChannelName,
        url: seed.youtubeChannelUrl,
        enabled: true,
      },
      {
        id: 'soc_tt',
        platform: 'tiktok',
        label: 'TikTok Channel',
        url: 'https://www.tiktok.com',
        enabled: true,
      },
    ],
    contactPhone: '0909 000 000',
    contactZalo: 'https://zalo.me/0909000000',
    contactMessenger: 'https://m.me/duyvostudio',
    contactEmail: 'hello@ytuongkh.duyvo.win',
    contactAddress: isEn ? 'District 1, Ho Chi Minh City' : 'Quận 1, TP. Hồ Chí Minh',
    modules: {
      hero: true,
      metrics: true,
      services: true,
      articles: true,
      videos: true,
      social: true,
      quickContact: true,
    },
    editCount: 0,
    updatedAt: new Date().toISOString(),
  };
}

const TEMPLATE_SEEDS: Record<DemoTemplateId, TemplateSeedInput> = {
  minimal_modern: {
    templateId: 'minimal_modern',
    themeMode: 'light',
    accentColor: '#0B192C',
    brandName: { vi: 'Kanso Architecture & Digital', en: 'Kanso Architecture & Digital' },
    industryTag: { vi: 'Kiến trúc & Thiết kế Tối giản', en: 'Minimalist Studio & Agency' },
    tagline: { vi: 'Không gian tinh giản — Hiệu suất tối đa', en: 'Refined Craft — Measurable Performance' },
    heroTitle: {
      vi: 'Kiến tạo không gian số tối giản giúp doanh nghiệp tăng gấp đôi tỷ lệ chuyển đổi',
      en: 'Minimalist digital architecture engineered to double qualified client inquiries',
    },
    heroSubtitle: {
      vi: 'Trải nghiệm bản mẫu tương tác trực quan: bấm vào chế độ Chỉnh sửa ở góc dưới bên trái để thay đổi trực tiếp tiêu đề, dịch vụ, bài viết và kênh YouTube.',
      en: 'Interactive live sandbox: switch to Edit mode in the bottom-left dock to modify headlines, services, articles, and YouTube links directly on canvas.',
    },
    primaryCta: { vi: 'Đặt lịch tư vấn 1-1', en: 'Book 1-on-1 Consultation' },
    secondaryCta: { vi: 'Xem hồ sơ năng lực', en: 'Explore Case Studies' },
    metrics: [
      { value: '+68%', vi: 'Tăng khách hỏi báo giá', en: 'Qualified Inbound Leads' },
      { value: '0.7s', vi: 'Tốc độ tải trang Edge', en: 'Global Edge Load Speed' },
      { value: '140+', vi: 'Dự án bàn giao thực tế', en: 'Shipped Client Projects' },
    ],
    services: [
      {
        nameVi: 'Thiết kế Web Thương hiệu Cao cấp',
        nameEn: 'Flagship Brand Website',
        catVi: 'Thiết kế Web',
        catEn: 'Web Design',
        price: '12.500.000đ',
        highlightVi: 'Phổ biến nhất · 7–10 ngày',
        highlightEn: 'Most Popular · 7–10 Days',
        descVi: 'Chuẩn SEO đa thiết bị, tích hợp đặt lịch nhanh và bộ nhận diện đồng bộ.',
        descEn: 'Responsive SEO architecture with instant booking and cohesive design tokens.',
      },
      {
        nameVi: 'Hệ thống Đặt lịch & CRM Tinh gọn',
        nameEn: 'Booking & Mini-CRM Portal',
        catVi: 'Webapp',
        catEn: 'Webapp',
        price: '18.900.000đ',
        highlightVi: 'Tự động hóa Zalo / Email',
        highlightEn: 'Automated Notifications',
        descVi: 'Quản lý khách hàng, lịch hẹn và báo cáo chuyển đổi ngay trên một nền tảng.',
        descEn: 'Manage leads, appointments, and conversion reporting in one unified workspace.',
      },
      {
        nameVi: 'Gói Chăm sóc & Tối ưu SEO Năm',
        nameEn: 'Annual Care & SEO Retainer',
        catVi: 'Vận hành',
        catEn: 'Retainer',
        price: '3.200.000đ/năm',
        highlightVi: 'Bảo hành lõi trọn đời',
        highlightEn: 'Lifetime Core Warranty',
        descVi: 'Sao lưu định kỳ, cập nhật nội dung và nâng cấp tính năng định kỳ mỗi quý.',
        descEn: 'Automated backups, quarterly feature enhancements, and uptime monitoring.',
      },
    ],
    articles: [
      {
        titleVi: '5 nguyên tắc thiết kế tối giản giúp tăng 2x tỷ lệ khách để lại SĐT',
        titleEn: '5 Minimalist UX Principles That Double Lead Capture Rates',
        catVi: 'Chiến lược UX',
        catEn: 'UX Strategy',
        summaryVi: 'Cách sắp xếp phân cấp thị giác, giảm nhiễu nút bấm và đặt điểm chạm niềm tin đúng thời điểm.',
        summaryEn: 'How visual hierarchy, distraction removal, and timely trust signals lift conversions.',
        readTime: '4 phút',
        featured: true,
      },
      {
        titleVi: 'Checklist chuẩn bị nội dung & hình ảnh trước khi làm website doanh nghiệp',
        titleEn: 'Pre-Launch Content & Visual Asset Checklist for Modern Brands',
        catVi: 'Cẩm nang',
        catEn: 'Playbook',
        summaryVi: 'Tối ưu quy trình bàn giao để rút ngắn 50% thời gian triển khai mà vẫn sắc nét.',
        summaryEn: 'Streamline asset preparation to cut launch timelines in half without sacrificing craft.',
        readTime: '5 phút',
      },
      {
        titleVi: 'So sánh tốc độ hạ tầng Cloudflare Edge và Hosting truyền thống',
        titleEn: 'Cloudflare Edge vs Legacy Shared Hosting: Real Latency Benchmarks',
        catVi: 'Công nghệ',
        catEn: 'Engineering',
        summaryVi: 'Tại sao mỗi giây chậm tải khiến bạn mất 20% khách truy cập từ quảng cáo di động.',
        summaryEn: 'Why every extra second of mobile load delay costs up to 20% of paid traffic.',
        readTime: '3 phút',
      },
    ],
    youtubeChannelName: 'Kanso Design Studio Official',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Tour thực tế 3 phút: Website chuẩn chuyển đổi cho doanh nghiệp dịch vụ',
        titleEn: '3-Min Walkthrough: High-Converting Service Business Architecture',
        youtubeUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        duration: '03:24',
        catVi: 'Case Study',
        catEn: 'Case Study',
      },
      {
        titleVi: 'Hướng dẫn tự chỉnh sửa nội dung & đăng bài mới trong 60 giây',
        titleEn: 'How to Edit Sections & Publish New Articles in 60 Seconds',
        youtubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
        duration: '02:15',
        catVi: 'Hướng dẫn',
        catEn: 'Tutorial',
      },
    ],
  },

  luxury_premium: {
    templateId: 'luxury_premium',
    themeMode: 'brand',
    accentColor: '#B45309',
    brandName: { vi: 'Hương Trầm & Bespoke Atelier', en: 'Maison Aurelia Atelier' },
    industryTag: { vi: 'Thương hiệu Cao cấp & Boutique', en: 'Luxury Goods & Bespoke' },
    tagline: { vi: 'Nghệ thuật chế tác & Trải nghiệm thượng lưu', en: 'Artisan Heritage & Private Client Experience' },
    heroTitle: {
      vi: 'Bộ sưu tập chế tác giới hạn — Nâng tầm đẳng cấp thương hiệu trên không gian số',
      en: 'Limited-edition bespoke craftsmanship presented with museum-grade digital elegance',
    },
    heroSubtitle: {
      vi: 'Thiết kế theo tỷ lệ biên tập sang trọng, tích hợp đặt lịch xem riêng tại showroom, thư viện câu chuyện thương hiệu và video chế tác.',
      en: 'Editorial luxury typography paired with private showroom booking, heritage storytelling library, and artisan film showcase.',
    },
    primaryCta: { vi: 'Đặt lịch Showroom riêng', en: 'Reserve Private Viewing' },
    secondaryCta: { vi: 'Khám phá Bộ sưu tập', en: 'Explore Collection' },
    metrics: [
      { value: '18 Năm', vi: 'Di sản chế tác thủ công', en: 'Years of Artisan Craft' },
      { value: '4.9/5', vi: 'Đánh giá khách VIP', en: 'VIP Client Rating' },
      { value: '100%', vi: 'Chứng nhận xuất xứ độc bản', en: 'Certified Authenticity' },
    ],
    services: [
      {
        nameVi: 'Bộ Quà Tặng Trầm Hương Hoàng Gia',
        nameEn: 'Royal Reserve Gift Trunk',
        catVi: 'Độc bản',
        catEn: 'Bespoke',
        price: '16.800.000đ',
        highlightVi: 'Khắc tên riêng theo yêu cầu',
        highlightEn: 'Custom Monogram Engraving',
        descVi: 'Hộp gỗ sơn mài chế tác tay kèm chứng thư định danh từng phiên bản.',
        descEn: 'Hand-lacquered presentation box with numbered provenance certificate.',
      },
      {
        nameVi: 'Tư vấn Thiết kế Quà Tặng Doanh Nghiệp VIP',
        nameEn: 'Executive Corporate Gifting Suite',
        catVi: 'Doanh nghiệp',
        catEn: 'Corporate',
        price: 'Từ 2.500.000đ/bộ',
        highlightVi: 'Đóng gói chuẩn ngoại giao',
        highlightEn: 'Diplomatic Packaging',
        descVi: 'Thiết kế bao bì đồng thương hiệu và thiệp mời điện tử cá nhân hóa.',
        descEn: 'Co-branded packaging and personalized digital invitation cards.',
      },
      {
        nameVi: 'Trải nghiệm Thưởng trà & Hương riêng tư',
        nameEn: 'Private Atelier Salon Session',
        catVi: 'Trải nghiệm',
        catEn: 'Salon',
        price: 'Miễn phí khách đặt hẹn',
        highlightVi: 'Tối đa 4 khách / khung giờ',
        highlightEn: 'Up to 4 Guests / Session',
        descVi: 'Không gian tiếp khách riêng biệt cùng nghệ nhân tư vấn mùi hương cá nhân.',
        descEn: 'Intimate consultation with our master artisan to curate signature notes.',
      },
    ],
    articles: [
      {
        titleVi: 'Nghệ thuật kể chuyện thương hiệu giúp sản phẩm cao cấp bán giá trị thay vì giảm giá',
        titleEn: 'Editorial Storytelling: Selling Craftsmanship Without Discounting',
        catVi: 'Di sản',
        catEn: 'Heritage',
        summaryVi: 'Bí quyết giữ định vị thương hiệu sang trọng thông qua hình ảnh, nhịp thở khoảng trắng và nội dung chiều sâu.',
        summaryEn: 'How editorial pacing, generous whitespace, and provenance stories command premium margins.',
        readTime: '6 phút',
        featured: true,
      },
      {
        titleVi: 'Quy trình tuyển chọn nguyên liệu tự nhiên đạt chuẩn xuất khẩu Nhật Bản',
        titleEn: 'Sourcing Rare Botanicals to Japanese Export Standards',
        catVi: 'Chế tác',
        catEn: 'Craft',
        summaryVi: 'Từ vùng nguyên liệu đến khâu kiểm định thủ công kéo dài 90 ngày.',
        summaryEn: 'Inside our 90-day artisanal curing and inspection ritual.',
        readTime: '4 phút',
      },
    ],
    youtubeChannelName: 'Maison Atelier Films',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Phim ngắn hậu trường: 72 giờ chế tác hộp sơn mài độc bản',
        titleEn: 'Behind the Atelier: 72 Hours of Hand-Lacquered Craft',
        youtubeUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        duration: '04:10',
        catVi: 'Phim thương hiệu',
        catEn: 'Brand Film',
      },
    ],
  },

  nail_spa_beauty: {
    templateId: 'nail_spa_beauty',
    themeMode: 'light',
    accentColor: '#C8102E',
    brandName: { vi: 'Lụa Nail & Botanical Spa', en: 'Lua Nail & Botanical Spa' },
    industryTag: { vi: 'Nail, Spa & Chăm sóc Sắc đẹp', en: 'Nail Salon & Botanical Spa' },
    tagline: { vi: 'Chạm nhẹ thư giãn — Tỏa sáng tự nhiên', en: 'Botanical Rituals — Effortless Beauty' },
    heroTitle: {
      vi: 'Đặt lịch làm móng & gội đầu dưỡng sinh chỉ trong 30 giây — Chọn ngay kỹ thuật viên yêu thích',
      en: 'Reserve signature nail artistry & botanical spa rituals in 30 seconds',
    },
    heroSubtitle: {
      vi: 'Hiển thị bảng giá minh bạch, bộ sưu tập mẫu móng theo mùa, thư viện bí quyết chăm sóc da và kết nối Zalo nhắc lịch tự động.',
      en: 'Transparent treatment menu, seasonal lookbook, skincare editorial library, and instant Zalo/Messenger booking confirmation.',
    },
    primaryCta: { vi: 'Đặt lịch ngay (Giảm 15%)', en: 'Book Appointment (15% Off)' },
    secondaryCta: { vi: 'Xem Bảng giá Dịch vụ', en: 'View Treatment Menu' },
    metrics: [
      { value: '4.9★', vi: 'Hơn 1.200 đánh giá 5 sao', en: '1,200+ Five-Star Reviews' },
      { value: '100%', vi: 'Dụng cụ tiệt trùng chuẩn y khoa', en: 'Medical-Grade Sterilization' },
      { value: '30s', vi: 'Đặt lịch chọn thợ trực tuyến', en: 'Instant Online Booking' },
    ],
    services: [
      {
        nameVi: 'Sơn Gel Nhật & Vẽ Nail Thiết Kế',
        nameEn: 'Japanese Gel Manicure & Bespoke Art',
        catVi: 'Nail Art',
        catEn: 'Nail Art',
        price: '320.000đ',
        highlightVi: 'Bền màu 4 tuần · Không hại móng',
        highlightEn: '4-Week Gloss · Non-Toxic Gel',
        descVi: 'Bao gồm cắt da chuyên sâu, dưỡng biểu bì tinh dầu hữu cơ và bảo hành 7 ngày.',
        descEn: 'Includes Russian cuticle care, organic oil infusion, and 7-day chip guarantee.',
      },
      {
        nameVi: 'Gội Đầu Dưỡng Sinh Thảo Mộc 60 Phút',
        nameEn: '60-Min Herbal Head Spa Ritual',
        catVi: 'Dưỡng sinh',
        catEn: 'Head Spa',
        price: '390.000đ',
        highlightVi: 'Được đặt nhiều nhất cuối tuần',
        highlightEn: 'Weekend Favorite',
        descVi: 'Ấn huyệt cổ vai gáy giảm căng thẳng kết hợp nước bồ kết thảo dược nấu mới mỗi ngày.',
        descEn: 'Neck & shoulder acupressure paired with freshly brewed botanical hair elixir.',
      },
      {
        nameVi: 'Combo Thư Giãn Toàn Diện Tay + Chân + Spa',
        nameEn: 'Signature Botanical Full Ritual',
        catVi: 'Combo Tiết kiệm',
        catEn: 'Packages',
        price: '790.000đ',
        highlightVi: 'Tiết kiệm 180.000đ',
        highlightEn: 'Save 180,000 VND',
        descVi: 'Trọn gói chăm sóc móng tay chân, tẩy tế bào chết muối hồng và đắp nến ấm.',
        descEn: 'Complete manicure, pedicure, Himalayan salt exfoliation, and warm candle massage.',
      },
    ],
    articles: [
      {
        titleVi: 'Xu hướng màu móng thanh lịch cho nàng công sở & dự tiệc mùa lễ hội',
        titleEn: 'Timeless Gel Shades for Office Elegance & Festive Evenings',
        catVi: 'Xu hướng Nail',
        catEn: 'Nail Trends',
        summaryVi: 'Gợi ý 8 bảng màu tôn da tay tự nhiên giúp bạn luôn sang trọng trong mọi khung hình.',
        summaryEn: '8 skin-flattering neutral and pearl palettes curated by our senior nail artists.',
        readTime: '3 phút',
        featured: true,
      },
      {
        titleVi: 'Cách giữ lớp sơn gel bóng đẹp trên 4 tuần không bong tróc',
        titleEn: 'How to Keep Your Japanese Gel Glossy for Over 4 Weeks',
        catVi: 'Chăm sóc móng',
        catEn: 'Aftercare',
        summaryVi: 'Những thói quen nhỏ mỗi ngày giúp bảo vệ móng thật luôn chắc khỏe.',
        summaryEn: 'Simple daily care habits to protect nail health and extend mirror shine.',
        readTime: '4 phút',
      },
    ],
    youtubeChannelName: 'Lụa Spa Beauty Tips',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Quy trình tiệt trùng dụng cụ chuẩn y khoa & không gian thư giãn tại Lụa Spa',
        titleEn: 'Inside Our Botanical Sanctuary & Sterilization Standards',
        youtubeUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        duration: '02:48',
        catVi: 'Không gian Spa',
        catEn: 'Salon Tour',
      },
    ],
  },

  tech_dark: {
    templateId: 'tech_dark',
    themeMode: 'dark',
    accentColor: '#38BDF8',
    brandName: { vi: 'VeloCloud AI Platform', en: 'VeloCloud AI Platform' },
    industryTag: { vi: 'Công nghệ, SaaS & AI', en: 'SaaS, Cloud & AI Systems' },
    tagline: { vi: 'Hạ tầng tự động hóa thời gian thực', en: 'Real-Time Automation Infrastructure' },
    heroTitle: {
      vi: 'Tự động hóa quy trình dữ liệu & chăm sóc khách hàng trên hạ tầng Edge siêu tốc',
      en: 'Automate customer telemetry & operational workflows on sub-50ms edge infrastructure',
    },
    heroSubtitle: {
      vi: 'Giao diện tối chuẩn công nghệ dành cho sản phẩm SaaS, nền tảng AI và doanh nghiệp phần mềm — sẵn sàng tài liệu API, video demo và đăng ký dùng thử.',
      en: 'High-contrast dark product interface crafted for SaaS platforms, AI tooling, and developer ecosystems with live docs and video demos.',
    },
    primaryCta: { vi: 'Dùng thử Miễn phí 14 ngày', en: 'Start 14-Day Free Trial' },
    secondaryCta: { vi: 'Xem Tài liệu Kiến trúc', en: 'Read Architecture Docs' },
    metrics: [
      { value: '99.98%', vi: 'Cam kết SLA vận hành', en: 'Verified Uptime SLA' },
      { value: '38ms', vi: 'Độ trễ phản hồi API', en: 'Median API Latency' },
      { value: '24/7', vi: 'Giám sát bảo mật tự động', en: 'Automated Edge Security' },
    ],
    services: [
      {
        nameVi: 'Gói Startup Growth',
        nameEn: 'Startup Growth Plan',
        catVi: 'Cloud SaaS',
        catEn: 'Cloud SaaS',
        price: '$49/tháng',
        highlightVi: 'Tối đa 10 thành viên',
        highlightEn: 'Up to 10 Seats',
        descVi: 'Bao gồm Webhook thời gian thực, phân quyền nhóm và bảng phân tích chuyển đổi.',
        descEn: 'Includes real-time webhooks, team RBAC, and conversion analytics.',
      },
      {
        nameVi: 'Gói Enterprise Dedicated',
        nameEn: 'Enterprise Dedicated Cluster',
        catVi: 'Doanh nghiệp',
        catEn: 'Enterprise',
        price: '$299/tháng',
        highlightVi: 'Mã hóa AES-256 + SSO',
        highlightEn: 'AES-256 + SAML SSO',
        descVi: 'Triển khai tách biệt dữ liệu, hỗ trợ kỹ sư riêng và tích hợp ERP/CRM nội bộ.',
        descEn: 'Isolated data tenancy, dedicated solutions engineer, and custom ERP sync.',
      },
    ],
    articles: [
      {
        titleVi: 'Kiến trúc Edge + Serverless giúp giảm 70% chi phí vận hành server cho startup',
        titleEn: 'How Edge-First Serverless Cuts Infrastructure Spend by 70%',
        catVi: 'Kiến trúc',
        catEn: 'Architecture',
        summaryVi: 'Phân tích bài toán mở rộng tự động từ 100 đến 100.000 người dùng đồng thời.',
        summaryEn: 'Scaling cleanly from 100 to 100,000 concurrent users with zero idle server waste.',
        readTime: '6 phút',
        featured: true,
      },
      {
        titleVi: 'Bảo mật dữ liệu khách hàng đa lớp theo tiêu chuẩn quốc tế',
        titleEn: 'Multi-Layer Zero-Trust Security for Modern Web Platforms',
        catVi: 'Bảo mật',
        catEn: 'Security',
        summaryVi: 'Áp dụng mã hóa đầu cuối, chống bot tự động và kiểm soát truy cập theo phiên.',
        summaryEn: 'End-to-end encryption, automated bot filtering, and strict session access controls.',
        readTime: '5 phút',
      },
    ],
    youtubeChannelName: 'VeloCloud Engineering',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Demo trực tiếp: Kết nối Webhook & Dashboard phân tích trong 2 phút',
        titleEn: 'Live Demo: Connecting Real-Time Webhooks & Telemetry in 2 Minutes',
        youtubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
        duration: '02:08',
        catVi: 'Product Demo',
        catEn: 'Product Demo',
      },
    ],
  },

  friendly_creative: {
    templateId: 'friendly_creative',
    themeMode: 'light',
    accentColor: '#EA580C',
    brandName: { vi: 'Sora Matcha & Bakehouse', en: 'Sora Matcha & Bakehouse' },
    industryTag: { vi: 'F&B, Quán Cà phê & Sáng tạo', en: 'F&B, Roastery & Creative Retail' },
    tagline: { vi: 'Hương vị tươi mới mỗi sáng — Đặt giao nhanh 20 phút', en: 'Freshly Crafted Daily — 20-Min Local Delivery' },
    heroTitle: {
      vi: 'Thưởng thức Matcha Uji nguyên bản & bánh nướng thủ công giao nóng tận tay',
      en: 'Authentic Uji matcha & small-batch pastries delivered warm to your door',
    },
    heroSubtitle: {
      vi: 'Phong cách gần gũi, giàu năng lượng giúp khách hàng dễ dàng xem thực đơn, đọc câu chuyện nguồn nguyên liệu và nhắn đặt món ngay qua Zalo/Facebook.',
      en: 'Warm, approachable storytelling layout with visual menu highlights, ingredient stories, and 1-tap Zalo/Messenger ordering.',
    },
    primaryCta: { vi: 'Đặt món Giao nhanh', en: 'Order Local Delivery' },
    secondaryCta: { vi: 'Xem Thực đơn Hôm nay', en: 'Explore Today’s Menu' },
    metrics: [
      { value: '20 Phút', vi: 'Giao nội thành giữ trọn vị', en: 'Warm Local Delivery' },
      { value: '35+', vi: 'Món bánh & đồ uống sáng tạo', en: 'Seasonal Menu Items' },
      { value: '18.000+', vi: 'Khách hàng thân thiết', en: 'Returning Local Fans' },
    ],
    services: [
      {
        nameVi: 'Set Tea-Break Văn Phòng (10 Khách)',
        nameEn: 'Office Tea-Break Box (10 Guests)',
        catVi: 'Tiệc nhẹ',
        catEn: 'Catering',
        price: '850.000đ',
        highlightVi: 'Tặng kèm thiệp & giao miễn phí',
        highlightEn: 'Free Delivery & Setup',
        descVi: 'Gồm 10 bánh croissant nướng bơ Pháp và 10 ly cold brew / matcha latte.',
        descEn: '10 French-butter croissants paired with 10 signature matcha or cold brew bottles.',
      },
      {
        nameVi: 'Hộp Quà Bánh Thủ Công Cuối Tuần',
        nameEn: 'Weekend Artisan Pastry Gift Box',
        catVi: 'Quà tặng',
        catEn: 'Gift Box',
        price: '340.000đ',
        highlightVi: 'Nướng mới mỗi 7h sáng',
        highlightEn: 'Baked Fresh at 7 AM',
        descVi: '6 vị bánh bán chạy nhất đóng hộp giấy kraft thân thiện môi trường.',
        descEn: '6 bestselling pastries packed in eco-friendly signature gift packaging.',
      },
    ],
    articles: [
      {
        titleVi: 'Hành trình chọn bột Matcha vụ Xuân từ vùng Uji cho ly latte chuẩn vị',
        titleEn: 'Sourcing First-Harvest Uji Matcha for Our Signature Latte',
        catVi: 'Câu chuyện nguyên liệu',
        catEn: 'Ingredients',
        summaryVi: 'Cách phân biệt màu sắc, hương thơm và hậu ngọt tự nhiên của matcha cao cấp.',
        summaryEn: 'How to recognize ceremonial-grade color, aroma, and natural umami finish.',
        readTime: '3 phút',
        featured: true,
      },
    ],
    youtubeChannelName: 'Sora Bakehouse Kitchen',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Một buổi sáng trong lò bánh thủ công Sora Bakehouse',
        titleEn: 'A Morning Inside the Sora Artisan Bakery',
        youtubeUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        duration: '03:05',
        catVi: 'Hậu trường bếp',
        catEn: 'Kitchen Story',
      },
    ],
  },

  corporate_pro: {
    templateId: 'corporate_pro',
    themeMode: 'brand',
    accentColor: '#C8102E',
    brandName: { vi: 'Apex Global Logistics & Advisory', en: 'Apex Global Logistics & Advisory' },
    industryTag: { vi: 'Doanh nghiệp B2B & Tư vấn', en: 'Enterprise B2B & Advisory' },
    tagline: { vi: 'Chuẩn mực quản trị — Kết nối chuỗi cung ứng toàn cầu', en: 'Institutional Precision — Global Supply Advisory' },
    heroTitle: {
      vi: 'Giải pháp vận tải đa phương thức & tư vấn chuỗi cung ứng cho doanh nghiệp xuất khẩu',
      en: 'Multimodal freight architecture & supply-chain advisory for export enterprises',
    },
    heroSubtitle: {
      vi: 'Hồ sơ năng lực chuẩn quốc tế, trung tâm tài liệu phân tích thị trường, kênh video chuyên đề và cổng yêu cầu báo giá B2B trực tiếp.',
      en: 'Enterprise credibility portal with market research library, executive video briefings, and structured B2B RFQ capture.',
    },
    primaryCta: { vi: 'Yêu cầu Báo giá B2B', en: 'Request B2B Proposal' },
    secondaryCta: { vi: 'Tải Hồ sơ Năng lực', en: 'Download Company Profile' },
    metrics: [
      { value: '28 Quốc gia', vi: 'Mạng lưới đối tác vận tải', en: 'Global Freight Corridors' },
      { value: 'ISO 9001', vi: 'Chứng nhận quản lý chất lượng', en: 'Quality Certified Ops' },
      { value: '99.2%', vi: 'Tỷ lệ thông quan đúng hạn', en: 'On-Time Customs Clearance' },
    ],
    services: [
      {
        nameVi: 'Vận tải Đường biển & Hàng không Quốc tế',
        nameEn: 'International Ocean & Air Freight',
        catVi: 'Logistics',
        catEn: 'Logistics',
        price: 'Theo tuyến hàng',
        highlightVi: 'Theo dõi container 24/7',
        highlightEn: '24/7 Container Telemetry',
        descVi: 'Tối ưu cước phí tuyến VN – Mỹ – EU – Nhật với hợp đồng cam kết lịch tàu.',
        descEn: 'Contracted VN–US–EU–JP space allocations with real-time milestone visibility.',
      },
      {
        nameVi: 'Tư vấn Hải quan & Tối ưu Thuế Xuất Nhập Khẩu',
        nameEn: 'Customs Compliance & Tariff Advisory',
        catVi: 'Tư vấn',
        catEn: 'Advisory',
        price: 'Gói hợp đồng quý',
        highlightVi: 'Giảm rủi ro tắc biên',
        highlightEn: 'Zero-Delay Compliance',
        descVi: 'Rà soát HS Code, C/O ưu đãi FTA và đại diện thông quan trọn gói.',
        descEn: 'HS Code audits, preferential FTA origin filings, and turnkey brokerage.',
      },
    ],
    articles: [
      {
        titleVi: 'Báo cáo xu hướng cước vận tải biển Q4 & chiến lược khóa giá cho nhà xuất khẩu',
        titleEn: 'Q4 Ocean Freight Outlook & Rate-Locking Playbook for Exporters',
        catVi: 'Phân tích thị trường',
        catEn: 'Market Brief',
        summaryVi: 'Cập nhật biến động lịch tàu, phụ phí mùa cao điểm và 3 kịch bản tối ưu chi phí kho bãi.',
        summaryEn: 'Schedule reliability trends, peak surcharges, and 3 warehouse optimization models.',
        readTime: '7 phút',
        featured: true,
      },
    ],
    youtubeChannelName: 'Apex Executive Briefings',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Hội thảo trực tuyến: Tối ưu chuỗi cung ứng xuất khẩu sang Mỹ & Châu Âu',
        titleEn: 'Executive Webinar: Optimizing Export Corridors to US & EU',
        youtubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
        duration: '08:40',
        catVi: 'Hội thảo B2B',
        catEn: 'Webinar',
      },
    ],
  },

  edtech_academy: {
    templateId: 'edtech_academy',
    themeMode: 'light',
    accentColor: '#0F766E',
    brandName: { vi: 'Học viện Khai Sáng & EdTech Hub', en: 'Khai Sang Modern Academy' },
    industryTag: { vi: 'Giáo dục, Khóa học & Học viện Số', en: 'EdTech, Courses & Academy' },
    tagline: { vi: 'Học tương tác trực quan — Lộ trình cá nhân hóa', en: 'Interactive Mastery — Structured Learning Paths' },
    heroTitle: {
      vi: 'Nền tảng học tập trực tuyến kết hợp kho bài giảng YouTube & tài liệu thực hành chuẩn sư phạm',
      en: 'Modern learning academy combining structured lessons, YouTube lectures, and progress mentorship',
    },
    heroSubtitle: {
      vi: 'Mẫu website chuyên biệt cho trung tâm giáo dục, giảng viên độc lập và nền tảng EdTech: phân loại lộ trình học, kho bài giảng video và đăng ký học thử.',
      en: 'Purpose-built template for educators, coaching academies, and EdTech portals with curriculum catalogs, video libraries, and trial signup.',
    },
    primaryCta: { vi: 'Đăng ký Học thử Miễn phí', en: 'Claim Free Trial Lesson' },
    secondaryCta: { vi: 'Xem Lộ trình Khóa học', en: 'Browse Curriculum' },
    metrics: [
      { value: '12.400+', vi: 'Học viên đang theo học', en: 'Active Enrolled Learners' },
      { value: '94%', vi: 'Tỷ lệ hoàn thành khóa học', en: 'Course Completion Rate' },
      { value: '180+', vi: 'Bài giảng Video & Tài liệu', en: 'Video Lessons & Guides' },
    ],
    services: [
      {
        nameVi: 'Lộ trình Tư duy Nền tảng & Ứng dụng Thực chiến',
        nameEn: 'Foundations to Mastery Cohort',
        catVi: 'Khóa học Live',
        catEn: 'Live Cohort',
        price: '2.950.000đ',
        highlightVi: '12 tuần · Kèm Mentor 1-1',
        highlightEn: '12 Weeks · 1-on-1 Mentor',
        descVi: 'Lớp học tương tác trực tiếp, bài tập chấm chữa chi tiết và chứng chỉ hoàn thành.',
        descEn: 'Live interactive workshops, rubric-graded assignments, and verified certificate.',
      },
      {
        nameVi: 'Thư viện Tự học Video + Kho Tài liệu Trọn năm',
        nameEn: 'All-Access Video & Resource Library',
        catVi: 'Tự học Online',
        catEn: 'Self-Paced',
        price: '1.490.000đ/năm',
        highlightVi: 'Truy cập không giới hạn 24/7',
        highlightEn: '24/7 Unlimited Access',
        descVi: 'Hơn 180 video bài giảng phân cấp từ cơ bản đến nâng cao cập nhật hàng tháng.',
        descEn: '180+ structured video lessons and downloadable workbooks updated monthly.',
      },
    ],
    articles: [
      {
        titleVi: 'Phương pháp học chủ động giúp học viên ghi nhớ kiến thức lâu gấp 3 lần',
        titleEn: 'Active Recall & Visual Scaffolding: 3x Better Knowledge Retention',
        catVi: 'Phương pháp học',
        catEn: 'Pedagogy',
        summaryVi: 'Ứng dụng sơ đồ trực quan và bài tập phản hồi ngay lập tức trong chương trình giảng dạy.',
        summaryEn: 'Combining visual models with immediate feedback loops for deeper comprehension.',
        readTime: '5 phút',
        featured: true,
      },
      {
        titleVi: 'Cách xây dựng lộ trình tự học hiệu quả 45 phút mỗi ngày',
        titleEn: 'Designing a Sustainable 45-Minute Daily Study Routine',
        catVi: 'Kinh nghiệm',
        catEn: 'Study Tips',
        summaryVi: 'Mẫu kế hoạch tuần dễ áp dụng cho học sinh, sinh viên và người đi làm bận rộn.',
        summaryEn: 'A practical weekly study cadence for students and busy professionals.',
        readTime: '4 phút',
      },
    ],
    youtubeChannelName: 'Học viện Khai Sáng Official',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Bài giảng mẫu: Tư duy hệ thống & trực quan hóa bài toán thực tế',
        titleEn: 'Sample Lecture: Visual Problem Solving & Systems Thinking',
        youtubeUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        duration: '06:15',
        catVi: 'Bài giảng mở',
        catEn: 'Open Lecture',
      },
      {
        titleVi: 'Chia sẻ học viên sau 8 tuần áp dụng lộ trình học mới',
        titleEn: 'Student Outcomes After 8 Weeks in the Interactive Cohort',
        youtubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
        duration: '03:40',
        catVi: 'Cảm nhận học viên',
        catEn: 'Outcomes',
      },
    ],
  },

  medical_clinic_pro: {
    templateId: 'medical_clinic_pro',
    themeMode: 'light',
    accentColor: '#0284C7',
    brandName: { vi: 'An Khang Dental & Medical Care', en: 'An Khang Dental & Medical Care' },
    industryTag: { vi: 'Y tế, Nha khoa & Phòng khám', en: 'Dental Clinic & Healthcare' },
    tagline: { vi: 'Chuẩn y khoa minh bạch — Đặt khám không chờ đợi', en: 'Transparent Clinical Care — Zero Wait Booking' },
    heroTitle: {
      vi: 'Hệ thống phòng khám chuẩn quốc tế với quy trình đặt lịch nhanh & hồ sơ tư vấn minh bạch',
      en: 'International-standard clinic with seamless online booking and transparent care plans',
    },
    heroSubtitle: {
      vi: 'Tạo niềm tin tuyệt đối ngay lần truy cập đầu tiên với bảng giá dịch vụ công khai, thư viện kiến thức bác sĩ biên soạn và video tư vấn trực quan.',
      en: 'Build immediate patient confidence with published care fees, physician-authored health guides, and clinical explainer videos.',
    },
    primaryCta: { vi: 'Đặt lịch Khám ưu tiên', en: 'Book Priority Visit' },
    secondaryCta: { vi: 'Tra cứu Bảng giá', en: 'View Fee Schedule' },
    metrics: [
      { value: '15+ Bác sĩ', vi: 'Chuyên khoa trên 10 năm KN', en: 'Senior Specialists' },
      { value: '100%', vi: 'Bảng giá niêm yết minh bạch', en: 'Published Transparent Fees' },
      { value: '0 Phút', vi: 'Khám đúng giờ khi đặt trước', en: 'On-Time Scheduled Visits' },
    ],
    services: [
      {
        nameVi: 'Gói Khám Tổng Quát & Chụp Phim 3D CT ConeBeam',
        nameEn: 'Comprehensive Exam & 3D CBCT Scan',
        catVi: 'Khám chuyên sâu',
        catEn: 'Diagnostics',
        price: '500.000đ',
        highlightVi: 'Trả kết quả phân tích sau 15 phút',
        highlightEn: '15-Min Digital Diagnosis',
        descVi: 'Tư vấn 1-1 cùng bác sĩ trưởng khoa và nhận phác đồ điều trị chi tiết kèm chi phí.',
        descEn: '1-on-1 review with lead clinician plus written treatment plan and fee breakdown.',
      },
      {
        nameVi: 'Chăm sóc Nha chu & Tẩy trắng Công nghệ Lạnh',
        nameEn: 'Periodontal Care & Cold-Light Whitening',
        catVi: 'Thẩm mỹ',
        catEn: 'Aesthetics',
        price: '1.800.000đ',
        highlightVi: 'Êm ái, không ê buốt',
        highlightEn: 'Sensitivity-Free Protocol',
        descVi: 'Quy trình 45 phút an toàn men răng kèm bộ hướng dẫn chăm sóc tại nhà.',
        descEn: '45-minute enamel-safe session with take-home maintenance kit.',
      },
    ],
    articles: [
      {
        titleVi: '6 dấu hiệu cần kiểm tra sức khỏe răng miệng định kỳ mỗi 6 tháng',
        titleEn: '6 Early Signs You Should Schedule a Preventive Dental Checkup',
        catVi: 'Kiến thức Bác sĩ',
        catEn: 'Doctor Guides',
        summaryVi: 'Phát hiện sớm giúp tiết kiệm đến 80% chi phí điều trị và giữ gìn sức khỏe lâu dài.',
        summaryEn: 'Early preventive visits cut restorative treatment costs by up to 80%.',
        readTime: '4 phút',
        featured: true,
      },
    ],
    youtubeChannelName: 'Bác sĩ An Khang TV',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Tham quan phòng vô trùng 1 chiều & công nghệ chẩn đoán 3D tại An Khang',
        titleEn: 'Clinic Tour: Sterilization Suite & 3D Digital Diagnostics',
        youtubeUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        duration: '03:12',
        catVi: 'Cơ sở vật chất',
        catEn: 'Clinic Tour',
      },
    ],
  },

  real_estate_luxury: {
    templateId: 'real_estate_luxury',
    themeMode: 'brand',
    accentColor: '#B45309',
    brandName: { vi: 'Landmark Prime Estates', en: 'Landmark Prime Estates' },
    industryTag: { vi: 'Bất động sản Dự án & Cao cấp', en: 'Luxury Real Estate & Residences' },
    tagline: { vi: 'Tuyển chọn dự án pháp lý chuẩn — Đầu tư sinh lời bền vững', en: 'Curated Prime Residences — Verified Legal Clarity' },
    heroTitle: {
      vi: 'Cổng thông tin dự án ven sông & biệt thự hạng sang — Xem bảng giá gốc chủ đầu tư 24/7',
      en: 'Waterfront residences & private villas with live floorplans and direct developer pricing',
    },
    heroSubtitle: {
      vi: 'Tích hợp bộ lọc căn hộ theo diện tích, ước tính vay ngân hàng, mặt bằng tầng trực quan và đăng ký tham quan nhà mẫu VIP chỉ trong 1 chạm.',
      en: 'Interactive unit availability, mortgage estimator, architectural floorplans, and instant private show-gallery appointment booking.',
    },
    primaryCta: { vi: 'Nhận Bảng Giá Gốc', en: 'Download Price List' },
    secondaryCta: { vi: 'Xem Mặt Bằng Tầng', en: 'Explore Floorplans' },
    metrics: [
      { value: '12 Dự án', vi: 'Phân phối độc quyền F1', en: 'Exclusive F1 Projects' },
      { value: '100%', vi: 'Pháp lý sổ hồng minh bạch', en: 'Verified Title Clarity' },
      { value: '7.8%/năm', vi: 'Lợi suất cho thuê trung bình', en: 'Avg. Rental Yield' },
    ],
    services: [
      {
        nameVi: 'Căn hộ 3PN View Sông — Tháp Solis Tower',
        nameEn: '3BR Riverfront Sky Residence — Solis Tower',
        catVi: 'Căn hộ hạng sang',
        catEn: 'Sky Residence',
        price: '9,4 Tỷ VNĐ',
        highlightVi: '118m² · Bàn giao nội thất Châu Âu',
        highlightEn: '118m² · European Turnkey',
        descVi: 'Ban công rộng 12m² đón nắng sớm, thanh toán giãn 24 tháng không lãi suất.',
        descEn: '12m² panoramic river terrace with 24-month interest-free milestone schedule.',
      },
      {
        nameVi: 'Biệt thự Đơn lập Compound Khép kín',
        nameEn: 'Private Gated Waterfront Villa',
        catVi: 'Biệt thự',
        catEn: 'Private Villa',
        price: '28,5 Tỷ VNĐ',
        highlightVi: '320m² đất · Bến du thuyền riêng',
        highlightEn: '320m² Plot · Marina Access',
        descVi: 'An ninh đa lớp 24/7, hồ bơi muối khoáng và sân vườn nhiệt đới thiết kế riêng.',
        descEn: '24/7 gated security, saltwater pool, and landscaped tropical courtyard.',
      },
    ],
    articles: [
      {
        titleVi: 'Phân tích tiềm năng tăng giá khu Đông 2026–2028 theo hạ tầng cầu & tuyến Metro',
        titleEn: '2026–2028 Capital Growth Outlook Along New Riverfront Transit Corridors',
        catVi: 'Phân tích thị trường',
        catEn: 'Market Intelligence',
        summaryVi: 'Dữ liệu giao dịch thực tế, tiến độ hạ tầng và 3 tiêu chí chọn căn hộ giữ giá tốt nhất.',
        summaryEn: 'Transaction benchmarks, infrastructure timelines, and 3 resilience criteria for investors.',
        readTime: '6 phút',
        featured: true,
      },
    ],
    youtubeChannelName: 'Landmark Property Review',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Flycam tiến độ thực tế & tham quan căn hộ mẫu 3PN 118m² ven sông',
        titleEn: 'Drone Site Progress & Full Walkthrough of the 118m² Riverfront Show Unit',
        youtubeUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        duration: '05:12',
        catVi: 'Review Nhà Mẫu',
        catEn: 'Show Unit Tour',
      },
    ],
  },

  interior_studio: {
    templateId: 'interior_studio',
    themeMode: 'light',
    accentColor: '#78350F',
    brandName: { vi: 'Mộc An Kiến Trúc & Nội Thất', en: 'Moc An Interior & Architecture' },
    industryTag: { vi: 'Kiến trúc & Thi công Nội thất', en: 'Interior Design & Build' },
    tagline: { vi: 'Không gian sống có hồn — Thiết kế & thi công trọn gói chuẩn xưởng', en: 'Soulful Living Spaces — Direct Millwork & Turnkey Build' },
    heroTitle: {
      vi: 'Thiết kế & thi công nội thất may đo — Cam kết giống bản vẽ 3D trên 95% và không phát sinh',
      en: 'Bespoke interior architecture & turnkey build — 95%+ fidelity to 3D renders with zero hidden fees',
    },
    heroSubtitle: {
      vi: 'Trưng bày bộ sưu tập công trình thực tế trước/sau thi công, bảng dự toán nhanh theo m² và đặt lịch khảo sát đo đạc miễn phí tại nhà.',
      en: 'Before-and-after project gallery, instant per-sqm budget estimator, material library, and complimentary on-site measurement booking.',
    },
    primaryCta: { vi: 'Nhận Dự Toán Theo m²', en: 'Estimate by Sqm' },
    secondaryCta: { vi: 'Xem Công Trình Thực Tế', en: 'View Built Projects' },
    metrics: [
      { value: '260+', vi: 'Căn hộ & biệt thự bàn giao', en: 'Completed Homes' },
      { value: '2.500m²', vi: 'Xưởng gỗ sản xuất trực tiếp', en: 'In-House Millwork Factory' },
      { value: '5 Năm', vi: 'Bảo hành kết cấu & gỗ', en: '5-Year Structural Warranty' },
    ],
    services: [
      {
        nameVi: 'Gói Thiết Kế 3D + Hồ Sơ Kỹ Thuật Chuẩn Thi Công',
        nameEn: 'Full 3D Concept & Technical Construction Drawings',
        catVi: 'Thiết kế',
        catEn: 'Design',
        price: '280.000đ / m²',
        highlightVi: 'Hoàn 100% phí thiết kế khi thi công',
        highlightEn: '100% Credited Toward Build',
        descVi: 'Phối cảnh ánh sáng thực tế, bảng vật liệu mẫu gỗ/đá/vải và bóc tách dự toán chi tiết.',
        descEn: 'Photoreal lighting renders, physical material boards, and itemized bill of quantities.',
      },
      {
        nameVi: 'Thi Công Trọn Gói Căn Hộ 2PN–3PN Phong Cách Japandi',
        nameEn: 'Turnkey Japandi Apartment Fit-Out (2BR–3BR)',
        catVi: 'Thi công',
        catEn: 'Turnkey Build',
        price: 'Từ 245 Triệu',
        highlightVi: 'Hoàn thiện trong 30 ngày làm việc',
        highlightEn: '30-Day Turnkey Handover',
        descVi: 'Gỗ An Cường lõi xanh chống ẩm, phụ kiện Hafele/Blum chính hãng và vệ sinh công nghiệp.',
        descEn: 'Moisture-resistant engineered timber, Hafele/Blum hardware, and deep post-build detailing.',
      },
    ],
    articles: [
      {
        titleVi: 'Cách tối ưu ánh sáng tự nhiên & lưu trữ thông minh cho căn hộ 75m²',
        titleEn: 'Maximizing Natural Daylight & Hidden Storage in a 75m² Apartment',
        catVi: 'Cảm hứng không gian',
        catEn: 'Space Craft',
        summaryVi: 'Giải pháp phối màu gỗ sồi ấm, hệ tủ kịch trần liền mạch giúp không gian rộng thêm 30%.',
        summaryEn: 'Warm oak palettes and floor-to-ceiling concealed cabinetry that visually expand living areas by 30%.',
        readTime: '5 phút',
        featured: true,
      },
    ],
    youtubeChannelName: 'Mộc An House Tour',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Bàn giao thực tế căn hộ 92m² phong cách Wabi-Sabi tối giản & tinh tế',
        titleEn: 'Completed 92m² Wabi-Sabi Apartment Handover Tour',
        youtubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
        duration: '04:35',
        catVi: 'House Tour',
        catEn: 'House Tour',
      },
    ],
  },

  fashion_ecommerce: {
    templateId: 'fashion_ecommerce',
    themeMode: 'light',
    accentColor: '#111827',
    brandName: { vi: "L'Élan Minimal Fashion", en: "L'Élan Minimal Fashion" },
    industryTag: { vi: 'Thời trang & Lookbook E-Commerce', en: 'Fashion & Lookbook E-Commerce' },
    tagline: { vi: 'Bộ sưu tập Linen & Silk cao cấp — Đổi size tận nhà miễn phí', en: 'Refined Linen & Silk Wardrobe — Free Home Size Exchange' },
    heroTitle: {
      vi: 'Bộ sưu tập Thu Đông — Phom dáng tinh tế cho phong thái tự tin mỗi ngày',
      en: 'Autumn-Winter Capsule — Effortless tailoring designed for modern movement',
    },
    heroSubtitle: {
      vi: 'Cửa hàng trực tuyến chuẩn trải nghiệm lookbook: chọn màu/size trực quan, bảng đo số thông minh, giỏ hàng 1 chạm và thanh toán COD/QR siêu mượt.',
      en: 'Editorial e-commerce storefront with instant color/size selectors, smart fit guide, 1-tap cart drawer, and seamless QR/card checkout.',
    },
    primaryCta: { vi: 'Mua Bộ Sưu Tập Mới', en: 'Shop New Arrivals' },
    secondaryCta: { vi: 'Xem Lookbook 2026', en: 'Explore Lookbook' },
    metrics: [
      { value: '48h', vi: 'Giao hỏa tốc toàn quốc', en: '48h Express Nationwide' },
      { value: '30 Ngày', vi: 'Đổi size tận nhà miễn phí', en: '30-Day Free Exchange' },
      { value: '42.000+', vi: 'Đơn hàng giao thành công', en: 'Delivered Orders' },
    ],
    services: [
      {
        nameVi: 'Áo Blazer Linen Dáng Suông Signature',
        nameEn: 'Signature Relaxed Linen Blazer',
        catVi: 'Áo khoác',
        catEn: 'Outerwear',
        price: '1.650.000đ',
        highlightVi: 'Size S · M · L · 3 màu trung tính',
        highlightEn: 'S · M · L · 3 Neutral Tones',
        descVi: 'Chất liệu linen Nhật thoáng nhẹ, đường may giấu chỉ tỉ mỉ, dễ phối công sở lẫn dạo phố.',
        descEn: 'Breathable Japanese linen with concealed French seams tailored for work-to-evening versatility.',
      },
      {
        nameVi: 'Đầm Lụa Satin Cắt Xéo Dáng Dài',
        nameEn: 'Bias-Cut Silk Satin Midi Dress',
        catVi: 'Đầm thiết kế',
        catEn: 'Dresses',
        price: '2.190.000đ',
        highlightVi: 'Bán chạy nhất tuần · Còn 12 sản phẩm',
        highlightEn: 'Weekly Bestseller · Limited Run',
        descVi: 'Độ rũ mềm mượt tự nhiên tôn dáng thanh thoát, kèm hộp quà lụa cao cấp.',
        descEn: 'Fluid natural drape crafted for understated evening elegance, delivered in a signature keepsake box.',
      },
    ],
    articles: [
      {
        titleVi: '7 công thức phối đồ tối giản từ 5 món cơ bản cho cả tuần thanh lịch',
        titleEn: '7 Refined Capsule Outfits Built from 5 Essential Wardrobe Pieces',
        catVi: 'Style Journal',
        catEn: 'Style Journal',
        summaryVi: 'Bí quyết chọn bảng màu trung tính và phom dáng bền vững không bao giờ lỗi mốt.',
        summaryEn: 'How neutral tonal layering and timeless cuts elevate everyday dressing effortlessly.',
        readTime: '4 phút',
        featured: true,
      },
    ],
    youtubeChannelName: "L'Élan Fashion Lookbook",
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: "Fashion Film: Bộ sưu tập Linen & Silk — Chuyển động nhẹ giữa lòng phố",
        titleEn: 'Campaign Film: Autumn-Winter Linen & Silk Capsule in Motion',
        youtubeUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        duration: '01:58',
        catVi: 'Lookbook Film',
        catEn: 'Campaign Film',
      },
    ],
  },

  retail_electronics: {
    templateId: 'retail_electronics',
    themeMode: 'light',
    accentColor: '#1D4ED8',
    brandName: { vi: 'TechNova Smart Retail', en: 'TechNova Smart Retail' },
    industryTag: { vi: 'Bán lẻ Công nghệ & Điện máy', en: 'Electronics & Smart Retail' },
    tagline: { vi: 'Chính hãng 100% — Thu cũ đổi mới & Trả góp 0% duyệt trong 3 phút', en: '100% Authorized Gear — Instant Trade-In & 0% Installments' },
    heroTitle: {
      vi: 'Hệ thống bán lẻ công nghệ & thiết bị thông minh — So sánh cấu hình & đặt giữ hàng tức thì',
      en: 'Modern tech & smart-home store with live spec comparison, trade-in calculator, and 2-hour delivery',
    },
    heroSubtitle: {
      vi: 'Thiết kế tối ưu tỷ lệ chốt đơn bán lẻ: lọc nhanh theo hãng/tầm giá, so sánh thông số trực quan, bảo hành điện tử theo SĐT và giao lắp trong 2 giờ.',
      en: 'High-conversion retail UX featuring spec filters, side-by-side comparison, digital serial warranty lookup, and 2-hour city delivery.',
    },
    primaryCta: { vi: 'Mua Ngay — Trả Góp 0%', en: 'Shop Now — 0% APR' },
    secondaryCta: { vi: 'Định Giá Thu Cũ', en: 'Trade-In Estimator' },
    metrics: [
      { value: '2 Giờ', vi: 'Giao nhanh & lắp đặt tận nơi', en: '2-Hour Delivery & Setup' },
      { value: '24 Tháng', vi: 'Bảo hành điện tử 1 đổi 1', en: '24-Mo 1-for-1 Warranty' },
      { value: '0% Lãi', vi: 'Trả góp qua thẻ & CCCD', en: '0% Easy Installments' },
    ],
    services: [
      {
        nameVi: 'Laptop Ultrabook Pro 14" OLED (16GB / 1TB)',
        nameEn: 'Ultrabook Pro 14" OLED (16GB / 1TB SSD)',
        catVi: 'Laptop',
        catEn: 'Laptops',
        price: '29.990.000đ',
        highlightVi: 'Trợ giá thu cũ thêm 2.000.000đ',
        highlightEn: 'Extra 2M VND Trade-In Bonus',
        descVi: 'Màn hình 2.8K 120Hz chuẩn màu đồ họa, pin 16 giờ, tặng balo chống sốc & cài đặt trọn đời.',
        descEn: '2.8K 120Hz color-accurate OLED, 16-hour battery, complimentary sleeve and lifetime software support.',
      },
      {
        nameVi: 'Robot Hút Bụi Lau Nhà Tự Giặt Giẻ AI 2026',
        nameEn: 'AI Self-Washing Robot Vacuum & Mop 2026',
        catVi: 'Smart Home',
        catEn: 'Smart Home',
        price: '14.490.000đ',
        highlightVi: 'Lực hút 10.000Pa · Sấy khí nóng',
        highlightEn: '10,000Pa Suction · Hot-Air Dry',
        descVi: 'Cảm biến LiDAR né vật cản chính xác, điều khiển bằng tiếng Việt qua ứng dụng di động.',
        descEn: 'Precision LiDAR obstacle avoidance with intuitive Vietnamese app scheduling and auto-dock emptying.',
      },
    ],
    articles: [
      {
        titleVi: 'So sánh chi tiết 3 dòng laptop mỏng nhẹ pin trâu nhất cho doanh nhân 2026',
        titleEn: '2026 Executive Ultrabook Shootout: Battery, Display & Real Thermals',
        catVi: 'Đánh giá sản phẩm',
        catEn: 'Benchmarks',
        summaryVi: 'Đo thực tế thời lượng pin văn phòng, độ sáng màn hình ngoài trời và hiệu năng đa nhiệm.',
        summaryEn: 'Real-world office battery tests, outdoor brightness readings, and sustained multitasking metrics.',
        readTime: '5 phút',
        featured: true,
      },
    ],
    youtubeChannelName: 'TechNova Review Lab',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Mở hộp & trải nghiệm thực tế hệ sinh thái Smart Home tự động hóa hoàn toàn',
        titleEn: 'Hands-On Review: Full Smart-Home Ecosystem Automated in 10 Minutes',
        youtubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
        duration: '04:50',
        catVi: 'Đánh giá nhanh',
        catEn: 'Hands-On',
      },
    ],
  },

  organic_store: {
    templateId: 'organic_store',
    themeMode: 'light',
    accentColor: '#15803D',
    brandName: { vi: 'Vườn An Lành Organic Market', en: 'Vuon An Lanh Organic Market' },
    industryTag: { vi: 'Nông sản Sạch & Thực phẩm Hữu cơ', en: 'Organic Market & Specialty Food' },
    tagline: { vi: 'Thu hoạch sáng sớm tại nông trại — Giao tươi trong ngày có mã truy xuất', en: 'Morning Farm Harvest — Same-Day Cold Delivery with QR Traceability' },
    heroTitle: {
      vi: 'Nông sản hữu cơ đạt chuẩn VietGAP & đặc sản vùng miền giao tươi tận bếp mỗi ngày',
      en: 'Certified organic produce & artisan regional specialties delivered fresh from farm to kitchen',
    },
    heroSubtitle: {
      vi: 'Đặt giỏ rau củ định kỳ theo tuần, tra cứu mã QR nguồn gốc từng nông trại, gợi ý thực đơn dinh dưỡng và đặt giao nhanh qua Zalo 1 chạm.',
      en: 'Weekly farm-box subscriptions, QR origin traceability per harvest, nutrition recipes, and 1-tap Zalo express re-ordering.',
    },
    primaryCta: { vi: 'Đặt Giỏ Tươi Hôm Nay', en: 'Order Fresh Farm Box' },
    secondaryCta: { vi: 'Gói Giao Định Kỳ Tuần', en: 'Weekly Subscriptions' },
    metrics: [
      { value: '6h Sáng', vi: 'Thu hoạch tươi từ Đà Lạt', en: '6 AM Highland Harvest' },
      { value: '100% QR', vi: 'Truy xuất nguồn gốc từng lô', en: 'Batch QR Traceability' },
      { value: '3.800+', vi: 'Gia đình đặt giỏ mỗi tuần', en: 'Weekly Family Subscribers' },
    ],
    services: [
      {
        nameVi: 'Giỏ Rau Củ & Trái Cây Hữu Cơ Gia Đình (5kg)',
        nameEn: 'Family Organic Produce & Fruit Box (5kg)',
        catVi: 'Giỏ tuần',
        catEn: 'Weekly Box',
        price: '420.000đ',
        highlightVi: 'Đủ 12 loại rau củ theo mùa · Freeship',
        highlightEn: '12 Seasonal Varieties · Free Delivery',
        descVi: 'Đóng gói bằng túi giấy sinh học giữ mát, kèm phiếu thu hoạch và thực đơn gợi ý 5 bữa.',
        descEn: 'Packed in insulated eco paper bags with harvest timestamp and 5 family recipe cards.',
      },
      {
        nameVi: 'Mật Ong Hoa Rừng Nguyên Chất & Trà Thảo Mộc',
        nameEn: 'Raw Forest Blossom Honey & Herbal Tea Set',
        catVi: 'Đặc sản',
        catEn: 'Artisan Pantry',
        price: '360.000đ',
        highlightVi: 'Kiểm định không đường tinh luyện',
        highlightEn: 'Lab-Verified Pure Raw',
        descVi: 'Thu hoạch thủ công từ Tây Nguyên, hương hoa tự nhiên, hộp quà thanh lịch biếu tặng.',
        descEn: 'Small-batch highland harvest with natural floral aroma, presented in a clean gift box.',
      },
    ],
    articles: [
      {
        titleVi: 'Cách đọc mã truy xuất nguồn gốc & bảo quản rau hữu cơ tươi giòn suốt 5 ngày',
        titleEn: 'How to Verify Farm QR Codes & Keep Organic Greens Crisp for 5 Days',
        catVi: 'Sống xanh',
        catEn: 'Green Living',
        summaryVi: 'Mẹo bảo quản từng nhóm rau lá, củ quả giữ trọn vitamin và hạn chế lãng phí thực phẩm.',
        summaryEn: 'Simple cold-storage tips that preserve nutrients and reduce household produce waste.',
        readTime: '3 phút',
        featured: true,
      },
    ],
    youtubeChannelName: 'Nhật Ký Nông Trại An Lành',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Theo chân chuyến xe lạnh 5h sáng đưa rau hữu cơ Đà Lạt về gian bếp thành phố',
        titleEn: 'From 5 AM Highland Harvest to City Kitchens: Inside Our Cold Chain',
        youtubeUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        duration: '03:42',
        catVi: 'Nông trại thực tế',
        catEn: 'Farm Story',
      },
    ],
  },

  resort_hotel: {
    templateId: 'resort_hotel',
    themeMode: 'brand',
    accentColor: '#0F766E',
    brandName: { vi: 'Solis Phú Quốc Beach Resort', en: 'Solis Phu Quoc Beach Resort' },
    industryTag: { vi: 'Khách sạn & Khu Nghỉ Dưỡng 5 Sao', en: '5-Star Resort & Hospitality' },
    tagline: { vi: 'Bãi biển riêng cát trắng — Đặt trực tiếp nhận ưu đãi đón tiễn sân bay', en: 'Private White-Sand Cove — Direct Booking Perks & Airport Transfer' },
    heroTitle: {
      vi: 'Nghỉ dưỡng biển biệt lập bên vịnh ngọc — Đặt phòng trực tiếp giá tốt nhất không qua trung gian',
      en: 'Secluded beachfront sanctuary — Reserve direct for best-rate guarantee & complimentary spa credit',
    },
    heroSubtitle: {
      vi: 'Hiển thị hạng phòng villa trực quan, kiểm tra phòng trống theo ngày, gói nghỉ dưỡng trọn gói gia đình và lễ tân tư vấn Zalo/WhatsApp 24/7.',
      en: 'Visual villa suites, instant date availability bar, curated family wellness packages, and 24/7 direct concierge chat.',
    },
    primaryCta: { vi: 'Kiểm Tra Phòng Trống', en: 'Check Availability' },
    secondaryCta: { vi: 'Khám Phá Hạng Villa', en: 'Explore Villas' },
    metrics: [
      { value: '4.9/5', vi: 'Điểm đánh giá du khách quốc tế', en: 'Verified Guest Rating' },
      { value: '450m', vi: 'Bờ biển riêng biệt lập', en: 'Private Beachfront' },
      { value: '-18%', vi: 'Tiết kiệm khi đặt trực tiếp web', en: 'Direct-Book Savings' },
    ],
    services: [
      {
        nameVi: 'Oceanfront Pool Villa 1 Phòng Ngủ (110m²)',
        nameEn: 'One-Bedroom Oceanfront Pool Villa (110m²)',
        catVi: 'Pool Villa',
        catEn: 'Pool Villa',
        price: '5.800.000đ / đêm',
        highlightVi: 'Gồm buffet sáng + đưa đón sân bay',
        highlightEn: 'Breakfast + Airport Transfer Included',
        descVi: 'Hồ bơi vô cực riêng hướng hoàng hôn, bồn tắm ngoài trời và trà chiều miễn phí mỗi ngày.',
        descEn: 'Private sunset infinity pool, outdoor soaking tub, and complimentary daily afternoon tea.',
      },
      {
        nameVi: 'Gói Nghỉ Dưỡng Gia Đình 3N2Đ Trọn Gói Ẩm Thực & Spa',
        nameEn: '3D2N Family Retreat with Dining & Spa Credit',
        catVi: 'Combo Nghỉ dưỡng',
        catEn: 'Retreat Package',
        price: '12.900.000đ / gói',
        highlightVi: 'Miễn phí 2 trẻ em dưới 12 tuổi',
        highlightEn: '2 Kids Under 12 Stay Free',
        descVi: 'Bao gồm 1 bữa tối hải sản bãi biển, liệu trình spa 60 phút và câu lạc bộ vui chơi trẻ em.',
        descEn: 'Includes beachfront seafood dinner, 60-min couples spa ritual, and full kids club access.',
      },
    ],
    articles: [
      {
        titleVi: 'Lịch trình nghỉ dưỡng 3 ngày 2 đêm chậm rãi tận hưởng trọn vẹn hoàng hôn Phú Quốc',
        titleEn: 'A Slow 3-Day Phu Quoc Itinerary: Private Coves, Dining & Sunset Rituals',
        catVi: 'Cẩm nang nghỉ dưỡng',
        catEn: 'Resort Guide',
        summaryVi: 'Gợi ý khung giờ đẹp nhất chụp ảnh bình minh, thưởng thức hải sản địa phương và trải nghiệm chèo kayak.',
        summaryEn: 'Golden-hour photo spots, local culinary highlights, and calm morning bay kayaking.',
        readTime: '4 phút',
        featured: true,
      },
    ],
    youtubeChannelName: 'Solis Resort Experiences',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Một ngày bình yên tại Oceanfront Pool Villa — Solis Phú Quốc Resort',
        titleEn: 'A Day Inside Our Oceanfront Pool Villa at Solis Phu Quoc',
        youtubeUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        duration: '03:30',
        catVi: 'Resort Film',
        catEn: 'Resort Film',
      },
    ],
  },

  travel_homestay: {
    templateId: 'travel_homestay',
    themeMode: 'light',
    accentColor: '#0369A1',
    brandName: { vi: 'Đông Dương Heritage Travel & Homestay', en: 'Indochina Heritage Travel & Stays' },
    industryTag: { vi: 'Du lịch Trải nghiệm, Tour & Homestay', en: 'Curated Tours & Boutique Stays' },
    tagline: { vi: 'Lịch trình thiết kế riêng theo gu — Không ghép đoàn vội vã', en: 'Tailor-Made Private Journeys — Authentic Local Stays' },
    heroTitle: {
      vi: 'Khám phá hành trình di sản & hệ thống homestay bản địa chọn lọc khắp 3 miền',
      en: 'Curated heritage journeys & boutique local homestays crafted around your pace',
    },
    heroSubtitle: {
      vi: 'Xem lịch trình chi tiết từng ngày, minh bạch chi phí trọn gói, đánh giá ảnh thật từ khách đi trước và tùy biến tour riêng chỉ trong 60 giây.',
      en: 'Day-by-day visual itineraries, all-inclusive transparent pricing, verified traveler galleries, and 60-second private trip customization.',
    },
    primaryCta: { vi: 'Thiết Kế Tour Riêng', en: 'Customize My Trip' },
    secondaryCta: { vi: 'Xem Lịch Khởi Hành', en: 'View Departures' },
    metrics: [
      { value: '45+ Tuyến', vi: 'Tour thiết kế riêng & Homestay', en: 'Curated Routes & Stays' },
      { value: '98.4%', vi: 'Khách hài lòng giới thiệu bạn bè', en: 'Referral Satisfaction' },
      { value: '100%', vi: 'Minh bạch không phụ phí ẩn', en: 'Zero Hidden Surcharges' },
    ],
    services: [
      {
        nameVi: 'Hành Trình Săn Mây Tây Bắc & Homestay Nhà Sàn Cao Cấp 4N3Đ',
        nameEn: '4D3N Northwest Highlands & Boutique Lodge Journey',
        catVi: 'Tour Thiết kế',
        catEn: 'Private Tour',
        price: '4.650.000đ / khách',
        highlightVi: 'Nhóm riêng từ 4 khách · Xe Limousine',
        highlightEn: 'Private Group 4+ · Limousine Van',
        descVi: 'Ở bungalow gỗ view thung lũng mây, thưởng thức ẩm thực bản địa cùng hướng dẫn viên giàu kinh nghiệm.',
        descEn: 'Valley-view timber bungalows, local culinary experiences, and dedicated storyteller guide.',
      },
      {
        nameVi: 'Combo Homestay Đà Lạt Rừng Thông + Xe Đưa Đón 3N2Đ',
        nameEn: '3D2N Da Lat Pine-Forest Homestay Escape',
        catVi: 'Homestay',
        catEn: 'Boutique Stay',
        price: '2.390.000đ / người',
        highlightVi: 'BBQ tối ngoài trời & café sáng view đồi',
        highlightEn: 'Garden BBQ & Hilltop Breakfast',
        descVi: 'Phòng kính toàn cảnh rừng thông, góc đọc sách sưởi ấm và bản đồ 15 điểm ăn uống bản địa.',
        descEn: 'Panoramic glass cabin in the pines, cozy fireplace lounge, and hand-picked local food map.',
      },
    ],
    articles: [
      {
        titleVi: 'Kinh nghiệm chọn mùa đẹp nhất đi Hà Giang, Ninh Bình & Hội An không đông đúc',
        titleEn: 'Best Shoulder-Season Windows for Ha Giang, Ninh Binh & Hoi An',
        catVi: 'Cẩm nang du lịch',
        catEn: 'Travel Notes',
        summaryVi: 'Bảng thời tiết theo tháng, mẹo đặt homestay view đẹp và lộ trình di chuyển nhẹ nhàng cho gia đình.',
        summaryEn: 'Month-by-month weather guide, scenic stay picks, and relaxed pacing for families.',
        readTime: '5 phút',
        featured: true,
      },
    ],
    youtubeChannelName: 'Đông Dương Travel Stories',
    youtubeChannelUrl: 'https://www.youtube.com/@GoogleDevelopers',
    videos: [
      {
        titleVi: 'Hành trình 4 ngày qua những cung đường mây đẹp nhất Tây Bắc cùng nhóm khách gia đình',
        titleEn: '4 Days Across Vietnam’s Cloud-Kissed Highland Passes',
        youtubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
        duration: '04:18',
        catVi: 'Nhật ký hành trình',
        catEn: 'Trip Diary',
      },
    ],
  },
};

export const DEMO_TEMPLATE_REGISTRY: Record<DemoTemplateId, DemoTemplateDefinition> = {
  // === SLIDE 1: Thương hiệu & Doanh nghiệp Tinh hoa ===
  minimal_modern: {
    id: 'minimal_modern',
    baseStyleId: 'minimal_modern',
    editorialIndex: '01',
    slideNumber: 1,
    showcaseGroup: 'brand_b2b',
    previewLayout: 'editorial',
    previewDomain: 'kanso-studio.duyvo.win',
    swatches: ['#0B192C', '#C8102E', '#F8FAFC'],
    suggestedWebsiteType: 'company_profile',
    name: { vi: 'Tối giản & Hiện đại', en: 'Minimal & Modern' },
    category: { vi: 'Studio / Dịch vụ', en: 'Studio / Agency' },
    shortDesc: {
      vi: 'Bố cục thoáng sạch, chuẩn chuyển đổi cho studio & doanh nghiệp dịch vụ',
      en: 'Crisp Swiss grid engineered for high-converting studios & agencies',
    },
    defaultAccent: '#0B192C',
    defaultTheme: 'light',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.minimal_modern, lang),
  },
  luxury_premium: {
    id: 'luxury_premium',
    baseStyleId: 'luxury_premium',
    editorialIndex: '02',
    slideNumber: 1,
    showcaseGroup: 'brand_b2b',
    previewLayout: 'editorial',
    previewDomain: 'maison-atelier.duyvo.win',
    swatches: ['#1C1917', '#B45309', '#FAF7F2'],
    suggestedWebsiteType: 'branding_showcase',
    name: { vi: 'Sang trọng & Cao cấp', en: 'Luxury & Editorial' },
    category: { vi: 'Boutique / VIP', en: 'Boutique / Luxury' },
    shortDesc: {
      vi: 'Phong thái thượng lưu, đặt hẹn showroom riêng & phim thương hiệu',
      en: 'Editorial luxury showcase with private salon booking & heritage film',
    },
    defaultAccent: '#B45309',
    defaultTheme: 'brand',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.luxury_premium, lang),
  },
  corporate_pro: {
    id: 'corporate_pro',
    baseStyleId: 'corporate_pro',
    editorialIndex: '03',
    slideNumber: 1,
    showcaseGroup: 'brand_b2b',
    previewLayout: 'editorial',
    previewDomain: 'apex-b2b.duyvo.win',
    swatches: ['#0B192C', '#C8102E', '#E2E8F0'],
    suggestedWebsiteType: 'company_profile',
    name: { vi: 'Doanh nghiệp B2B Chuẩn mực', en: 'Enterprise & B2B Pro' },
    category: { vi: 'Tập đoàn / B2B', en: 'Corporate / B2B' },
    shortDesc: {
      vi: 'Hồ sơ năng lực quốc tế, báo cáo phân tích & cổng báo giá B2B',
      en: 'Executive credibility portal, market research library & RFQ intake',
    },
    defaultAccent: '#C8102E',
    defaultTheme: 'brand',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.corporate_pro, lang),
  },

  // === SLIDE 2: Bất động sản, Nội thất & Công nghệ ===
  real_estate_luxury: {
    id: 'real_estate_luxury',
    baseStyleId: 'luxury_premium',
    editorialIndex: '04',
    slideNumber: 2,
    showcaseGroup: 'realestate_interior',
    previewLayout: 'realestate',
    previewDomain: 'landmark-estates.duyvo.win',
    swatches: ['#0F172A', '#B45309', '#F8FAFC'],
    suggestedWebsiteType: 'landing_page',
    name: { vi: 'Bất động sản Dự án Cao cấp', en: 'Luxury Real Estate Portal' },
    category: { vi: 'Bất động sản / Dự án', en: 'Real Estate / Estates' },
    shortDesc: {
      vi: 'Mặt bằng tầng trực quan, bảng giá gốc F1 & đặt lịch xem nhà mẫu VIP',
      en: 'Interactive floorplans, F1 price list & private show-unit booking',
    },
    defaultAccent: '#B45309',
    defaultTheme: 'brand',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.real_estate_luxury, lang),
  },
  interior_studio: {
    id: 'interior_studio',
    baseStyleId: 'minimal_modern',
    editorialIndex: '05',
    slideNumber: 2,
    showcaseGroup: 'realestate_interior',
    previewLayout: 'realestate',
    previewDomain: 'mocan-interior.duyvo.win',
    swatches: ['#292524', '#78350F', '#F5F5F4'],
    suggestedWebsiteType: 'portfolio',
    name: { vi: 'Kiến trúc & Nội thất Bespoke', en: 'Interior & Architecture Studio' },
    category: { vi: 'Nội thất / Thi công', en: 'Interior / Build' },
    shortDesc: {
      vi: 'Thư viện công trình thực tế, dự toán theo m² & đặt lịch đo đạc',
      en: 'Built project showcase, per-sqm estimator & on-site survey booking',
    },
    defaultAccent: '#78350F',
    defaultTheme: 'light',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.interior_studio, lang),
  },
  tech_dark: {
    id: 'tech_dark',
    baseStyleId: 'tech_dark',
    editorialIndex: '06',
    slideNumber: 2,
    showcaseGroup: 'brand_b2b',
    previewLayout: 'saas',
    previewDomain: 'velocloud-ai.duyvo.win',
    swatches: ['#090E1A', '#38BDF8', '#1E293B'],
    suggestedWebsiteType: 'webapp_saas',
    name: { vi: 'Công nghệ & SaaS Dark', en: 'Tech & SaaS Dark' },
    category: { vi: 'Phần mềm / AI', en: 'SaaS / AI' },
    shortDesc: {
      vi: 'Giao diện tối sắc nét cho nền tảng SaaS, AI & sản phẩm công nghệ',
      en: 'High-contrast dark product showcase for SaaS & AI platforms',
    },
    defaultAccent: '#38BDF8',
    defaultTheme: 'dark',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.tech_dark, lang),
  },

  // === SLIDE 3: Thương mại điện tử, Thời trang & Bán lẻ ===
  fashion_ecommerce: {
    id: 'fashion_ecommerce',
    baseStyleId: 'luxury_premium',
    editorialIndex: '07',
    slideNumber: 3,
    showcaseGroup: 'ecommerce_retail',
    previewLayout: 'ecommerce',
    previewDomain: 'lelan-fashion.duyvo.win',
    swatches: ['#111827', '#D6D3D1', '#FAFAF9'],
    suggestedWebsiteType: 'ecommerce',
    name: { vi: 'Thời trang & Lookbook Store', en: 'Fashion & Lookbook E-Com' },
    category: { vi: 'Thời trang / TMĐT', en: 'Fashion / E-Commerce' },
    shortDesc: {
      vi: 'Trưng bày bộ sưu tập chuẩn tạp chí, chọn size nhanh & giỏ hàng 1 chạm',
      en: 'Editorial lookbook catalog, instant size picker & 1-tap checkout',
    },
    defaultAccent: '#111827',
    defaultTheme: 'light',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.fashion_ecommerce, lang),
  },
  retail_electronics: {
    id: 'retail_electronics',
    baseStyleId: 'corporate_pro',
    editorialIndex: '08',
    slideNumber: 3,
    showcaseGroup: 'ecommerce_retail',
    previewLayout: 'ecommerce',
    previewDomain: 'technova-store.duyvo.win',
    swatches: ['#0F172A', '#1D4ED8', '#EFF6FF'],
    suggestedWebsiteType: 'ecommerce',
    name: { vi: 'Siêu thị Công nghệ & Điện máy', en: 'Tech & Smart Retail Store' },
    category: { vi: 'Điện máy / Bán lẻ', en: 'Tech / Retail' },
    shortDesc: {
      vi: 'So sánh cấu hình, tính giá thu cũ đổi mới & trả góp 0% trực quan',
      en: 'Spec comparisons, trade-in estimator & 0% installment badges',
    },
    defaultAccent: '#1D4ED8',
    defaultTheme: 'light',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.retail_electronics, lang),
  },
  organic_store: {
    id: 'organic_store',
    baseStyleId: 'friendly_creative',
    editorialIndex: '09',
    slideNumber: 3,
    showcaseGroup: 'ecommerce_retail',
    previewLayout: 'ecommerce',
    previewDomain: 'vuonanlanh.duyvo.win',
    swatches: ['#14532D', '#15803D', '#F0FDF4'],
    suggestedWebsiteType: 'ecommerce',
    name: { vi: 'Nông sản Sạch & Thực phẩm Hữu cơ', en: 'Organic & Farm Market' },
    category: { vi: 'Thực phẩm / Đặc sản', en: 'Organic / Grocery' },
    shortDesc: {
      vi: 'Đặt giỏ rau tuần, truy xuất nguồn gốc QR & đặt giao nhanh Zalo',
      en: 'Weekly farm boxes, QR origin lookup & express Zalo ordering',
    },
    defaultAccent: '#15803D',
    defaultTheme: 'light',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.organic_store, lang),
  },

  // === SLIDE 4: Du lịch, Khách sạn, Resort & F&B ===
  resort_hotel: {
    id: 'resort_hotel',
    baseStyleId: 'luxury_premium',
    editorialIndex: '10',
    slideNumber: 4,
    showcaseGroup: 'travel_fnb',
    previewLayout: 'hospitality',
    previewDomain: 'solis-resort.duyvo.win',
    swatches: ['#0B192C', '#0F766E', '#F0FDFA'],
    suggestedWebsiteType: 'booking_service',
    name: { vi: 'Resort & Khách sạn 5 Sao', en: '5-Star Resort & Hotel' },
    category: { vi: 'Nghỉ dưỡng / Đặt phòng', en: 'Hospitality / Resort' },
    shortDesc: {
      vi: 'Hạng phòng Pool Villa trực quan, thanh kiểm tra phòng & ưu đãi đặt trực tiếp',
      en: 'Pool villa showcase, live date availability & direct-book perks',
    },
    defaultAccent: '#0F766E',
    defaultTheme: 'brand',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.resort_hotel, lang),
  },
  travel_homestay: {
    id: 'travel_homestay',
    baseStyleId: 'friendly_creative',
    editorialIndex: '11',
    slideNumber: 4,
    showcaseGroup: 'travel_fnb',
    previewLayout: 'hospitality',
    previewDomain: 'dongduong-travel.duyvo.win',
    swatches: ['#0C4A6E', '#0369A1', '#F0F9FF'],
    suggestedWebsiteType: 'booking_service',
    name: { vi: 'Du lịch Trải nghiệm & Homestay', en: 'Curated Travel & Homestay' },
    category: { vi: 'Lữ hành / Homestay', en: 'Tours / Homestay' },
    shortDesc: {
      vi: 'Lịch trình từng ngày, combo homestay bản địa & tùy biến tour riêng',
      en: 'Day-by-day itineraries, boutique stays & 60s custom trip builder',
    },
    defaultAccent: '#0369A1',
    defaultTheme: 'light',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.travel_homestay, lang),
  },
  friendly_creative: {
    id: 'friendly_creative',
    baseStyleId: 'friendly_creative',
    editorialIndex: '12',
    slideNumber: 4,
    showcaseGroup: 'travel_fnb',
    previewLayout: 'hospitality',
    previewDomain: 'sora-bakehouse.duyvo.win',
    swatches: ['#431407', '#EA580C', '#FFF7ED'],
    suggestedWebsiteType: 'ecommerce',
    name: { vi: 'F&B, Cà phê & Tiệm bánh Sáng tạo', en: 'F&B, Café & Creative Retail' },
    category: { vi: 'Quán / Ẩm thực', en: 'F&B / Roastery' },
    shortDesc: {
      vi: 'Thực đơn sinh động, đặt giao nhanh 20 phút & câu chuyện nguyên liệu',
      en: 'Energetic menu showcase, 20-min local ordering & ingredient stories',
    },
    defaultAccent: '#EA580C',
    defaultTheme: 'light',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.friendly_creative, lang),
  },

  // === SLIDE 5: Làm đẹp, Y tế & Giáo dục ===
  nail_spa_beauty: {
    id: 'nail_spa_beauty',
    baseStyleId: 'nail_spa_beauty',
    editorialIndex: '13',
    slideNumber: 5,
    showcaseGroup: 'service_edu',
    previewLayout: 'booking',
    previewDomain: 'lua-nailspa.duyvo.win',
    swatches: ['#4C0519', '#C8102E', '#FFF1F2'],
    suggestedWebsiteType: 'booking_service',
    name: { vi: 'Nail, Spa & Chăm sóc Sắc đẹp', en: 'Nail & Botanical Spa' },
    category: { vi: 'Làm đẹp / Đặt lịch', en: 'Beauty / Booking' },
    shortDesc: {
      vi: 'Bảng giá dịch vụ minh bạch, chọn kỹ thuật viên & nhắc lịch Zalo 30s',
      en: 'Treatment menu, 30s technician booking & automated Zalo reminders',
    },
    defaultAccent: '#C8102E',
    defaultTheme: 'light',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.nail_spa_beauty, lang),
  },
  medical_clinic_pro: {
    id: 'medical_clinic_pro',
    baseStyleId: 'corporate_pro',
    editorialIndex: '14',
    slideNumber: 5,
    showcaseGroup: 'service_edu',
    previewLayout: 'booking',
    previewDomain: 'ankhang-clinic.duyvo.win',
    swatches: ['#0C4A6E', '#0284C7', '#F0F9FF'],
    suggestedWebsiteType: 'booking_service',
    name: { vi: 'Phòng khám & Nha khoa Chuẩn Y khoa', en: 'Medical & Dental Clinic' },
    category: { vi: 'Y tế / Sức khỏe', en: 'Healthcare / Clinic' },
    shortDesc: {
      vi: 'Bảng giá niêm yết rõ ràng, kiến thức bác sĩ & đặt lịch khám không chờ',
      en: 'Published clinical fees, physician guides & zero-wait appointment booking',
    },
    defaultAccent: '#0284C7',
    defaultTheme: 'light',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.medical_clinic_pro, lang),
  },
  edtech_academy: {
    id: 'edtech_academy',
    baseStyleId: 'minimal_modern',
    editorialIndex: '15',
    slideNumber: 5,
    showcaseGroup: 'service_edu',
    previewLayout: 'booking',
    previewDomain: 'khaisang-edu.duyvo.win',
    swatches: ['#134E4A', '#0F766E', '#F0FDFA'],
    suggestedWebsiteType: 'education_lms',
    name: { vi: 'Học viện & EdTech Số', en: 'EdTech & Academy Hub' },
    category: { vi: 'Giáo dục / Khóa học', en: 'Education / LMS' },
    shortDesc: {
      vi: 'Lộ trình khóa học phân cấp, kho bài giảng YouTube & đăng ký học thử',
      en: 'Structured courses, YouTube lecture library & instant trial signup',
    },
    defaultAccent: '#0F766E',
    defaultTheme: 'light',
    buildInitialDraft: (lang) => makeDraftFromSeed(TEMPLATE_SEEDS.edtech_academy, lang),
  },
};

export const ALL_DEMO_TEMPLATE_IDS: DemoTemplateId[] = [
  // Slide 1
  'minimal_modern',
  'luxury_premium',
  'corporate_pro',
  // Slide 2
  'real_estate_luxury',
  'interior_studio',
  'tech_dark',
  // Slide 3
  'fashion_ecommerce',
  'retail_electronics',
  'organic_store',
  // Slide 4
  'resort_hotel',
  'travel_homestay',
  'friendly_creative',
  // Slide 5
  'nail_spa_beauty',
  'medical_clinic_pro',
  'edtech_academy',
];

export const SHOWCASE_SLIDE_THEMES: Record<1 | 2 | 3 | 4 | 5, LocalizedText> = {
  1: { vi: 'Thương hiệu & Doanh nghiệp Tinh hoa', en: 'Flagship Brands & B2B Enterprise' },
  2: { vi: 'Bất động sản, Nội thất & Công nghệ', en: 'Real Estate, Interior & Tech SaaS' },
  3: { vi: 'Thương mại điện tử, Thời trang & Bán lẻ', en: 'E-Commerce, Fashion & Modern Retail' },
  4: { vi: 'Du lịch, Resort, Homestay & Ẩm thực', en: 'Resorts, Curated Travel & F&B' },
  5: { vi: 'Làm đẹp, Y tế & Giáo dục Hiện đại', en: 'Beauty, Clinical Care & EdTech' },
};

export const SHOWCASE_CATEGORY_TABS: Array<{
  id: ShowcaseCategoryGroup;
  label: LocalizedText;
}> = [
  { id: 'all', label: { vi: 'Tất cả (15)', en: 'All (15)' } },
  { id: 'brand_b2b', label: { vi: 'Thương hiệu & SaaS', en: 'Brand & SaaS' } },
  { id: 'realestate_interior', label: { vi: 'BĐS & Nội thất', en: 'Real Estate & Interior' } },
  { id: 'ecommerce_retail', label: { vi: 'TMĐT & Bán lẻ', en: 'E-Com & Retail' } },
  { id: 'travel_fnb', label: { vi: 'Du lịch & F&B', en: 'Travel & F&B' } },
  { id: 'service_edu', label: { vi: 'Làm đẹp, Y tế & GD', en: 'Beauty, Clinic & Edu' } },
];

export const DEMO_MOCK_PACKS: DemoMockPack[] = [
  {
    id: 'pack_flash_launch',
    name: { vi: 'Kích Mock Data: Chiến dịch Khai trương (-20%)', en: 'Inject Mock Pack: Grand Opening (-20%)' },
    description: {
      vi: 'Tự động điền ưu đãi khai trương, bổ sung bài viết SEO & video review thực tế để chạy thử ngay.',
      en: 'Populates promotional launch copy, adds extra SEO articles & customer review videos instantly.',
    },
    applyToDraft: (draft, lang) => {
      const isEn = lang === 'en';
      const today = new Date().toISOString().slice(0, 10);
      return {
        ...draft,
        heroTitle: isEn
          ? `${draft.brandName} — Grand Opening Event: Claim 20% Off This Week`
          : `${draft.brandName} — Tuần lễ Khai trương: Ưu đãi Đặc biệt Giảm ngay 20%`,
        primaryCtaLabel: isEn ? 'Claim 20% Launch Offer' : 'Nhận Ưu đãi Giảm 20% ngay',
        articles: [
          {
            id: `art_mock_${Date.now()}`,
            title: isEn
              ? `Inside ${draft.brandName}: How Our 2026 Launch Program Delivers Faster Results`
              : `Ưu đãi Khai trương ${draft.brandName}: Quyền lợi thành viên mới & quà tặng độc quyền`,
            category: isEn ? 'Launch Offer' : 'Khuyến mãi',
            summary: isEn
              ? 'Mock promotional article generated in 1 click to preview how announcements appear in your editorial library.'
              : 'Bài viết mẫu tạo tự động chỉ với 1 chạm để bạn xem thử giao diện thông báo chiến dịch và tin tức nổi bật.',
            content: isEn
              ? 'Full promotional story content injected via 1-click mock data pack. You can edit any sentence directly in Edit mode.'
              : 'Nội dung chiến dịch mẫu được nạp tức thì từ bộ Mock Data. Bạn có thể bấm chuột phải hoặc chọn Chỉnh sửa để tùy biến câu chữ theo thương hiệu thật của mình.',
            readTime: isEn ? '3 min' : '3 phút',
            publishedAt: today,
            featured: true,
          },
          ...draft.articles.slice(0, 4),
        ],
        videos: [
          {
            id: `vid_mock_${Date.now()}`,
            title: isEn
              ? `${draft.brandName} — Customer Story & Live Walkthrough`
              : `Khách hàng nói gì sau khi trải nghiệm ${draft.brandName}`,
            channelName: draft.youtubeChannelName,
            youtubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
            duration: '03:18',
            category: isEn ? 'Testimonial' : 'Review thực tế',
          },
          ...draft.videos.slice(0, 3),
        ],
        editCount: draft.editCount + 1,
        updatedAt: new Date().toISOString(),
      };
    },
  },
  {
    id: 'pack_executive_b2b',
    name: { vi: 'Kích Mock Data: Gói Chuyên gia & Niềm tin Cao', en: 'Inject Mock Pack: High-Trust Executive' },
    description: {
      vi: 'Chuyển sang giao diện Thương hiệu (Brand Mode), bổ sung chỉ số cam kết & case study chứng thực.',
      en: 'Switches to Brand Executive theme and injects proof metrics plus an enterprise case study.',
    },
    applyToDraft: (draft, lang) => {
      const isEn = lang === 'en';
      return {
        ...draft,
        themeMode: 'brand',
        metrics: [
          { id: 'm_exec_1', value: '300+', label: isEn ? 'Verified Enterprise Clients' : 'Khách hàng tin chọn' },
          { id: 'm_exec_2', value: '98.6%', label: isEn ? 'Retention & Renewal Rate' : 'Tỷ lệ khách quay lại' },
          { id: 'm_exec_3', value: '24h', label: isEn ? 'Dedicated Support SLA' : 'Cam kết phản hồi SLA' },
        ],
        editCount: draft.editCount + 1,
        updatedAt: new Date().toISOString(),
      };
    },
  },
];

export const SEGMENT_SALES_PLAYBOOK: Record<
  VisitorSegment,
  {
    labelVi: string;
    labelEn: string;
    psychologyVi: string;
    psychologyEn: string;
    policyVi: string;
    policyEn: string;
    scriptVi: (brand: string, edits: number) => string;
    scriptEn: (brand: string, edits: number) => string;
  }
> = {
  anonymous: {
    labelVi: 'Khách vãng lai',
    labelEn: 'Anonymous Visitor',
    psychologyVi: 'Đang tham quan nhanh, chưa tin tưởng sâu. Cần giảm ma sát và kích thích tò mò trải nghiệm.',
    psychologyEn: 'Early exploration with low commitment. Needs frictionless interactive aha-moments.',
    policyVi: 'Hiển thị nút "Kích Mock Data chạy thử" + gợi ý đổi 3 chế độ màu để khách chạm vào sản phẩm trong 15 giây đầu.',
    policyEn: 'Highlight 1-click Mock Data & 3-mode theme switcher to trigger hands-on interaction within 15 seconds.',
    scriptVi: (brand) =>
      `Chào bạn, cảm ơn bạn đã ghé xem mẫu demo ${brand}! Bạn có thể bấm chế độ "Chỉnh sửa" ở góc dưới bên trái để thay thử tên thương hiệu của mình ngay trên web nhé.`,
    scriptEn: (brand) =>
      `Hi there! Thanks for exploring the ${brand} demo. Click "Edit" in the bottom-left dock to test your own brand headline directly on the live page.`,
  },
  potential: {
    labelVi: 'Khách hàng tiềm năng',
    labelEn: 'High-Intent Prospect',
    psychologyVi: 'Đã tương tác sâu / chỉnh sửa nhiều lần (Hiệu ứng IKEA — bắt đầu thấy website như của chính mình).',
    psychologyEn: 'Engaged via inline edits or multiple demos (IKEA Effect — building psychological ownership).',
    policyVi: 'Mở Form lưu bản nháp lên Cloud miễn phí + tặng bản phân tích cấu trúc SEO theo đúng ngành đang xem.',
    policyEn: 'Offer free Cloud Draft Saving + tailored industry SEO checklist in exchange for Name & Zalo/Email.',
    scriptVi: (brand, edits) =>
      `Mình thấy bạn vừa tùy biến ${edits} chi tiết rất tâm huyết trên bản mẫu ${brand}. Để tránh mất bản nháp này khi đổi thiết bị, bạn nhập nhanh Tên + Zalo/Email để Studio lưu bản riêng & gửi bạn link xem thử trên điện thoại nhé!`,
    scriptEn: (brand, edits) =>
      `We noticed your ${edits} custom edits on ${brand}! Enter your name and email so we can save your draft permanently and send you a shareable mobile preview link.`,
  },
  returning: {
    labelVi: 'Khách quay lại',
    labelEn: 'Returning Visitor',
    psychologyVi: 'Đang cân nhắc nghiêm túc / so sánh nhà cung cấp. Đã nhớ thương hiệu và quay lại xem bản nháp cũ.',
    psychologyEn: 'Actively evaluating options and returning to review their previous customization.',
    policyVi: 'Tự động khôi phục 100% bản nháp cũ + mở ưu đãi Chốt nhanh 48h (Giảm 10% + Tặng 3 tháng bảo trì).',
    policyEn: 'Auto-restore their saved draft immediately + unlock 48-hour Fast-Action offer (10% off + 3 free care months).',
    scriptVi: (brand) =>
      `Chào mừng bạn quay lại với bản nháp ${brand}! Toàn bộ phần chỉnh sửa trước đó của bạn vẫn được giữ nguyên. Nếu bạn cần Studio dựng bản chạy thật trên tên miền riêng trong 48h, nhắn mình hỗ trợ ngay nhé.`,
    scriptEn: (brand) =>
      `Welcome back to your ${brand} draft! All your previous edits are preserved. Let us know if you would like a live production demo on a private preview link within 48 hours.`,
  },
  registered: {
    labelVi: 'Khách đã đăng ký',
    labelEn: 'Registered Lead',
    psychologyVi: 'Độ tin cậy cao, đã để lại thông tin liên hệ + cấu hình web mong muốn. Sẵn sàng nhận tư vấn 1-1.',
    psychologyEn: 'High-trust verified lead with saved customization preferences ready for consultative closing.',
    policyVi: 'Liên hệ Zalo/Email trong 15 phút kèm link bản Demo đã điền sẵn nội dung họ vừa sửa + báo giá 3 gói minh bạch.',
    policyEn: 'Reach out within 15 minutes with a personalized preview mirroring their exact sandbox edits + transparent 3-tier quote.',
    scriptVi: (brand, edits) =>
      `Chào anh/chị, Studio đã lưu thành công bản tùy biến "${brand}" (${edits} chỉnh sửa trực quan) của anh/chị. Em gửi anh/chị lộ trình hoàn thiện bản chạy thật kèm ưu đãi khách đăng ký trải nghiệm sớm ạ!`,
    scriptEn: (brand, edits) =>
      `Hi! We saved your "${brand}" custom sandbox (${edits} edits) and prepared a tailored launch roadmap + early-access quote for your review.`,
  },
};

export const DEMO_SANDBOX_HANDBOOK = {
  vi: {
    title: 'Cẩm nang Trải nghiệm & Tùy biến Web Mẫu Trực quan',
    subtitle: 'Hướng dẫn nhanh 4 bước để tự chỉnh sửa giao diện và lưu bản thiết kế của riêng bạn',
    steps: [
      {
        title: '01. Chuyển đổi chế độ tại Menu góc dưới bên trái',
        desc: 'Dùng thanh công cụ góc dưới bên trái để chuyển linh hoạt giữa: Xem trang (trải nghiệm như khách hàng thật), Chỉnh sửa (mở khung sửa trực diện từng khối), và Quản trị nháp (xem dữ liệu bài viết/video & cấu hình JSON).',
      },
      {
        title: '02. Chỉnh sửa trực diện & Menu ngữ cảnh trên từng đối tượng',
        desc: 'Khi bật chế độ Chỉnh sửa, nhấp vào hoặc bấm chuột phải lên bất kỳ phần nào (Tiêu đề Hero, Chỉ số, Dịch vụ, Thư viện Bài viết, Video YouTube, Mạng xã hội) để mở Menu ngữ cảnh chỉnh sửa ngay lập tức.',
      },
      {
        title: '03. Thử 3 chế độ giao diện & Kích Mock Data 1 chạm',
        desc: 'Chuyển nhanh giữa 3 giao diện (Sáng hiện đại / Tối sang trọng / Màu Thương hiệu) và dùng nút "Kích Mock Data" để xem ngay trang web hoạt động với nội dung chiến dịch thực tế.',
      },
      {
        title: '04. Tự động lưu nháp & Đăng ký mở khóa nâng cao',
        desc: 'Mọi chỉnh sửa đều tự động lưu trong cơ sở dữ liệu nháp của trình duyệt. Điền form ngắn (Tên + Email/Zalo/Messenger) để đồng bộ bản nháp lên máy chủ, xuất cấu hình và chuyển thẳng sang Studio báo giá.',
      },
    ],
  },
  en: {
    title: 'Interactive Demo Sandbox Handbook',
    subtitle: '4 quick steps to customize any website template visually and save your draft',
    steps: [
      {
        title: '01. Switch Modes from the Bottom-Left Dock',
        desc: 'Use the floating bottom-left bar to toggle seamlessly between View Mode (live visitor experience), Edit Mode (direct inline visual customization), and Draft Admin (inspect modules, articles, videos & draft database).',
      },
      {
        title: '02. Direct Visual Editing & Contextual Object Menu',
        desc: 'In Edit Mode, click or right-click any section (Hero, Metrics, Services, Article Library, YouTube Videos, Social Channels, Quick Contact) to open its contextual editor popover immediately.',
      },
      {
        title: '03. Test 3 Theme Modes & 1-Click Mock Data Packs',
        desc: 'Switch live between Light, Dark, and Brand Executive themes, or trigger a 1-click Mock Data Pack to watch the site transform with campaign content.',
      },
      {
        title: '04. Auto-Saved Draft DB & Quick Pro Unlock',
        desc: 'Every edit auto-saves locally to your session draft database. Complete the quick unlock form (Name + Email/Zalo/Messenger) to sync your draft to the server, export specs, or send directly to our Studio team.',
      },
    ],
  },
};
