import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Code2,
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
    tabVi: 'Build mọi Webapp',
    tabEn: 'Build Any Webapp',
    kickerVi: 'Năng lực Fullstack không giới hạn · 0đ đến khi có Demo',
    kickerEn: 'Boundless Fullstack Engineering · $0 Until Demo',
    headlineBeforeVi: 'Build bất kỳ Webapp nào — ',
    headlineAccentVi: 'thấu hiểu trọn ý tưởng',
    headlineAfterVi: ' & hoàn thành vượt mong đợi.',
    headlineBeforeEn: 'Build any Webapp or feature — ',
    headlineAccentEn: 'deeply understood',
    headlineAfterEn: ' and delivered beyond expectation.',
    subheadVi:
      'Tích hợp mọi tính năng bạn cần, không giới hạn mô hình. Chỉ cần bạn chia sẻ rõ ý tưởng — chúng tôi lắng nghe kỹ lưỡng và gửi bản Demo chạy thật trong 24–48 giờ với chi phí 0đ.',
    subheadEn:
      'Any workflow, any integration, zero rigid boundaries. Share your exact vision — we listen closely and deliver a live interactive Demo in 24–48 hours for $0 upfront.',
    ctaVi: 'Chia sẻ ý tưởng & Nhận Demo 0đ',
    ctaEn: 'Share Your Idea · Free Demo',
    captionVi: 'Kiến trúc Fullstack tùy biến · Tích hợp không giới hạn · Demo 24–48h',
    captionEn: 'Bespoke Fullstack Architecture · Unlimited Integrations · 24–48h Demo',
    quoteVi: '“Lắng nghe sâu sắc để biến mọi ý tưởng thành sản phẩm thực tế vượt kỳ vọng.”',
    quoteEn: '“Deep listening that turns ambitious ideas into products beyond expectation.”',
    image: '/src/assets/images/hero_slide_infinite_build_1796448073080.jpg',
    altVi: 'Không gian thiết kế và phát triển Webapp đa ngành chuẩn Fullstack với sơ đồ luồng người dùng',
    altEn: 'Daylight Fullstack studio with modular multi-industry webapp platform and userflow sketches',
    icon: Layers,
    motionFrom: { scale: 1.0, x: 0, y: 0 },
    motionTo: { scale: 1.07, x: -12, y: -6 },
  },
  {
    id: 'slide-upgrade-old',
    index: '02',
    tabVi: 'Nâng cấp Web cũ',
    tabEn: 'Upgrade Old Site',
    kickerVi: 'Giải pháp 01 · Tái thiết & Tăng tốc Website hiện tại',
    kickerEn: 'Solution 01 · Modernize & Accelerate Legacy Sites',
    headlineBeforeVi: 'Nâng cấp Website cũ — ',
    headlineAccentVi: 'lột xác sáng rõ, tải siêu tốc',
    headlineAfterVi: ' và giữ trọn dữ liệu SEO.',
    headlineBeforeEn: 'Upgrade your existing site — ',
    headlineAccentEn: 'modern clarity, sub-1.5s speed',
    headlineAfterEn: ', zero SEO loss.',
    subheadVi:
      'Web cũ mở chậm trên điện thoại, giao diện lỗi thời hay khó tự sửa? Chúng tôi tái kiến trúc chuẩn Fullstack & DevOps, giữ nguyên thứ hạng tìm kiếm và bứt phá tỷ lệ khách liên hệ.',
    subheadEn:
      'Slow on phones, dated layout, or painful to edit? We rebuild on modern Fullstack Edge architecture while preserving SEO rankings and lifting mobile conversions.',
    ctaVi: 'Đăng ký nâng cấp Web cũ (0đ Demo)',
    ctaEn: 'Upgrade Existing Website ($0 Demo)',
    captionVi: 'Bảo toàn URL & SEO cũ · Tối ưu mọi smartphone · Nâng cấp không gián đoạn',
    captionEn: 'SEO URL Preservation · Multi-Device Mobile UX · Zero-Downtime Migration',
    quoteVi: '“Giữ lại toàn bộ giá trị thương hiệu tích luỹ, nâng tầm trải nghiệm lên chuẩn mới.”',
    quoteEn: '“Preserve every ounce of brand equity while elevating speed and visual authority.”',
    image: '/src/assets/images/hero_slide_upgrade_modern_1796448074749.jpg',
    altVi: 'Website doanh nghiệp được nâng cấp hiện đại hiển thị sắc nét trên laptop và điện thoại',
    altEn: 'Modernized business website displayed crisply across laptop and smartphone',
    icon: RefreshCw,
    solutionNeed: 'upgrade_existing',
    motionFrom: { scale: 1.06, x: 10, y: 0 },
    motionTo: { scale: 1.0, x: -8, y: -5 },
  },
  {
    id: 'slide-new-100',
    index: '03',
    tabVi: 'Webapp mới 100%',
    tabEn: '100% New Webapp',
    kickerVi: 'Giải pháp 02 · Thiết kế & Lập trình mới hoàn toàn mọi ý tưởng',
    kickerEn: 'Solution 02 · 100% Bespoke Webapp From Scratch',
    headlineBeforeVi: 'Thiết kế Webapp mới 100% — ',
    headlineAccentVi: 'bất cứ ý tưởng & tính năng nào',
    headlineAfterVi: ' đều thành hiện thực.',
    headlineBeforeEn: 'Build a 100% new Webapp — ',
    headlineAccentEn: 'any business model or feature',
    headlineAfterEn: ' engineered to fit.',
    subheadVi:
      'Từ trang bán hàng thanh toán QR, hệ thống đặt lịch Spa/Phòng khám, cổng khách hàng, CRM/POS đến nền tảng nghiệp vụ riêng — đo ni đóng giày từng luồng dữ liệu và giao diện.',
    subheadEn:
      'From QR commerce and booking suites to client portals, CRM/POS, or custom industry platforms — crafted end-to-end with zero template limitations.',
    ctaVi: 'Bắt đầu dự án mới 100%',
    ctaEn: 'Start 100% New Webapp',
    captionVi: 'Thiết kế độc bản · Tích hợp API/Thanh toán/Zalo · Sẵn sàng mở rộng lâu dài',
    captionEn: 'Original Craft · Payment/CRM/API Integrations · Built to Scale',
    quoteVi: '“Không rập khuôn mẫu có sẵn — mỗi tính năng sinh ra từ đúng bài toán kinh doanh của bạn.”',
    quoteEn: '“Never boxed into rigid themes — every workflow is built around your exact operations.”',
    image: '/src/assets/images/hero_bright_studio_1796446308611.jpg',
    altVi: 'Studio thiết kế Webapp mới hoàn toàn với bảng màu thương hiệu và bản mẫu sắc nét',
    altEn: 'Bright web product studio crafting a 100% original web application',
    icon: Code2,
    solutionNeed: 'new_custom_webapp',
    motionFrom: { scale: 1.0, x: -10, y: 4 },
    motionTo: { scale: 1.07, x: 8, y: -4 },
  },
  {
    id: 'slide-ai-coding-env',
    index: '04',
    tabVi: 'Tự thiết kế AI-Coding',
    tabEn: 'AI-Coding Studio',
    kickerVi: 'Giải pháp 03 · Không gian sáng tạo bằng ngôn ngữ tự nhiên',
    kickerEn: 'Solution 03 · Natural-Language AI-Coding Workspace',
    headlineBeforeVi: 'Môi trường tự thiết kế chuyên nghiệp — ',
    headlineAccentVi: 'AI-Coding thấu hiểu ngôn ngữ tự nhiên',
    headlineAfterVi: '.',
    headlineBeforeEn: 'Your own design workspace — ',
    headlineAccentEn: 'pro AI-Coding that understands natural language',
    headlineAfterEn: '.',
    subheadVi:
      'Chúng tôi thiết lập trọn bộ môi trường thiết kế & phát triển chuẩn kỹ sư để chính bạn có thể mô tả ý tưởng bằng tiếng Việt tự nhiên, tự tinh chỉnh giao diện và mở rộng sản phẩm chủ động từng ngày.',
    subheadEn:
      'We architect a production-grade workspace so you can direct design changes and new features in plain natural language with professional AI-Coding assistance.',
    ctaVi: 'Thiết lập môi trường Tự thiết kế',
    ctaEn: 'Set Up AI-Coding Workspace',
    captionVi: 'Kiến trúc chuẩn sẵn sàng · Điều khiển bằng ngôn ngữ tự nhiên · Chuyên gia kèm cặp',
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
  {
    id: 'slide-partnership',
    index: '05',
    tabVi: 'Demo 0đ & Hậu mãi',
    tabEn: '$0 Demo & Care',
    kickerVi: 'Cam kết trách nhiệm cao · Tương tác 2 chiều & Bảo trì trọn đời',
    kickerEn: 'High Accountability · Two-Way Build & Lifelong Care',
    headlineBeforeVi: 'Tương tác 2 chiều tận tâm — ',
    headlineAccentVi: '0đ đến khi có Demo',
    headlineAfterVi: ', bảo trì & nâng cấp dài lâu.',
    headlineBeforeEn: 'Accountable 2-way partnership — ',
    headlineAccentEn: '$0 until live Demo',
    headlineAfterEn: ', DevOps care & lasting upgrades.',
    subheadVi:
      'Từ khoảnh khắc lắng nghe ý tưởng, dựng bản Demo bấm thử trên điện thoại, cùng nhau hoàn chỉnh từng chi tiết cho đến bảo dưỡng định kỳ và hậu mãi 1:1 — chúng tôi đi cùng bạn dài lâu.',
    subheadEn:
      'From initial discovery and clickable mobile Demo to iterative co-creation, DevOps maintenance, and responsive 1:1 aftercare — we stand behind every line we ship.',
    ctaVi: 'Nhận bản Demo miễn phí ngay',
    ctaEn: 'Get Your Free Demo Now',
    captionVi: '0đ trước khi duyệt Demo · Bảo dưỡng DevOps 24/7 · Hỗ trợ kỹ thuật 1:1',
    captionEn: '$0 Until Demo Approval · 24/7 DevOps Care · Direct 1:1 Support',
    quoteVi: '“Sự hài lòng vượt mong đợi và sự an tâm lâu dài của bạn là thước đo uy tín lớn nhất.”',
    quoteEn: '“Delivering beyond expectation and standing beside you long after launch.”',
    image: '/src/assets/images/agency_slide_demo_zero_risk_1796447346467.jpg',
    altVi: 'Chuyên gia trực tiếp trình bày bản Demo chạy thật trên điện thoại và laptop cho khách hàng',
    altEn: 'Lead specialist walking a client through a live interactive Demo on phone and laptop',
    icon: ShieldCheck,
    motionFrom: { scale: 1.0, x: 8, y: 4 },
    motionTo: { scale: 1.06, x: -8, y: -4 },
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
                      href="#giai-phap"
                      className="inline-flex min-h-[44px] items-center justify-center sm:justify-start text-sm font-semibold text-[#0B192C] underline decoration-slate-300 underline-offset-4 transition-colors hover:text-[#C8102E] hover:decoration-[#C8102E] whitespace-nowrap shrink-0"
                    >
                      {isEn ? 'Explore 3 Core Solutions' : 'Xem 3 giải pháp trọng tâm'}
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
