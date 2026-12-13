import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Compass,
  Eye,
  GitBranch,
  LayoutGrid,
  Layers,
  ShoppingBag,
  Target,
} from 'lucide-react';
import type { CatalogOptionItem, DemoStyleId, Language, LocalizedText } from '../types/ideaForm';
import { PUBLIC_IMAGE_ASSETS, type ResponsiveImageAsset } from '../utils/responsiveImages';

type MindmapBranchId = 'revenue' | 'brand_booking' | 'systems_advisory';
type SelectorViewMode = 'mindmap' | 'cards';

interface WebsiteTypeVisualMeta {
  image: ResponsiveImageAsset;
  alt: LocalizedText;
  branchId: MindmapBranchId;
  kicker: LocalizedText;
  bestFor: LocalizedText;
  outcome: LocalizedText;
  flowSteps: LocalizedText[];
  diagramKey:
    | 'company_profile'
    | 'ecommerce'
    | 'landing_page'
    | 'booking_service'
    | 'custom_webapp'
    | 'nail_spa'
    | 'unsure';
}

interface MindmapBranchConfig {
  id: MindmapBranchId;
  code: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  accentHex: string;
  icon: typeof ShoppingBag;
}

const MINDMAP_BRANCHES: MindmapBranchConfig[] = [
  {
    id: 'revenue',
    code: '01',
    title: { vi: 'Bán hàng & Chốt đơn nhanh', en: 'Sales & Direct Conversion' },
    subtitle: {
      vi: 'Tối ưu chuyển đổi khách mua & chiến dịch quảng cáo',
      en: 'Built to convert traffic into direct orders & leads',
    },
    accentHex: '#C8102E',
    icon: ShoppingBag,
  },
  {
    id: 'brand_booking',
    code: '02',
    title: { vi: 'Thương hiệu & Đặt lịch hẹn', en: 'Brand Trust & Online Booking' },
    subtitle: {
      vi: 'Tăng uy tín doanh nghiệp, bảng giá & lịch hẹn trực tuyến',
      en: 'Build credibility, showcase services & automate bookings',
    },
    accentHex: '#0B192C',
    icon: Layers,
  },
  {
    id: 'systems_advisory',
    code: '03',
    title: { vi: 'Hệ thống riêng & Tư vấn mới', en: 'Custom Webapp & Strategy' },
    subtitle: {
      vi: 'Vận hành đặc thù, cổng khách hàng hoặc phác thảo từ đầu',
      en: 'Tailored internal platforms or guided architecture discovery',
    },
    accentHex: '#1E40AF',
    icon: Compass,
  },
];

const WEBSITE_TYPE_VISUALS: Record<string, WebsiteTypeVisualMeta> = {
  company_profile: {
    image: PUBLIC_IMAGE_ASSETS.wtypeCorporateBrand,
    alt: {
      vi: 'Minh hoạ website giới thiệu doanh nghiệp và hồ sơ năng lực trên laptop',
      en: 'Corporate business profile website showcased on a studio laptop',
    },
    branchId: 'brand_booking',
    kicker: { vi: 'Hồ sơ năng lực · Uy tín B2B', en: 'Company Profile · B2B Trust' },
    bestFor: {
      vi: 'Công ty, nhà thầu, đơn vị dịch vụ B2B cần hồ sơ chuyên nghiệp',
      en: 'Companies, agencies & B2B firms elevating partner credibility',
    },
    outcome: { vi: 'Tăng độ tin cậy & nhận yêu cầu báo giá', en: 'Higher trust & B2B inquiries' },
    flowSteps: [
      { vi: 'Giới thiệu & Thế mạnh', en: 'Story & Capabilities' },
      { vi: 'Dự án tiêu biểu', en: 'Case Studies' },
      { vi: 'Form nhận báo giá', en: 'Quote Inquiry' },
    ],
    diagramKey: 'company_profile',
  },
  ecommerce: {
    image: PUBLIC_IMAGE_ASSETS.wtypeEcommerceStore,
    alt: {
      vi: 'Minh hoạ website bán hàng trực tuyến với lưới sản phẩm và giỏ hàng',
      en: 'E-commerce storefront interface with product catalog and cart',
    },
    branchId: 'revenue',
    kicker: { vi: 'Cửa hàng trực tuyến · Giỏ hàng', en: 'Online Store · Cart & Checkout' },
    bestFor: {
      vi: 'Shop bán lẻ, thương hiệu tiêu dùng, chuỗi sản phẩm đa danh mục',
      en: 'Retail brands, multi-SKU stores & direct-to-consumer shops',
    },
    outcome: { vi: 'Khách tự chọn & chốt đơn 24/7', en: '24/7 self-serve orders' },
    flowSteps: [
      { vi: 'Danh mục & Bộ lọc', en: 'Catalog & Filters' },
      { vi: 'Giỏ hàng & Mã giảm', en: 'Cart & Promos' },
      { vi: 'Thanh toán QR / COD', en: 'QR / COD Checkout' },
    ],
    diagramKey: 'ecommerce',
  },
  landing_page: {
    image: PUBLIC_IMAGE_ASSETS.wtypeLandingCampaign,
    alt: {
      vi: 'Minh hoạ Landing Page chuyển đổi chạy quảng cáo trên tablet và smartphone',
      en: 'High-conversion campaign landing page on tablet and phone',
    },
    branchId: 'revenue',
    kicker: { vi: 'Trang đơn · Chuyển đổi cao', en: 'Single-Page Funnel · Ads Ready' },
    bestFor: {
      vi: 'Ra mắt sản phẩm mới, sự kiện, khóa học hoặc chạy Ads Facebook/Google',
      en: 'Product launches, paid ad campaigns, events & promos',
    },
    outcome: { vi: 'Tối ưu tỷ lệ để lại SĐT / đặt mua', en: 'Maximized lead capture rate' },
    flowSteps: [
      { vi: 'Thông điệp thu hút', en: 'Hero Value Hook' },
      { vi: 'Lợi ích & Đánh giá', en: 'Proof & Offer' },
      { vi: 'Nút chốt đơn ngay', en: 'Instant Lead Form' },
    ],
    diagramKey: 'landing_page',
  },
  booking_service: {
    image: PUBLIC_IMAGE_ASSETS.wtypeBookingService,
    alt: {
      vi: 'Minh hoạ website đặt lịch hẹn dịch vụ với bảng giờ trống trên iPad',
      en: 'Service appointment booking calendar interface on an iPad',
    },
    branchId: 'brand_booking',
    kicker: { vi: 'Đặt lịch hẹn · Bảng giá dịch vụ', en: 'Appointments · Service Menu' },
    bestFor: {
      vi: 'Phòng khám, nha khoa, tư vấn, nhà hàng, homestay & dịch vụ hẹn giờ',
      en: 'Clinics, hospitality, studios, consultants & scheduled services',
    },
    outcome: { vi: 'Giảm trùng lịch & nhắc hẹn tự động', en: 'Zero double-bookings' },
    flowSteps: [
      { vi: 'Chọn dịch vụ & Giá', en: 'Service & Pricing' },
      { vi: 'Chọn ngày giờ trống', en: 'Live Time Slots' },
      { vi: 'Xác nhận qua Zalo', en: 'Instant Confirm' },
    ],
    diagramKey: 'booking_service',
  },
  custom_webapp: {
    image: PUBLIC_IMAGE_ASSETS.wtypeCustomWebapp,
    alt: {
      vi: 'Minh hoạ Webapp quản lý vận hành nội bộ với bảng điều khiển dữ liệu',
      en: 'Custom business operations SaaS dashboard on a studio monitor',
    },
    branchId: 'systems_advisory',
    kicker: { vi: 'Phần mềm Web · Phân quyền riêng', en: 'Bespoke Webapp · Role-Based' },
    bestFor: {
      vi: 'Doanh nghiệp cần CRM, quản lý đơn hàng, đào tạo LMS hoặc cổng khách hàng',
      en: 'Teams needing custom CRM, portals, LMS, or ops automation',
    },
    outcome: { vi: 'Số hoá toàn bộ quy trình làm việc', en: 'Streamlined daily operations' },
    flowSteps: [
      { vi: 'Đăng nhập & Phân quyền', en: 'Role Access' },
      { vi: 'Bảng dữ liệu & Luồng việc', en: 'Workflow & Tables' },
      { vi: 'Báo cáo trực tuyến', en: 'Live Reports' },
    ],
    diagramKey: 'custom_webapp',
  },
  nail_spa: {
    image: PUBLIC_IMAGE_ASSETS.nailSpaHero,
    alt: {
      vi: 'Minh hoạ website tiệm Nail & Spa với bộ sưu tập mẫu và đặt lịch thợ',
      en: 'Nail salon and wellness spa website with lookbook and booking',
    },
    branchId: 'brand_booking',
    kicker: { vi: 'Làm đẹp · Chọn mẫu & Kỹ thuật viên', en: 'Beauty · Lookbook & Stylist' },
    bestFor: {
      vi: 'Tiệm Nail, Spa, Salon tóc, thẩm mỹ viện cần khoe mẫu đẹp & giữ chỗ',
      en: 'Nail bars, spas, hair salons & beauty boutiques',
    },
    outcome: { vi: 'Khách chọn mẫu & đặt thợ 1 chạm', en: '1-tap lookbook booking' },
    flowSteps: [
      { vi: 'Album mẫu thực tế', en: 'Style Lookbook' },
      { vi: 'Bảng giá & Chọn thợ', en: 'Menu & Specialist' },
      { vi: 'Đặt hẹn & Nhắc lịch', en: 'Slot Confirmation' },
    ],
    diagramKey: 'nail_spa',
  },
  unsure: {
    image: PUBLIC_IMAGE_ASSETS.articleListeningCraft,
    alt: {
      vi: 'Minh hoạ buổi trao đổi lắng nghe ý tưởng và phác thảo sơ đồ website',
      en: 'Discovery workshop sketching custom web architecture with client',
    },
    branchId: 'systems_advisory',
    kicker: { vi: 'Tư vấn cấu trúc · Demo 0đ trước', en: 'Guided Discovery · Free Demo' },
    bestFor: {
      vi: 'Bạn mới có ý tưởng sơ bộ, cần chuyên gia phân tích & gợi ý mô hình tối ưu',
      en: 'Early-stage ideas needing expert structure & visual prototype',
    },
    outcome: { vi: 'Nhận sơ đồ cấu trúc & Demo xem trước', en: 'Clear roadmap & live Demo' },
    flowSteps: [
      { vi: 'Chia sẻ mô hình', en: 'Share Your Goal' },
      { vi: 'Vẽ sơ đồ chức năng', en: 'Blueprint Mapping' },
      { vi: 'Gửi Demo xem thử 0đ', en: 'Free Preview Demo' },
    ],
    diagramKey: 'unsure',
  },
};

const FALLBACK_VISUAL_META: WebsiteTypeVisualMeta = WEBSITE_TYPE_VISUALS.unsure;

/**
 * Hand-crafted Autographic Architectural Blueprint SVGs.
 * Crisp hairline pen-draft style (#0B192C ink, #94A3B8 guide grid, #C8102E focal point)
 * so every website type communicates its layout & userflow in under 2 seconds.
 */
function AutographicBlueprintSvg({
  diagramKey,
  compact = false,
}: {
  diagramKey: WebsiteTypeVisualMeta['diagramKey'];
  compact?: boolean;
}) {
  const cls = compact ? 'h-10 w-[84px] shrink-0' : 'h-16 w-full max-w-[200px]';

  switch (diagramKey) {
    case 'company_profile':
      return (
        <svg
          viewBox="0 0 160 64"
          fill="none"
          className={cls}
          aria-hidden="true"
        >
          {/* Architectural browser wireframe */}
          <rect x="4" y="6" width="96" height="52" rx="6" fill="#FFFFFF" stroke="#0B192C" strokeWidth="1.4" />
          <line x1="4" y1="16" x2="100" y2="16" stroke="#CBD5E1" strokeWidth="1" />
          <circle cx="11" cy="11" r="1.5" fill="#C8102E" />
          <circle cx="16.5" cy="11" r="1.5" fill="#94A3B8" />
          <rect x="64" y="9.5" width="28" height="3" rx="1.5" fill="#CBD5E1" />
          {/* Hero split */}
          <rect x="11" y="22" width="44" height="5" rx="2" fill="#0B192C" />
          <rect x="11" y="30" width="32" height="3" rx="1.5" fill="#94A3B8" />
          <rect x="62" y="21" width="30" height="16" rx="3" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1" strokeDasharray="2 2" />
          {/* 3 Trust Pillars */}
          <rect x="11" y="42" width="24" height="10" rx="2" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          <rect x="40" y="42" width="24" height="10" rx="2" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          <rect x="69" y="42" width="23" height="10" rx="2" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          {/* Autographic connection to Partner Trust node */}
          <path d="M100 32 C112 32, 112 32, 122 32" stroke="#C8102E" strokeWidth="1.4" strokeDasharray="3 2" />
          <path d="M119 28.5 L123 32 L119 35.5" stroke="#C8102E" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="125" y="18" width="30" height="28" rx="6" fill="#FFF1F2" stroke="#C8102E" strokeWidth="1.3" />
          <path d="M134 32 L138.5 36.5 L147 27.5" stroke="#C8102E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'ecommerce':
      return (
        <svg viewBox="0 0 160 64" fill="none" className={cls} aria-hidden="true">
          {/* Product Grid */}
          <rect x="4" y="6" width="84" height="52" rx="6" fill="#FFFFFF" stroke="#0B192C" strokeWidth="1.4" />
          <rect x="11" y="13" width="32" height="18" rx="3" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1" />
          <rect x="49" y="13" width="32" height="18" rx="3" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1" />
          <rect x="11" y="36" width="32" height="16" rx="3" fill="#FFF1F2" stroke="#C8102E" strokeWidth="1.2" />
          <rect x="49" y="36" width="32" height="16" rx="3" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1" />
          <line x1="15" y1="45" x2="31" y2="45" stroke="#C8102E" strokeWidth="1.5" strokeLinecap="round" />
          {/* Curved Flow to Cart & QR */}
          <path d="M88 32 C98 32, 100 22, 112 22" stroke="#0B192C" strokeWidth="1.3" strokeDasharray="3 2" />
          <path d="M88 36 C98 36, 100 46, 112 46" stroke="#C8102E" strokeWidth="1.3" strokeDasharray="3 2" />
          {/* Cart Box */}
          <rect x="114" y="10" width="41" height="20" rx="5" fill="#F8FAFC" stroke="#0B192C" strokeWidth="1.2" />
          <path d="M123 17 H127 L129 24 H139 L141 19 H128" stroke="#0B192C" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          {/* QR Pay Box */}
          <rect x="114" y="35" width="41" height="20" rx="5" fill="#FFF1F2" stroke="#C8102E" strokeWidth="1.3" />
          <rect x="122" y="40" width="6" height="6" rx="1" stroke="#C8102E" strokeWidth="1.2" />
          <rect x="131" y="40" width="6" height="6" rx="1" fill="#C8102E" />
          <line x1="141" y1="45" x2="149" y2="45" stroke="#C8102E" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'landing_page':
      return (
        <svg viewBox="0 0 160 64" fill="none" className={cls} aria-hidden="true">
          {/* Funnel Flow Left to Right */}
          <rect x="5" y="10" width="38" height="44" rx="5" fill="#FFFFFF" stroke="#0B192C" strokeWidth="1.4" />
          <rect x="11" y="17" width="26" height="4" rx="1.5" fill="#0B192C" />
          <rect x="11" y="25" width="20" height="3" rx="1.5" fill="#94A3B8" />
          <rect x="11" y="34" width="26" height="12" rx="3" fill="#FFF1F2" stroke="#C8102E" strokeWidth="1.2" />
          <path d="M43 32 H58" stroke="#0B192C" strokeWidth="1.3" strokeDasharray="3 2" />
          {/* Offer + Proof Funnel */}
          <polygon points="60,12 104,20 104,44 60,52" fill="#F8FAFC" stroke="#0B192C" strokeWidth="1.3" strokeLinejoin="round" />
          <line x1="68" y1="26" x2="94" y2="26" stroke="#64748B" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="68" y1="33" x2="88" y2="33" stroke="#64748B" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="68" y1="40" x2="82" y2="40" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round" />
          {/* Conversion Arrow */}
          <path d="M105 32 H120" stroke="#C8102E" strokeWidth="1.6" />
          <path d="M117 28.5 L121 32 L117 35.5" stroke="#C8102E" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="123" y="15" width="32" height="34" rx="6" fill="#C8102E" />
          <path d="M131 38 L137 31 L141 34 L148 25" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M144 25 H148 V29" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'booking_service':
      return (
        <svg viewBox="0 0 160 64" fill="none" className={cls} aria-hidden="true">
          {/* Calendar Wireframe */}
          <rect x="6" y="8" width="72" height="48" rx="6" fill="#FFFFFF" stroke="#0B192C" strokeWidth="1.4" />
          <line x1="6" y1="20" x2="78" y2="20" stroke="#CBD5E1" strokeWidth="1" />
          <rect x="14" y="12.5" width="24" height="3.5" rx="1.5" fill="#0B192C" />
          {/* Date grid */}
          <rect x="14" y="26" width="11" height="9" rx="2" fill="#F1F5F9" />
          <rect x="29" y="26" width="11" height="9" rx="2" fill="#F1F5F9" />
          <rect x="44" y="26" width="11" height="9" rx="2" fill="#C8102E" />
          <rect x="59" y="26" width="11" height="9" rx="2" fill="#F1F5F9" />
          <rect x="14" y="40" width="11" height="9" rx="2" fill="#F1F5F9" />
          <rect x="29" y="40" width="11" height="9" rx="2" fill="#F1F5F9" />
          <rect x="44" y="40" width="11" height="9" rx="2" fill="#F1F5F9" />
          <rect x="59" y="40" width="11" height="9" rx="2" fill="#F1F5F9" />
          {/* Slot Connector */}
          <path d="M78 30.5 H96" stroke="#C8102E" strokeWidth="1.4" strokeDasharray="3 2" />
          <rect x="98" y="12" width="56" height="17" rx="4" fill="#F8FAFC" stroke="#0B192C" strokeWidth="1.2" />
          <circle cx="107" cy="20.5" r="3" stroke="#0B192C" strokeWidth="1.2" />
          <line x1="115" y1="20.5" x2="145" y2="20.5" stroke="#64748B" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="98" y="35" width="56" height="19" rx="4" fill="#FFF1F2" stroke="#C8102E" strokeWidth="1.3" />
          <path d="M107 44.5 L110.5 48 L117 41" stroke="#C8102E" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="123" y1="44.5" x2="146" y2="44.5" stroke="#C8102E" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'custom_webapp':
      return (
        <svg viewBox="0 0 160 64" fill="none" className={cls} aria-hidden="true">
          {/* App Shell */}
          <rect x="4" y="6" width="152" height="52" rx="6" fill="#FFFFFF" stroke="#0B192C" strokeWidth="1.4" />
          {/* Sidebar */}
          <rect x="4" y="6" width="28" height="52" rx="5" fill="#0B192C" />
          <rect x="10" y="14" width="16" height="3" rx="1.5" fill="#FFFFFF" />
          <rect x="10" y="23" width="12" height="2.5" rx="1" fill="#94A3B8" />
          <rect x="10" y="30" width="14" height="2.5" rx="1" fill="#C8102E" />
          <rect x="10" y="37" width="11" height="2.5" rx="1" fill="#94A3B8" />
          {/* Top KPI Row */}
          <rect x="40" y="13" width="32" height="13" rx="3" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          <rect x="78" y="13" width="32" height="13" rx="3" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          <rect x="116" y="13" width="32" height="13" rx="3" fill="#FFF1F2" stroke="#C8102E" strokeWidth="1.1" />
          {/* Connected Workflow Nodes */}
          <rect x="40" y="34" width="28" height="17" rx="3" fill="#F1F5F9" stroke="#0B192C" strokeWidth="1.1" />
          <path d="M68 42.5 H78" stroke="#0B192C" strokeWidth="1.2" strokeDasharray="2 2" />
          <rect x="80" y="34" width="28" height="17" rx="3" fill="#F1F5F9" stroke="#0B192C" strokeWidth="1.1" />
          <path d="M108 42.5 H118" stroke="#C8102E" strokeWidth="1.3" />
          <rect x="120" y="34" width="28" height="17" rx="3" fill="#FFF1F2" stroke="#C8102E" strokeWidth="1.2" />
        </svg>
      );

    case 'nail_spa':
      return (
        <svg viewBox="0 0 160 64" fill="none" className={cls} aria-hidden="true">
          {/* Lookbook Gallery */}
          <rect x="5" y="7" width="62" height="50" rx="6" fill="#FFFFFF" stroke="#0B192C" strokeWidth="1.4" />
          <rect x="11" y="13" width="22" height="24" rx="4" fill="#FFF1F2" stroke="#C8102E" strokeWidth="1.1" />
          <rect x="38" y="13" width="23" height="11" rx="3" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1" />
          <rect x="38" y="27" width="23" height="10" rx="3" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1" />
          <line x1="11" y1="45" x2="48" y2="45" stroke="#0B192C" strokeWidth="1.6" strokeLinecap="round" />
          {/* Stylist & Booking connector */}
          <path d="M67 32 H84" stroke="#C8102E" strokeWidth="1.4" strokeDasharray="3 2" />
          {/* Stylist Selector */}
          <rect x="86" y="9" width="68" height="21" rx="5" fill="#F8FAFC" stroke="#0B192C" strokeWidth="1.2" />
          <circle cx="98" cy="19.5" r="5" fill="#FFF1F2" stroke="#C8102E" strokeWidth="1.2" />
          <circle cx="112" cy="19.5" r="5" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1" />
          <line x1="123" y1="19.5" x2="146" y2="19.5" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round" />
          {/* Booking Confirm */}
          <rect x="86" y="35" width="68" height="21" rx="5" fill="#FFF1F2" stroke="#C8102E" strokeWidth="1.3" />
          <line x1="95" y1="45.5" x2="128" y2="45.5" stroke="#C8102E" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="141" cy="45.5" r="5" fill="#C8102E" />
          <path d="M138.8 45.5 L140.4 47.1 L143.5 43.8" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'unsure':
    default:
      return (
        <svg viewBox="0 0 160 64" fill="none" className={cls} aria-hidden="true">
          {/* Mindmap Idea Hub -> 3 Branches */}
          <rect x="6" y="18" width="44" height="28" rx="6" fill="#0B192C" />
          <circle cx="18" cy="32" r="4" stroke="#FFFFFF" strokeWidth="1.4" />
          <line x1="26" y1="29" x2="42" y2="29" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="26" y1="35" x2="38" y2="35" stroke="#94A3B8" strokeWidth="1.3" strokeLinecap="round" />
          {/* Mindmap Bezier Curves */}
          <path d="M50 32 C68 32, 68 14, 92 14" stroke="#94A3B8" strokeWidth="1.3" strokeDasharray="3 2" />
          <path d="M50 32 H92" stroke="#C8102E" strokeWidth="1.5" />
          <path d="M50 32 C68 32, 68 50, 92 50" stroke="#94A3B8" strokeWidth="1.3" strokeDasharray="3 2" />
          {/* Branch Leaves */}
          <rect x="94" y="7" width="60" height="13" rx="4" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.1" />
          <line x1="102" y1="13.5" x2="142" y2="13.5" stroke="#64748B" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="94" y="25.5" width="60" height="13" rx="4" fill="#FFF1F2" stroke="#C8102E" strokeWidth="1.3" />
          <line x1="102" y1="32" x2="138" y2="32" stroke="#C8102E" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="94" y="44" width="60" height="13" rx="4" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.1" />
          <line x1="102" y1="50.5" x2="142" y2="50.5" stroke="#64748B" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
  }
}

interface WebsiteTypeVisualSelectorProps {
  types: CatalogOptionItem[];
  selectedTypeId: string;
  lang: Language;
  enableDemoShowcase: boolean;
  viewDemoLabel: string;
  onSelect: (typeId: string) => void;
  onPreviewDemo: (styleId: DemoStyleId) => void;
}

export function WebsiteTypeVisualSelector({
  types,
  selectedTypeId,
  lang,
  enableDemoShowcase,
  viewDemoLabel,
  onSelect,
  onPreviewDemo,
}: WebsiteTypeVisualSelectorProps) {
  const isEn = lang === 'en';
  const [viewMode, setViewMode] = useState<SelectorViewMode>('mindmap');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const getVisual = (typeId: string): WebsiteTypeVisualMeta =>
    WEBSITE_TYPE_VISUALS[typeId] || FALLBACK_VISUAL_META;

  const groupedBranches = useMemo(() => {
    return MINDMAP_BRANCHES.map((branch) => ({
      ...branch,
      items: types.filter((item) => getVisual(item.id).branchId === branch.id),
    })).filter((branch) => branch.items.length > 0);
  }, [types]);

  const selectedTypeObj = types.find((item) => item.id === selectedTypeId);
  const selectedVisual = selectedTypeObj ? getVisual(selectedTypeObj.id) : null;

  const markImageBroken = (id: string) => {
    setBrokenImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  return (
    <div className="mt-4 space-y-4">
      {/* Compact Toolbar: Guiding Hint + Mindmap / Cards Mode Switcher */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-slate-600">
          {viewMode === 'mindmap'
            ? isEn
              ? 'Follow your primary business branch on the mindmap to pick the closest Website / Webapp model.'
              : 'Chọn theo nhánh mục tiêu trên sơ đồ tư duy — kèm ảnh thật và sơ đồ bố cục để dễ hình dung.'
            : isEn
              ? 'Compare visual thumbnails, structural blueprints, and core userflows side by side.'
              : 'So sánh trực quan qua ảnh minh hoạ, đồ hoạ sơ đồ bố cục và luồng tính năng chính.'}
        </p>

        <div
          role="tablist"
          aria-label={isEn ? 'Choose display view' : 'Chọn chế độ hiển thị loại hình'}
          className="inline-flex w-full sm:w-auto shrink-0 items-center rounded-xl border border-slate-200 bg-[#F8FAFC] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'mindmap'}
            onClick={() => setViewMode('mindmap')}
            className={`inline-flex min-h-[40px] sm:min-h-[34px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
              viewMode === 'mindmap'
                ? 'bg-[#0B192C] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            <GitBranch className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isEn ? 'Visual Mindmap' : 'Sơ đồ tư duy'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'cards'}
            onClick={() => setViewMode('cards')}
            className={`inline-flex min-h-[40px] sm:min-h-[34px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
              viewMode === 'cards'
                ? 'bg-[#0B192C] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isEn ? 'Visual Cards' : 'Thẻ ảnh chi tiết'}</span>
          </button>
        </div>
      </div>

      {/* VIEW MODE 1: INTERACTIVE AUTOGRAPHIC MINDMAP */}
      {viewMode === 'mindmap' && (
        <div className="rounded-2xl border border-slate-200/90 bg-[#F8FAFC]/80 p-3.5 sm:p-5">
          {/* Desktop Left-to-Right Mindmap / Mobile Top-Down Branching Tree */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[196px_38px_minmax(0,1fr)] lg:gap-0 lg:items-stretch">
            {/* ROOT NODE */}
            <div className="flex flex-col justify-center">
              <div className="relative rounded-xl border border-[#0B192C] bg-[#0B192C] p-3.5 sm:p-4 text-white">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold tracking-wider text-slate-300 uppercase">
                    {isEn ? 'Central Goal' : 'Tâm sơ đồ'}
                  </span>
                  <Target className="h-3.5 w-3.5 text-[#FCA5A5]" aria-hidden="true" />
                </div>
                <p className="mt-1.5 font-display text-sm font-bold leading-snug text-white">
                  {isEn ? 'What should your Website achieve?' : 'Website / Webapp cần giải bài toán gì?'}
                </p>
                <div className="mt-2.5 border-t border-white/15 pt-2 text-[11px] text-slate-300">
                  {selectedTypeObj ? (
                    <span>
                      {isEn ? 'Selected: ' : 'Đang chọn: '}
                      <strong className="font-semibold text-white">
                        {selectedTypeObj.label[lang]}
                      </strong>
                    </span>
                  ) : (
                    <span>
                      {isEn
                        ? 'Tap 1 leaf node on the right'
                        : 'Chạm chọn 1 mô hình ở các nhánh'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* DESKTOP SVG BEZIER TRUNK CONNECTORS (Fluid height, zero overflow) */}
            <div className="hidden lg:block relative" aria-hidden="true">
              <svg
                viewBox="0 0 38 300"
                preserveAspectRatio="none"
                className="h-full w-full"
                fill="none"
              >
                {/* Top Branch Curve */}
                <path
                  d="M0 150 C20 150, 16 48, 38 48"
                  stroke="#C8102E"
                  strokeWidth="1.6"
                  strokeOpacity="0.65"
                />
                {/* Middle Branch Curve */}
                <path
                  d="M0 150 C18 150, 20 150, 38 150"
                  stroke="#0B192C"
                  strokeWidth="1.6"
                  strokeOpacity="0.55"
                />
                {/* Bottom Branch Curve */}
                <path
                  d="M0 150 C20 150, 16 252, 38 252"
                  stroke="#1E40AF"
                  strokeWidth="1.6"
                  strokeOpacity="0.6"
                />
                <circle cx="2" cy="150" r="3" fill="#0B192C" />
              </svg>
            </div>

            {/* 3 STRATEGIC MINDMAP BRANCHES */}
            <div className="relative space-y-3.5 pl-4 lg:pl-0">
              {/* Mobile/Tablet Vertical Mindmap Trunk Line */}
              <div
                className="pointer-events-none absolute left-1.5 top-0 bottom-4 w-px bg-slate-300 lg:hidden"
                aria-hidden="true"
              />
              {groupedBranches.map((branch) => {
                const BranchIcon = branch.icon;
                const branchHasSelected = branch.items.some((item) => item.id === selectedTypeId);

                return (
                  <div
                    key={branch.id}
                    className={`relative rounded-xl border bg-white p-3 sm:p-3.5 transition-colors ${
                      branchHasSelected ? 'border-[#0B192C]/40' : 'border-slate-200/90'
                    }`}
                  >
                    {/* Mobile Horizontal Branch Tick */}
                    <span
                      className="pointer-events-none absolute -left-2.5 top-6 h-px w-2.5 bg-slate-300 lg:hidden"
                      aria-hidden="true"
                    />
                    <span
                      className="pointer-events-none absolute -left-[13px] top-[21px] h-1.5 w-1.5 rounded-full lg:hidden"
                      style={{ backgroundColor: branch.accentHex }}
                      aria-hidden="true"
                    />
                    {/* Branch Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
                          style={{ backgroundColor: branch.accentHex }}
                        >
                          <BranchIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-display text-xs sm:text-sm font-bold text-[#0B192C] leading-tight">
                            {branch.code}. {branch.title[lang]}
                          </h3>
                          <p
                            title={branch.subtitle[lang]}
                            className="text-[11px] leading-snug text-slate-500 whitespace-normal"
                          >
                            {branch.subtitle[lang]}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                        {branch.items.length} {isEn ? 'models' : 'mô hình'}
                      </span>
                    </div>

                    {/* Branch Leaf Nodes with Subtle Tree Elbow Lines */}
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {branch.items.map((type) => {
                        const isSelected = selectedTypeId === type.id;
                        const visual = getVisual(type.id);
                        const imgBroken = Boolean(brokenImages[type.id]);

                        return (
                          <div
                            key={type.id}
                            data-testid={`website-type-option-${type.id}`}
                            role="button"
                            tabIndex={0}
                            aria-pressed={isSelected}
                            onClick={() => onSelect(type.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelect(type.id);
                              }
                            }}
                            className={`group relative flex cursor-pointer flex-col justify-between rounded-xl border p-2.5 sm:p-3 text-left transition-all active:scale-[0.99] ${
                              isSelected
                                ? 'border-[#0B192C] bg-[#0B192C]/[0.035] ring-1 ring-[#0B192C]'
                                : 'border-slate-200 bg-white hover:border-slate-400'
                            }`}
                          >
                            {/* Top Row: Compact Thumbnail + Title + Check */}
                            <div className="flex items-start gap-2.5 sm:gap-3">
                              {/* Compact Square Real-World Thumbnail with Fallback */}
                              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200/80 bg-[#F8FAFC]">
                                {!imgBroken ? (
                                  <img
                                    src={visual.image.src800}
                                    srcSet={visual.image.srcSet}
                                    sizes="64px"
                                    width={visual.image.width}
                                    height={visual.image.height}
                                    alt={visual.alt[lang]}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    onError={() => markImageBroken(type.id)}
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center p-1">
                                    <AutographicBlueprintSvg diagramKey={visual.diagramKey} compact />
                                  </div>
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <span
                                    title={type.label[lang]}
                                    className="font-display text-xs sm:text-sm font-bold leading-snug text-[#0B192C]"
                                  >
                                    {type.label[lang]}
                                  </span>
                                  <span
                                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                      isSelected
                                        ? 'border-[#C8102E] bg-[#C8102E] text-white'
                                        : 'border-slate-300 bg-white'
                                    }`}
                                  >
                                    {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                                  </span>
                                </div>
                                <p
                                  title={type.desc ? type.desc[lang] : visual.bestFor[lang]}
                                  className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-600"
                                >
                                  {type.desc ? type.desc[lang] : visual.bestFor[lang]}
                                </p>
                              </div>
                            </div>

                            {/* Autographic Micro-Blueprint + Flow Footer */}
                            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                              <div className="min-w-0 flex-1 text-[10.5px] leading-snug text-slate-500">
                                {visual.flowSteps.map((step, idx) => (
                                  <span key={step.en}>
                                    <span className={isSelected ? 'font-medium text-[#0B192C]' : ''}>
                                      {step[lang]}
                                    </span>
                                    {idx < visual.flowSteps.length - 1 && (
                                      <span className="mx-1 text-slate-400" aria-hidden="true">
                                        →
                                      </span>
                                    )}
                                  </span>
                                ))}
                              </div>

                              {enableDemoShowcase && type.demoStyleId ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onPreviewDemo(type.demoStyleId!);
                                  }}
                                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#C8102E] hover:bg-red-50 transition-colors whitespace-nowrap"
                                >
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{isEn ? 'Demo' : 'Xem mẫu'}</span>
                                </button>
                              ) : (
                                <div className="hidden sm:block shrink-0 opacity-85">
                                  <AutographicBlueprintSvg diagramKey={visual.diagramKey} compact />
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VIEW MODE 2: VISUAL CARDS WITH CENTERED BALANCED ROWS (NO ORPHAN 7TH CARD) */}
      {viewMode === 'cards' && (
        <div className="flex flex-wrap justify-center gap-3.5">
          {types.map((type) => {
            const isSelected = selectedTypeId === type.id;
            const visual = getVisual(type.id);
            const imgBroken = Boolean(brokenImages[type.id]);

            return (
              <div
                key={type.id}
                data-testid={`website-type-card-${type.id}`}
                onClick={() => onSelect(type.id)}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(type.id);
                  }
                }}
                className={`group flex w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.65rem)] cursor-pointer flex-col justify-between overflow-hidden rounded-xl border text-left transition-all active:scale-[0.99] ${
                  isSelected
                    ? 'border-[#0B192C] bg-[#0B192C]/[0.03] ring-1 ring-[#0B192C]'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <div>
                  {/* Card Visual Header: Real Photo + Autographic Overlay Strip */}
                  <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-slate-200/80 bg-[#F8FAFC]">
                    {!imgBroken ? (
                      <img
                        src={visual.image.src}
                        srcSet={visual.image.srcSet}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        width={visual.image.width}
                        height={visual.image.height}
                        alt={visual.alt[lang]}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => markImageBroken(type.id)}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-4">
                        <AutographicBlueprintSvg diagramKey={visual.diagramKey} />
                      </div>
                    )}
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0B192C]/80 via-[#0B192C]/35 to-transparent"
                      aria-hidden="true"
                    />
                    <div className="absolute inset-x-3 bottom-2 flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-medium text-white/95">
                        {visual.kicker[lang]}
                      </span>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          isSelected
                            ? 'border-[#C8102E] bg-[#C8102E] text-white'
                            : 'border-white/75 bg-[#0B192C]/40'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-3.5 sm:p-4">
                    <h3 className="font-display text-sm font-bold text-[#0B192C]">
                      {type.label[lang]}
                    </h3>
                    {type.desc && (
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {type.desc[lang]}
                      </p>
                    )}

                    {/* Autographic Wireframe Schematic Block */}
                    <div className="mt-3 rounded-lg border border-slate-200/80 bg-[#F8FAFC] p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold text-slate-500">
                          {isEn ? 'Structure Sketch' : 'Sơ đồ bố cục nhanh'}
                        </span>
                        <span className="text-[10px] font-medium text-[#0B192C]">
                          {visual.outcome[lang]}
                        </span>
                      </div>
                      <div className="mt-1.5 flex justify-center">
                        <AutographicBlueprintSvg diagramKey={visual.diagramKey} />
                      </div>
                      <p className="mt-1.5 text-center text-[10.5px] leading-snug text-slate-600">
                        {visual.flowSteps.map((step, idx) => (
                          <span key={step.en}>
                            {step[lang]}
                            {idx < visual.flowSteps.length - 1 && (
                              <span className="mx-1 text-slate-400" aria-hidden="true">
                                →
                              </span>
                            )}
                          </span>
                        ))}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Demo Preview Action */}
                {enableDemoShowcase && type.demoStyleId && (
                  <div className="border-t border-slate-100 px-3.5 py-2 sm:px-4">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreviewDemo(type.demoStyleId!);
                      }}
                      className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#C8102E] hover:underline whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{viewDemoLabel}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* LIVE AUTOGRAPHIC ARCHITECTURE INSPECTOR FOR THE CURRENTLY SELECTED TYPE */}
      {selectedTypeObj && selectedVisual && (
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4">
          <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <div className="hidden sm:flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC] p-2">
                <AutographicBlueprintSvg diagramKey={selectedVisual.diagramKey} compact />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                  <span className="font-semibold text-[#C8102E]">
                    {isEn ? 'Selected Architecture' : 'Sơ đồ kiến trúc đang chọn'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedVisual.kicker[lang]}</span>
                </div>
                <p className="mt-0.5 font-display text-sm font-bold text-[#0B192C]">
                  {selectedTypeObj.label[lang]}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">{selectedVisual.bestFor[lang]}</p>
              </div>
            </div>

            {enableDemoShowcase && selectedTypeObj.demoStyleId && (
              <button
                type="button"
                onClick={() => onPreviewDemo(selectedTypeObj.demoStyleId!)}
                className="inline-flex min-h-[44px] sm:min-h-[38px] w-full md:w-auto shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#0B192C] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{viewDemoLabel}</span>
              </button>
            )}
          </div>

          {/* Step-by-Step Mindmap Flow Chain */}
          <div className="mt-3.5 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4">
            {selectedVisual.flowSteps.map((step, index) => (
              <div
                key={step.en}
                className="flex items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[11px] font-bold text-[#C8102E] tabular-nums">
                    0{index + 1}
                  </span>
                  <span className="truncate font-medium text-[#0B192C]">{step[lang]}</span>
                </div>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 text-slate-400 hidden sm:block"
                  aria-hidden="true"
                />
              </div>
            ))}
            <div className="flex items-center gap-2 rounded-lg bg-[#0B192C] px-3 py-2 text-xs text-white">
              <Check className="h-3.5 w-3.5 shrink-0 text-[#FCA5A5]" aria-hidden="true" />
              <span className="truncate font-semibold">{selectedVisual.outcome[lang]}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
