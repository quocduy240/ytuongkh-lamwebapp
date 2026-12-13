import { pickLocalizedText, type GalleryBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';
import { DemoSafeImage } from './DemoSafeImage';

export function GalleryBlock({
  data,
  variant = 'grid',
  viewport,
  lang,
}: DemoBlockProps<GalleryBlockData>) {
  const isMobile = viewport === 'mobile';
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
          className={`mt-7 grid gap-4 ${
            isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {data.items.map((item, idx) => {
            const alt = pickLocalizedText(item.alt, lang);
            const caption = pickLocalizedText(item.caption, lang);
            const tag = pickLocalizedText(item.tag, lang);
            const spanWide = !isMobile && variant === 'bento' && idx === 0 && data.items.length >= 3;

            return (
              <figure
                key={idx}
                className={`overflow-hidden rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] ${
                  spanWide ? 'sm:col-span-2' : ''
                }`}
              >
                <div className={spanWide ? 'aspect-[16/9] w-full' : 'aspect-[4/3] w-full'}>
                  <DemoSafeImage
                    src={item.imageUrl}
                    alt={alt}
                    width={spanWide ? 800 : 600}
                    height={450}
                    fallbackLabel={caption || alt}
                  />
                </div>
                {(caption || tag) && (
                  <figcaption className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                    <span className="font-medium text-[var(--demo-text)]">{caption || alt}</span>
                    {tag && (
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--demo-accent)]">
                        {tag}
                      </span>
                    )}
                  </figcaption>
                )}
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}
