import { Check } from 'lucide-react';
import { pickLocalizedText, type PricingBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';

export function PricingBlock({
  data,
  viewport,
  interactive,
  lang,
  onAction,
}: DemoBlockProps<PricingBlockData>) {
  const isMobile = viewport === 'mobile';
  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);

  return (
    <section className="border-b border-[var(--demo-border)] bg-[var(--demo-surface)]">
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-5 py-9' : 'px-6 py-12 sm:px-8 sm:py-14'}`}>
        <div className="max-w-2xl">
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--demo-text)] text-balance [font-family:var(--demo-font-display)] sm:text-3xl">
            {heading}
          </h2>
          {subheading && (
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--demo-muted)]">{subheading}</p>
          )}
        </div>

        <div
          className={`mt-7 grid gap-5 ${
            isMobile
              ? 'grid-cols-1'
              : data.tiers.length === 2
                ? 'grid-cols-1 md:grid-cols-2'
                : 'grid-cols-1 md:grid-cols-3'
          }`}
        >
          {data.tiers.map((tier, idx) => {
            const name = pickLocalizedText(tier.name, lang);
            const period = pickLocalizedText(tier.period, lang);
            const description = pickLocalizedText(tier.description, lang);
            const ctaLabel = pickLocalizedText(tier.ctaLabel, lang);

            return (
              <div
                key={idx}
                className={`flex flex-col justify-between rounded-[var(--demo-radius)] border p-6 shadow-[var(--demo-shadow)] ${
                  tier.highlighted
                    ? 'border-[var(--demo-accent)] bg-[var(--demo-bg)] ring-1 ring-[var(--demo-accent)]'
                    : 'border-[var(--demo-border)] bg-[var(--demo-bg)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[var(--demo-text)] [font-family:var(--demo-font-display)]">
                      {name}
                    </h3>
                    {tier.highlighted && (
                      <span className="text-xs font-semibold text-[var(--demo-accent)]">
                        {lang === 'en' ? 'Recommended' : 'Phổ biến'}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span className="font-mono text-2xl font-extrabold text-[var(--demo-text)] tabular-nums">
                      {tier.price}
                    </span>
                    {period && <span className="text-xs text-[var(--demo-muted)]">{period}</span>}
                  </div>
                  {description && (
                    <p className="mt-2 text-xs leading-relaxed text-[var(--demo-muted)]">
                      {description}
                    </p>
                  )}

                  <ul className="mt-5 space-y-2.5 border-t border-[var(--demo-border)] pt-4 text-sm text-[var(--demo-text)]">
                    {tier.features.map((feat, fi) => (
                      <li key={fi} className="flex items-start gap-2">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--demo-accent)]"
                          aria-hidden="true"
                        />
                        <span>{pickLocalizedText(feat, lang)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={!interactive}
                  onClick={() => onAction?.(`${name} — ${ctaLabel}`)}
                  className={`mt-6 w-full rounded-[var(--demo-radius)] px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:cursor-default ${
                    tier.highlighted
                      ? 'bg-[var(--demo-accent)] text-[var(--demo-accent-text)]'
                      : 'border border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-text)]'
                  }`}
                >
                  {ctaLabel}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
