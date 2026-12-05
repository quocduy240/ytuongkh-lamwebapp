import { useState } from 'react';
import { ArrowDownRight } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { APP_DOMAIN } from '../types/ideaForm';

interface HeroSectionProps {
  onStartForm: () => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/hero_studio_editorial_1795335953368.jpg';

export function HeroSection({ onStartForm }: HeroSectionProps) {
  const { lang, t } = useAppContext();
  const isEn = lang === 'en';
  const [imgError, setImgError] = useState(false);

  return (
    <section
      id="top"
      className="relative overflow-hidden bg-[#0B192C] text-white"
      aria-label={t.hero.kicker}
    >
      <div className="absolute inset-0">
        {!imgError ? (
          <img
            src={HERO_IMAGE_PATH}
            alt="Modern digital product design studio workspace"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#07111F] via-[#0B192C] to-[#1E3A5F]" />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#0B192C]/96 via-[#0B192C]/86 to-[#0B192C]/48"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0B192C] via-[#0B192C]/40 to-transparent"
          aria-hidden="true"
        />
      </div>

      <div className="relative mx-auto max-w-6xl px-4 pb-24 pt-14 sm:px-6 sm:pb-28 sm:pt-20 lg:px-8 lg:pb-32 lg:pt-24">
        <div className="max-w-2xl">
          <p className="text-sm font-medium tracking-wide text-slate-300">
            <span>{APP_DOMAIN}</span>
            <span className="mx-2 text-slate-500" aria-hidden="true">
              ·
            </span>
            <span>{t.hero.kicker}</span>
          </p>

          <h1 className="mt-4 font-display text-[clamp(2rem,4.4vw,3.5rem)] font-extrabold leading-[1.12] tracking-tight text-white text-balance">
            {t.hero.headline}
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
            {t.hero.subhead}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={onStartForm}
              className="inline-flex items-center gap-2 rounded-lg bg-[#C8102E] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#A50D26] whitespace-nowrap shrink-0"
            >
              <span>{t.hero.cta}</span>
              <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <a
              href="#mau-demo"
              className="text-sm font-medium text-slate-200 underline decoration-white/35 underline-offset-4 transition-colors hover:text-white hover:decoration-white whitespace-nowrap shrink-0"
            >
              {isEn ? 'Explore 15 Interactive Templates' : 'Xem 15 mẫu giao diện tương tác'}
            </a>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/12 pt-5 text-xs text-slate-300">
            <span>{isEn ? 'Active listening on every brief' : 'Lắng nghe tận tâm từng nguyện vọng'}</span>
            <span className="text-white/30" aria-hidden="true">
              ·
            </span>
            <span>{isEn ? 'Relentless creative craft' : 'Sáng tạo tinh tế không ngừng'}</span>
            <span className="text-white/30" aria-hidden="true">
              ·
            </span>
            <span>{isEn ? 'Accountable 24–48h first demo' : 'Trách nhiệm cao · Có bản mẫu đầu tiên trong 24–48h'}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
