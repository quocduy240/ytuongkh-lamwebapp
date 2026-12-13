import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { pickLocalizedText, type FaqBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';

export function FaqBlock({ data, viewport, interactive, lang }: DemoBlockProps<FaqBlockData>) {
  const isMobile = viewport === 'mobile';
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);

  return (
    <section className="border-b border-[var(--demo-border)] bg-[var(--demo-bg)]">
      <div className={`mx-auto max-w-4xl ${isMobile ? 'px-5 py-9' : 'px-6 py-12 sm:px-8 sm:py-14'}`}>
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--demo-text)] text-balance [font-family:var(--demo-font-display)] sm:text-3xl">
            {heading}
          </h2>
          {subheading && (
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--demo-muted)]">{subheading}</p>
          )}
        </div>

        <div className="mt-7 divide-y divide-[var(--demo-border)] rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)]">
          {data.items.map((item, idx) => {
            const isOpen = interactive ? openIndex === idx : idx === 0;
            const question = pickLocalizedText(item.question, lang);
            const answer = pickLocalizedText(item.answer, lang);

            return (
              <div key={idx}>
                <button
                  type="button"
                  disabled={!interactive}
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex((prev) => (prev === idx ? null : idx))}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[var(--demo-text)] disabled:cursor-default"
                >
                  <span>{question}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[var(--demo-muted)] transition-transform ${
                      isOpen ? 'rotate-180 text-[var(--demo-accent)]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm leading-relaxed text-[var(--demo-muted)]">
                    {answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
