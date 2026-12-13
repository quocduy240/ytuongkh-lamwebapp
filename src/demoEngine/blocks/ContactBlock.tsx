import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { pickLocalizedText, type ContactBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';

export function ContactBlock({
  data,
  viewport,
  interactive,
  lang,
  brandName,
  onAction,
}: DemoBlockProps<ContactBlockData>) {
  const isMobile = viewport === 'mobile';
  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);
  const address = pickLocalizedText(data.address, lang);
  const hours = pickLocalizedText(data.hours, lang);
  const ctaLabel = pickLocalizedText(data.ctaLabel, lang);

  return (
    <section className="bg-[var(--demo-surface)]">
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-5 py-9' : 'px-6 py-12 sm:px-8 sm:py-14'}`}>
        <div
          className={`grid gap-6 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] p-6 shadow-[var(--demo-shadow)] ${
            isMobile ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-12 md:items-center'
          }`}
        >
          <div className={isMobile ? '' : 'md:col-span-7'}>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--demo-accent)]">
              {brandName}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--demo-text)] text-balance [font-family:var(--demo-font-display)]">
              {heading}
            </h2>
            {subheading && (
              <p className="mt-2 text-sm leading-relaxed text-[var(--demo-muted)]">{subheading}</p>
            )}
            {ctaLabel && (
              <button
                type="button"
                disabled={!interactive}
                onClick={() => onAction?.(ctaLabel)}
                className="mt-5 inline-flex items-center rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--demo-accent-text)] transition-opacity hover:opacity-90 disabled:cursor-default"
              >
                {ctaLabel}
              </button>
            )}
          </div>

          <dl
            className={`space-y-3 text-sm text-[var(--demo-text)] ${
              isMobile ? 'border-t border-[var(--demo-border)] pt-4' : 'md:col-span-5 md:border-l md:border-[var(--demo-border)] md:pl-6'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--demo-accent)]" aria-hidden="true" />
              <span>{address}</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--demo-accent)]" aria-hidden="true" />
              <span>{hours}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-[var(--demo-accent)]" aria-hidden="true" />
              <span className="font-mono font-semibold tabular-nums">{data.phoneDisplay}</span>
            </div>
            {data.zaloDisplay && (
              <div className="flex items-center gap-2.5">
                <MessageCircle
                  className="h-4 w-4 shrink-0 text-[var(--demo-accent)]"
                  aria-hidden="true"
                />
                <span className="font-mono text-xs text-[var(--demo-muted)]">{data.zaloDisplay}</span>
              </div>
            )}
            {data.emailDisplay && (
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[var(--demo-accent)]" aria-hidden="true" />
                <span className="text-xs text-[var(--demo-muted)]">{data.emailDisplay}</span>
              </div>
            )}
          </dl>
        </div>
      </div>
    </section>
  );
}
