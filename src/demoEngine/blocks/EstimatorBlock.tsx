import { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, Ruler } from 'lucide-react';
import { pickLocalizedText, type EstimatorBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';
import {
  DEMO_COMPLETION_NOTICE,
  calculateEstimateRange,
  formatVnd,
} from '../interactiveUtils';

export function EstimatorBlock({
  data,
  viewport,
  interactive,
  lang,
  onAction,
  onTrackInteraction,
}: DemoBlockProps<EstimatorBlockData>) {
  const isMobile = viewport === 'mobile';
  const isEn = lang === 'en';

  const [area, setArea] = useState<number>(data.defaultArea);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(data.categories[0]?.id || '');
  const [selectedFinishId, setSelectedFinishId] = useState<string>(data.finishes[0]?.id || '');
  const [requested, setRequested] = useState(false);

  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);
  const areaLabel = pickLocalizedText(data.areaLabel, lang);
  const unitLabel = pickLocalizedText(data.unitLabel, lang) || 'm²';
  const ctaLabel = pickLocalizedText(data.ctaLabel, lang);
  const note = pickLocalizedText(data.note, lang);

  const activeCategory =
    data.categories.find((c) => c.id === selectedCategoryId) || data.categories[0];
  const activeFinish =
    data.finishes.find((f) => f.id === selectedFinishId) || data.finishes[0];

  const estimate = useMemo(
    () =>
      calculateEstimateRange({
        areaSqm: area,
        baseRatePerSqmVnd: activeCategory?.baseRatePerSqmVnd ?? 0,
        finishMultiplier: activeFinish?.multiplier ?? 1,
        variancePct: data.variancePct ?? 10,
      }),
    [area, activeCategory, activeFinish, data.variancePct]
  );

  const handleAreaChange = (val: number) => {
    const clamped = Math.min(data.maxArea, Math.max(data.minArea, Number.isFinite(val) ? val : data.minArea));
    setArea(clamped);
    setRequested(false);
  };

  return (
    <section
      data-testid="demo-estimator-block"
      className="border-b border-[var(--demo-border)] bg-[var(--demo-surface)]"
    >
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-5 py-9' : 'px-6 py-12 sm:px-8 sm:py-14'}`}>
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--demo-accent)]">
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Instant cost estimator' : 'Dự toán nhanh tại chỗ'}</span>
          </p>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--demo-text)] text-balance [font-family:var(--demo-font-display)] sm:text-3xl">
            {heading}
          </h2>
          {subheading && (
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--demo-muted)]">{subheading}</p>
          )}
        </div>

        <div
          className={`mt-7 grid gap-6 ${
            isMobile ? 'grid-cols-1' : 'grid-cols-1 items-start lg:grid-cols-12'
          }`}
        >
          {/* Controls */}
          <div
            className={`space-y-6 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] p-5 shadow-[var(--demo-shadow)] sm:p-6 ${
              isMobile ? '' : 'lg:col-span-7'
            }`}
          >
            {/* Area slider + input */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="estimator-area-input"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--demo-muted)]"
                >
                  <Ruler className="h-3.5 w-3.5 text-[var(--demo-accent)]" aria-hidden="true" />
                  <span>1. {areaLabel}</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="estimator-area-input"
                    data-testid="estimator-area-input"
                    type="number"
                    min={data.minArea}
                    max={data.maxArea}
                    step={data.stepArea ?? 5}
                    disabled={!interactive}
                    value={area}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      if (Number.isFinite(num)) {
                        setArea(Math.max(1, num));
                        setRequested(false);
                        onTrackInteraction?.('estimator', 'change_area');
                      }
                    }}
                    onBlur={() => handleAreaChange(area)}
                    className="min-h-[44px] w-24 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-3 py-1.5 text-right font-mono text-sm font-bold text-[var(--demo-text)] tabular-nums focus:border-[var(--demo-accent)] focus:outline-none"
                  />
                  <span className="text-xs font-semibold text-[var(--demo-muted)]">{unitLabel}</span>
                </div>
              </div>
              <input
                type="range"
                aria-label={areaLabel}
                min={data.minArea}
                max={data.maxArea}
                step={data.stepArea ?? 5}
                disabled={!interactive}
                value={Math.min(data.maxArea, Math.max(data.minArea, area))}
                onChange={(e) => {
                  handleAreaChange(Number(e.target.value));
                  onTrackInteraction?.('estimator', 'slide_area');
                }}
                className="mt-3 h-2 w-full cursor-pointer accent-[var(--demo-accent)]"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-[var(--demo-muted)] tabular-nums">
                <span>
                  {data.minArea} {unitLabel}
                </span>
                <span>
                  {data.maxArea} {unitLabel}
                </span>
              </div>
            </div>

            {/* Category selector */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--demo-muted)]">
                {isEn ? '2. Project category' : '2. Hạng mục thi công'}
              </p>
              <div className={`mt-2.5 grid gap-2.5 ${isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                {data.categories.map((cat) => {
                  const active = cat.id === activeCategory?.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      data-testid={`estimator-cat-${cat.id}`}
                      aria-pressed={active}
                      disabled={!interactive}
                      onClick={() => {
                        setSelectedCategoryId(cat.id);
                        setRequested(false);
                        onTrackInteraction?.('estimator', 'select_category');
                      }}
                      className={`min-h-[44px] rounded-[var(--demo-radius)] border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-[var(--demo-accent)] bg-[var(--demo-surface)] ring-1 ring-[var(--demo-accent)]'
                          : 'border-[var(--demo-border)] bg-[var(--demo-bg)]'
                      }`}
                    >
                      <p className="text-sm font-bold text-[var(--demo-text)]">
                        {pickLocalizedText(cat.label, lang)}
                      </p>
                      <p className="mt-1 font-mono text-xs text-[var(--demo-accent)] tabular-nums">
                        {formatVnd(cat.baseRatePerSqmVnd)} / {unitLabel}
                      </p>
                      {cat.description && (
                        <p className="mt-1 text-[11px] text-[var(--demo-muted)]">
                          {pickLocalizedText(cat.description, lang)}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Finish selector */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--demo-muted)]">
                {isEn ? '3. Finish tier' : '3. Mức hoàn thiện vật liệu'}
              </p>
              <div className={`mt-2.5 grid gap-2.5 ${isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
                {data.finishes.map((fin) => {
                  const active = fin.id === activeFinish?.id;
                  return (
                    <button
                      key={fin.id}
                      type="button"
                      data-testid={`estimator-finish-${fin.id}`}
                      aria-pressed={active}
                      disabled={!interactive}
                      onClick={() => {
                        setSelectedFinishId(fin.id);
                        setRequested(false);
                        onTrackInteraction?.('estimator', 'select_finish');
                      }}
                      className={`min-h-[44px] rounded-[var(--demo-radius)] border p-3 text-left transition-colors ${
                        active
                          ? 'border-[var(--demo-accent)] bg-[var(--demo-accent)] text-[var(--demo-accent-text)]'
                          : 'border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-text)]'
                      }`}
                    >
                      <p className="text-xs font-bold">{pickLocalizedText(fin.label, lang)}</p>
                      {fin.description && (
                        <p className="mt-1 text-[11px] opacity-80">
                          {pickLocalizedText(fin.description, lang)}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Output Card */}
          <div
            className={`rounded-[var(--demo-radius)] border border-[var(--demo-accent)] bg-[var(--demo-bg)] p-5 shadow-[var(--demo-shadow)] sm:p-6 ${
              isMobile ? '' : 'lg:col-span-5'
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--demo-muted)]">
              {isEn ? 'Estimated investment range' : 'Khoảng chi phí dự kiến'}
            </p>
            <p
              data-testid="estimator-range-output"
              className="mt-2 font-mono text-2xl font-extrabold tracking-tight text-[var(--demo-accent)] tabular-nums sm:text-3xl"
            >
              {formatVnd(estimate.minVnd)} – {formatVnd(estimate.maxVnd)}
            </p>
            <dl className="mt-4 space-y-2 border-y border-[var(--demo-border)] py-3.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--demo-muted)]">{areaLabel}</dt>
                <dd className="font-mono font-bold text-[var(--demo-text)] tabular-nums">
                  {estimate.areaSqm} {unitLabel}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--demo-muted)]">{isEn ? 'Category' : 'Hạng mục'}</dt>
                <dd className="font-semibold text-[var(--demo-text)]">
                  {activeCategory ? pickLocalizedText(activeCategory.label, lang) : ''}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--demo-muted)]">{isEn ? 'Finish tier' : 'Gói vật liệu'}</dt>
                <dd className="font-semibold text-[var(--demo-text)]">
                  {activeFinish ? pickLocalizedText(activeFinish.label, lang) : ''}
                </dd>
              </div>
            </dl>

            {note && (
              <p className="mt-3 text-xs leading-relaxed text-[var(--demo-muted)]">{note}</p>
            )}

            <button
              type="button"
              data-testid="estimator-cta-btn"
              disabled={!interactive}
              onClick={() => {
                setRequested(true);
                onTrackInteraction?.('estimator', 'request_quote');
                onAction?.(ctaLabel);
              }}
              className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-5 py-3 text-sm font-bold text-[var(--demo-accent-text)] transition-opacity hover:opacity-90 disabled:cursor-default"
            >
              <span>{ctaLabel}</span>
            </button>

            {requested && (
              <div
                data-testid="estimator-confirmation"
                className="mt-4 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] p-3.5 text-xs"
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <div>
                    <p className="font-bold text-[var(--demo-text)]">
                      {isEn ? 'Quote summary prepared!' : 'Đã tổng hợp bảng dự toán thử!'}
                    </p>
                    <p
                      data-testid="demo-completion-notice"
                      className="mt-1 leading-relaxed text-[var(--demo-muted)]"
                    >
                      {DEMO_COMPLETION_NOTICE[lang]}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
