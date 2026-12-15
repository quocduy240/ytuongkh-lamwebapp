import { useState } from 'react';
import { ArrowRight, Check, Clock3, ShieldCheck, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { trackHeroCtaClick } from '../services/analyticsService';
import type { FrontendPricingTierConfig } from '../types/ideaForm';

export type PricingScaleChoice = 'solo_shop' | 'company_clinic' | 'custom_system';

export function recommendPricingTierIndex(
  tiers: FrontendPricingTierConfig[],
  scale: PricingScaleChoice | null
): number {
  if (!scale || tiers.length === 0) return -1;

  const findByPattern = (re: RegExp) =>
    tiers.findIndex((t) =>
      re.test(`${t.websiteType || ''} ${t.nameVi || ''} ${t.nameEn || ''}`.toLowerCase())
    );

  if (scale === 'solo_shop') {
    const idx = findByPattern(/landing|portfolio|shop|ecommerce|fnb|ban-hang|ca-nhan/);
    return idx >= 0 ? idx : 0;
  }

  if (scale === 'company_clinic') {
    const idx = findByPattern(/company|corporate|booking|clinic|service|doanh-nghiep|phong-kham|dat-lich/);
    if (idx >= 0) return idx;
    const highlightedIdx = tiers.findIndex((t) => Boolean(t.highlighted));
    return highlightedIdx >= 0 ? highlightedIdx : Math.min(1, tiers.length - 1);
  }

  // custom_system
  const idx = findByPattern(/custom|webapp|system|saas|portal|he-thong|rieng/);
  return idx >= 0 ? idx : tiers.length - 1;
}

const SCALE_OPTIONS: Array<{
  id: PricingScaleChoice;
  labelVi: string;
  labelEn: string;
  hintVi: string;
  hintEn: string;
}> = [
  {
    id: 'solo_shop',
    labelVi: 'Cá nhân / Shop nhỏ',
    labelEn: 'Solo / Small Shop',
    hintVi: 'Lên nhanh · Chốt đơn qua Zalo',
    hintEn: 'Fast launch · Direct Zalo orders',
  },
  {
    id: 'company_clinic',
    labelVi: 'Công ty / Phòng khám',
    labelEn: 'Company / Clinic',
    hintVi: 'Đặt lịch · Chuẩn SEO & thương hiệu',
    hintEn: 'Booking · SEO & brand authority',
  },
  {
    id: 'custom_system',
    labelVi: 'Hệ thống / WebApp riêng',
    labelEn: 'Custom System / WebApp',
    hintVi: 'Quản trị D1 · Luồng nghiệp vụ riêng',
    hintEn: 'Admin D1 · Custom workflow',
  },
];

interface PricingGuideProps {
  onSelectPricingTier: (websiteType: string, tierName: string) => void;
}

export function PricingGuide({ onSelectPricingTier }: PricingGuideProps) {
  const { lang, siteSettings } = useAppContext();
  const isEn = lang === 'en';
  const [selectedScale, setSelectedScale] = useState<PricingScaleChoice | null>(null);

  const rawTiers: FrontendPricingTierConfig[] = siteSettings.frontendCms?.pricingTiers || [];
  const activeTiers = rawTiers.filter((tier) => {
    if (tier.enabled === false) return false;
    const priceLabel = (isEn ? tier.priceLabelEn || tier.priceLabelVi : tier.priceLabelVi).trim();
    const name = (isEn ? tier.nameEn || tier.nameVi : tier.nameVi).trim();
    return priceLabel.length > 0 && name.length > 0;
  });

  // Hide the entire section when admin has not configured pricing data yet
  if (activeTiers.length === 0) return null;

  const recommendedIndex = recommendPricingTierIndex(activeTiers, selectedScale);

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
            ? 'Pick your scale below to highlight the closest tier and receive a working Demo first at $0.'
            : 'Chọn nhanh quy mô bên dưới để xem gói phù hợp nhất và nhận bản Demo chạy thật 0đ trước khi quyết định.'}
        </p>
      </div>

      {/* Mini-Quiz 10s: Guided Scale Picker */}
      <div
        data-testid="pricing-scale-picker"
        className="mt-6 rounded-2xl border border-slate-200/90 bg-slate-50/80 p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
              {isEn ? '10-second selector · Choose your scale' : 'Chọn nhanh 10 giây · Quy mô của anh/chị?'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEn
                ? 'Click one option to highlight the right package automatically.'
                : 'Bấm 1 mục để hệ thống tự gợi ý gói tiết kiệm và đúng nhu cầu nhất.'}
            </p>
          </div>
          {selectedScale && (
            <button
              type="button"
              onClick={() => setSelectedScale(null)}
              className="self-start text-xs font-semibold text-slate-500 underline-offset-4 hover:text-[#0B192C] hover:underline sm:self-center"
            >
              {isEn ? 'Show all equally' : 'Bỏ chọn'}
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label={isEn ? 'Business scale' : 'Quy mô triển khai'}
          className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3"
        >
          {SCALE_OPTIONS.map((opt) => {
            const active = selectedScale === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`pricing-scale-${opt.id}`}
                aria-pressed={active}
                onClick={() => setSelectedScale(active ? null : opt.id)}
                className={`flex min-h-[52px] flex-col items-start justify-center rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                  active
                    ? 'border-[#C8102E] bg-white shadow-sm ring-1 ring-[#C8102E]/20'
                    : 'border-slate-200 bg-white/80 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <span
                  className={`text-xs sm:text-sm font-bold ${
                    active ? 'text-[#C8102E]' : 'text-[#0B192C]'
                  }`}
                >
                  {isEn ? opt.labelEn : opt.labelVi}
                </span>
                <span className="mt-0.5 text-[11px] text-slate-500">
                  {isEn ? opt.hintEn : opt.hintVi}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pricing Tier Cards */}
      <div className={`mt-6 grid gap-4 sm:gap-5 ${gridColsClass}`}>
        {activeTiers.map((tier, idx) => {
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

          const isQuizRecommended = recommendedIndex === idx;
          const isEmphasized = isQuizRecommended || (!selectedScale && Boolean(tier.highlighted));

          return (
            <article
              key={tier.id}
              data-testid={`pricing-tier-card-${idx}`}
              data-recommended={isQuizRecommended ? 'true' : 'false'}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-5 sm:p-6 transition-all ${
                isQuizRecommended
                  ? 'border-[#C8102E] ring-1 ring-[#C8102E]/20 shadow-md'
                  : isEmphasized
                    ? 'border-[#0B192C] shadow-md'
                    : selectedScale
                      ? 'border-slate-200/80 opacity-85 hover:opacity-100'
                      : 'border-slate-200/90 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-base font-extrabold tracking-tight text-[#0B192C]">
                    {name}
                  </h3>
                  {isQuizRecommended ? (
                    <span
                      data-testid="pricing-best-match-label"
                      className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-[#C8102E]"
                    >
                      {isEn ? 'Best match' : 'Phù hợp nhất với bạn'}
                    </span>
                  ) : (
                    tier.highlighted && (
                      <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {isEn ? 'Popular' : 'Phổ biến'}
                      </span>
                    )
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
                    {features.map((feat, featIdx) => (
                      <li
                        key={`${tier.id}-f-${featIdx}`}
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

              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleSelect(tier)}
                  className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    isEmphasized
                      ? 'bg-[#C8102E] text-white hover:bg-[#A50D26]'
                      : 'bg-[#0B192C] text-white hover:bg-[#162C46]'
                  }`}
                >
                  <span>{isEn ? 'Get a Demo like this' : 'Nhận Demo loại này'}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>

                {/* Cam kết 3 Không */}
                <p className="text-center text-[11px] leading-snug text-slate-500">
                  {isEn
                    ? '$0 Demo first · No deposit if unsatisfied · Clean source handoff'
                    : '0đ Demo trước · Không đúng ý không cọc · Bàn giao mã nguồn sạch'}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Compact TCO Comparison: Traditional Cheap Web vs DemoWeb0đ Cloudflare Edge */}
      <div
        data-testid="pricing-tco-comparison"
        className="mt-8 rounded-2xl border border-slate-200/90 bg-white overflow-hidden"
      >
        <div className="border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0B192C]" aria-hidden="true" />
            <h3 className="font-display text-sm sm:text-base font-extrabold text-[#0B192C]">
              {isEn
                ? 'Real 12-Month Ownership Cost (TCO Comparison)'
                : 'So sánh Chi phí Sở hữu Thực tế sau 12 tháng'}
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            {isEn ? 'Transparent architecture, no hidden server lock-in' : 'Minh bạch chi phí vận hành dài hạn'}
          </span>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-200/80 md:grid-cols-2 md:divide-x md:divide-y-0">
          {/* Traditional Cheap Web */}
          <div className="p-5 space-y-3 bg-slate-50/50">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {isEn ? 'Traditional Low-Cost Web' : 'Web giá rẻ truyền thống'}
            </p>
            <ul className="space-y-2.5 text-xs leading-relaxed text-slate-600">
              <li className="flex items-start gap-2">
                <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Annual shared-hosting & SSL renewals (1.5M–3.5M VND/year) with slow 3–5s mobile loads.'
                    : 'Tốn phí gia hạn hosting & SSL hằng năm (1,5–3,5 triệu/năm), tải chậm 3–5 giây trên di động.'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Requires 50% deposit upfront before seeing any interactive layout.'
                    : 'Phải đặt cọc trước 50% khi chưa thấy giao diện thật, dễ lệch kỳ vọng.'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Plugin conflicts, manual security patching, and locked proprietary themes.'
                    : 'Dễ lỗi plugin, tự lo bảo trì bảo mật và khó chuyển đổi nhà cung cấp về sau.'}
                </span>
              </li>
            </ul>
          </div>

          {/* DemoWeb0đ Cloudflare Edge */}
          <div className="p-5 space-y-3 bg-white">
            <p className="text-xs font-bold uppercase tracking-wider text-[#C8102E]">
              {isEn ? 'DemoWeb0đ · Cloudflare Edge Architecture' : 'Kiến trúc DemoWeb0đ · Cloudflare Edge'}
            </p>
            <ul className="space-y-2.5 text-xs leading-relaxed text-[#0B192C]">
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 stroke-[2.5]" aria-hidden="true" />
                <span>
                  {isEn
                    ? '$0 base server cost on Cloudflare Edge with < 150ms response speed & free auto-SSL.'
                    : '0đ phí máy chủ cơ bản trên Cloudflare Edge · Tốc độ phản hồi < 150ms & SSL tự động.'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 stroke-[2.5]" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Inspect & test your tailored live Demo first — deposit only when fully satisfied.'
                    : 'Có bản Demo chạy thật đúng ngành để bấm thử trước — ưng ý mới đặt cọc triển khai.'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 stroke-[2.5]" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Clean TypeScript + React codebase handed over cleanly with no hidden lock-in.'
                    : 'Bàn giao mã nguồn sạch, sẵn chuẩn SEO & mở rộng tính năng đặt lịch/bán hàng không giới hạn.'}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <p className="mt-5 text-xs sm:text-sm text-slate-500">
        {isEn
          ? 'Final pricing is confirmed only after you inspect your Demo. Annual maintenance fees are quoted clearly upfront.'
          : 'Giá chốt sau khi bạn xem Demo. Phí duy trì hằng năm báo rõ trước.'}
      </p>
    </section>
  );
}

