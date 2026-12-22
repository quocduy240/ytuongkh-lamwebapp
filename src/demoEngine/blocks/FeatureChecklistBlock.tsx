import { useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Cloud, Layers, ShieldCheck } from 'lucide-react';
import {
  CF_BINDING_LABELS,
  FEATURE_GROUP_META,
  estimateSelectedFeaturesPriceAndEta,
  formatCompactVndPrice,
  getAdvancedFeaturesForIndustry,
  getPopularCoreFeatures,
  isFeatureRecommendedForIndustry,
  type BlueprintFeatureGroup,
  type BlueprintFeatureSpec,
} from '../../data/demoFeatureCatalog';
import type { DemoViewportMode } from '../../types/demoEngine';
import type { Language } from '../../types/ideaForm';

export interface FeatureChecklistBlockProps {
  slug: string;
  suggestedWebsiteType?: string;
  viewport: DemoViewportMode;
  lang: Language;
  selectedFeatureIds: string[];
  onToggleFeature: (featureId: string) => void;
  onApplySelection?: () => void;
}

type GroupFilter = 'all' | BlueprintFeatureGroup;

const GROUP_FILTER_ORDER: readonly GroupFilter[] = [
  'all',
  'conversion',
  'operations',
  'retention',
  'cloudflare_infra',
];

export function FeatureChecklistBlock({
  slug,
  suggestedWebsiteType,
  viewport,
  lang,
  selectedFeatureIds,
  onToggleFeature,
  onApplySelection,
}: FeatureChecklistBlockProps) {
  const isEn = lang === 'en';
  const isMobile = viewport === 'mobile';
  const [activeTier, setActiveTier] = useState<'advanced' | 'popular'>('advanced');
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [techExpandedIds, setTechExpandedIds] = useState<Record<string, boolean>>({});

  const popularFeatures = useMemo(() => getPopularCoreFeatures(), []);
  const advancedFeatures = useMemo(
    () => getAdvancedFeaturesForIndustry(slug, suggestedWebsiteType),
    [slug, suggestedWebsiteType]
  );

  const visibleAdvanced = useMemo(() => {
    if (groupFilter === 'all') return advancedFeatures;
    return advancedFeatures.filter((item) => item.group === groupFilter);
  }, [advancedFeatures, groupFilter]);

  const selectedSet = useMemo(() => new Set(selectedFeatureIds), [selectedFeatureIds]);
  const liveEstimate = useMemo(
    () => estimateSelectedFeaturesPriceAndEta(selectedFeatureIds),
    [selectedFeatureIds]
  );

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleTechExpand = (id: string) => {
    setTechExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderFeatureCard = (item: BlueprintFeatureSpec, isCore: boolean) => {
    const isExpanded = Boolean(expandedIds[item.id]);
    const isChecked = isCore || selectedSet.has(item.id);
    const isRecommended =
      !isCore && isFeatureRecommendedForIndustry(item, slug, suggestedWebsiteType);
    const groupMeta = FEATURE_GROUP_META[item.group];
    const title = isEn ? item.titleEn : item.title;
    const shortDesc = isEn ? item.shortDescEn : item.shortDescVi;
    const detailExplain = isEn ? item.detailExplainEn : item.detailExplainVi;
    const userFlow = isEn ? item.userFlowExampleEn : item.userFlowExampleVi;

    return (
      <article
        key={item.id}
        data-testid={`feature-checklist-item-${item.id}`}
        className="overflow-hidden rounded-[var(--demo-radius)] border transition-colors duration-200"
        style={{
          backgroundColor: 'var(--demo-bg)',
          borderColor:
            !isCore && isChecked ? 'var(--demo-accent)' : 'var(--demo-border)',
          boxShadow: !isCore && isChecked ? 'var(--demo-card-elevation, var(--demo-shadow))' : undefined,
        }}
      >
        <div className={`flex items-start gap-3 ${isMobile ? 'p-3.5' : 'p-4 sm:p-5'}`}>
          {/* Left status / interactive checkbox (min 44x44 touch target) */}
          {isCore ? (
            <span
              aria-label={isEn ? 'Included standard feature' : 'Tính năng tiêu chuẩn đã bao gồm'}
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-600"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
            </span>
          ) : (
            <button
              type="button"
              role="checkbox"
              aria-checked={isChecked}
              aria-label={
                isEn ? `Select feature ${title}` : `Chọn tính năng nâng cao ${title}`
              }
              data-testid={`feature-checkbox-${item.id}`}
              onClick={() => onToggleFeature(item.id)}
              className="flex h-11 w-11 -ml-1.5 -mt-1 shrink-0 items-center justify-center rounded-lg focus-visible:outline-2"
            >
              <span
                className="flex h-5 w-5 items-center justify-center rounded border transition-colors"
                style={{
                  backgroundColor: isChecked ? 'var(--demo-accent)' : 'transparent',
                  borderColor: isChecked ? 'var(--demo-accent)' : 'var(--demo-border)',
                  color: 'var(--demo-accent-text)',
                }}
              >
                {isChecked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              </span>
            </button>
          )}

          {/* Middle title + quiet metadata + 1-line summary */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-[var(--demo-muted)]">
              <span className="text-[var(--demo-accent)] font-semibold">
                {isEn ? groupMeta.labelEn : groupMeta.labelVi}
              </span>
              {isRecommended && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{isEn ? 'Recommended for this industry' : 'Phù hợp ngành này'}</span>
                </>
              )}
              {isCore && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{isEn ? 'Included at $0' : 'Có sẵn mặc định'}</span>
                </>
              )}
            </div>

            <h3 className="mt-1 text-sm font-bold leading-snug text-[var(--demo-text)] sm:text-[15px] [font-family:var(--demo-font-display)] break-words">
              {title}
            </h3>

            <p className="mt-1 text-xs leading-relaxed text-[var(--demo-text)] sm:text-[13px] font-medium">
              {!isEn && item.businessOutcomeVi ? item.businessOutcomeVi : shortDesc}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span
                className="inline-flex items-center rounded border px-2 py-0.5 tabular-nums"
                style={{
                  borderColor: 'var(--demo-border)',
                  backgroundColor: 'var(--demo-surface)',
                  color: isCore ? '#059669' : 'var(--demo-accent)',
                }}
              >
                {isCore || !item.estPriceDeltaVnd
                  ? isEn
                    ? 'Included (0đ)'
                    : '0đ · Đã bao gồm'
                  : `+${formatCompactVndPrice(item.estPriceDeltaVnd)}`}
              </span>
              {!isCore && (item.estDaysDelta ?? 0) > 0 && (
                <span className="text-[var(--demo-muted)] tabular-nums">
                  {isEn ? `+${item.estDaysDelta}d delivery` : `+${item.estDaysDelta} ngày triển khai`}
                </span>
              )}
            </div>
          </div>

          {/* Right expand toggle (min 44px touch target) */}
          <button
            type="button"
            aria-expanded={isExpanded}
            data-testid={`feature-expand-${item.id}`}
            onClick={() => toggleExpand(item.id)}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[var(--demo-muted)] hover:text-[var(--demo-text)] transition-colors whitespace-nowrap"
          >
            <span className={isMobile ? 'sr-only' : 'hidden sm:inline'}>
              {isExpanded
                ? isEn
                  ? 'Hide'
                  : 'Thu gọn'
                : isEn
                  ? 'Details'
                  : 'Xem chi tiết'}
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                isExpanded ? 'rotate-180 text-[var(--demo-accent)]' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Accordion detail panel */}
        {isExpanded && (
          <div
            data-testid={`feature-detail-${item.id}`}
            className="border-t border-[var(--demo-border)] bg-[var(--demo-surface)] px-4 py-4 text-xs leading-relaxed sm:px-5"
          >
            <div className={`grid gap-3.5 ${isMobile ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
              <div className="space-y-2.5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--demo-accent)]">
                    {isEn ? 'Business impact' : 'Lợi ích thực tế cho doanh nghiệp'}
                  </p>
                  <p className="mt-1 text-[var(--demo-text)]">{item.businessImpact}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--demo-muted)]">
                    {isEn ? 'How it works' : 'Cách tính năng hoạt động'}
                  </p>
                  <p className="mt-1 text-[var(--demo-muted)]">{detailExplain}</p>
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--demo-muted)]">
                    {isEn ? 'Live user flow example' : 'Ví dụ luồng chạy thực tế'}
                  </p>
                  <p className="mt-1 text-[var(--demo-text)]">{userFlow}</p>
                </div>

                {item.cfBindings && item.cfBindings.length > 0 && (
                  <div className="pt-1">
                    <button
                      type="button"
                      data-testid={`feature-tech-toggle-${item.id}`}
                      aria-expanded={Boolean(techExpandedIds[item.id])}
                      onClick={() => toggleTechExpand(item.id)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--demo-muted)] hover:text-[var(--demo-text)] transition-colors"
                    >
                      <Cloud className="h-3.5 w-3.5 text-[var(--demo-accent)]" aria-hidden="true" />
                      <span>
                        {isEn ? 'View technical architecture' : 'Xem kiến trúc kỹ thuật'}
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${
                          techExpandedIds[item.id] ? 'rotate-180 text-[var(--demo-accent)]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {techExpandedIds[item.id] && (
                      <div
                        data-testid={`feature-tech-panel-${item.id}`}
                        className="mt-2 flex flex-wrap items-center gap-1.5"
                      >
                        {item.cfBindings.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center rounded border border-[var(--demo-border)] bg-[var(--demo-bg)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--demo-text)]"
                          >
                            {CF_BINDING_LABELS[tag]}
                          </span>
                        ))}
                        <span className="font-mono text-[11px] text-[var(--demo-muted)]">
                          · {item.cleanArchModule}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <section
      id="demo-sec-feature-checklist"
      data-testid="demo-feature-checklist"
      className="scroll-mt-28 border-b border-[var(--demo-border)] bg-[var(--demo-surface)]"
    >
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-4 py-9' : 'px-5 py-12 sm:px-8 sm:py-16'}`}>
        {/* Header & Tier Segmented Switcher */}
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--demo-accent)]">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Full-Stack Capability Checklist'
                  : 'Checklist tính năng thực tế trên bản chính thức'}
              </span>
            </p>
            <h2
              className="mt-2 font-extrabold tracking-tight text-[var(--demo-text)] text-balance [font-family:var(--demo-font-display)]"
              style={{ fontSize: 'clamp(1.375rem, 2.8vw, 2rem)', lineHeight: 1.2 }}
            >
              {isEn
                ? 'Standard Core & Optional Advanced Modules'
                : 'Tính năng Phổ biến & Mô-đun Nâng cao tùy chọn'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--demo-muted)]">
              {isEn
                ? 'Inspect every capability below, expand to see how it runs on Cloudflare Edge, and tick any advanced modules to include in your $0 quote.'
                : 'Bấm "Xem chi tiết" từng mục để hiểu lợi ích vận hành và hạ tầng Cloudflare. Tick chọn các tính năng nâng cao bạn muốn đưa vào phiếu báo giá 0đ.'}
            </p>
          </div>

          {/* Interactive Tier Switcher */}
          <div
            role="tablist"
            aria-label={isEn ? 'Feature tiers' : 'Nhóm tính năng'}
            className="inline-flex w-full shrink-0 items-center gap-1 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] p-1 sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTier === 'advanced'}
              data-testid="feature-tab-advanced"
              onClick={() => setActiveTier('advanced')}
              className="flex-1 min-h-[40px] rounded-[calc(var(--demo-radius)-4px)] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap sm:flex-initial"
              style={
                activeTier === 'advanced'
                  ? {
                      backgroundColor: 'var(--demo-accent)',
                      color: 'var(--demo-accent-text)',
                    }
                  : { color: 'var(--demo-muted)' }
              }
            >
              {isEn
                ? `Advanced (${advancedFeatures.length})`
                : `Nâng cao (${advancedFeatures.length})`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTier === 'popular'}
              data-testid="feature-tab-popular"
              onClick={() => setActiveTier('popular')}
              className="flex-1 min-h-[40px] rounded-[calc(var(--demo-radius)-4px)] px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap sm:flex-initial"
              style={
                activeTier === 'popular'
                  ? {
                      backgroundColor: 'var(--demo-accent)',
                      color: 'var(--demo-accent-text)',
                    }
                  : { color: 'var(--demo-muted)' }
              }
            >
              {isEn
                ? `Standard Core (${popularFeatures.length})`
                : `Phổ biến có sẵn (${popularFeatures.length})`}
            </button>
          </div>
        </div>

        {/* 4 Group Filters when viewing Advanced */}
        {activeTier === 'advanced' && (
          <div
            role="group"
            aria-label={isEn ? 'Filter advanced modules' : 'Lọc theo nhóm tính năng nâng cao'}
            className="mt-5 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
          >
            {GROUP_FILTER_ORDER.map((key) => {
              const active = groupFilter === key;
              const label =
                key === 'all'
                  ? isEn
                    ? 'All modules'
                    : 'Tất cả nhóm'
                  : isEn
                    ? FEATURE_GROUP_META[key].labelEn
                    : FEATURE_GROUP_META[key].labelVi;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setGroupFilter(key)}
                  className="min-h-[38px] shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--demo-badge-bg, var(--demo-bg))',
                          borderColor: 'var(--demo-accent)',
                          color: 'var(--demo-accent)',
                        }
                      : {
                          backgroundColor: 'var(--demo-bg)',
                          borderColor: 'var(--demo-border)',
                          color: 'var(--demo-muted)',
                        }
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {/* Feature Checklist Grid */}
        <div className="mt-5 space-y-2.5">
          {activeTier === 'popular' ? (
            <>
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--demo-muted)] pb-1">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'All 5 core capabilities below are pre-included in every DemoWeb0đ website.'
                    : 'Toàn bộ 5 nền tảng tiêu chuẩn bên dưới đã có sẵn trên mọi website triển khai tại DemoWeb0đ.'}
                </span>
              </div>
              {popularFeatures.map((item) => renderFeatureCard(item, true))}
            </>
          ) : (
            visibleAdvanced.map((item) => renderFeatureCard(item, false))
          )}
        </div>

        {/* Live Selection Action Banner */}
        {selectedFeatureIds.length > 0 && (
          <div
            data-testid="feature-selection-summary"
            className="mt-6 flex flex-col gap-3 rounded-[var(--demo-radius)] border p-4 sm:flex-row sm:items-center sm:justify-between"
            style={{
              backgroundColor: 'var(--demo-badge-bg, var(--demo-bg))',
              borderColor: 'var(--demo-accent)',
            }}
          >
            <div className="min-w-0">
              <p className="text-sm font-bold text-[var(--demo-text)] tabular-nums">
                {isEn
                  ? `Selected ${selectedFeatureIds.length} advanced module${selectedFeatureIds.length > 1 ? 's' : ''} · Est. ${formatCompactVndPrice(liveEstimate.estimatedMinVnd)}–${formatCompactVndPrice(liveEstimate.estimatedMaxVnd)} (${liveEstimate.estimatedDays}d)`
                  : `Đã chọn ${selectedFeatureIds.length} tính năng nâng cao · Dự kiến ${formatCompactVndPrice(liveEstimate.estimatedMinVnd)}–${formatCompactVndPrice(liveEstimate.estimatedMaxVnd)} VNĐ (~${liveEstimate.estimatedDays} ngày)`}
              </p>
              <p className="mt-0.5 text-xs text-[var(--demo-muted)]">
                {isEn
                  ? 'Pre-filled automatically into your $0 quote brief — zero deposit required to see your custom Demo.'
                  : 'Tự động đính kèm vào phiếu nhận báo giá 0đ — xem bản Demo chạy thật ưng ý mới quyết định.'}
              </p>
            </div>

            {onApplySelection && (
              <button
                type="button"
                data-testid="feature-apply-to-quote-btn"
                onClick={onApplySelection}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[var(--demo-radius)] px-4 py-2.5 text-xs font-bold shadow-[var(--demo-shadow)] transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--demo-accent)',
                  color: 'var(--demo-accent-text)',
                }}
              >
                <span>
                  {isEn
                    ? 'Include in $0 Quote Brief'
                    : 'Đưa vào phiếu nhận báo giá 0đ'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
