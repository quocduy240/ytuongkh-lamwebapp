import { useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { pickLocalizedText, type ProductGridBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';
import { DemoSafeImage } from './DemoSafeImage';

export function ProductGridBlock({
  data,
  viewport,
  interactive,
  lang,
  onAction,
}: DemoBlockProps<ProductGridBlockData>) {
  const isMobile = viewport === 'mobile';
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);

  return (
    <section className="border-b border-[var(--demo-border)] bg-[var(--demo-bg)]">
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
            isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {data.products.map((product) => {
            const name = pickLocalizedText(product.name, lang);
            const category = pickLocalizedText(product.category, lang);
            const unit = pickLocalizedText(product.unit, lang);
            const summary = pickLocalizedText(product.summary, lang);
            const imageAlt = pickLocalizedText(product.imageAlt, lang) || name;
            const isAdded = selectedId === product.id;

            return (
              <article
                key={product.id}
                className="flex flex-col overflow-hidden rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] shadow-[var(--demo-shadow)]"
              >
                {product.imageUrl && (
                  <div className="aspect-[4/3] w-full overflow-hidden border-b border-[var(--demo-border)]">
                    <DemoSafeImage
                      src={product.imageUrl}
                      alt={imageAlt}
                      width={600}
                      height={450}
                      fallbackLabel={name}
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    {category && (
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--demo-accent)]">
                        {category}
                      </p>
                    )}
                    <h3 className="mt-1 text-base font-bold text-[var(--demo-text)] [font-family:var(--demo-font-display)]">
                      {name}
                    </h3>
                    {summary && (
                      <p className="mt-2 text-xs leading-relaxed text-[var(--demo-muted)]">
                        {summary}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--demo-border)] pt-3.5">
                    <div>
                      <span className="font-mono text-sm font-extrabold text-[var(--demo-text)] tabular-nums">
                        {product.price}
                      </span>
                      {unit && (
                        <span className="ml-1 text-xs text-[var(--demo-muted)]">/ {unit}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!interactive}
                      onClick={() => {
                        setSelectedId(product.id);
                        onAction?.(name);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--demo-accent-text)] transition-opacity hover:opacity-90 disabled:cursor-default"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {isAdded
                          ? lang === 'en'
                            ? 'Selected'
                            : 'Đã chọn thử'
                          : lang === 'en'
                            ? 'Preview add'
                            : 'Chọn thử'}
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
