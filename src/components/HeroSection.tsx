import { useState } from 'react';
import { ArrowDownRight } from 'lucide-react';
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
      className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-white via-[#FAFBFD] to-[#F1F5F9]/70 text-[#0B192C]"
      aria-label={t.hero.kicker}
    >
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pb-24 sm:pt-14 lg:px-8 lg:pb-28 lg:pt-16">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Bright Editorial Value Proposition */}
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs sm:text-sm font-medium text-slate-500">
              <span className="font-semibold text-[#C8102E]">{APP_DOMAIN}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>{t.hero.kicker}</span>
            </p>

            <h1 className="mt-3.5 font-display text-[clamp(1.85rem,4vw,3.25rem)] font-extrabold leading-[1.14] tracking-tight text-[#0B192C] text-balance">
              {t.hero.headline}
            </h1>

            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-600 sm:text-base sm:leading-relaxed">
              {t.hero.subhead}
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
              <button
                type="button"
                onClick={onStartForm}
                className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-[#A50D26] active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <span>{t.hero.cta}</span>
                <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <a
                href="#mau-demo"
                className="inline-flex min-h-[44px] items-center justify-center sm:justify-start text-sm font-semibold text-[#0B192C] underline decoration-slate-300 underline-offset-4 transition-colors hover:text-[#C8102E] hover:decoration-[#C8102E] whitespace-nowrap shrink-0"
              >
                {isEn ? 'Explore 15 Interactive Templates' : 'Xem 15 mẫu giao diện tương tác'}
              </a>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-200/90 pt-5 text-xs text-slate-500">
              <span>{isEn ? '2-minute guided brief' : 'Điền gọn trong 2 phút'}</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>{isEn ? 'Auto-saved on every device' : 'Tự lưu nháp mọi thiết bị'}</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>{isEn ? 'First interactive demo in 24–48h' : 'Nhận bản Demo mẫu sau 24–48h'}</span>
            </div>
          </div>

          {/* Right Column: Bright Architectural Studio Showcase Visual */}
          <div className="lg:col-span-6">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-100 shadow-sm lg:aspect-auto lg:h-full lg:min-h-[380px]">
              {!imgError ? (
                <img
                  src={HERO_BRIGHT_IMAGE_PATH}
                  alt={
                    isEn
                      ? 'Daylight digital product design studio with live website layout and color swatches'
                      : 'Không gian thiết kế website hiện đại ngập ánh sáng tự nhiên với bản mẫu giao diện và bảng màu thương hiệu'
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
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
