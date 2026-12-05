import { useState } from 'react';
import { ArrowDownRight, CheckCircle2, Clock3, ShieldCheck } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { APP_DOMAIN } from '../types/ideaForm';

interface HeroSectionProps {
  onStartForm: () => void;
}

const HERO_BRIGHT_IMAGE_PATH = '/src/assets/images/hero_bright_studio_1796446308611.jpg';

export function HeroSection({ onStartForm }: HeroSectionProps) {
  const { lang, t } = useAppContext();
  const isEn = lang === 'en';
  const [imgError, setImgError] = useState(false);

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-white via-[#FAFBFD] to-[#F1F5F9]/75 text-[#0B192C]"
      aria-label={t.hero.kicker}
    >
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pb-24 sm:pt-14 lg:px-8 lg:pb-28 lg:pt-16">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Stylized Editorial Agency Value Proposition */}
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs sm:text-sm font-medium text-slate-500">
              <span className="font-semibold text-[#C8102E]">{APP_DOMAIN}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>{t.hero.kicker}</span>
            </p>

            <h1 className="mt-3.5 font-display text-[clamp(1.9rem,4vw,3.3rem)] font-extrabold leading-[1.14] tracking-tight text-[#0B192C] text-balance">
              {isEn ? (
                <>
                  Websites engineered fast —{' '}
                  <span
                    className="font-semibold italic text-[#C8102E]"
                    style={{ fontFamily: 'var(--font-editorial)' }}
                  >
                    pay $0 until you test
                  </span>{' '}
                  your live Demo.
                </>
              ) : (
                <>
                  Thiết kế Website chuyên nghiệp —{' '}
                  <span
                    className="font-semibold italic text-[#C8102E]"
                    style={{ fontFamily: 'var(--font-editorial)' }}
                  >
                    0đ đến khi có bản Demo
                  </span>{' '}
                  chạy thật.
                </>
              )}
            </h1>

            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-600 sm:text-base sm:leading-relaxed">
              {t.hero.subhead}
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
              <button
                type="button"
                onClick={onStartForm}
                className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#A50D26] active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <span>{t.hero.cta}</span>
                <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <a
                href="#quy-trinh"
                className="inline-flex min-h-[44px] items-center justify-center sm:justify-start text-sm font-semibold text-[#0B192C] underline decoration-slate-300 underline-offset-4 transition-colors hover:text-[#C8102E] hover:decoration-[#C8102E] whitespace-nowrap shrink-0"
              >
                {isEn ? 'See 6-stage Fullstack workflow' : 'Xem sơ đồ quy trình 6 giai đoạn'}
              </a>
            </div>

            {/* 3 Unboxed Service Commitments */}
            <dl className="mt-7 grid grid-cols-1 gap-3 border-t border-slate-200/90 pt-5 sm:grid-cols-3 sm:gap-4">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C8102E]" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-bold text-[#0B192C]">
                    {isEn ? '0% Upfront Risk' : '0đ trước khi có Demo'}
                  </dt>
                  <dd className="mt-0.5 text-[11px] leading-snug text-slate-500">
                    {isEn ? 'No deposit until satisfied' : 'Hài lòng bản mẫu mới chốt'}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-[#0B192C]" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-bold text-[#0B192C] tabular-nums">
                    {isEn ? 'Fast 24–48h Demo' : 'Nhanh gọn 24–48 giờ'}
                  </dt>
                  <dd className="mt-0.5 text-[11px] leading-snug text-slate-500">
                    {isEn ? 'Clickable on phone & PC' : 'Bấm thử trực tiếp trên Zalo'}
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

          {/* Right Column: Bright Architectural Studio Showcase Visual */}
          <div className="lg:col-span-6">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-100 shadow-sm lg:aspect-auto lg:h-full lg:min-h-[400px]">
              {!imgError ? (
                <img
                  src={HERO_BRIGHT_IMAGE_PATH}
                  alt={
                    isEn
                      ? 'Daylight digital product design studio with live website layout and color swatches'
                      : 'Không gian thiết kế website chuyên nghiệp ngập ánh sáng tự nhiên với bản mẫu giao diện và bảng màu thương hiệu'
                  }
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover object-center"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-white to-slate-200 p-8 text-center">
                  <p className="font-display text-lg font-bold text-[#0B192C]">{APP_DOMAIN}</p>
                  <p className="mt-1 text-xs text-slate-500">{t.hero.kicker}</p>
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B192C]/80 via-[#0B192C]/35 to-transparent p-5 text-white">
                <p className="font-mono text-[11px] font-medium text-white/80 tabular-nums">
                  {isEn
                    ? 'Fullstack Architecture · Edge Security · Mobile-First UX'
                    : 'Kiến trúc Fullstack · Hạ tầng DevOps · Chuẩn Smartphone đa thiết bị'}
                </p>
                <p
                  className="mt-1 text-sm sm:text-base font-semibold italic text-white"
                  style={{ fontFamily: 'var(--font-editorial)' }}
                >
                  {isEn
                    ? '“Crafted with engineering discipline and genuine accountability.”'
                    : '“Thiết kế tinh tế, kỹ thuật chuẩn mực và tinh thần đồng hành trọn trách nhiệm.”'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
