import { ChangeEvent, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BadgeDollarSign,
  Eye,
  HelpCircle,
  Layers,
  LayoutGrid,
  Link2,
  Loader2,
  MessageSquareQuote,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEFAULT_FRONTEND_CMS_CONFIG } from '../../data/frontendCmsDefaults';
import { compressImage, uploadCompressedImageToR2 } from '../../utils/imageCompressor';
import type {
  FrontendCmsConfig,
  FrontendCustomBlockConfig,
  FrontendFaqItemConfig,
  FrontendFooterLinkConfig,
  FrontendHeroSlideConfig,
  FrontendIcebergLayerConfig,
  FrontendMetricItemConfig,
  FrontendPricingTierConfig,
  FrontendSectionVisibility,
  FrontendTestimonialItemConfig,
  Language,
} from '../../types/ideaForm';

interface FrontendCmsEditorPanelProps {
  lang: Language;
  value: FrontendCmsConfig;
  saving: boolean;
  onChange: (next: FrontendCmsConfig) => void;
  onSave: () => Promise<void>;
  onNotify: (msg: string) => void;
}

type EditorTab =
  | 'visibility'
  | 'hero'
  | 'trust_pricing'
  | 'testimonials'
  | 'iceberg'
  | 'metrics_faq'
  | 'blocks'
  | 'footer';

const VISIBILITY_ITEMS: Array<{
  key: keyof FrontendSectionVisibility;
  vi: string;
  en: string;
}> = [
  { key: 'showHero', vi: 'Banner Hero Slideshow đầu trang', en: 'Hero Slideshow Banner' },
  { key: 'showTrustStrip', vi: 'Dải lòng tin ngắn ngay sau Hero', en: 'Short Trust Strip (After Hero)' },
  { key: 'showCompletedProjects', vi: 'Dự án thật đã triển khai & Trước/Sau', en: 'Completed Projects & Before/After' },
  { key: 'showIdeaForm', vi: 'Biểu mẫu Tiếp nhận Ý tưởng (#bieu-mau)', en: 'Project Brief Form (#bieu-mau)' },
  { key: 'showPricing', vi: 'Khoảng giá tham khảo theo loại hình', en: 'Reference Pricing Guide' },
  { key: 'showTestimonials', vi: 'Lời khách hàng thực tế', en: 'Client Testimonials' },
  { key: 'showMetricsStrip', vi: 'Thanh 4 chỉ số cam kết (KPI Strip)', en: '4-Column KPI Metrics Strip' },
  { key: 'showDemoGallery', vi: 'Kho Mẫu Demo tương tác', en: 'Interactive Demo Showcase Gallery' },
  { key: 'showExpertiseShowcase', vi: '3 Giải pháp + Quy trình 6 giai đoạn', en: '3 Solutions & 6-Stage Process' },
  { key: 'showIceberg', vi: 'Mô hình Tảng băng 3/10 – 7/10 (thu gọn)', en: '3/10 – 7/10 Iceberg (Collapsed)' },
  { key: 'showFaq', vi: 'Mục Hỏi đáp minh bạch (FAQ + JSON-LD)', en: 'Transparent FAQ & JSON-LD' },
  { key: 'showPublicCaseStudies', vi: 'Case Studies & Đánh giá thực tế', en: 'Public Case Studies Strip' },
  { key: 'showCustomBlocks', vi: 'Các khối nội dung tùy biến thêm mới', en: 'Custom Homepage Blocks' },
];

export function FrontendCmsEditorPanel({
  lang,
  value,
  saving,
  onChange,
  onSave,
  onNotify,
}: FrontendCmsEditorPanelProps) {
  const isEn = lang === 'en';
  const [tab, setTab] = useState<EditorTab>('visibility');
  const [uploadingSlideId, setUploadingSlideId] = useState<string | null>(null);
  const [uploadingTestimonialKey, setUploadingTestimonialKey] = useState<string | null>(null);

  const patchCms = (patch: Partial<FrontendCmsConfig>) => {
    onChange({ ...value, ...patch });
  };

  const pricingTiers = value.pricingTiers || [];
  const testimonials = value.testimonials || [];
  const trustStrip = value.trustStrip || DEFAULT_FRONTEND_CMS_CONFIG.trustStrip!;

  const handleUploadTestimonialImage = async (
    itemId: string,
    field: 'avatarUrl' | 'zaloScreenshotUrl',
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const uploadKey = `${itemId}:${field}`;
    setUploadingTestimonialKey(uploadKey);
    try {
      const compressed = await compressImage(file, {
        enabled: true,
        aiVisionOptimize: false,
        maxDimensionPx: field === 'avatarUrl' ? 400 : 1400,
        jpegQuality: 0.85,
      });
      const res = await uploadCompressedImageToR2(compressed);
      if (res.ok && res.fileUrl) {
        patchCms({
          testimonials: testimonials.map((item) =>
            item.id === itemId ? { ...item, [field]: res.fileUrl! } : item
          ),
        });
        onNotify(
          isEn
            ? 'Uploaded image to Cloudflare R2. Click Save to publish.'
            : 'Đã tải ảnh lên Cloudflare R2. Bấm Lưu để áp dụng.'
        );
      } else {
        onNotify(res.error || (isEn ? 'Image upload failed.' : 'Tải ảnh thất bại.'));
      }
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Image upload failed.'
            : 'Tải ảnh thất bại.'
      );
    } finally {
      setUploadingTestimonialKey(null);
    }
  };

  const addPricingTier = () => {
    const next: FrontendPricingTierConfig = {
      id: `tier-${Date.now().toString(36)}`,
      websiteType: 'company_profile',
      nameVi: 'Web doanh nghiệp',
      nameEn: 'Business Website',
      priceLabelVi: '',
      priceLabelEn: '',
      timelineVi: '',
      timelineEn: '',
      featuresVi: [],
      featuresEn: [],
      highlighted: false,
      enabled: true,
    };
    patchCms({ pricingTiers: [...pricingTiers, next] });
  };

  const seedPricingSkeletons = () => {
    const templates: FrontendPricingTierConfig[] = [
      {
        id: `tier-landing-${Date.now().toString(36)}`,
        websiteType: 'landing_page',
        nameVi: 'Landing page',
        nameEn: 'Landing Page',
        priceLabelVi: '',
        priceLabelEn: '',
        timelineVi: '3–5 ngày',
        timelineEn: '3–5 days',
        featuresVi: [
          'Thiết kế 1 trang tập trung chốt khách',
          'Nút gọi / nhắn Zalo & biểu mẫu nhận yêu cầu',
          'Tối ưu tốc độ mở nhanh trên điện thoại',
        ],
        featuresEn: [
          'Single conversion-focused page',
          'Zalo / call CTA and lead capture form',
          'Fast mobile load speed',
        ],
        highlighted: false,
        enabled: true,
      },
      {
        id: `tier-corp-${Date.now().toString(36)}`,
        websiteType: 'company_profile',
        nameVi: 'Web doanh nghiệp',
        nameEn: 'Business Website',
        priceLabelVi: '',
        priceLabelEn: '',
        timelineVi: '7–10 ngày',
        timelineEn: '7–10 days',
        featuresVi: [
          'Trang giới thiệu, dịch vụ, dự án & tin tức',
          'Trang quản trị tự sửa bài viết, hình ảnh',
          'Chuẩn SEO Google & tên miền riêng',
        ],
        featuresEn: [
          'Company, services, portfolio & news pages',
          'Self-service admin to update copy & photos',
          'Technical Google SEO & custom domain',
        ],
        highlighted: true,
        enabled: true,
      },
      {
        id: `tier-ecom-${Date.now().toString(36)}`,
        websiteType: 'ecommerce',
        nameVi: 'Web bán hàng',
        nameEn: 'Online Store',
        priceLabelVi: '',
        priceLabelEn: '',
        timelineVi: '10–14 ngày',
        timelineEn: '10–14 days',
        featuresVi: [
          'Danh mục sản phẩm, giỏ hàng & đặt đơn nhanh',
          'Thanh toán chuyển khoản QR & báo đơn về Zalo',
          'Quản lý đơn hàng, giá bán & khuyến mãi',
        ],
        featuresEn: [
          'Product catalog, cart & fast checkout',
          'QR transfer & instant order notifications',
          'Order, pricing & promotion management',
        ],
        highlighted: false,
        enabled: true,
      },
      {
        id: `tier-app-${Date.now().toString(36)}`,
        websiteType: 'custom_webapp',
        nameVi: 'Webapp riêng',
        nameEn: 'Custom Webapp',
        priceLabelVi: '',
        priceLabelEn: '',
        timelineVi: '2–4 tuần',
        timelineEn: '2–4 weeks',
        featuresVi: [
          'Lập trình đúng quy trình vận hành thực tế',
          'Phân quyền khách hàng, nhân viên & quản trị',
          'Bàn giao 100% mã nguồn & tài liệu sử dụng',
        ],
        featuresEn: [
          'Engineered around your exact workflow',
          'Customer, staff & admin role permissions',
          '100% source code & handover documentation',
        ],
        highlighted: false,
        enabled: true,
      },
    ];
    patchCms({ pricingTiers: [...pricingTiers, ...templates] });
    onNotify(
      isEn
        ? 'Added 4 category skeletons. Enter your real prices and click Save.'
        : 'Đã thêm 4 khung loại hình. Nhập khoảng giá thực tế của bạn rồi bấm Lưu.'
    );
  };

  const addTestimonial = () => {
    const next: FrontendTestimonialItemConfig = {
      id: `testi-${Date.now().toString(36)}`,
      clientName: '',
      roleOrCompanyVi: '',
      roleOrCompanyEn: '',
      quoteVi: '',
      quoteEn: '',
      avatarUrl: '',
      projectUrl: '',
      projectLabel: '',
      zaloScreenshotUrl: '',
      enabled: true,
    };
    patchCms({ testimonials: [next, ...testimonials] });
  };

  const handleUploadSlideImage = async (slideId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingSlideId(slideId);
    try {
      const compressed = await compressImage(file, {
        enabled: true,
        aiVisionOptimize: false,
        maxDimensionPx: 1920,
        jpegQuality: 0.85,
      });
      const res = await uploadCompressedImageToR2(compressed);
      if (res.ok && res.fileUrl) {
        patchCms({
          heroSlides: value.heroSlides.map((s) =>
            s.id === slideId ? { ...s, image: res.fileUrl! } : s
          ),
        });
        onNotify(
          isEn
            ? 'Uploaded slide image to Cloudflare R2. Click Save to publish.'
            : 'Đã tải ảnh slide lên Cloudflare R2. Bấm Lưu để áp dụng lên Frontend.'
        );
      } else {
        onNotify(res.error || (isEn ? 'Image upload failed.' : 'Tải ảnh thất bại.'));
      }
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Image upload failed.'
            : 'Tải ảnh thất bại.'
      );
    } finally {
      setUploadingSlideId(null);
    }
  };

  const addHeroSlide = () => {
    const next: FrontendHeroSlideConfig = {
      id: `slide-${Date.now().toString(36)}`,
      tabVi: 'Giải pháp mới',
      tabEn: 'New Solution',
      kickerVi: 'Giải pháp mới · Kiến trúc Cloudflare Edge Fullstack',
      kickerEn: 'New Track · Fullstack Cloudflare Edge',
      headlineBeforeVi: 'Giải pháp Webapp mới — ',
      headlineAccentVi: 'nhanh, bảo mật, dễ quản trị',
      headlineAfterVi: '.',
      headlineBeforeEn: 'Modern Webapp Track — ',
      headlineAccentEn: 'fast, secure, easy to manage',
      headlineAfterEn: '.',
      subheadVi: 'Mô tả ngắn gọn giá trị thực tế dành cho khách hàng của bạn.',
      subheadEn: 'Concise value proposition tailored to your business visitors.',
      ctaVi: 'Tạo bản nháp 30 giây (0đ)',
      ctaEn: 'Create 30s Draft ($0)',
      captionVi: 'Cloudflare Workers + D1 + KV + R2',
      captionEn: 'Cloudflare Workers + D1 + KV + R2',
      quoteVi: '“Thiết kế tinh gọn, vận hành bền vững, đồng hành trọn vòng đời.”',
      quoteEn: '“Clean design, durable operations, lifetime engineering care.”',
      image: '/src/assets/images/hero_slide_infinite_build_1796448073080.webp',
      altVi: 'Slide giới thiệu giải pháp thiết kế website',
      altEn: 'Website solution showcase slide',
      solutionNeed: 'new_custom_webapp',
      enabled: true,
    };
    patchCms({ heroSlides: [...value.heroSlides, next] });
  };

  const moveHeroSlide = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= value.heroSlides.length) return;
    const copy = [...value.heroSlides];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    patchCms({ heroSlides: copy });
  };

  const addIcebergLayer = () => {
    const next: FrontendIcebergLayerConfig = {
      id: `layer_${Date.now().toString(36)}`,
      zone: 'below',
      weight: '1.0/10',
      iconKey: 'sparkles',
      titleVi: 'Hạng mục Kỹ thuật / Giá trị mới',
      titleEn: 'New Engineering Layer',
      shortVi: 'Hạng mục mới',
      shortEn: 'New Layer',
      summaryVi: 'Mô tả chi tiết giá trị vận hành dành cho khách hàng.',
      summaryEn: 'Detailed operational value for your customers.',
      impactVi: 'Tăng hiệu suất và độ tin cậy vận hành lâu dài.',
      impactEn: 'Boosts long-term reliability and operational leverage.',
      bulletsVi: ['Cam kết kỹ thuật 1', 'Cam kết kỹ thuật 2'],
      bulletsEn: ['Technical commitment 1', 'Technical commitment 2'],
    };
    patchCms({ icebergLayers: [...value.icebergLayers, next] });
  };

  const addMetric = () => {
    const next: FrontendMetricItemConfig = {
      id: `metric-${Date.now().toString(36)}`,
      value: '100%',
      labelVi: 'Chỉ số cam kết mới',
      labelEn: 'New Commitment KPI',
      detailVi: 'Mô tả ngắn về cam kết chất lượng của bạn.',
      detailEn: 'Short explanation of this performance guarantee.',
    };
    patchCms({ metrics: [...value.metrics, next] });
  };

  const addFaq = () => {
    const next: FrontendFaqItemConfig = {
      id: `faq-${Date.now().toString(36)}`,
      qVi: 'Câu hỏi mới từ khách hàng?',
      qEn: 'New frequently asked question?',
      aVi: '',
      aEn: '',
    };
    patchCms({ faqs: [...value.faqs, next] });
  };

  const addCustomBlock = () => {
    const next: FrontendCustomBlockConfig = {
      id: `blk-${Date.now().toString(36)}`,
      placement: 'after_hero',
      tone: 'accent',
      enabled: true,
      badgeVi: 'THÔNG BÁO / ƯU ĐÃI MỚI',
      badgeEn: 'ANNOUNCEMENT / OFFER',
      titleVi: 'Tiêu đề khối nội dung tùy biến trên Frontend',
      titleEn: 'Custom Frontend Announcement Heading',
      bodyVi:
        'Nội dung giới thiệu chiến dịch mới, gói dịch vụ đặc biệt hoặc thông báo quan trọng dành cho khách truy cập.',
      bodyEn:
        'Highlight a seasonal campaign, special launch package, or important update for visitors.',
      ctaLabelVi: 'Gửi ý tưởng nhận Demo 0đ',
      ctaLabelEn: 'Start Free Demo Brief',
      ctaHref: '#bieu-mau',
    };
    patchCms({ customBlocks: [next, ...value.customBlocks] });
  };

  const addFooterLink = () => {
    const next: FrontendFooterLinkConfig = {
      id: `fl-${Date.now().toString(36)}`,
      labelVi: 'Liên kết mới',
      labelEn: 'New Link',
      href: '#bieu-mau',
    };
    patchCms({
      footer: {
        ...value.footer,
        links: [...value.footer.links, next],
      },
    });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h3 className="font-display text-base font-bold text-[#0B192C]">
            {isEn
              ? 'Frontend Live CMS Editor (Cloudflare D1 + KV)'
              : 'Chỉnh sửa trực tiếp Thành phần Frontend (Lưu thật trên Cloudflare D1 + KV)'}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {isEn
              ? 'Add, edit, toggle visibility, or remove Hero slides, Iceberg layers, KPI metrics, FAQs, Custom homepage blocks, and Footer links.'
              : 'Chỉnh sửa, bổ sung, ẩn/hiện hoặc xóa từng Slide Hero, Tảng băng 3/7, chỉ số KPI, Hỏi đáp FAQ, Khối nội dung mới và Chân trang — đồng bộ tức thì lên Cloudflare.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onChange(DEFAULT_FRONTEND_CMS_CONFIG);
              onNotify(
                isEn
                  ? 'Restored default Frontend CMS content (click Save to apply).'
                  : 'Đã khôi phục nội dung Frontend mặc định (bấm Lưu để áp dụng).'
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{isEn ? 'Reset Defaults' : 'Mặc định'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSave()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>{saving ? (isEn ? 'Saving...' : 'Đang lưu...') : isEn ? 'Save to Cloudflare' : 'Lưu lên Cloudflare D1+KV'}</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'visibility', icon: Eye, vi: 'Bật/Tắt Mục Trang chủ', en: 'Section Visibility' },
            { id: 'hero', icon: Sliders, vi: `Hero Slides (${value.heroSlides.length})`, en: `Hero Slides (${value.heroSlides.length})` },
            {
              id: 'trust_pricing',
              icon: BadgeDollarSign,
              vi: `Lòng tin & Bảng giá (${pricingTiers.length})`,
              en: `Trust & Pricing (${pricingTiers.length})`,
            },
            {
              id: 'testimonials',
              icon: MessageSquareQuote,
              vi: `Lời khách hàng (${testimonials.length})`,
              en: `Testimonials (${testimonials.length})`,
            },
            { id: 'iceberg', icon: Layers, vi: `Tảng băng 3/7 (${value.icebergLayers.length})`, en: `Iceberg (${value.icebergLayers.length})` },
            { id: 'metrics_faq', icon: HelpCircle, vi: `KPI (${value.metrics.length}) & FAQ (${value.faqs.length})`, en: `KPI & FAQ` },
            { id: 'blocks', icon: LayoutGrid, vi: `Khối Tùy biến (${value.customBlocks.length})`, en: `Custom Blocks (${value.customBlocks.length})` },
            { id: 'footer', icon: Link2, vi: 'Chân trang (Footer)', en: 'Footer' },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#0B192C] text-white'
                  : 'border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-400 hover:text-[#0B192C]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{isEn ? item.en : item.vi}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SECTION VISIBILITY */}
      {tab === 'visibility' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {VISIBILITY_ITEMS.map((item) => {
            const checked = value.sectionVisibility[item.key] !== false;
            return (
              <label
                key={item.key}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-xs font-semibold text-[#0B192C]"
              >
                <span>{isEn ? item.en : item.vi}</span>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) =>
                    patchCms({
                      sectionVisibility: {
                        ...value.sectionVisibility,
                        [item.key]: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 accent-[#C8102E]"
                />
              </label>
            );
          })}
        </div>
      )}

      {/* TAB 2: HERO SLIDES CRUD */}
      {tab === 'hero' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              {isEn
                ? 'Edit, reorder, disable, add, or delete Hero banner slides. Images can be URLs or uploaded directly to Cloudflare R2.'
                : 'Chỉnh sửa tiêu đề, mô tả, ảnh (hỗ trợ tải thẳng lên Cloudflare R2), sắp xếp thứ tự, thêm mới hoặc xóa slide Hero.'}
            </p>
            <button
              type="button"
              onClick={addHeroSlide}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#162C46] shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isEn ? 'Add Hero Slide' : 'Thêm Slide mới'}</span>
            </button>
          </div>

          <div className="space-y-4">
            {value.heroSlides.map((slide, idx) => (
              <div
                key={slide.id}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#0B192C] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-bold text-[#0B192C]">{slide.tabVi}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={slide.enabled !== false}
                        onChange={(e) =>
                          patchCms({
                            heroSlides: value.heroSlides.map((s) =>
                              s.id === slide.id ? { ...s, enabled: e.target.checked } : s
                            ),
                          })
                        }
                      />
                      <span>{isEn ? 'Visible' : 'Hiển thị'}</span>
                    </label>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveHeroSlide(idx, -1)}
                      className="rounded border border-slate-300 bg-white p-1 text-slate-600 disabled:opacity-40"
                      aria-label="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === value.heroSlides.length - 1}
                      onClick={() => moveHeroSlide(idx, 1)}
                      className="rounded border border-slate-300 bg-white p-1 text-slate-600 disabled:opacity-40"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={value.heroSlides.length <= 1}
                      onClick={() =>
                        patchCms({
                          heroSlides: value.heroSlides.filter((s) => s.id !== slide.id),
                        })
                      }
                      className="rounded border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50 disabled:opacity-40"
                      aria-label="Delete slide"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500">Nhãn Tab (VI)</label>
                    <input
                      type="text"
                      value={slide.tabVi}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, tabVi: e.target.value } : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500">Tab Label (EN)</label>
                    <input
                      type="text"
                      value={slide.tabEn}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, tabEn: e.target.value } : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500">Nhóm giải pháp (CTA)</label>
                    <select
                      value={slide.solutionNeed || 'new_custom_webapp'}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id
                              ? {
                                  ...s,
                                  solutionNeed: e.target.value as FrontendHeroSlideConfig['solutionNeed'],
                                }
                              : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    >
                      <option value="new_custom_webapp">Webapp mới 100%</option>
                      <option value="upgrade_existing">Nâng cấp Website cũ</option>
                      <option value="ai_coding_workspace">Tự thiết kế AI-Coding</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500">Kicker (VI)</label>
                    <input
                      type="text"
                      value={slide.kickerVi}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, kickerVi: e.target.value } : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500">Kicker (EN)</label>
                    <input
                      type="text"
                      value={slide.kickerEn}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, kickerEn: e.target.value } : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500">Tiêu đề đầu (VI)</label>
                    <input
                      type="text"
                      value={slide.headlineBeforeVi}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, headlineBeforeVi: e.target.value } : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#C8102E]">Cụm nhấn đỏ nghiêng (VI)</label>
                    <input
                      type="text"
                      value={slide.headlineAccentVi}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, headlineAccentVi: e.target.value } : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500">Tiêu đề cuối (VI)</label>
                    <input
                      type="text"
                      value={slide.headlineAfterVi}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, headlineAfterVi: e.target.value } : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500">Mô tả chi tiết (VI)</label>
                    <textarea
                      rows={2}
                      value={slide.subheadVi}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, subheadVi: e.target.value } : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500">Subheadline (EN)</label>
                    <textarea
                      rows={2}
                      value={slide.subheadEn}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, subheadEn: e.target.value } : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 items-end">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-semibold text-slate-500">Ảnh nền Slide (URL / R2)</label>
                    <input
                      type="text"
                      value={slide.image}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, image: e.target.value } : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[11px]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-[#0B192C] hover:border-[#0B192C]">
                      {uploadingSlideId === slide.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5 text-[#C8102E]" />
                      )}
                      <span>{isEn ? 'Upload R2' : 'Tải ảnh lên R2'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handleUploadSlideImage(slide.id, e)}
                      />
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-500">Nút CTA (VI)</label>
                    <input
                      type="text"
                      value={slide.ctaVi}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, ctaVi: e.target.value } : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-500">Quote (VI)</label>
                    <input
                      type="text"
                      value={slide.quoteVi}
                      onChange={(e) =>
                        patchCms({
                          heroSlides: value.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, quoteVi: e.target.value } : s
                          ),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2B: TRUST STRIP & REFERENCE PRICING GUIDE */}
      {tab === 'trust_pricing' && (
        <div className="space-y-6 text-xs">
          {/* Trust Strip Config */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
            <div>
              <h4 className="font-display text-sm font-bold text-[#0B192C]">
                {isEn ? 'Short Trust Strip (Right After Hero)' : 'Dải lòng tin ngắn (ngay dưới Hero)'}
              </h4>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {isEn
                  ? 'Leave project count blank to automatically count live published projects.'
                  : 'Để trống ô số dự án để hệ thống tự đếm đúng số dự án đang xuất bản trong mục Dự án đã làm.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500">
                  {isEn ? 'Project Count Override (optional)' : 'Số dự án hiển thị (để trống = tự đếm)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={trustStrip.projectCountOverride ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    const parsed = raw === '' ? null : Math.max(0, Number(raw) || 0);
                    patchCms({ trustStrip: { ...trustStrip, projectCountOverride: parsed } });
                  }}
                  placeholder={isEn ? 'Auto from portfolio' : 'Tự đếm từ danh sách dự án'}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500">Nhãn dự án (VI)</label>
                <input
                  type="text"
                  value={trustStrip.projectLabelVi || ''}
                  onChange={(e) =>
                    patchCms({ trustStrip: { ...trustStrip, projectLabelVi: e.target.value } })
                  }
                  placeholder="dự án đang chạy"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500">Thời gian Demo (VI)</label>
                <input
                  type="text"
                  value={trustStrip.demoEtaVi || ''}
                  onChange={(e) =>
                    patchCms({ trustStrip: { ...trustStrip, demoEtaVi: e.target.value } })
                  }
                  placeholder="Demo 24–48h"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500">Cam kết đặt cọc (VI)</label>
                <input
                  type="text"
                  value={trustStrip.noDepositVi || ''}
                  onChange={(e) =>
                    patchCms({ trustStrip: { ...trustStrip, noDepositVi: e.target.value } })
                  }
                  placeholder="Không đặt cọc"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500">Quyền sở hữu (VI)</label>
                <input
                  type="text"
                  value={trustStrip.ownershipVi || ''}
                  onChange={(e) =>
                    patchCms({ trustStrip: { ...trustStrip, ownershipVi: e.target.value } })
                  }
                  placeholder="Bàn giao 100% mã nguồn"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500">
                  {isEn ? 'Real Client Names (comma-separated)' : 'Tên khách hàng thật (ngăn cách dấu phẩy)'}
                </label>
                <input
                  type="text"
                  value={(trustStrip.clientNames || []).join(', ')}
                  onChange={(e) =>
                    patchCms({
                      trustStrip: {
                        ...trustStrip,
                        clientNames: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      },
                    })
                  }
                  placeholder="Để trống nếu chưa muốn hiện"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
            </div>
          </div>

          {/* Reference Pricing Tiers CRUD */}
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn ? 'Reference Pricing Cards (#bang-gia)' : 'Khoảng giá tham khảo (#bang-gia)'}
                </h4>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {isEn
                    ? 'Only tiers with a price label appear publicly. If empty, the pricing section stays hidden.'
                    : 'Chỉ thẻ đã nhập khoảng giá (vd: "Từ 4,9 triệu") mới hiển thị công khai. Nếu để trống toàn bộ, mục Khoảng giá tự động ẩn.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {pricingTiers.length === 0 && (
                  <button
                    type="button"
                    onClick={seedPricingSkeletons}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#C8102E]" />
                    <span>{isEn ? 'Add 4 Category Skeletons' : 'Tạo sẵn 4 khung loại hình'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={addPricingTier}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0B192C] px-3 py-1.5 font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Add Tier' : 'Thêm thẻ giá'}</span>
                </button>
              </div>
            </div>

            {pricingTiers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-5 text-center text-slate-500">
                {isEn
                  ? 'No reference pricing tiers configured yet — the Pricing section is currently hidden on the homepage.'
                  : 'Chưa cấu hình khoảng giá nào — mục Khoảng giá tham khảo đang tự ẩn trên trang chủ.'}
              </div>
            ) : (
              <div className="space-y-3">
                {pricingTiers.map((tier) => (
                  <div
                    key={tier.id}
                    className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={tier.websiteType}
                          onChange={(e) =>
                            patchCms({
                              pricingTiers: pricingTiers.map((tItem) =>
                                tItem.id === tier.id
                                  ? { ...tItem, websiteType: e.target.value }
                                  : tItem
                              ),
                            })
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold"
                        >
                          <option value="landing_page">Landing page</option>
                          <option value="company_profile">Web doanh nghiệp</option>
                          <option value="ecommerce">Web bán hàng</option>
                          <option value="custom_webapp">Webapp riêng</option>
                          <option value="booking_service">Web đặt lịch dịch vụ</option>
                          <option value="nail_spa">Web Nail & Spa</option>
                        </select>
                        <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            checked={Boolean(tier.highlighted)}
                            onChange={(e) =>
                              patchCms({
                                pricingTiers: pricingTiers.map((tItem) =>
                                  tItem.id === tier.id
                                    ? { ...tItem, highlighted: e.target.checked }
                                    : tItem
                                ),
                              })
                            }
                          />
                          <span>{isEn ? 'Popular' : 'Nổi bật'}</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            checked={tier.enabled !== false}
                            onChange={(e) =>
                              patchCms({
                                pricingTiers: pricingTiers.map((tItem) =>
                                  tItem.id === tier.id
                                    ? { ...tItem, enabled: e.target.checked }
                                    : tItem
                                ),
                              })
                            }
                          />
                          <span>{isEn ? 'Visible' : 'Hiển thị'}</span>
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          patchCms({
                            pricingTiers: pricingTiers.filter((tItem) => tItem.id !== tier.id),
                          })
                        }
                        className="rounded border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50"
                        aria-label="Delete pricing tier"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                      <input
                        type="text"
                        value={tier.nameVi}
                        onChange={(e) =>
                          patchCms({
                            pricingTiers: pricingTiers.map((tItem) =>
                              tItem.id === tier.id ? { ...tItem, nameVi: e.target.value } : tItem
                            ),
                          })
                        }
                        placeholder="Tên loại hình (VI)"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold"
                      />
                      <input
                        type="text"
                        value={tier.priceLabelVi}
                        onChange={(e) =>
                          patchCms({
                            pricingTiers: pricingTiers.map((tItem) =>
                              tItem.id === tier.id
                                ? { ...tItem, priceLabelVi: e.target.value }
                                : tItem
                            ),
                          })
                        }
                        placeholder='Khoảng giá VI (vd: Từ 4,9 triệu)'
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-[#C8102E]"
                      />
                      <input
                        type="text"
                        value={tier.timelineVi}
                        onChange={(e) =>
                          patchCms({
                            pricingTiers: pricingTiers.map((tItem) =>
                              tItem.id === tier.id
                                ? { ...tItem, timelineVi: e.target.value }
                                : tItem
                            ),
                          })
                        }
                        placeholder="Thời gian (vd: 7–10 ngày)"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                      />
                      <input
                        type="text"
                        value={tier.priceLabelEn}
                        onChange={(e) =>
                          patchCms({
                            pricingTiers: pricingTiers.map((tItem) =>
                              tItem.id === tier.id
                                ? { ...tItem, priceLabelEn: e.target.value }
                                : tItem
                            ),
                          })
                        }
                        placeholder='Price EN (e.g. From $199)'
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={tier.featuresVi.join(' | ')}
                        onChange={(e) =>
                          patchCms({
                            pricingTiers: pricingTiers.map((tItem) =>
                              tItem.id === tier.id
                                ? {
                                    ...tItem,
                                    featuresVi: e.target.value
                                      .split('|')
                                      .map((x) => x.trim())
                                      .filter(Boolean),
                                  }
                                : tItem
                            ),
                          })
                        }
                        placeholder="3 mục bao gồm (VI), ngăn cách bằng dấu |"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                      />
                      <input
                        type="text"
                        value={tier.featuresEn.join(' | ')}
                        onChange={(e) =>
                          patchCms({
                            pricingTiers: pricingTiers.map((tItem) =>
                              tItem.id === tier.id
                                ? {
                                    ...tItem,
                                    featuresEn: e.target.value
                                      .split('|')
                                      .map((x) => x.trim())
                                      .filter(Boolean),
                                  }
                                : tItem
                            ),
                          })
                        }
                        placeholder="3 included items (EN), separated by |"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2C: CLIENT TESTIMONIALS CRUD */}
      {tab === 'testimonials' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-display text-sm font-bold text-[#0B192C]">
                {isEn ? 'Client Testimonials (#khach-hang-noi-gi)' : 'Lời khách hàng thực tế'}
              </h4>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {isEn
                  ? 'Only admin-entered testimonials appear publicly. Redact phone numbers/personal info before uploading Zalo screenshots.'
                  : 'Chỉ hiển thị lời nhận xét thật bạn nhập tại đây (không có dữ liệu mẫu). Nhớ che SĐT/thông tin riêng tư trước khi tải ảnh tin nhắn Zalo.'}
              </p>
            </div>
            <button
              type="button"
              onClick={addTestimonial}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-2 font-semibold text-white hover:bg-[#162C46]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isEn ? 'Add Testimonial' : 'Thêm lời khách hàng'}</span>
            </button>
          </div>

          {testimonials.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center text-slate-500">
              {isEn
                ? 'No testimonials yet — the Testimonials section is automatically hidden on the public homepage.'
                : 'Chưa có lời khách hàng nào — mục Lời khách hàng đang tự ẩn trên trang chủ.'}
            </div>
          ) : (
            <div className="space-y-3">
              {testimonials.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0B192C]">
                      {item.clientName || (isEn ? 'New Testimonial' : 'Nhận xét mới')}
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={item.enabled !== false}
                          onChange={(e) =>
                            patchCms({
                              testimonials: testimonials.map((x) =>
                                x.id === item.id ? { ...x, enabled: e.target.checked } : x
                              ),
                            })
                          }
                        />
                        <span>{isEn ? 'Visible' : 'Hiển thị'}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          patchCms({
                            testimonials: testimonials.filter((x) => x.id !== item.id),
                          })
                        }
                        className="rounded border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50"
                        aria-label="Delete testimonial"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      value={item.clientName}
                      onChange={(e) =>
                        patchCms({
                          testimonials: testimonials.map((x) =>
                            x.id === item.id ? { ...x, clientName: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Tên khách hàng (vd: Anh Minh)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold"
                    />
                    <input
                      type="text"
                      value={item.roleOrCompanyVi}
                      onChange={(e) =>
                        patchCms({
                          testimonials: testimonials.map((x) =>
                            x.id === item.id ? { ...x, roleOrCompanyVi: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Đơn vị / Vai trò (VI)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                    <input
                      type="text"
                      value={item.projectUrl || ''}
                      onChange={(e) =>
                        patchCms({
                          testimonials: testimonials.map((x) =>
                            x.id === item.id ? { ...x, projectUrl: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Link dự án thật (https://...)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <textarea
                      rows={2}
                      value={item.quoteVi}
                      onChange={(e) =>
                        patchCms({
                          testimonials: testimonials.map((x) =>
                            x.id === item.id ? { ...x, quoteVi: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Câu nhận xét của khách (VI)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                    <textarea
                      rows={2}
                      value={item.quoteEn}
                      onChange={(e) =>
                        patchCms({
                          testimonials: testimonials.map((x) =>
                            x.id === item.id ? { ...x, quoteEn: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Client quote (EN, optional)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item.avatarUrl || ''}
                        onChange={(e) =>
                          patchCms({
                            testimonials: testimonials.map((x) =>
                              x.id === item.id ? { ...x, avatarUrl: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="URL ảnh đại diện (tùy chọn)"
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[11px]"
                      />
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-[#0B192C] hover:border-[#0B192C] shrink-0">
                        {uploadingTestimonialKey === `${item.id}:avatarUrl` ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5 text-[#C8102E]" />
                        )}
                        <span>Avatar R2</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => void handleUploadTestimonialImage(item.id, 'avatarUrl', e)}
                        />
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item.zaloScreenshotUrl || ''}
                        onChange={(e) =>
                          patchCms({
                            testimonials: testimonials.map((x) =>
                              x.id === item.id ? { ...x, zaloScreenshotUrl: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="URL ảnh chụp Zalo đã che thông tin (tùy chọn)"
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[11px]"
                      />
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-[#0B192C] hover:border-[#0B192C] shrink-0">
                        {uploadingTestimonialKey === `${item.id}:zaloScreenshotUrl` ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5 text-[#C8102E]" />
                        )}
                        <span>Zalo R2</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            void handleUploadTestimonialImage(item.id, 'zaloScreenshotUrl', e)
                          }
                        />
                      </label>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ICEBERG 3/7 EDITOR */}
      {tab === 'iceberg' && (
        <div className="space-y-5 text-xs">
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
            <p className="font-bold text-[#0B192C]">
              {isEn ? 'Section Header & Trust Card' : 'Tiêu đề mục & Thẻ Cam kết Tư vấn 3/7'}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] text-slate-500">Tiêu đề chính (VI)</label>
                <input
                  type="text"
                  value={value.icebergHeader.headingVi}
                  onChange={(e) =>
                    patchCms({
                      icebergHeader: { ...value.icebergHeader, headingVi: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500">Heading (EN)</label>
                <input
                  type="text"
                  value={value.icebergHeader.headingEn}
                  onChange={(e) =>
                    patchCms({
                      icebergHeader: { ...value.icebergHeader, headingEn: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500">Mô tả mở đầu (VI)</label>
                <textarea
                  rows={2}
                  value={value.icebergHeader.subtitleVi}
                  onChange={(e) =>
                    patchCms({
                      icebergHeader: { ...value.icebergHeader, subtitleVi: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500">Nội dung Thẻ Cam kết Tâm & Tầm (VI)</label>
                <textarea
                  rows={2}
                  value={value.icebergHeader.trustBodyVi}
                  onChange={(e) =>
                    patchCms({
                      icebergHeader: { ...value.icebergHeader, trustBodyVi: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <p className="font-bold text-[#0B192C]">
              {isEn ? 'Iceberg Layers' : 'Các tầng Kiến trúc Tảng băng'} ({value.icebergLayers.length})
            </p>
            <button
              type="button"
              onClick={addIcebergLayer}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 font-semibold text-white hover:bg-[#162C46]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isEn ? 'Add Layer' : 'Thêm tầng mới'}</span>
            </button>
          </div>

          <div className="space-y-3">
            {value.icebergLayers.map((layer) => (
              <div
                key={layer.id}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#C8102E]">{layer.weight}</span>
                    <span className="font-bold text-[#0B192C]">{layer.shortVi}</span>
                  </div>
                  <button
                    type="button"
                    disabled={value.icebergLayers.length <= 1}
                    onClick={() =>
                      patchCms({
                        icebergLayers: value.icebergLayers.filter((l) => l.id !== layer.id),
                      })
                    }
                    className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50 disabled:opacity-40"
                    aria-label="Delete layer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                  <input
                    type="text"
                    value={layer.shortVi}
                    onChange={(e) =>
                      patchCms({
                        icebergLayers: value.icebergLayers.map((l) =>
                          l.id === layer.id ? { ...l, shortVi: e.target.value } : l
                        ),
                      })
                    }
                    placeholder="Tên ngắn nút bấm (VI)"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    type="text"
                    value={layer.titleVi}
                    onChange={(e) =>
                      patchCms({
                        icebergLayers: value.icebergLayers.map((l) =>
                          l.id === layer.id ? { ...l, titleVi: e.target.value } : l
                        ),
                      })
                    }
                    placeholder="Tiêu đề chi tiết (VI)"
                    className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold"
                  />
                  <input
                    type="text"
                    value={layer.weight}
                    onChange={(e) =>
                      patchCms({
                        icebergLayers: value.icebergLayers.map((l) =>
                          l.id === layer.id ? { ...l, weight: e.target.value } : l
                        ),
                      })
                    }
                    placeholder="Tỷ trọng (vd: 1.3/10)"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </div>

                <textarea
                  rows={2}
                  value={layer.summaryVi}
                  onChange={(e) =>
                    patchCms({
                      icebergLayers: value.icebergLayers.map((l) =>
                        l.id === layer.id ? { ...l, summaryVi: e.target.value } : l
                      ),
                    })
                  }
                  placeholder="Mô tả chi tiết tầng (VI)"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    value={layer.impactVi}
                    onChange={(e) =>
                      patchCms({
                        icebergLayers: value.icebergLayers.map((l) =>
                          l.id === layer.id ? { ...l, impactVi: e.target.value } : l
                        ),
                      })
                    }
                    placeholder="Giá trị thực tế cho doanh nghiệp (VI)"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    type="text"
                    value={layer.bulletsVi.join(' | ')}
                    onChange={(e) =>
                      patchCms({
                        icebergLayers: value.icebergLayers.map((l) =>
                          l.id === layer.id
                            ? {
                                ...l,
                                bulletsVi: e.target.value
                                  .split('|')
                                  .map((x) => x.trim())
                                  .filter(Boolean),
                              }
                            : l
                        ),
                      })
                    }
                    placeholder="Các gạch đầu dòng ngăn cách bằng dấu |"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: KPI METRICS & FAQ CRUD */}
      {tab === 'metrics_faq' && (
        <div className="space-y-6 text-xs">
          {/* Metrics */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-bold text-[#0B192C]">
                {isEn ? 'KPI Metrics Strip' : 'Thanh Chỉ số Cam kết (KPI Strip)'}
              </h4>
              <button
                type="button"
                onClick={addMetric}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0B192C] px-3 py-1.5 font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? 'Add KPI' : 'Thêm KPI'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {value.metrics.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={m.value}
                      onChange={(e) =>
                        patchCms({
                          metrics: value.metrics.map((x) =>
                            x.id === m.id ? { ...x, value: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="0đ / 24–48h"
                      className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono font-bold text-[#C8102E]"
                    />
                    <input
                      type="text"
                      value={m.labelVi}
                      onChange={(e) =>
                        patchCms({
                          metrics: value.metrics.map((x) =>
                            x.id === m.id ? { ...x, labelVi: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Nhãn VI"
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        patchCms({ metrics: value.metrics.filter((x) => x.id !== m.id) })
                      }
                      className="rounded border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                      aria-label="Delete KPI"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={m.detailVi}
                    onChange={(e) =>
                      patchCms({
                        metrics: value.metrics.map((x) =>
                          x.id === m.id ? { ...x, detailVi: e.target.value } : x
                        ),
                      })
                    }
                    placeholder="Mô tả chi tiết (VI)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={m.labelEn}
                      onChange={(e) =>
                        patchCms({
                          metrics: value.metrics.map((x) =>
                            x.id === m.id ? { ...x, labelEn: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Label (EN)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                    <input
                      type="text"
                      value={m.detailEn}
                      onChange={(e) =>
                        patchCms({
                          metrics: value.metrics.map((x) =>
                            x.id === m.id ? { ...x, detailEn: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Detail (EN)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* FAQs */}
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn ? 'FAQ Questions & Answers (FAQPage JSON-LD)' : 'Danh sách Hỏi đáp (FAQ + JSON-LD)'}
                </h4>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {isEn
                    ? 'Only questions with a non-empty answer are shown publicly and included in FAQPage structured data.'
                    : 'Chỉ các câu đã điền câu trả lời mới hiển thị trên trang chủ và xuất ra JSON-LD FAQPage.'}
                </p>
              </div>
              <button
                type="button"
                onClick={addFaq}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0B192C] px-3 py-1.5 font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? 'Add FAQ' : 'Thêm câu hỏi'}</span>
              </button>
            </div>
            <div className="space-y-3">
              {value.faqs.map((faq) => (
                <div
                  key={faq.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={faq.qVi}
                      onChange={(e) =>
                        patchCms({
                          faqs: value.faqs.map((x) =>
                            x.id === faq.id ? { ...x, qVi: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Câu hỏi (VI)"
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-[#0B192C]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        patchCms({ faqs: value.faqs.filter((x) => x.id !== faq.id) })
                      }
                      className="rounded border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                      aria-label="Delete FAQ"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={faq.aVi}
                    onChange={(e) =>
                      patchCms({
                        faqs: value.faqs.map((x) =>
                          x.id === faq.id ? { ...x, aVi: e.target.value } : x
                        ),
                      })
                    }
                    placeholder="Câu trả lời (VI)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={faq.qEn}
                      onChange={(e) =>
                        patchCms({
                          faqs: value.faqs.map((x) =>
                            x.id === faq.id ? { ...x, qEn: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Question (EN)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                    <input
                      type="text"
                      value={faq.aEn}
                      onChange={(e) =>
                        patchCms({
                          faqs: value.faqs.map((x) =>
                            x.id === faq.id ? { ...x, aEn: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Answer (EN)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CUSTOM HOMEPAGE BLOCKS */}
      {tab === 'blocks' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-slate-600">
              {isEn
                ? 'Insert new custom announcement/CTA blocks anywhere on the homepage without coding.'
                : 'Bổ sung nhanh các khối thông báo, ưu đãi, CTA mới vào trang chủ (sau Hero, sau Dự án đã làm hoặc trước Chân trang).'}
            </p>
            <button
              type="button"
              onClick={addCustomBlock}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 font-semibold text-white hover:bg-[#162C46]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isEn ? 'Add Custom Block' : 'Thêm Khối nội dung mới'}</span>
            </button>
          </div>

          {value.customBlocks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center text-slate-500">
              {isEn
                ? 'No custom blocks added yet. Click "Add Custom Block" to append a new section to your live homepage.'
                : 'Chưa có khối tùy biến nào. Bấm "Thêm Khối nội dung mới" để bổ sung thêm thành phần lên trang chủ Frontend.'}
            </div>
          ) : (
            <div className="space-y-3">
              {value.customBlocks.map((blk) => (
                <div
                  key={blk.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={blk.placement}
                        onChange={(e) =>
                          patchCms({
                            customBlocks: value.customBlocks.map((b) =>
                              b.id === blk.id
                                ? { ...b, placement: e.target.value as FrontendCustomBlockConfig['placement'] }
                                : b
                            ),
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold"
                      >
                        <option value="after_hero">Vị trí: Ngay sau Hero</option>
                        <option value="after_projects">Vị trí: Sau Dự án đã làm</option>
                        <option value="before_footer">Vị trí: Trước Chân trang</option>
                      </select>
                      <select
                        value={blk.tone}
                        onChange={(e) =>
                          patchCms({
                            customBlocks: value.customBlocks.map((b) =>
                              b.id === blk.id
                                ? { ...b, tone: e.target.value as FrontendCustomBlockConfig['tone'] }
                                : b
                            ),
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold"
                      >
                        <option value="light">Nền Trắng sáng</option>
                        <option value="accent">Nền Đỏ nhẹ nổi bật</option>
                        <option value="navy">Nền Xanh Navy đậm</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={blk.enabled !== false}
                          onChange={(e) =>
                            patchCms({
                              customBlocks: value.customBlocks.map((b) =>
                                b.id === blk.id ? { ...b, enabled: e.target.checked } : b
                              ),
                            })
                          }
                        />
                        <span>{isEn ? 'Enabled' : 'Hiển thị'}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          patchCms({
                            customBlocks: value.customBlocks.filter((b) => b.id !== blk.id),
                          })
                        }
                        className="rounded border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50"
                        aria-label="Delete custom block"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={blk.badgeVi}
                      onChange={(e) =>
                        patchCms({
                          customBlocks: value.customBlocks.map((b) =>
                            b.id === blk.id ? { ...b, badgeVi: e.target.value } : b
                          ),
                        })
                      }
                      placeholder="Nhãn nhỏ trên tiêu đề (VI)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                    <input
                      type="text"
                      value={blk.titleVi}
                      onChange={(e) =>
                        patchCms({
                          customBlocks: value.customBlocks.map((b) =>
                            b.id === blk.id ? { ...b, titleVi: e.target.value } : b
                          ),
                        })
                      }
                      placeholder="Tiêu đề chính (VI)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold"
                    />
                  </div>

                  <textarea
                    rows={2}
                    value={blk.bodyVi}
                    onChange={(e) =>
                      patchCms({
                        customBlocks: value.customBlocks.map((b) =>
                          b.id === blk.id ? { ...b, bodyVi: e.target.value } : b
                        ),
                      })
                    }
                    placeholder="Nội dung chi tiết (VI)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  />

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      value={blk.ctaLabelVi}
                      onChange={(e) =>
                        patchCms({
                          customBlocks: value.customBlocks.map((b) =>
                            b.id === blk.id ? { ...b, ctaLabelVi: e.target.value } : b
                          ),
                        })
                      }
                      placeholder="Chữ nút bấm CTA (VI)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                    <input
                      type="text"
                      value={blk.ctaHref}
                      onChange={(e) =>
                        patchCms({
                          customBlocks: value.customBlocks.map((b) =>
                            b.id === blk.id ? { ...b, ctaHref: e.target.value } : b
                          ),
                        })
                      }
                      placeholder="#bieu-mau hoặc https://..."
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
                    />
                    <input
                      type="text"
                      value={blk.titleEn}
                      onChange={(e) =>
                        patchCms({
                          customBlocks: value.customBlocks.map((b) =>
                            b.id === blk.id ? { ...b, titleEn: e.target.value } : b
                          ),
                        })
                      }
                      placeholder="Heading (EN)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: FOOTER EDITOR */}
      {tab === 'footer' && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500">Tagline Chân trang (VI)</label>
              <input
                type="text"
                value={value.footer.taglineVi}
                onChange={(e) =>
                  patchCms({ footer: { ...value.footer, taglineVi: e.target.value } })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500">Footer Tagline (EN)</label>
              <input
                type="text"
                value={value.footer.taglineEn}
                onChange={(e) =>
                  patchCms({ footer: { ...value.footer, taglineEn: e.target.value } })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500">Dòng bản quyền (VI)</label>
              <input
                type="text"
                value={value.footer.copyrightNoteVi}
                onChange={(e) =>
                  patchCms({ footer: { ...value.footer, copyrightNoteVi: e.target.value } })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500">Copyright Note (EN)</label>
              <input
                type="text"
                value={value.footer.copyrightNoteEn}
                onChange={(e) =>
                  patchCms({ footer: { ...value.footer, copyrightNoteEn: e.target.value } })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
          </div>

          <div className="space-y-2.5 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <p className="font-bold text-[#0B192C]">
                {isEn ? 'Footer Navigation Links' : 'Liên kết Chân trang'}
              </p>
              <button
                type="button"
                onClick={addFooterLink}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0B192C] px-3 py-1.5 font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? 'Add Link' : 'Thêm liên kết'}</span>
              </button>
            </div>

            {value.footer.links.map((lk) => (
              <div
                key={lk.id}
                className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-2.5 sm:grid-cols-12 items-center"
              >
                <input
                  type="text"
                  value={lk.labelVi}
                  onChange={(e) =>
                    patchCms({
                      footer: {
                        ...value.footer,
                        links: value.footer.links.map((x) =>
                          x.id === lk.id ? { ...x, labelVi: e.target.value } : x
                        ),
                      },
                    })
                  }
                  placeholder="Nhãn VI"
                  className="sm:col-span-4 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <input
                  type="text"
                  value={lk.labelEn}
                  onChange={(e) =>
                    patchCms({
                      footer: {
                        ...value.footer,
                        links: value.footer.links.map((x) =>
                          x.id === lk.id ? { ...x, labelEn: e.target.value } : x
                        ),
                      },
                    })
                  }
                  placeholder="Label EN"
                  className="sm:col-span-3 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <input
                  type="text"
                  value={lk.href}
                  onChange={(e) =>
                    patchCms({
                      footer: {
                        ...value.footer,
                        links: value.footer.links.map((x) =>
                          x.id === lk.id ? { ...x, href: e.target.value } : x
                        ),
                      },
                    })
                  }
                  placeholder="#bieu-mau hoặc https://..."
                  className="sm:col-span-4 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
                />
                <button
                  type="button"
                  onClick={() =>
                    patchCms({
                      footer: {
                        ...value.footer,
                        links: value.footer.links.filter((x) => x.id !== lk.id),
                      },
                    })
                  }
                  className="sm:col-span-1 flex h-8 w-8 items-center justify-center rounded border border-red-200 bg-white text-red-600 hover:bg-red-50"
                  aria-label="Delete footer link"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
