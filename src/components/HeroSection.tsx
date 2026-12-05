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
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useAppContext } from '../context/AppContext';
import { APP_DOMAIN } from '../types/ideaForm';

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

const HERO_SLIDES: HeroSlideItem[] = [
  {
    id: 'slide-infinite-build',
    index: '01',
    tabVi: 'Webapp mới 100%',
    tabEn: '100% New Webapp',
    kickerVi: '3/10 Giao diện đẹp · 7/10 Vận hành & Bảo mật · 0đ Demo 24–48h',
    kickerEn: '3/10 Visual UI · 7/10 Operations & Security · $0 Demo 24–48h',
    headlineBeforeVi: 'Build bất kỳ Webapp nào — ',
    headlineAccentVi: 'thấu hiểu trọn ý tưởng',
    headlineAfterVi: ' & vận hành bền vững.',
    headlineBeforeEn: 'Build any Webapp or feature — ',
    headlineAccentEn: 'deeply understood',
    headlineAfterEn: ' and engineered to last.',
    subheadVi:
      'Tích hợp mọi tính năng đặc thù: bán hàng QR, đặt lịch, CRM, cổng khách hàng. Chúng tôi tư vấn kỹ cả 7 phần chìm về bảo mật, luồng dữ liệu, tự động hóa — gửi bản Demo chạy thật sau 24–48h hoàn toàn 0đ.',
    subheadEn:
      'Any workflow, any integration, zero template limits. We engineer the full 7/10 operational foundation — security, dataflow, automation — and deliver a live interactive Demo in 24–48h for $0 upfront.',
    ctaVi: 'Tạo bản nháp 30 giây (0đ)',
    ctaEn: 'Create 30s Draft ($0)',
    captionVi: 'Kiến trúc Fullstack tùy biến · Tích hợp không giới hạn · Demo 24–48h',
    captionEn: 'Bespoke Fullstack Architecture · Unlimited Integrations · 24–48h Demo',
    quoteVi: '“Lắng nghe sâu sắc để biến mọi ý tưởng thành sản phẩm vận hành thực tế vượt kỳ vọng.”',
    quoteEn: '“Deep listening that turns ambitious ideas into durable products beyond expectation.”',
    image: '/src/assets/images/hero_slide_infinite_build_1796448073080.jpg',
    altVi: 'Không gian thiết kế và phát triển Webapp đa ngành chuẩn Fullstack với sơ đồ luồng người dùng',
    altEn: 'Daylight Fullstack studio with modular multi-industry webapp platform and userflow sketches',
    icon: Layers,
    solutionNeed: 'new_custom_webapp',
    motionFrom: { scale: 1.0, x: 0, y: 0 },
    motionTo: { scale: 1.07, x: -12, y: -6 },
  },
  {
    id: 'slide-upgrade-old',
    index: '02',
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
    ctaVi: 'Tạo bản nháp 30 giây (0đ)',
    ctaEn: 'Create 30s Draft ($0)',
    captionVi: 'Bảo toàn URL & SEO cũ · Tối ưu mọi smartphone · Nâng cấp không gián đoạn',
    captionEn: 'SEO URL Preservation · Multi-Device Mobile UX · Zero-Downtime Migration',
    quoteVi: '“Giữ lại toàn bộ giá trị thương hiệu tích luỹ, nâng tầm tốc độ và bảo mật lên chuẩn mới.”',
    quoteEn: '“Preserve every ounce of brand equity while elevating speed and security.”',
    image: '/src/assets/images/hero_slide_upgrade_modern_1796448074749.jpg',
    altVi: 'Website doanh nghiệp được nâng cấp hiện đại hiển thị sắc nét trên laptop và điện thoại',
    altEn: 'Modernized business website displayed crisply across laptop and smartphone',
    icon: RefreshCw,
    solutionNeed: 'upgrade_existing',
    motionFrom: { scale: 1.06, x: 10, y: 0 },
    motionTo: { scale: 1.0, x: -8, y: -5 },
  },
  {
    id: 'slide-ai-coding-env',
    index: '03',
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
    ctaVi: 'Tạo bản nháp 30 giây (0đ)',
    ctaEn: 'Create 30s Draft ($0)',
    captionVi: 'Kiến trúc chuẩn sẵn sàng · Điều khiển ngôn ngữ tự nhiên · Chuyên gia kèm cặp',
    captionEn: 'Pre-Engineered Architecture · Natural Language Control · Senior Oversight',
    quoteVi: '“Trao quyền sáng tạo trực tiếp vào tay chủ doanh nghiệp trên nền tảng kỹ thuật vững chắc.”',
    quoteEn: '“Empowering founders to shape live software directly in plain natural language.”',
    image: '/src/assets/images/hero_slide_ai_coding_studio_1796448076085.jpg',
    altVi: 'Chủ doanh nghiệp tự thiết kế giao diện bằng ngôn ngữ tự nhiên trong môi trường AI-Coding chuyên nghiệp',
    altEn: 'Founder shaping a live website in natural language inside a clean split-screen AI-Coding studio',
    icon: TerminalSquare,
    solutionNeed: 'ai_coding_workspace',
    motionFrom: { scale: 1.05, x: -6, y: 0 },
    motionTo: { scale: 1.0, x: 10, y: -6 },
  },
];

export function HeroSection({ onStartForm, onSelectSolutionNeed }: HeroSectionProps) {
  const { lang } = useAppContext();
  const isEn = lang === 'en';
  const prefersReducedMotion = useReducedMotion();

  const [activeIdx, setActiveIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeSlide = HERO_SLIDES[activeIdx];

  useEffect(() => {
    if (!isPlaying || isHovered || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [isPlaying, isHovered, prefersReducedMotion]);

  // Keep active slide tab centered inside horizontal mobile tab strip without moving vertical page scroll
  useEffect(() => {
    const container = tabListRef.current;
    const activeBtn = tabBtnRefs.current[activeIdx];
    if (!container || !activeBtn || container.scrollWidth <= container.clientWidth) return;
    const targetLeft =
      activeBtn.offsetLeft - container.clientWidth / 2 + activeBtn.clientWidth / 2;
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [activeIdx, prefersReducedMotion]);

  const handlePrev = () => {
    setActiveIdx((prev) => (prev === 0 ? HERO_SLIDES.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIdx((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const handleSlideCta = () => {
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
                    {activeSlide.index} / 0{HERO_SLIDES.length}
                  </span>
                </p>

                {/* Touch-Friendly Slide Controls (>= 44px on mobile) */}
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
                    className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 active:bg-slate-100 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
                  >
                    {isPlaying ? <Pause className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> : <Play className="h-4 w-4 sm:h-3.5 sm:w-3.5" />}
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

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSlide.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-3.5 sm:mt-4"
                >
                  <p className="text-[11px] sm:text-xs font-semibold tracking-wide text-[#C8102E]">
                    {isEn ? activeSlide.kickerEn : activeSlide.kickerVi}
                  </p>

                  <h1 className="mt-2 font-display text-[clamp(1.5rem,5.4vw,3.15rem)] font-extrabold leading-[1.16] tracking-tight text-[#0B192C] text-balance">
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

                  <p className="mt-3.5 sm:mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base sm:leading-relaxed">
                    {isEn ? activeSlide.subheadEn : activeSlide.subheadVi}
                  </p>

                  <div className="mt-5 sm:mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
                    <button
                      type="button"
                      onClick={handleSlideCta}
                      className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-4 sm:px-6 py-3 text-center text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#A50D26] active:scale-[0.98] sm:whitespace-nowrap shrink-0"
                    >
                      <span>{isEn ? activeSlide.ctaEn : activeSlide.ctaVi}</span>
                      <ArrowDownRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>

                    <a
                      href="#du-an-da-lam"
                      className="inline-flex min-h-[44px] items-center justify-center sm:justify-start text-sm font-semibold text-[#0B192C] underline decoration-slate-300 underline-offset-4 transition-colors hover:text-[#C8102E] hover:decoration-[#C8102E] whitespace-nowrap shrink-0"
                    >
                      {isEn ? 'See Real Live Projects' : 'Xem dự án thật đã triển khai'}
                    </a>
                  </div>
                </motion.div>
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
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSlide.id}
                  initial={prefersReducedMotion ? false : { opacity: 0.25 }}
                  animate={{ opacity: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0.15 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0"
                >
                  {!brokenImages[activeSlide.id] ? (
                    <motion.img
                      src={activeSlide.image}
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
                </motion.div>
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
          {HERO_SLIDES.map((slide, idx) => {
            const Icon = slide.icon;
            const isActive = idx === activeIdx;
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
                  <motion.span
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
