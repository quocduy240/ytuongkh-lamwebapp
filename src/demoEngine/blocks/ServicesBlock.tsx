import { pickLocalizedText, type ServicesBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';
import { DemoSafeImage } from './DemoSafeImage';

export function ServicesBlock({
  data,
  variant = 'grid',
  viewport,
  lang,
}: DemoBlockProps<ServicesBlockData>) {
  const isMobile = viewport === 'mobile';
  const isNumbered = variant === 'numbered';
  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);

  return (
    <section className="overflow-x-clip border-b border-[var(--demo-border)] bg-[var(--demo-bg)]">
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-4 py-8' : 'px-5 py-12 sm:px-8 sm:py-14'}`}>
        <div className="max-w-2xl">
          <h2
            className="font-extrabold tracking-tight text-[var(--demo-text)] text-balance break-words [font-family:var(--demo-font-display)]"
            style={{ fontSize: 'clamp(1.375rem, 2.8vw, 1.95rem)', lineHeight: 1.2 }}
          >
            {heading}
          </h2>
          {subheading && (
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--demo-muted)]">{subheading}</p>
          )}
        </div>

        <div
          className={`mt-7 grid gap-4 sm:gap-5 ${
            isMobile
              ? 'grid-cols-1'
              : isNumbered
                ? 'grid-cols-1 md:grid-cols-2'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {data.items.map((item, idx) => {
            const title = pickLocalizedText(item.title, lang);
            const description = pickLocalizedText(item.description, lang);
            const imageAlt = pickLocalizedText(item.imageAlt, lang) || title;
            const numPrefix = String(idx + 1).padStart(2, '0');

            return (
              <article
                key={idx}
                className="flex min-w-0 flex-col overflow-hidden rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] shadow-[var(--demo-shadow)] transition-transform duration-200 hover:-translate-y-0.5"
              >
                {item.imageUrl && (
                  <div className="aspect-[16/10] w-full overflow-hidden border-b border-[var(--demo-border)]">
                    <DemoSafeImage
                      src={item.imageUrl}
                      alt={imageAlt}
                      width={640}
                      height={400}
                      fallbackLabel={title}
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="text-base font-bold text-[var(--demo-text)] [font-family:var(--demo-font-display)]">
                        {isNumbered && (
                          <span className="mr-2 font-mono text-xs font-semibold text-[var(--demo-accent)] tabular-nums">
                            {numPrefix}.
                          </span>
                        )}
                        {title}
                      </h3>
                      {item.duration && (
                        <span className="shrink-0 font-mono text-xs text-[var(--demo-muted)] tabular-nums">
                          {item.duration}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--demo-muted)]">
                      {description}
                    </p>
                  </div>

                  {item.priceLabel && (
                    <div className="mt-4 border-t border-[var(--demo-border)] pt-3">
                      <span className="font-mono text-sm font-bold text-[var(--demo-accent)] tabular-nums">
                        {item.priceLabel}
                      </span>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
