import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Layers,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  TerminalSquare,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { useAppContext } from '../context/AppContext';
import { DEFAULT_FRONTEND_CMS_CONFIG } from '../data/frontendCmsDefaults';
import { trackHeroCtaClick } from '../services/analyticsService';
import { APP_DOMAIN, type FrontendHeroSlideConfig } from '../types/ideaForm';
import { resolveOptimizedImage } from '../utils/responsiveImages';

export type SolutionNeedId = 'upgrade_existing' | 'new_custom_webapp' | 'ai_coding_workspace';

interface HeroSectionProps {
  onStartForm: () => void;
  onSelectSolutionNeed?: (needId: SolutionNeedId) => void;
}

interface HeroSlideItem {
  id: string;
  index: string;
  tabVi: string;
  tabEn: string;
  kickerVi: string;
  kickerEn: string;
  headlineBeforeVi: string;
  headlineAccentVi: string;
  headlineAfterVi: string;
  headlineBeforeEn: string;
  headlineAccentEn: string;
  headlineAfterEn: string;
  subheadVi: string;
  subheadEn: string;
  ctaVi: string;
  ctaEn: string;
  captionVi: string;
  captionEn: string;
  quoteVi: string;
  quoteEn: string;
  image: string;
  altVi: string;
  altEn: string;
  icon: LucideIcon;
  solutionNeed?: SolutionNeedId;
  /** Distinct subtle Ken Burns motion vector per slide */
  motionFrom: { scale: number; x: number; y: number };
  motionTo: { scale: number; x: number; y: number };
}

const SLIDE_DURATION_MS = 6500;

const MOTION_PRESETS = [
  { from: { scale: 1.0, x: 0, y: 0 }, to: { scale: 1.07, x: -12, y: -6 } },
  { from: { scale: 1.06, x: 10, y: 0 }, to: { scale: 1.0, x: -8, y: -5 } },
  { from: { scale: 1.05, x: -6, y: 0 }, to: { scale: 1.0, x: 10, y: -6 } },
];

function resolveSlideIcon(need?: FrontendHeroSlideConfig['solutionNeed']): LucideIcon {
  if (need === 'upgrade_existing') return RefreshCw;
  if (need === 'ai_coding_workspace') return TerminalSquare;
  return Layers;
}

function mapConfigSlides(rawSlides: FrontendHeroSlideConfig[]): HeroSlideItem[] {
  const enabled = rawSlides.filter((s) => s.enabled !== false);
  const source = enabled.length > 0 ? enabled : DEFAULT_FRONTEND_CMS_CONFIG.heroSlides;
  return source.map((s, idx) => {
    const preset = MOTION_PRESETS[idx % MOTION_PRESETS.length];
    return {
      id: s.id || `slide-${idx + 1}`,
      index: String(idx + 1).padStart(2, '0'),
      tabVi: s.tabVi,
      tabEn: s.tabEn,
      kickerVi: s.kickerVi,
      kickerEn: s.kickerEn,
      headlineBeforeVi: s.headlineBeforeVi,
      headlineAccentVi: s.headlineAccentVi,
      headlineAfterVi: s.headlineAfterVi,
      headlineBeforeEn: s.headlineBeforeEn,
      headlineAccentEn: s.headlineAccentEn,
      headlineAfterEn: s.headlineAfterEn,
      subheadVi: s.subheadVi,
      subheadEn: s.subheadEn,
      ctaVi: s.ctaVi,
      ctaEn: s.ctaEn,
      captionVi: s.captionVi,
      captionEn: s.captionEn,
      quoteVi: s.quoteVi,
      quoteEn: s.quoteEn,
      image: s.image,
      altVi: s.altVi || s.tabVi,
      altEn: s.altEn || s.tabEn,
      icon: resolveSlideIcon(s.solutionNeed),
      solutionNeed: s.solutionNeed,
      motionFrom: preset.from,
      motionTo: preset.to,
    };
  });
}

export function HeroSection({ onStartForm, onSelectSolutionNeed }: HeroSectionProps) {
  const { lang, siteSettings } = useAppContext();
  const isEn = lang === 'en';
  const prefersReducedMotion = useReducedMotion();

  const slides = mapConfigSlides(
    siteSettings.frontendCms?.heroSlides || DEFAULT_FRONTEND_CMS_CONFIG.heroSlides
  );

  const [activeIdx, setActiveIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [isHovered, setIsHovered] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const safeActiveIdx = activeIdx >= slides.length ? 0 : activeIdx;
  const activeSlide = slides[safeActiveIdx];
  const activeImage = resolveOptimizedImage(activeSlide.image);
  const isFirstHeroSlide = safeActiveIdx === 0;
  const activeKicker = (isEn ? activeSlide.kickerEn : activeSlide.kickerVi).trim();

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktop(mql.matches);
    sync();
    mql.addEventListener('change', sync);
    return () => mql.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (activeIdx >= slides.length) {
      setActiveIdx(0);
    }
  }, [activeIdx, slides.length]);

  useEffect(() => {
    if (!isDesktop || !isPlaying || isHovered || prefersReducedMotion || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [isDesktop, isPlaying, isHovered, prefersReducedMotion, slides.length]);

  // Preload ONLY the next slide image shortly before transition (never during initial hero LCP window)
  useEffect(() => {
    if (slides.length <= 1) return;
    const nextSlide = slides[(safeActiveIdx + 1) % slides.length];
    if (!nextSlide?.image) return;
    const delayMs = safeActiveIdx === 0 ? Math.max(2500, SLIDE_DURATION_MS - 1500) : 900;
    const preloadTimer = window.setTimeout(() => {
      const nextImgMeta = resolveOptimizedImage(nextSlide.image);
      const preloader = new Image();
      if (nextImgMeta.srcSet) {
        preloader.sizes = '(max-width: 1024px) 100vw, 50vw';
        preloader.srcset = nextImgMeta.srcSet;
      }
      preloader.src = nextImgMeta.src;
    }, delayMs);
    return () => window.clearTimeout(preloadTimer);
  }, [safeActiveIdx, slides]);

  // Keep active slide tab centered inside horizontal mobile tab strip without moving vertical page scroll
  useEffect(() => {
    const container = tabListRef.current;
    const activeBtn = tabBtnRefs.current[safeActiveIdx];
    if (!container || !activeBtn || container.scrollWidth <= container.clientWidth) return;
    const targetLeft =
      activeBtn.offsetLeft - container.clientWidth / 2 + activeBtn.clientWidth / 2;
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [safeActiveIdx, prefersReducedMotion]);

  const handlePrev = () => {
    setActiveIdx((prev) => (prev <= 0 ? slides.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIdx((prev) => (prev + 1) % slides.length);
  };

  const handleSlideCta = () => {
    trackHeroCtaClick(`slide_${activeSlide.index}`, lang);
    if (activeSlide.solutionNeed && onSelectSolutionNeed) {
      onSelectSolutionNeed(activeSlide.solutionNeed);
      return;
    }
    onStartForm();
  };

  return (
    <section
      id="top"
      aria-roledescription="carousel"
      aria-label={
        isEn ? 'Featured Studio Capabilities Slideshow' : 'Slideshow Năng lực Thiết kế Website & Webapp'
      }
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={(e) => {
        touchStartXRef.current = e.touches[0]?.clientX ?? null;
        touchStartYRef.current = e.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(e) => {
        const startX = touchStartXRef.current;
        const startY = touchStartYRef.current;
        const endX = e.changedTouches[0]?.clientX ?? null;
        const endY = e.changedTouches[0]?.clientY ?? null;
        touchStartXRef.current = null;
        touchStartYRef.current = null;
        if (startX === null || endX === null || startY === null || endY === null) return;
        const deltaX = startX - endX;
        const deltaY = Math.abs(startY - endY);
        // Only trigger slide change on intentional horizontal swipe (not vertical scroll)
        if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > deltaY * 1.25) {
          if (deltaX > 0) handleNext();
          else handlePrev();
        }
      }}
      className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-white via-[#FAFBFD] to-[#F1F5F9]/80 text-[#0B192C]"
    >
      <div className="mx-auto max-w-6xl px-3.5 pb-14 pt-5 sm:px-6 sm:pb-24 sm:pt-12 lg:px-8 lg:pb-28 lg:pt-14">
        <div className="grid grid-cols-1 items-stretch gap-6 sm:gap-7 lg:grid-cols-12 lg:gap-11">
          {/* Left Column: Animated Editorial Narrative */}
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm text-slate-500">
                <p className="font-medium truncate">
                  <span className="font-semibold text-[#C8102E]">{APP_DOMAIN}</span>
                  <span className="mx-1.5 sm:mx-2 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#0B192C] tabular-nums">
                    {activeSlide.index} / {String(slides.length).padStart(2, '0')}
                  </span>
                </p>

                {/* Touch-Friendly Slide Controls (>= 44px on mobile; Play/Pause desktop-only) */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    aria-label={
                      isPlaying
                        ? isEn
                          ? 'Pause slideshow'
                          : 'Tạm dừng trình chiếu'
                        : isEn
                          ? 'Play slideshow'
                          : 'Tiếp tục trình chiếu'
                    }
                    className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 active:bg-slate-100 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label={isEn ? 'Previous slide' : 'Slide trước'}
                    className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 active:bg-slate-100 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label={isEn ? 'Next slide' : 'Slide tiếp theo'}
                    className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 active:bg-slate-100 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false} mode="wait">
                <m.div
                  key={activeSlide.id}
                  initial={prefersReducedMotion || isFirstHeroSlide ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-3.5 sm:mt-4"
                >
                  {activeKicker.length > 0 && (
                    <p className="text-[11px] sm:text-xs font-semibold tracking-wide text-[#C8102E]">
                      {activeKicker}
                    </p>
                  )}

                  <h1
                    className={`${
                      activeKicker.length > 0 ? 'mt-2' : 'mt-1'
                    } font-display text-[clamp(1.5rem,5.4vw,3.15rem)] font-extrabold leading-[1.16] tracking-tight text-[#0B192C] text-balance`}
                  >
                    {isEn ? (
                      <>
                        {activeSlide.headlineBeforeEn}
                        <span
                          className="font-semibold italic text-[#C8102E]"
                          style={{ fontFamily: 'var(--font-editorial)' }}
                        >
                          {activeSlide.headlineAccentEn}
                        </span>
                        {activeSlide.headlineAfterEn}
                      </>
                    ) : (
                      <>
                        {activeSlide.headlineBeforeVi}
                        <span
                          className="font-semibold italic text-[#C8102E]"
                          style={{ fontFamily: 'var(--font-editorial)' }}
                        >
                          {activeSlide.headlineAccentVi}
                        </span>
                        {activeSlide.headlineAfterVi}
                      </>
                    )}
                  </h1>

                  <p className="mt-3 sm:mt-4 max-w-xl text-sm leading-relaxed text-slate-600 line-clamp-2 sm:line-clamp-none sm:text-base sm:leading-relaxed">
                    {isEn ? activeSlide.subheadEn : activeSlide.subheadVi}
                  </p>

                  <div className="mt-5 sm:mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
                    <button
                      type="button"
                      data-testid="hero-cta"
                      onClick={handleSlideCta}
                      className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-4 sm:px-6 py-3 text-center text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#A50D26] active:scale-[0.98] sm:whitespace-nowrap shrink-0"
                    >
                      <span>{isEn ? activeSlide.ctaEn : activeSlide.ctaVi}</span>
                      <ArrowDownRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>

                    <a
                      href="#du-an-da-lam"
                      onClick={() => trackHeroCtaClick('live_projects', lang)}
                      className="inline-flex min-h-[44px] items-center justify-center sm:justify-start text-sm font-semibold text-[#0B192C] underline decoration-slate-300 underline-offset-4 transition-colors hover:text-[#C8102E] hover:decoration-[#C8102E] whitespace-nowrap shrink-0"
                    >
                      {isEn ? 'See Real Live Projects' : 'Xem dự án thật đã triển khai'}
                    </a>
                  </div>
                </m.div>
              </AnimatePresence>
            </div>

            {/* 3 Constant Service Guarantees */}
            <dl className="mt-6 sm:mt-7 grid grid-cols-1 gap-2.5 border-t border-slate-200/90 pt-4 sm:pt-5 sm:grid-cols-3 sm:gap-4">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C8102E]" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-bold text-[#0B192C]">
                    {isEn ? '0% Upfront Risk' : '0đ đến khi có Demo'}
                  </dt>
                  <dd className="mt-0.5 text-[11px] leading-snug text-slate-500">
                    {isEn ? 'Zero deposit until approved' : 'Hài lòng bản mẫu mới chốt'}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-[#0B192C]" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-bold text-[#0B192C] tabular-nums">
                    {isEn ? 'Build Any Feature' : 'Build mọi tính năng'}
                  </dt>
                  <dd className="mt-0.5 text-[11px] leading-snug text-slate-500">
                    {isEn ? 'Tailored to your exact idea' : 'Thấu hiểu đúng ý tưởng riêng'}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-bold text-[#0B192C]">
                    {isEn ? 'DevOps & 1:1 Care' : 'Trách nhiệm & Hậu mãi'}
                  </dt>
                  <dd className="mt-0.5 text-[11px] leading-snug text-slate-500">
                    {isEn ? 'Upgrades & lifetime support' : 'Bảo trì, nâng cấp trọn vòng đời'}
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          {/* Right Column: Kinetic Ken-Burns Animated Visual Stage */}
          <div className="lg:col-span-6">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-100 shadow-sm touch-pan-y lg:aspect-auto lg:h-full lg:min-h-[420px]">
              <AnimatePresence initial={false} mode="wait">
                <m.div
                  key={activeSlide.id}
                  initial={prefersReducedMotion || isFirstHeroSlide ? false : { opacity: 0.25 }}
                  animate={{ opacity: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0.15 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0"
                >
                  {!brokenImages[activeSlide.id] ? (
                    <m.img
                      src={activeImage.src}
                      srcSet={activeImage.srcSet}
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      width={activeImage.width}
                      height={activeImage.height}
                      loading={isFirstHeroSlide ? 'eager' : 'lazy'}
                      decoding="async"
                      fetchPriority={isFirstHeroSlide ? 'high' : 'auto'}
                      alt={isEn ? activeSlide.altEn : activeSlide.altVi}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [activeSlide.id]: true }))
                      }
                      initial={prefersReducedMotion ? false : activeSlide.motionFrom}
                      animate={prefersReducedMotion ? undefined : activeSlide.motionTo}
                      transition={{
                        duration: SLIDE_DURATION_MS / 1000 + 0.6,
                        ease: 'linear',
                      }}
                      className="h-full w-full object-cover object-center will-change-transform"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-white to-slate-200 p-6 sm:p-8 text-center">
                      <p className="font-display text-lg font-bold text-[#0B192C]">{APP_DOMAIN}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {isEn ? activeSlide.kickerEn : activeSlide.kickerVi}
                      </p>
                    </div>
                  )}
                </m.div>
              </AnimatePresence>

              {/* Measured Scrim Caption Overlay */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#0B192C]/88 via-[#0B192C]/45 to-transparent p-3.5 sm:p-5 text-white">
                <p className="font-mono text-[10.5px] sm:text-[11px] font-medium text-white/85 tabular-nums line-clamp-1">
                  {isEn ? activeSlide.captionEn : activeSlide.captionVi}
                </p>
                <p
                  className="mt-1 text-xs sm:text-base font-semibold italic leading-snug text-white line-clamp-2"
                  style={{ fontFamily: 'var(--font-editorial)' }}
                >
                  {isEn ? activeSlide.quoteEn : activeSlide.quoteVi}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 5-Slide Interactive Progress Strip (Swipeable Snap Rail on Smartphone, 5-Col Grid on Desktop) */}
        <div
          ref={tabListRef}
          role="tablist"
          aria-label={isEn ? 'Select hero slide' : 'Chọn slide đầu trang'}
          className="no-scrollbar mt-5 sm:mt-7 flex snap-x snap-mandatory items-stretch gap-2 overflow-x-auto pb-1 lg:grid lg:grid-cols-5 lg:overflow-visible"
        >
          {slides.map((slide, idx) => {
            const Icon = slide.icon;
            const isActive = idx === safeActiveIdx;
            return (
              <button
                key={slide.id}
                ref={(el) => {
                  tabBtnRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveIdx(idx)}
                className={`relative flex min-h-[48px] min-w-[154px] sm:min-w-[168px] lg:min-w-0 snap-start flex-col justify-center overflow-hidden rounded-xl border px-3 sm:px-3.5 py-2.5 text-left transition-colors shrink-0 ${
                  isActive
                    ? 'border-[#0B192C] bg-[#0B192C] text-white'
                    : 'border-slate-200/90 bg-white/90 text-slate-600 hover:border-slate-300 hover:text-[#0B192C]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 sm:gap-2 min-w-0">
                    <span
                      className={`font-mono text-[11px] font-bold tabular-nums shrink-0 ${
                        isActive ? 'text-[#FCA5A5]' : 'text-[#C8102E]'
                      }`}
                    >
                      {slide.index}
                    </span>
                    <span className="truncate text-xs font-semibold whitespace-nowrap">
                      {isEn ? slide.tabEn : slide.tabVi}
                    </span>
                  </span>
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isActive ? 'text-white/85' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                </div>

                {/* Live Compositor Progress Rail on Active Slide */}
                {isActive && isPlaying && !isHovered && !prefersReducedMotion && (
                  <m.span
                    key={`progress-${slide.id}-${activeIdx}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: SLIDE_DURATION_MS / 1000, ease: 'linear' }}
                    style={{ transformOrigin: 'left center' }}
                    className="absolute inset-x-0 bottom-0 h-[3px] bg-[#C8102E]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
