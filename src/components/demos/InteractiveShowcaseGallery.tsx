import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  HeartHandshake,
  Layers,
  Link2,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useAppContext } from '../../context/AppContext';
import {
  DEMO_PACK_CATALOG_30,
  DEMO_PACK_CATEGORY_TABS,
  type DemoPackCatalogSummary,
} from '../../data/demoPacksCatalog';
import {
  ALL_DEMO_TEMPLATE_IDS,
  DEMO_TEMPLATE_REGISTRY,
  SHOWCASE_CATEGORY_TABS,
  SHOWCASE_SLIDE_THEMES,
} from '../../data/demoTemplates';
import type { DemoPackCategoryGroup } from '../../types/demoEngine';
import type {
  DemoDraftState,
  DemoTemplateDefinition,
  DemoTemplateId,
  ShowcaseCategoryGroup,
} from '../../types/demoSandbox';
import type { Language } from '../../types/ideaForm';

interface InteractiveShowcaseGalleryProps {
  onOpenTemplate: (templateId: DemoTemplateId) => void;
  onOpenDemoPack?: (slug: string) => void;
  onSelectTemplateForBrief: (template: DemoTemplateDefinition) => void;
  onCopyTemplateLink: (templateId: DemoTemplateId) => void;
}

const SLIDE_SIZE = 3;
const PACK_SLIDE_SIZE = 6;

function normalizeViSearch(raw: string): string {
  return raw
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

interface MiniWebsiteViewportProps {
  template: DemoTemplateDefinition;
  draft: DemoDraftState;
  lang: Language;
  onOpen: () => void;
}

/**
 * Stylized live miniature browser mockup rendering each industry's authentic layout,
 * color grammar, and bilingual real data — zero iframe lag, crisp at every DPI.
 */
function MiniWebsiteViewport({ template, draft, lang, onOpen }: MiniWebsiteViewportProps) {
  const isEn = lang === 'en';
  const isDark = template.defaultTheme === 'dark';
  const isBrand = template.defaultTheme === 'brand';
  const accent = template.defaultAccent;
  const [sw0, sw1, sw2] = template.swatches;

  const surfaceBg = isDark ? '#0B1220' : isBrand ? sw0 : '#FFFFFF';
  const textPrimary = isDark || isBrand ? '#F8FAFC' : '#0B192C';
  const textMuted = isDark || isBrand ? 'rgba(226,232,240,0.72)' : '#64748B';
  const subSurfaceBg = isDark
    ? 'rgba(30,41,59,0.75)'
    : isBrand
      ? 'rgba(255,255,255,0.08)'
      : sw2 || '#F8FAFC';
  const hairline = isDark || isBrand ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)';

  const primaryService = draft.services[0];
  const secondaryService = draft.services[1] || draft.services[0];

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      aria-label={
        isEn
          ? `Open live preview of ${template.name.en}`
          : `Mở xem trực tiếp mẫu ${template.name.vi}`
      }
      className="group/preview relative overflow-hidden rounded-xl border border-slate-200 transition-transform duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B192C]"
      style={{ backgroundColor: surfaceBg }}
    >
      {/* Minimal Architectural Browser Bar */}
      <div
        className="flex items-center justify-between gap-2 px-3 py-2 text-[10px]"
        style={{
          borderBottom: `1px solid ${hairline}`,
          color: textMuted,
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="font-mono text-[10px] font-semibold tabular-nums shrink-0"
            style={{ color: isDark || isBrand ? sw1 : accent }}
          >
            {template.editorialIndex}
          </span>
          <span aria-hidden="true">/</span>
          <span className="truncate font-mono tracking-tight">{template.previewDomain}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
          {template.swatches.map((hex) => (
            <span
              key={hex}
              className="h-2.5 w-2.5 rounded-full border border-black/15"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      </div>

      {/* Live Industry-Specific Miniature Canvas */}
      <div className="relative h-[196px] p-3.5 flex flex-col justify-between overflow-hidden select-none">
        {/* Miniature Top Navigation */}
        <div className="flex items-center justify-between gap-2">
          <span
            className="truncate font-display text-[11px] font-bold tracking-tight"
            style={{ color: textPrimary }}
          >
            {draft.brandName}
          </span>
          <div className="flex items-center gap-2 text-[9px] shrink-0" style={{ color: textMuted }}>
            <span>{isEn ? 'Explore' : 'Khám phá'}</span>
            <span>{isEn ? 'Pricing' : 'Bảng giá'}</span>
            <span
              className="rounded px-1.5 py-0.5 font-semibold text-white"
              style={{ backgroundColor: accent }}
            >
              {isEn ? 'Start' : 'Liên hệ'}
            </span>
          </div>
        </div>

        {/* Industry-Tailored Visual Body */}
        {template.previewLayout === 'ecommerce' ? (
          <div className="mt-2 space-y-2">
            <div className="flex items-end justify-between gap-2">
              <p
                className="line-clamp-2 font-display text-[12px] font-bold leading-snug"
                style={{ color: textPrimary }}
              >
                {draft.heroTitle}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[primaryService, secondaryService].map((item, idx) => (
                <div
                  key={`${item?.id || idx}-${idx}`}
                  className="rounded-lg p-2"
                  style={{ backgroundColor: subSurfaceBg, border: `1px solid ${hairline}` }}
                >
                  <div
                    className="h-7 rounded-md mb-1.5 flex items-center justify-between px-2 text-[8px] font-semibold"
                    style={{
                      background:
                        idx === 0
                          ? `linear-gradient(135deg, ${sw0}, ${accent})`
                          : `linear-gradient(135deg, ${accent}, ${sw0})`,
                      color: '#FFFFFF',
                    }}
                  >
                    <span className="truncate">{item?.category}</span>
                  </div>
                  <p
                    className="truncate text-[9.5px] font-semibold"
                    style={{ color: textPrimary }}
                  >
                    {item?.name}
                  </p>
                  <p
                    className="mt-0.5 font-mono text-[9.5px] font-bold tabular-nums"
                    style={{ color: accent }}
                  >
                    {item?.priceLabel}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : template.previewLayout === 'realestate' ? (
          <div className="mt-2 space-y-2">
            <p
              className="line-clamp-2 font-display text-[12px] font-bold leading-snug"
              style={{ color: textPrimary }}
            >
              {draft.heroTitle}
            </p>
            <div
              className="rounded-lg p-2.5 flex items-center justify-between gap-2"
              style={{ backgroundColor: subSurfaceBg, border: `1px solid ${hairline}` }}
            >
              <div className="min-w-0">
                <p className="truncate text-[10px] font-semibold" style={{ color: textPrimary }}>
                  {primaryService?.name}
                </p>
                <p className="truncate text-[8.5px]" style={{ color: textMuted }}>
                  {primaryService?.highlight}
                </p>
              </div>
              <span
                className="shrink-0 font-mono text-[10px] font-bold tabular-nums"
                style={{ color: isBrand ? '#FBBF24' : accent }}
              >
                {primaryService?.priceLabel}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {draft.metrics.slice(0, 3).map((m) => (
                <div
                  key={m.id}
                  className="rounded-md px-2 py-1"
                  style={{ backgroundColor: subSurfaceBg, border: `1px solid ${hairline}` }}
                >
                  <p
                    className="font-mono text-[10px] font-bold tabular-nums"
                    style={{ color: textPrimary }}
                  >
                    {m.value}
                  </p>
                  <p className="truncate text-[8px]" style={{ color: textMuted }}>
                    {m.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : template.previewLayout === 'hospitality' ? (
          <div className="mt-2 space-y-2">
            <p
              className="line-clamp-2 font-display text-[12px] font-bold leading-snug"
              style={{ color: textPrimary }}
            >
              {draft.heroTitle}
            </p>
            {/* Miniature Availability / Booking Strip */}
            <div
              className="grid grid-cols-3 gap-1 rounded-lg p-1.5 text-[8.5px]"
              style={{ backgroundColor: subSurfaceBg, border: `1px solid ${hairline}` }}
            >
              <div className="px-1.5 py-0.5">
                <span className="block opacity-70" style={{ color: textMuted }}>
                  {isEn ? 'Check-in' : 'Nhận phòng'}
                </span>
                <span className="font-mono font-semibold" style={{ color: textPrimary }}>
                  15/06
                </span>
              </div>
              <div className="px-1.5 py-0.5" style={{ borderLeft: `1px solid ${hairline}` }}>
                <span className="block opacity-70" style={{ color: textMuted }}>
                  {isEn ? 'Guests' : 'Khách'}
                </span>
                <span className="font-mono font-semibold" style={{ color: textPrimary }}>
                  {isEn ? '2 Adults' : '2 Người lớn'}
                </span>
              </div>
              <div
                className="flex items-center justify-center rounded font-semibold text-white text-[8.5px]"
                style={{ backgroundColor: accent }}
              >
                {isEn ? 'Search' : 'Xem giá'}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 text-[9px] pt-0.5">
              <span className="truncate font-medium" style={{ color: textPrimary }}>
                {primaryService?.name}
              </span>
              <span
                className="shrink-0 font-mono font-bold tabular-nums"
                style={{ color: isBrand ? '#5EEAD4' : accent }}
              >
                {primaryService?.priceLabel}
              </span>
            </div>
          </div>
        ) : template.previewLayout === 'saas' ? (
          <div className="mt-2 space-y-2.5">
            <p
              className="line-clamp-2 font-display text-[12px] font-bold leading-snug"
              style={{ color: textPrimary }}
            >
              {draft.heroTitle}
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {draft.metrics.slice(0, 3).map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg px-2 py-1.5"
                  style={{ backgroundColor: subSurfaceBg, border: `1px solid ${hairline}` }}
                >
                  <p
                    className="font-mono text-[10.5px] font-bold tabular-nums"
                    style={{ color: accent }}
                  >
                    {m.value}
                  </p>
                  <p className="truncate text-[8px]" style={{ color: textMuted }}>
                    {m.label}
                  </p>
                </div>
              ))}
            </div>
            <div
              className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-[9px]"
              style={{ backgroundColor: subSurfaceBg, border: `1px solid ${hairline}` }}
            >
              <span className="truncate font-mono" style={{ color: textPrimary }}>
                {primaryService?.name}
              </span>
              <span className="font-mono font-bold tabular-nums" style={{ color: accent }}>
                {primaryService?.priceLabel}
              </span>
            </div>
          </div>
        ) : template.previewLayout === 'booking' ? (
          <div className="mt-2 space-y-2">
            <p
              className="line-clamp-2 font-display text-[12px] font-bold leading-snug"
              style={{ color: textPrimary }}
            >
              {draft.heroTitle}
            </p>
            <div className="space-y-1.5">
              {[primaryService, secondaryService].map((srv, idx) => (
                <div
                  key={`${srv?.id || idx}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5"
                  style={{ backgroundColor: subSurfaceBg, border: `1px solid ${hairline}` }}
                >
                  <div className="min-w-0">
                    <p className="truncate text-[9.5px] font-semibold" style={{ color: textPrimary }}>
                      {srv?.name}
                    </p>
                    <p className="truncate text-[8px]" style={{ color: textMuted }}>
                      {srv?.highlight}
                    </p>
                  </div>
                  <span
                    className="shrink-0 font-mono text-[9.5px] font-bold tabular-nums"
                    style={{ color: accent }}
                  >
                    {srv?.priceLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Editorial / Flagship Corporate Layout */
          <div className="mt-2 space-y-2.5">
            <div className="space-y-1">
              <p
                className="line-clamp-2 font-display text-[12.5px] font-bold leading-snug"
                style={{ color: textPrimary }}
              >
                {draft.heroTitle}
              </p>
              <p className="truncate text-[9px]" style={{ color: textMuted }}>
                {draft.tagline}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {draft.metrics.slice(0, 3).map((m) => (
                <div
                  key={m.id}
                  className="rounded-md px-2 py-1.5"
                  style={{ backgroundColor: subSurfaceBg, border: `1px solid ${hairline}` }}
                >
                  <p
                    className="font-mono text-[10.5px] font-bold tabular-nums"
                    style={{ color: isBrand ? '#F8FAFC' : accent }}
                  >
                    {m.value}
                  </p>
                  <p className="truncate text-[8px]" style={{ color: textMuted }}>
                    {m.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quiet Hover Quick-Inspect Overlay */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0B192C]/0 opacity-0 transition-all duration-200 group-hover/preview:bg-[#0B192C]/45 group-hover/preview:opacity-100">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] shadow-md">
            <Eye className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
            <span>{isEn ? 'Launch Live Sandbox' : 'Mở trải nghiệm trực tiếp'}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

export function InteractiveShowcaseGallery({
  onOpenTemplate,
  onOpenDemoPack,
  onSelectTemplateForBrief,
  onCopyTemplateLink,
}: InteractiveShowcaseGalleryProps) {
  const { lang, t } = useAppContext();
  const isEn = lang === 'en';

  const [galleryMode, setGalleryMode] = useState<'packs30' | 'sandbox15'>('packs30');

  // State for 30 Industry Demo Packs (/mau/:slug)
  const [packCategory, setPackCategory] = useState<'all' | DemoPackCategoryGroup>('all');
  const [packSearch, setPackSearch] = useState('');
  const [packSlide, setPackSlide] = useState(1);
  const [packShowAll, setPackShowAll] = useState(false);
  const [copiedPackSlug, setCopiedPackSlug] = useState<string | null>(null);

  // State for 15 Classic Sandbox Templates (/demo/:id)
  const [activeCategory, setActiveCategory] = useState<ShowcaseCategoryGroup>('all');
  const [currentSlide, setCurrentSlide] = useState<number>(1);
  const [expandLevel, setExpandLevel] = useState<'slide' | 'more' | 'all'>('slide');
  const [copiedId, setCopiedId] = useState<DemoTemplateId | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const swipeStartYRef = useRef<number | null>(null);

  const filteredPacks = useMemo(() => {
    const q = normalizeViSearch(packSearch);
    return DEMO_PACK_CATALOG_30.filter((pack) => {
      if (packCategory !== 'all' && pack.group !== packCategory) return false;
      if (!q) return true;
      const hay = normalizeViSearch(
        `${pack.industry.vi} ${pack.industry.en} ${pack.brandName} ${pack.tagline.vi} ${pack.slug.replace(/-/g, ' ')}`
      );
      return hay.includes(q);
    });
  }, [packCategory, packSearch]);

  const totalPackSlides = Math.max(1, Math.ceil(filteredPacks.length / PACK_SLIDE_SIZE));
  const safePackSlide = Math.min(packSlide, totalPackSlides);
  const visiblePacks = useMemo(() => {
    if (packShowAll) return filteredPacks;
    const start = (safePackSlide - 1) * PACK_SLIDE_SIZE;
    return filteredPacks.slice(start, start + PACK_SLIDE_SIZE);
  }, [filteredPacks, packShowAll, safePackSlide]);

  const handleOpenPack = (pack: DemoPackCatalogSummary) => {
    if (onOpenDemoPack) {
      onOpenDemoPack(pack.slug);
    } else if (typeof window !== 'undefined') {
      window.location.href = `/mau/${encodeURIComponent(pack.slug)}`;
    }
  };

  const handleCopyPackLink = (slug: string) => {
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://ytuongkh.duyvo.win';
    const url = `${origin}/mau/${encodeURIComponent(slug)}`;
    try {
      void navigator.clipboard?.writeText(url);
    } catch {
      // ignore clipboard restriction
    }
    setCopiedPackSlug(slug);
    window.setTimeout(() => {
      setCopiedPackSlug((prev) => (prev === slug ? null : prev));
    }, 2000);
  };

  const allTemplates = useMemo(
    () => ALL_DEMO_TEMPLATE_IDS.map((id) => DEMO_TEMPLATE_REGISTRY[id]),
    []
  );

  // Pre-build bilingual miniature drafts cleanly (memoized per language)
  const templateDrafts = useMemo(() => {
    const map = new Map<DemoTemplateId, DemoDraftState>();
    for (const tpl of allTemplates) {
      map.set(tpl.id, tpl.buildInitialDraft(lang));
    }
    return map;
  }, [allTemplates, lang]);

  const filteredTemplates = useMemo(() => {
    if (activeCategory === 'all') return allTemplates;
    return allTemplates.filter((tpl) => tpl.showcaseGroup === activeCategory);
  }, [allTemplates, activeCategory]);

  const totalSlides = Math.max(1, Math.ceil(filteredTemplates.length / SLIDE_SIZE));
  const safeSlide = Math.min(currentSlide, totalSlides);

  const visibleTemplates = useMemo(() => {
    if (expandLevel === 'all') return filteredTemplates;
    if (expandLevel === 'more') {
      // Show 2 rows (6 cards) starting smoothly from current slide or top of list
      const startIdx = (safeSlide - 1) * SLIDE_SIZE;
      const sliced = filteredTemplates.slice(startIdx, startIdx + SLIDE_SIZE * 2);
      if (sliced.length >= Math.min(SLIDE_SIZE * 2, filteredTemplates.length)) {
        return sliced;
      }
      return filteredTemplates.slice(0, Math.min(SLIDE_SIZE * 2, filteredTemplates.length));
    }
    const startIdx = (safeSlide - 1) * SLIDE_SIZE;
    return filteredTemplates.slice(startIdx, startIdx + SLIDE_SIZE);
  }, [filteredTemplates, safeSlide, expandLevel]);

  const handleChangeCategory = (group: ShowcaseCategoryGroup) => {
    setActiveCategory(group);
    setCurrentSlide(1);
    setExpandLevel('slide');
  };

  const handleGoToSlide = (page: number) => {
    const clamped = Math.max(1, Math.min(totalSlides, page));
    setCurrentSlide(clamped);
    if (expandLevel === 'all') {
      setExpandLevel('slide');
    }
  };

  const handleCopy = (id: DemoTemplateId) => {
    onCopyTemplateLink(id);
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 2000);
  };

  const slideThemeLabel =
    activeCategory === 'all' && safeSlide >= 1 && safeSlide <= 5
      ? SHOWCASE_SLIDE_THEMES[safeSlide as 1 | 2 | 3 | 4 | 5][lang]
      : SHOWCASE_CATEGORY_TABS.find((tab) => tab.id === activeCategory)?.label[lang] || '';

  const slideNumbers = Array.from({ length: totalSlides }, (_, idx) => idx + 1);
  const packSlideNumbers = Array.from({ length: totalPackSlides }, (_, idx) => idx + 1);

  return (
    <section
      id="mau-demo"
      aria-label={t.demo.galleryTitle}
      onKeyDown={(e) => {
        if (galleryMode === 'packs30') {
          if (e.key === 'ArrowLeft' && totalPackSlides > 1 && !packShowAll) {
            setPackSlide(safePackSlide === 1 ? totalPackSlides : safePackSlide - 1);
          } else if (e.key === 'ArrowRight' && totalPackSlides > 1 && !packShowAll) {
            setPackSlide(safePackSlide === totalPackSlides ? 1 : safePackSlide + 1);
          }
          return;
        }
        if (e.key === 'ArrowLeft' && totalSlides > 1) {
          handleGoToSlide(safeSlide === 1 ? totalSlides : safeSlide - 1);
        } else if (e.key === 'ArrowRight' && totalSlides > 1) {
          handleGoToSlide(safeSlide === totalSlides ? 1 : safeSlide + 1);
        }
      }}
      className="mx-auto mt-14 sm:mt-20 max-w-6xl px-3.5 sm:px-6 lg:px-8 scroll-mt-16 sm:scroll-mt-20"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-[#C8102E]">
            {isEn
              ? 'Interactive Gallery · 30 Industry Demos (×10 Themes) + 15 Sandbox Templates'
              : 'Thư viện giao diện · 30 Mẫu Theo Ngành (×10 Phong cách) + 15 Mẫu Sandbox'}
          </p>
          <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl text-balance">
            {t.demo.galleryTitle}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{t.demo.gallerySubtitle}</p>
        </div>

        {/* Mode Switcher: 30 Industry Packs vs 15 Classic Sandbox */}
        <div
          role="tablist"
          aria-label={isEn ? 'Choose gallery collection' : 'Chọn bộ sưu tập mẫu'}
          className="inline-flex rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 shrink-0 self-start lg:self-end"
        >
          <button
            type="button"
            role="tab"
            aria-selected={galleryMode === 'packs30'}
            onClick={() => setGalleryMode('packs30')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
              galleryMode === 'packs30'
                ? 'bg-[#0B192C] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? '30 Industry Demos' : '30 Mẫu Theo Ngành'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={galleryMode === 'sandbox15'}
            onClick={() => setGalleryMode('sandbox15')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
              galleryMode === 'sandbox15'
                ? 'bg-[#0B192C] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? '15 Sandbox Miniatures' : '15 Mẫu Sandbox'}</span>
          </button>
        </div>
      </div>

      {galleryMode === 'packs30' ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          {/* 30 Industry Packs Toolbar: 6 Category Tabs + Instant Search */}
          <div className="flex flex-col gap-3 border-b border-slate-200 bg-[#F8FAFC] px-3.5 py-3 sm:px-6">
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div
                role="tablist"
                aria-label={isEn ? 'Filter 30 industry demos' : 'Lọc 30 mẫu theo nhóm ngành'}
                className="no-scrollbar flex flex-nowrap snap-x snap-mandatory items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible"
              >
                {DEMO_PACK_CATEGORY_TABS.map((tab) => {
                  const active = packCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setPackCategory(tab.id);
                        setPackSlide(1);
                      }}
                      className={`min-h-[38px] sm:min-h-[34px] snap-start rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#0B192C] text-white'
                          : 'border border-slate-200/70 bg-white/80 sm:border-transparent sm:bg-transparent text-slate-600 hover:bg-white hover:text-[#0B192C]'
                      }`}
                    >
                      {tab.label[lang]}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-64 shrink-0">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={packSearch}
                  onChange={(e) => {
                    setPackSearch(e.target.value);
                    setPackSlide(1);
                  }}
                  placeholder={
                    isEn
                      ? 'Search 30 industries (dental, cafe...)'
                      : 'Tìm trong 30 ngành (nha khoa, BĐS, bánh...)'
                  }
                  aria-label={isEn ? 'Search industry demos' : 'Tìm mẫu theo ngành'}
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 30 Industry Packs Grid */}
          <div className="p-3.5 sm:p-6">
            {visiblePacks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center">
                <p className="text-sm font-semibold text-[#0B192C]">
                  {isEn ? 'No matching industry found.' : 'Chưa tìm thấy ngành khớp từ khóa này.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPackSearch('');
                    setPackCategory('all');
                    setPackSlide(1);
                  }}
                  className="mt-3 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162C4A]"
                >
                  {isEn ? 'Show all 30 industries' : 'Xem lại toàn bộ 30 ngành'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visiblePacks.map((pack, idx) => {
                  const globalIdx =
                    (packShowAll ? idx : (safePackSlide - 1) * PACK_SLIDE_SIZE + idx) + 1;
                  const isCopied = copiedPackSlug === pack.slug;
                  return (
                    <article
                      key={pack.slug}
                      className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0B192C]"
                    >
                      <div>
                        <a
                          href={`/mau/${encodeURIComponent(pack.slug)}`}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                            e.preventDefault();
                            handleOpenPack(pack);
                          }}
                          className="relative block aspect-[16/10] overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                        >
                          <img
                            src={pack.previewImage}
                            alt={`${pack.industry[lang]} — ${pack.brandName}`}
                            loading="lazy"
                            decoding="async"
                            width={640}
                            height={400}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent px-3 pb-2.5 pt-7 text-white">
                            <p className="truncate text-[11px] font-medium text-white/85">
                              /mau/{pack.slug}
                            </p>
                            <p className="truncate font-display text-sm font-bold leading-snug">
                              {pack.brandName}
                            </p>
                          </div>
                        </a>

                        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0 border border-black/10"
                            style={{ backgroundColor: pack.accentHex }}
                            aria-hidden="true"
                          />
                          <span className="font-mono font-semibold text-[#C8102E] tabular-nums">
                            {String(globalIdx).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate font-medium text-slate-700">
                            {pack.industry[lang]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0">
                            {isEn ? `${pack.blockCount} blocks` : `${pack.blockCount} khối`}
                          </span>
                        </div>

                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {pack.tagline[lang]}
                        </p>
                      </div>

                      <div className="mt-3.5 flex items-center gap-2 border-t border-slate-100 pt-3">
                        <a
                          href={`/mau/${encodeURIComponent(pack.slug)}`}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                            e.preventDefault();
                            handleOpenPack(pack);
                          }}
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#162C4A] transition-colors whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {isEn ? 'Open Interactive Demo' : 'Mở Demo tương tác'}
                          </span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyPackLink(pack.slug)}
                          title={isEn ? 'Copy demo link' : 'Sao chép link gửi Zalo'}
                          aria-label={isEn ? 'Copy demo link' : 'Sao chép link mẫu'}
                          className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
                        >
                          {isCopied ? (
                            <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Link2 className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* 30 Industry Packs Footer Pagination & View All */}
          <div className="flex flex-col gap-3 border-t border-slate-200 bg-[#F8FAFC] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <HeartHandshake className="h-4 w-4 text-[#C8102E] shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                {isEn
                  ? `Showing ${visiblePacks.length} of ${filteredPacks.length} industry demos (each supports 10 live themes & inline editing)`
                  : `Đang hiển thị ${visiblePacks.length} / ${filteredPacks.length} mẫu theo ngành (mỗi mẫu đổi được 10 phong cách & sửa chữ trực tiếp)`}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
              {!packShowAll && totalPackSlides > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setPackSlide(safePackSlide === 1 ? totalPackSlides : safePackSlide - 1)
                    }
                    aria-label={isEn ? 'Previous page' : 'Trang trước'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-[#0B192C]"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  {packSlideNumbers.map((num) => (
                    <button
                      key={num}
                      type="button"
                      aria-current={num === safePackSlide ? 'page' : undefined}
                      onClick={() => setPackSlide(num)}
                      className={`inline-flex h-9 min-w-[34px] items-center justify-center rounded-lg px-2 font-mono text-xs font-bold tabular-nums transition-colors ${
                        num === safePackSlide
                          ? 'bg-[#C8102E] text-white'
                          : 'border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C]'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setPackSlide(safePackSlide === totalPackSlides ? 1 : safePackSlide + 1)
                    }
                    aria-label={isEn ? 'Next page' : 'Trang tiếp'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-[#0B192C]"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {filteredPacks.length > PACK_SLIDE_SIZE && (
                <button
                  type="button"
                  onClick={() => setPackShowAll((prev) => !prev)}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    packShowAll
                      ? 'border border-slate-300 bg-white text-slate-700 hover:border-[#0B192C]'
                      : 'bg-[#0B192C] text-white hover:bg-[#162C4A]'
                  }`}
                >
                  {packShowAll ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? 'Collapse to Pages' : 'Thu gọn theo trang'}</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {isEn
                          ? `View All ${filteredPacks.length} Industries`
                          : `Mở toàn bộ ${filteredPacks.length} ngành`}
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
      /* Main Framed Showcase Container (15 Classic Sandbox Templates) */
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {/* Top Toolbar: Swipeable Category Filter on Mobile + Slide Quick Nav */}
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-[#F8FAFC] px-3.5 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6">
          <div
            role="tablist"
            aria-label={isEn ? 'Filter templates by industry' : 'Lọc mẫu theo nhóm ngành'}
            className="no-scrollbar flex flex-nowrap snap-x snap-mandatory items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible"
          >
            {SHOWCASE_CATEGORY_TABS.map((tab) => {
              const active = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleChangeCategory(tab.id)}
                  className={`min-h-[40px] sm:min-h-[34px] snap-start rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0B192C] text-white'
                      : 'border border-slate-200/70 bg-white/80 sm:border-transparent sm:bg-transparent text-slate-600 hover:bg-white hover:text-[#0B192C]'
                  }`}
                >
                  {tab.label[lang]}
                </button>
              );
            })}
          </div>

          {/* Top Compact Slide 1–5 Indicator & Prev/Next */}
          {totalSlides > 1 && expandLevel !== 'all' && (
            <div className="flex items-center justify-between sm:justify-end gap-1 shrink-0">
              <button
                type="button"
                onClick={() => handleGoToSlide(safeSlide === 1 ? totalSlides : safeSlide - 1)}
                aria-label={isEn ? 'Previous slide' : 'Slide trước'}
                className="inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 active:bg-slate-100 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="flex items-center gap-1">
                {slideNumbers.map((num) => {
                  const isCurrent = num === safeSlide;
                  return (
                    <button
                      key={num}
                      type="button"
                      aria-current={isCurrent ? 'page' : undefined}
                      onClick={() => handleGoToSlide(num)}
                      className={`inline-flex h-10 min-w-[38px] sm:h-8 sm:min-w-[32px] items-center justify-center rounded-lg px-2 font-mono text-xs font-bold tabular-nums transition-colors ${
                        isCurrent
                          ? 'bg-[#C8102E] text-white'
                          : 'border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => handleGoToSlide(safeSlide === totalSlides ? 1 : safeSlide + 1)}
                aria-label={isEn ? 'Next slide' : 'Slide tiếp theo'}
                className="inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 active:bg-slate-100 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Live Animated Cards Grid (Touch-Swipeable on Smartphones) */}
        <div
          onTouchStart={(e) => {
            if (totalSlides <= 1 || expandLevel === 'all') return;
            swipeStartXRef.current = e.touches[0]?.clientX ?? null;
            swipeStartYRef.current = e.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(e) => {
            if (totalSlides <= 1 || expandLevel === 'all') return;
            const sx = swipeStartXRef.current;
            const sy = swipeStartYRef.current;
            const ex = e.changedTouches[0]?.clientX ?? null;
            const ey = e.changedTouches[0]?.clientY ?? null;
            swipeStartXRef.current = null;
            swipeStartYRef.current = null;
            if (sx === null || sy === null || ex === null || ey === null) return;
            const dx = sx - ex;
            const dy = Math.abs(sy - ey);
            if (Math.abs(dx) > 54 && Math.abs(dx) > dy * 1.3) {
              if (dx > 0) handleGoToSlide(safeSlide === totalSlides ? 1 : safeSlide + 1);
              else handleGoToSlide(safeSlide === 1 ? totalSlides : safeSlide - 1);
            }
          }}
          className="p-3.5 sm:p-6 touch-pan-y"
        >
          <AnimatePresence mode="wait">
            <m.div
              key={`${activeCategory}-${safeSlide}-${expandLevel}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
            >
              {visibleTemplates.map((template) => {
                const draft = templateDrafts.get(template.id)!;
                const isCopied = copiedId === template.id;
                const themeLabel =
                  template.defaultTheme === 'dark'
                    ? isEn
                      ? 'Dark'
                      : 'Tối sắc nét'
                    : template.defaultTheme === 'brand'
                      ? isEn
                        ? 'Signature'
                        : 'Thương hiệu'
                      : isEn
                        ? 'Light'
                        : 'Sáng tinh gọn';

                return (
                  <article
                    key={template.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0B192C]"
                  >
                    <div>
                      {/* Stylized Live Mini-Browser Preview */}
                      <MiniWebsiteViewport
                        template={template}
                        draft={draft}
                        lang={lang}
                        onOpen={() => onOpenTemplate(template.id)}
                      />

                      {/* Clean Unboxed Metadata (Zero Pill Clutter) */}
                      <div className="mt-3.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="font-mono font-semibold text-[#C8102E] tabular-nums">
                          {template.editorialIndex}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate font-medium text-slate-700">
                          {template.category[lang]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0">{themeLabel}</span>
                      </div>

                      <h3 className="mt-1 font-display text-base font-bold tracking-tight text-[#0B192C]">
                        {template.name[lang]}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {template.shortDesc[lang]}
                      </p>
                    </div>

                    {/* Working Actions: Live Experience + Choose & Customize + Share Link */}
                    <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => onOpenTemplate(template.id)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#162C4A] active:scale-[0.99] transition-all whitespace-nowrap"
                      >
                        <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{isEn ? 'Experience Live Demo' : 'Trải nghiệm trực tiếp'}</span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectTemplateForBrief(template)}
                          className="inline-flex min-h-[44px] sm:min-h-[38px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#C8102E] hover:text-[#C8102E] transition-colors whitespace-nowrap"
                        >
                          <Wand2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {isEn ? 'Select & Customize' : 'Chọn & biến tấu mẫu này'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopy(template.id)}
                          title={isEn ? 'Copy shareable demo link' : 'Sao chép link gửi Zalo'}
                          aria-label={isEn ? 'Copy shareable demo link' : 'Sao chép link mẫu'}
                          className="inline-flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 active:bg-slate-100 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
                        >
                          {isCopied ? (
                            <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Link2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </m.div>
          </AnimatePresence>
        </div>

        {/* Bottom Interactive Footer: Slide 1, 2, 3, 4, 5 + Expand Downward Inside Frame */}
        <div className="flex flex-col gap-3 border-t border-slate-200 bg-[#F8FAFC] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <HeartHandshake className="h-4 w-4 text-[#C8102E] shrink-0" aria-hidden="true" />
            <span className="tabular-nums">
              {isEn
                ? `Showing ${visibleTemplates.length} of ${filteredTemplates.length} live templates`
                : `Đang hiển thị ${visibleTemplates.length} / ${filteredTemplates.length} mẫu tương tác`}
              {slideThemeLabel ? ` · ${slideThemeLabel}` : ''}
            </span>
          </div>

          {/* Center Numbered Slide Pagination 1, 2, 3, 4, 5 */}
          {totalSlides > 1 && expandLevel !== 'all' && (
            <nav
              aria-label={isEn ? 'Template slides pagination' : 'Chuyển trang slide 1 đến 5'}
              className="flex items-center justify-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => handleGoToSlide(safeSlide === 1 ? totalSlides : safeSlide - 1)}
                aria-label={isEn ? 'Previous slide' : 'Slide trước'}
                className="inline-flex min-h-[40px] sm:min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors whitespace-nowrap"
              >
                <ChevronLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{isEn ? 'Prev' : 'Trước'}</span>
              </button>

              {slideNumbers.map((num) => {
                const isCurrent = num === safeSlide;
                return (
                  <button
                    key={num}
                    type="button"
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={() => handleGoToSlide(num)}
                    className={`inline-flex h-10 min-w-[38px] sm:h-8 sm:min-w-[34px] items-center justify-center rounded-lg px-2.5 font-mono text-xs font-bold tabular-nums transition-colors ${
                      isCurrent
                        ? 'bg-[#0B192C] text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handleGoToSlide(safeSlide === totalSlides ? 1 : safeSlide + 1)}
                aria-label={isEn ? 'Next slide' : 'Slide tiếp theo'}
                className="inline-flex min-h-[40px] sm:min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors whitespace-nowrap"
              >
                <span className="hidden sm:inline">{isEn ? 'Next' : 'Tiếp'}</span>
                <ChevronRight className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              </button>
            </nav>
          )}

          {/* Right Downward Expand / Collapse Controls */}
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
            {filteredTemplates.length > SLIDE_SIZE && expandLevel === 'slide' && (
              <button
                type="button"
                onClick={() =>
                  setExpandLevel(filteredTemplates.length <= SLIDE_SIZE * 2 ? 'all' : 'more')
                }
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isEn
                    ? `Expand Down (+${Math.min(SLIDE_SIZE, filteredTemplates.length - SLIDE_SIZE)} more)`
                    : `Mở rộng xuống dưới (Xem thêm mẫu)`}
                </span>
              </button>
            )}

            {expandLevel === 'more' && filteredTemplates.length > SLIDE_SIZE * 2 && (
              <button
                type="button"
                onClick={() => setExpandLevel('all')}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isEn
                    ? `View All ${filteredTemplates.length} Templates`
                    : `Mở toàn bộ ${filteredTemplates.length} mẫu`}
                </span>
              </button>
            )}

            {expandLevel !== 'slide' && (
              <button
                type="button"
                onClick={() => setExpandLevel('slide')}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
              >
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isEn ? 'Collapse to 1–5 Slides' : 'Thu gọn về dạng Slide 1–5'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Warm Bespoke Listening Invitation Line */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>
          {isEn
            ? 'Have a unique concept outside these 45 demos? Tell us in your own words — we listen carefully and craft bespoke layouts from scratch.'
            : 'Chưa thấy đúng ngành của bạn trong 45 mẫu trên? Cứ chia sẻ tự nhiên bằng lời của bạn — Studio luôn lắng nghe và thiết kế mới hoàn toàn theo ý riêng.'}
        </span>
        <a
          href="#bieu-mau"
          className="inline-flex items-center gap-1 font-semibold text-[#C8102E] hover:underline whitespace-nowrap shrink-0"
        >
          <span>{isEn ? 'Share your custom vision' : 'Chia sẻ ý tưởng riêng ngay'}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
