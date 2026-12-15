import { ArrowRight, Check, Phone, ShieldCheck } from 'lucide-react';
import {
  pickLocalizedText,
  type DemoBlockType,
  type DemoViewportMode,
  type HeroBlockData,
} from '../../types/demoEngine';
import type { Language } from '../../types/ideaForm';
import { DemoSafeImage } from './DemoSafeImage';

export interface HeroCoEditConfig {
  enabled: boolean;
  brandName: string;
  headline: string;
  subheadline: string;
  phone: string;
  onChange: (patch: {
    brandName?: string;
    heroHeadline?: string;
    heroSubheadline?: string;
    phone?: string;
  }) => void;
}

export interface DemoBlockProps<T> {
  data: T;
  variant?: string;
  viewport: DemoViewportMode;
  interactive: boolean;
  lang: Language;
  brandName: string;
  slug?: string;
  onAction?: (actionLabel: string) => void;
  onTrackInteraction?: (blockType: DemoBlockType, action: string) => void;
  coEdit?: HeroCoEditConfig;
}

export function HeroBlock({
  data,
  variant = 'split_editorial',
  viewport,
  interactive,
  lang,
  brandName,
  onAction,
  coEdit,
}: DemoBlockProps<HeroBlockData>) {
  const isMobile = viewport === 'mobile';
  const isEn = lang === 'en';
  const eyebrow = pickLocalizedText(data.eyebrow, lang);
  const headline = pickLocalizedText(data.headline, lang);
  const subheadline = pickLocalizedText(data.subheadline, lang);
  const primaryCta = pickLocalizedText(data.primaryCta, lang);
  const secondaryCta = pickLocalizedText(data.secondaryCta, lang);
  const imageAlt = pickLocalizedText(data.imageAlt, lang) || brandName;

  const isCentered = variant === 'centered' || !data.imageUrl;
  const isImmersiveGlass = variant === 'immersive_glass';
  const isBentoShowcase = variant === 'bento_showcase';
  const isEditing = Boolean(coEdit?.enabled);
  const topHighlight =
    data.highlights && data.highlights.length > 0
      ? pickLocalizedText(data.highlights[0], lang)
      : '';

  return (
    <section
      className="relative overflow-x-clip border-b border-[var(--demo-border)] bg-[var(--demo-bg)]"
      style={{ backgroundImage: 'var(--demo-hero-gradient, none)' }}
    >
      <div
        className={`mx-auto max-w-6xl ${
          isMobile ? 'px-4 py-8' : 'px-5 py-11 sm:px-8 sm:py-16'
        }`}
      >
        <div
          className={
            isCentered || isMobile
              ? 'flex flex-col gap-6 sm:gap-7'
              : 'grid grid-cols-12 items-center gap-8 lg:gap-12'
          }
        >
          <div
            className={`min-w-0 ${
              isCentered
                ? 'mx-auto max-w-3xl text-center'
                : isMobile
                  ? 'w-full'
                  : 'col-span-12 lg:col-span-6'
            } ${
              isImmersiveGlass && !isEditing
                ? 'rounded-[var(--demo-radius)] border border-[var(--demo-border)] p-5 sm:p-7 backdrop-blur-md'
                : ''
            }`}
            style={
              isImmersiveGlass && !isEditing
                ? {
                    backgroundColor: 'var(--demo-glass, var(--demo-surface))',
                    boxShadow: 'var(--demo-card-elevation, var(--demo-shadow))',
                  }
                : undefined
            }
          >
            {isEditing && coEdit ? (
              <div
                data-testid="hero-coedit-form"
                className={`space-y-3 rounded-[var(--demo-radius)] border border-dashed border-[var(--demo-accent)] bg-[var(--demo-surface)] p-3.5 sm:p-4 ${
                  isCentered ? 'text-left' : ''
                }`}
              >
                <p className="text-[11px] font-bold tracking-wide text-[var(--demo-accent)]">
                  {isEn
                    ? 'Direct edit mode · type right on your demo'
                    : 'Chế độ chỉnh trực tiếp · gõ thẳng lên bản Demo'}
                </p>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="block text-[11px] font-semibold text-[var(--demo-muted)]">
                      {isEn ? 'Brand Name' : 'Tên thương hiệu'}
                    </span>
                    <input
                      type="text"
                      maxLength={60}
                      data-testid="coedit-brand-input"
                      value={coEdit.brandName}
                      onChange={(e) => coEdit.onChange({ brandName: e.target.value })}
                      placeholder={brandName}
                      className="min-h-[40px] w-full rounded-lg border border-[var(--demo-border)] bg-[var(--demo-bg)] px-3 py-2 text-xs font-bold text-[var(--demo-text)] focus:border-[var(--demo-accent)] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--demo-muted)]">
                      <Phone className="h-3 w-3 text-[var(--demo-accent)]" aria-hidden="true" />
                      <span>Hotline / Zalo</span>
                    </span>
                    <input
                      type="text"
                      maxLength={20}
                      data-testid="coedit-phone-input"
                      value={coEdit.phone}
                      onChange={(e) => coEdit.onChange({ phone: e.target.value })}
                      placeholder="090x xxx xxx"
                      className="min-h-[40px] w-full rounded-lg border border-[var(--demo-border)] bg-[var(--demo-bg)] px-3 py-2 text-xs font-semibold text-[var(--demo-text)] focus:border-[var(--demo-accent)] focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="block text-[11px] font-semibold text-[var(--demo-muted)]">
                    {isEn ? 'Hero Headline' : 'Tiêu đề chính (Hero)'}
                  </span>
                  <textarea
                    rows={2}
                    maxLength={140}
                    data-testid="coedit-headline-input"
                    value={coEdit.headline}
                    onChange={(e) => coEdit.onChange({ heroHeadline: e.target.value })}
                    placeholder={headline}
                    className="w-full resize-none rounded-lg border border-[var(--demo-border)] bg-[var(--demo-bg)] px-3 py-2 text-lg font-extrabold leading-snug tracking-tight text-[var(--demo-text)] [font-family:var(--demo-font-display)] focus:border-[var(--demo-accent)] focus:outline-none sm:text-xl"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="block text-[11px] font-semibold text-[var(--demo-muted)]">
                    {isEn ? 'Hero Subheadline' : 'Phụ đề mô tả ngắn'}
                  </span>
                  <textarea
                    rows={2}
                    maxLength={280}
                    data-testid="coedit-subheadline-input"
                    value={coEdit.subheadline}
                    onChange={(e) => coEdit.onChange({ heroSubheadline: e.target.value })}
                    placeholder={subheadline}
                    className="w-full resize-none rounded-lg border border-[var(--demo-border)] bg-[var(--demo-bg)] px-3 py-2 text-sm leading-relaxed text-[var(--demo-text)] focus:border-[var(--demo-accent)] focus:outline-none"
                  />
                </label>
              </div>
            ) : (
              <>
                {eyebrow && (
                  <p className="text-xs font-semibold tracking-[0.06em] text-[var(--demo-accent)]">
                    {eyebrow}
                  </p>
                )}
                <h1
                  className="mt-2.5 font-extrabold tracking-tight text-[var(--demo-text)] text-balance break-words [font-family:var(--demo-font-display)]"
                  style={{
                    fontSize: isMobile
                      ? 'clamp(1.5rem, 6.2vw, 1.9rem)'
                      : 'clamp(1.85rem, 3.8vw, 2.9rem)',
                    lineHeight: 1.12,
                  }}
                >
                  {headline}
                </h1>
                <p
                  className="mt-3.5 leading-relaxed text-[var(--demo-muted)] break-words"
                  style={{ fontSize: 'clamp(0.9rem, 1.3vw, 1.05rem)' }}
                >
                  {subheadline}
                </p>
              </>
            )}

            <div
              className={`mt-6 flex flex-wrap items-center gap-3 ${
                isCentered ? 'justify-center' : ''
              }`}
            >
              <button
                type="button"
                disabled={!interactive}
                onClick={() => onAction?.(primaryCta)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-5 py-3 text-sm font-semibold text-[var(--demo-accent-text)] transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 disabled:cursor-default disabled:hover:translate-y-0"
                style={{ boxShadow: 'var(--demo-card-elevation, var(--demo-shadow))' }}
              >
                <span className="truncate">{primaryCta}</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
              {secondaryCta && (
                <button
                  type="button"
                  disabled={!interactive}
                  onClick={() => onAction?.(secondaryCta)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-5 py-3 text-sm font-semibold text-[var(--demo-text)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--demo-accent)] disabled:cursor-default disabled:hover:translate-y-0"
                >
                  <span className="truncate">{secondaryCta}</span>
                </button>
              )}
            </div>

            {data.highlights && data.highlights.length > 0 && (
              <ul
                className={`mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--demo-border)] pt-5 text-xs text-[var(--demo-muted)] ${
                  isCentered ? 'justify-center' : ''
                }`}
              >
                {data.highlights.map((item, idx) => (
                  <li key={idx} className="inline-flex items-center gap-1.5">
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-[var(--demo-accent)]"
                      aria-hidden="true"
                    />
                    <span>{pickLocalizedText(item, lang)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {data.imageUrl && (
            <div
              className={`min-w-0 ${
                isCentered || isMobile ? 'w-full' : 'col-span-12 lg:col-span-6'
              }`}
            >
              <div
                className={`group relative w-full overflow-hidden rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] ${
                  isBentoShowcase ? 'aspect-[4/3]' : 'aspect-[16/10]'
                }`}
                style={{ boxShadow: 'var(--demo-card-elevation, var(--demo-shadow))' }}
              >
                <div className="h-full w-full transition-transform duration-300 group-hover:scale-[1.02]">
                  <DemoSafeImage
                    src={data.imageUrl}
                    alt={imageAlt}
                    width={800}
                    height={500}
                    eager
                    fallbackLabel={brandName}
                  />
                </div>

                {/* Floating Trust Caption over measured scrim */}
                {topHighlight && !isEditing && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-3.5 sm:p-4">
                    <div className="inline-flex max-w-full items-center gap-2 rounded-lg bg-black/45 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md">
                      <ShieldCheck
                        className="h-3.5 w-3.5 shrink-0 text-emerald-300"
                        aria-hidden="true"
                      />
                      <span className="truncate">{topHighlight}</span>
                    </div>
                  </div>
                )}
              </div>

              {isBentoShowcase && data.highlights && data.highlights.length >= 2 && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {data.highlights.slice(0, 2).map((hl, idx) => (
                    <div
                      key={idx}
                      className="rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--demo-text)]"
                    >
                      {pickLocalizedText(hl, lang)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
