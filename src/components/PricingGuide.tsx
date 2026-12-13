import { ArrowRight, Check, Clock3 } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { trackHeroCtaClick } from '../services/analyticsService';
import type { FrontendPricingTierConfig } from '../types/ideaForm';

interface PricingGuideProps {
  onSelectPricingTier: (websiteType: string, tierName: string) => void;
}

export function PricingGuide({ onSelectPricingTier }: PricingGuideProps) {
  const { lang, siteSettings } = useAppContext();
  const isEn = lang === 'en';

  const rawTiers: FrontendPricingTierConfig[] = siteSettings.frontendCms?.pricingTiers || [];
  const activeTiers = rawTiers.filter((tier) => {
    if (tier.enabled === false) return false;
    const priceLabel = (isEn ? tier.priceLabelEn || tier.priceLabelVi : tier.priceLabelVi).trim();
    const name = (isEn ? tier.nameEn || tier.nameVi : tier.nameVi).trim();
    return priceLabel.length > 0 && name.length > 0;
  });

  // Hide the entire section when admin has not configured pricing data yet
  if (activeTiers.length === 0) return null;

  const gridColsClass =
    activeTiers.length === 1
      ? 'grid-cols-1 max-w-md'
      : activeTiers.length === 2
        ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl'
        : activeTiers.length === 3
          ? 'grid-cols-1 md:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  const handleSelect = (tier: FrontendPricingTierConfig) => {
    const safeType = (tier.websiteType || 'custom_webapp').trim();
    const tierName = (isEn ? tier.nameEn || tier.nameVi : tier.nameVi).trim();
    trackHeroCtaClick(`pricing_${safeType}`, lang);
    onSelectPricingTier(safeType, tierName);
  };

  return (
    <section
      id="bang-gia"
      aria-labelledby="pricing-guide-heading"
      className="no-print mx-auto max-w-6xl px-3.5 py-12 sm:px-6 sm:py-16 lg:px-8 scroll-mt-16 sm:scroll-mt-20"
    >
      <div className="max-w-2xl border-b border-slate-200/80 pb-5">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#C8102E]">
          {isEn ? 'Reference Pricing' : 'Khoảng giá tham khảo'}
        </p>
        <h2
          id="pricing-guide-heading"
          className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#0B192C] sm:text-3xl text-balance"
        >
          {isEn
            ? 'Clear investment ranges by website type'
            : 'Chi phí minh bạch theo từng loại hình website'}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {isEn
            ? 'Pick the category closest to your need to receive a tailored working Demo first at $0.'
            : 'Chọn nhóm gần nhất với nhu cầu của bạn để nhận bản Demo chạy thật 0đ trước khi quyết định.'}
        </p>
      </div>

      <div className={`mt-7 grid gap-4 sm:gap-5 ${gridColsClass}`}>
        {activeTiers.map((tier) => {
          const name = (isEn ? tier.nameEn || tier.nameVi : tier.nameVi).trim();
          const priceLabel = (
            isEn ? tier.priceLabelEn || tier.priceLabelVi : tier.priceLabelVi
          ).trim();
          const timeline = (isEn ? tier.timelineEn || tier.timelineVi : tier.timelineVi).trim();
          const features = (
            isEn && tier.featuresEn.length > 0 ? tier.featuresEn : tier.featuresVi
          )
            .map((f) => f.trim())
            .filter(Boolean)
            .slice(0, 4);

          return (
            <article
              key={tier.id}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-5 sm:p-6 transition-colors ${
                tier.highlighted
                  ? 'border-[#0B192C] shadow-md'
                  : 'border-slate-200/90 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-base font-extrabold tracking-tight text-[#0B192C]">
                    {name}
                  </h3>
                  {tier.highlighted && (
                    <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-[#C8102E]">
                      {isEn ? 'Popular' : 'Phổ biến'}
                    </span>
                  )}
                </div>

                <p className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[#C8102E] tabular-nums">
                  {priceLabel}
                </p>

                {timeline.length > 0 && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Clock3 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>{timeline}</span>
                  </p>
                )}

                {features.length > 0 && (
                  <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                    {features.map((feat, idx) => (
                      <li
                        key={`${tier.id}-f-${idx}`}
                        className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"
                      >
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 stroke-[2.5]"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleSelect(tier)}
                className={`mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  tier.highlighted
                    ? 'bg-[#C8102E] text-white hover:bg-[#A50D26]'
                    : 'bg-[#0B192C] text-white hover:bg-[#162C46]'
                }`}
              >
                <span>{isEn ? 'Get a Demo like this' : 'Nhận Demo loại này'}</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </article>
          );
        })}
      </div>

      <p className="mt-5 text-xs sm:text-sm text-slate-500">
        {isEn
          ? 'Final pricing is confirmed only after you inspect your Demo. Annual maintenance fees are quoted clearly upfront.'
          : 'Giá chốt sau khi bạn xem Demo. Phí duy trì hằng năm báo rõ trước.'}
      </p>
    </section>
  );
}
