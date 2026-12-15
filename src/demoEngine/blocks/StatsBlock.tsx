import { pickLocalizedText, type StatsBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';

export function StatsBlock({ data, viewport, lang }: DemoBlockProps<StatsBlockData>) {
  const isMobile = viewport === 'mobile';
  const heading = pickLocalizedText(data.heading, lang);
  const colsClass = isMobile
    ? 'grid-cols-2'
    : data.items.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-2 lg:grid-cols-4';

  return (
    <section className="overflow-x-clip border-b border-[var(--demo-border)] bg-[var(--demo-surface)]">
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-4 py-7' : 'px-5 py-10 sm:px-8'}`}>
        {heading && (
          <h2 className="mb-5 text-xs font-semibold tracking-[0.08em] text-[var(--demo-muted)]">
            {heading}
          </h2>
        )}
        <div className={`grid gap-3 sm:gap-4 ${colsClass}`}>
          {data.items.map((item, idx) => (
            <div
              key={idx}
              className="min-w-0 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] p-3.5 sm:p-5"
            >
              <p
                className="font-mono font-extrabold tracking-tight text-[var(--demo-accent)] tabular-nums break-words"
                style={{ fontSize: 'clamp(1.25rem, 3vw, 1.875rem)', lineHeight: 1.15 }}
              >
                {item.value}
              </p>
              <p className="mt-1.5 text-xs font-semibold text-[var(--demo-text)] sm:text-sm">
                {pickLocalizedText(item.label, lang)}
              </p>
              {item.detail && (
                <p className="mt-1 text-xs leading-relaxed text-[var(--demo-muted)]">
                  {pickLocalizedText(item.detail, lang)}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
