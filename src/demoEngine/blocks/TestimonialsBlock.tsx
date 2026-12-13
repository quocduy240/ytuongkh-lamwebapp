import { pickLocalizedText, type TestimonialsBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';

export function TestimonialsBlock({
  data,
  viewport,
  lang,
}: DemoBlockProps<TestimonialsBlockData>) {
  const isMobile = viewport === 'mobile';
  const heading = pickLocalizedText(data.heading, lang);

  return (
    <section className="border-b border-[var(--demo-border)] bg-[var(--demo-surface)]">
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-5 py-9' : 'px-6 py-12 sm:px-8 sm:py-14'}`}>
        <h2 className="text-2xl font-extrabold tracking-tight text-[var(--demo-text)] text-balance [font-family:var(--demo-font-display)] sm:text-3xl">
          {heading}
        </h2>

        <div
          className={`mt-7 grid gap-5 ${
            isMobile
              ? 'grid-cols-1'
              : data.items.length === 2
                ? 'grid-cols-1 md:grid-cols-2'
                : 'grid-cols-1 md:grid-cols-3'
          }`}
        >
          {data.items.map((item, idx) => {
            const quote = pickLocalizedText(item.quote, lang);
            const role = pickLocalizedText(item.role, lang);
            const result = pickLocalizedText(item.result, lang);

            return (
              <blockquote
                key={idx}
                className="flex flex-col justify-between rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] p-5 shadow-[var(--demo-shadow)]"
              >
                <p className="text-sm leading-relaxed text-[var(--demo-text)]">“{quote}”</p>
                <footer className="mt-5 border-t border-[var(--demo-border)] pt-3.5">
                  <p className="text-sm font-bold text-[var(--demo-text)]">{item.author}</p>
                  <p className="text-xs text-[var(--demo-muted)]">{role}</p>
                  {result && (
                    <p className="mt-1.5 font-mono text-xs font-semibold text-[var(--demo-accent)] tabular-nums">
                      {result}
                    </p>
                  )}
                </footer>
              </blockquote>
            );
          })}
        </div>
      </div>
    </section>
  );
}
