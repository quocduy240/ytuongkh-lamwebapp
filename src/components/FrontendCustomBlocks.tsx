import { ArrowUpRight, Sparkles } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import type { FrontendCustomBlockConfig } from '../types/ideaForm';

interface FrontendCustomBlocksProps {
  placement: FrontendCustomBlockConfig['placement'];
  onFallbackAction?: () => void;
}

export function sanitizeSafeHref(raw?: string): string {
  const value = String(raw || '').trim();
  if (!value) return '#bieu-mau';
  if (
    value.startsWith('#') ||
    value.startsWith('/') ||
    /^https?:\/\//i.test(value) ||
    /^mailto:/i.test(value) ||
    /^tel:/i.test(value)
  ) {
    return value;
  }
  return '#bieu-mau';
}

export function FrontendCustomBlocks({
  placement,
  onFallbackAction,
}: FrontendCustomBlocksProps) {
  const { lang, siteSettings } = useAppContext();
  const isEn = lang === 'en';
  const cms = siteSettings.frontendCms;
  if (cms?.sectionVisibility?.showCustomBlocks === false) return null;

  const blocks = (cms?.customBlocks || []).filter(
    (b) => b.enabled !== false && b.placement === placement
  );

  if (blocks.length === 0) return null;

  return (
    <div className="mx-auto my-6 max-w-6xl space-y-4 px-3.5 sm:my-8 sm:px-6 lg:px-8">
      {blocks.map((block) => {
        const badge = isEn ? block.badgeEn || block.badgeVi : block.badgeVi || block.badgeEn;
        const title = isEn ? block.titleEn || block.titleVi : block.titleVi || block.titleEn;
        const body = isEn ? block.bodyEn || block.bodyVi : block.bodyVi || block.bodyEn;
        const ctaLabel = isEn
          ? block.ctaLabelEn || block.ctaLabelVi
          : block.ctaLabelVi || block.ctaLabelEn;
        const safeHref = sanitizeSafeHref(block.ctaHref);
        const isExternal = /^https?:\/\//i.test(safeHref);

        const toneClasses =
          block.tone === 'navy'
            ? 'border-[#0B192C] bg-[#0B192C] text-white'
            : block.tone === 'accent'
              ? 'border-[#C8102E]/25 bg-gradient-to-r from-[#FFF5F6] via-white to-[#FFF8F8] text-[#0B192C]'
              : 'border-slate-200 bg-white text-[#0B192C]';

        return (
          <section
            key={block.id}
            aria-label={title}
            className={`overflow-hidden rounded-2xl border p-5 shadow-xs sm:p-7 ${toneClasses}`}
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                {badge && (
                  <p
                    className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] ${
                      block.tone === 'navy' ? 'text-sky-300' : 'text-[#C8102E]'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{badge}</span>
                  </p>
                )}
                <h2 className="mt-1.5 font-display text-xl font-extrabold tracking-tight sm:text-2xl">
                  {title}
                </h2>
                {body && (
                  <p
                    className={`mt-2 max-w-3xl text-sm leading-relaxed ${
                      block.tone === 'navy' ? 'text-slate-200' : 'text-slate-600'
                    }`}
                  >
                    {body}
                  </p>
                )}
              </div>

              {ctaLabel && (
                <div className="shrink-0">
                  {safeHref === '#bieu-mau' && onFallbackAction ? (
                    <button
                      type="button"
                      onClick={onFallbackAction}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition-colors ${
                        block.tone === 'navy'
                          ? 'bg-[#C8102E] text-white hover:bg-[#A60D26]'
                          : 'bg-[#0B192C] text-white hover:bg-[#162C46]'
                      }`}
                    >
                      <span>{ctaLabel}</span>
                      <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  ) : (
                    <a
                      href={safeHref}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer' : undefined}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition-colors ${
                        block.tone === 'navy'
                          ? 'bg-[#C8102E] text-white hover:bg-[#A60D26]'
                          : 'bg-[#0B192C] text-white hover:bg-[#162C46]'
                      }`}
                    >
                      <span>{ctaLabel}</span>
                      <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
