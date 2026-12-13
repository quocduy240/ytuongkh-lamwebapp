import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardCheck, RotateCcw } from 'lucide-react';
import { pickLocalizedText, type MultiStepQuoteBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';
import { DEMO_COMPLETION_NOTICE } from '../interactiveUtils';

export function MultiStepQuoteBlock({
  data,
  viewport,
  interactive,
  lang,
  onAction,
  onTrackInteraction,
}: DemoBlockProps<MultiStepQuoteBlockData>) {
  const isMobile = viewport === 'mobile';
  const isEn = lang === 'en';
  const totalSteps = data.steps.length;

  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const s of data.steps) {
      if (s.options[0]) init[s.id] = s.options[0].id;
    }
    return init;
  });
  const [submitted, setSubmitted] = useState(false);

  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);
  const ctaLabel = pickLocalizedText(data.ctaLabel, lang);
  const note = pickLocalizedText(data.note, lang);

  const isReviewStep = stepIndex >= totalSteps;
  const currentStep = data.steps[Math.min(stepIndex, totalSteps - 1)];

  const handleSelectOption = (stepId: string, optionId: string) => {
    if (!interactive) return;
    setAnswers((prev) => ({ ...prev, [stepId]: optionId }));
    onTrackInteraction?.('multiStepQuote', 'select_option');
  };

  const handleNext = () => {
    if (!interactive) return;
    if (stepIndex < totalSteps) {
      setStepIndex((prev) => prev + 1);
      onTrackInteraction?.('multiStepQuote', 'next_step');
    }
  };

  const handleSubmit = () => {
    if (!interactive) return;
    setSubmitted(true);
    onTrackInteraction?.('multiStepQuote', 'submit_quote');
    onAction?.(ctaLabel);
  };

  const handleRestart = () => {
    setSubmitted(false);
    setStepIndex(0);
  };

  return (
    <section
      data-testid="demo-multistep-quote-block"
      className="border-b border-[var(--demo-border)] bg-[var(--demo-surface)]"
    >
      <div className={`mx-auto max-w-4xl ${isMobile ? 'px-5 py-9' : 'px-6 py-12 sm:px-8 sm:py-14'}`}>
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--demo-accent)]">
            <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Guided Quote Wizard' : 'Báo giá nhanh từng bước'}</span>
          </p>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--demo-text)] text-balance [font-family:var(--demo-font-display)] sm:text-3xl">
            {heading}
          </h2>
          {subheading && (
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--demo-muted)]">{subheading}</p>
          )}
        </div>

        <div className="mt-7 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] p-5 shadow-[var(--demo-shadow)] sm:p-7">
          {/* Progress indicator */}
          <div className="flex items-center justify-between gap-2 border-b border-[var(--demo-border)] pb-4">
            <div className="flex flex-wrap items-center gap-2">
              {data.steps.map((s, idx) => {
                const done = idx < stepIndex || submitted;
                const active = idx === stepIndex && !submitted;
                return (
                  <span
                    key={s.id}
                    className={`inline-flex items-center gap-1.5 rounded-[var(--demo-radius)] border px-2.5 py-1 text-xs font-semibold ${
                      active
                        ? 'border-[var(--demo-accent)] bg-[var(--demo-accent)] text-[var(--demo-accent-text)]'
                        : done
                          ? 'border-[var(--demo-accent)] bg-[var(--demo-surface)] text-[var(--demo-accent)]'
                          : 'border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-muted)]'
                    }`}
                  >
                    <span>{idx + 1}.</span>
                    <span className="hidden sm:inline">{pickLocalizedText(s.title, lang)}</span>
                  </span>
                );
              })}
            </div>
            <span className="font-mono text-xs text-[var(--demo-muted)] tabular-nums">
              {Math.min(stepIndex + 1, totalSteps)}/{totalSteps}
            </span>
          </div>

          {submitted ? (
            <div data-testid="multistep-quote-done" className="py-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" aria-hidden="true" />
                <div>
                  <h3 className="text-base font-extrabold text-[var(--demo-text)]">
                    {isEn ? 'Demo quote request submitted!' : 'Đã gửi hồ sơ báo giá minh họa!'}
                  </h3>
                  <p
                    data-testid="demo-completion-notice"
                    className="mt-2 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-3.5 py-2.5 text-xs font-medium text-[var(--demo-text)]"
                  >
                    {DEMO_COMPLETION_NOTICE[lang]}
                  </p>
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-4 py-2 text-xs font-semibold text-[var(--demo-text)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Start over' : 'Chọn lại từ đầu'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : isReviewStep ? (
            <div className="pt-5">
              <h3 className="text-base font-bold text-[var(--demo-text)]">
                {isEn ? 'Review your selections' : 'Tóm tắt nhu cầu bạn đã chọn'}
              </h3>
              <dl className="mt-4 divide-y divide-[var(--demo-border)] rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)]">
                {data.steps.map((s) => {
                  const chosen = s.options.find((o) => o.id === answers[s.id]) || s.options[0];
                  return (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                      <dt className="font-semibold text-[var(--demo-muted)]">
                        {pickLocalizedText(s.title, lang)}
                      </dt>
                      <dd className="text-right font-bold text-[var(--demo-text)]">
                        {chosen ? pickLocalizedText(chosen.label, lang) : ''}
                        {chosen?.estimateHint ? (
                          <span className="ml-2 font-mono text-[var(--demo-accent)]">
                            ({chosen.estimateHint})
                          </span>
                        ) : null}
                      </dd>
                    </div>
                  );
                })}
              </dl>

              {note && <p className="mt-3 text-xs text-[var(--demo-muted)]">{note}</p>}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStepIndex(totalSteps - 1)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-4 py-2 text-xs font-semibold text-[var(--demo-text)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Back' : 'Quay lại'}</span>
                </button>
                <button
                  type="button"
                  data-testid="multistep-quote-submit-btn"
                  disabled={!interactive}
                  onClick={handleSubmit}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-5 py-2.5 text-sm font-bold text-[var(--demo-accent-text)] hover:opacity-90"
                >
                  <span>{ctaLabel}</span>
                </button>
              </div>
            </div>
          ) : currentStep ? (
            <div className="pt-5">
              <h3 className="text-base font-bold text-[var(--demo-text)]">
                {pickLocalizedText(currentStep.prompt, lang)}
              </h3>
              <div
                className={`mt-4 grid gap-3 ${
                  isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                {currentStep.options.map((opt) => {
                  const active = answers[currentStep.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      disabled={!interactive}
                      onClick={() => handleSelectOption(currentStep.id, opt.id)}
                      className={`min-h-[44px] rounded-[var(--demo-radius)] border p-4 text-left transition-colors ${
                        active
                          ? 'border-[var(--demo-accent)] bg-[var(--demo-surface)] ring-1 ring-[var(--demo-accent)]'
                          : 'border-[var(--demo-border)] bg-[var(--demo-bg)] hover:border-[var(--demo-accent)]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-[var(--demo-text)]">
                          {pickLocalizedText(opt.label, lang)}
                        </p>
                        {opt.estimateHint && (
                          <span className="shrink-0 font-mono text-xs font-semibold text-[var(--demo-accent)]">
                            {opt.estimateHint}
                          </span>
                        )}
                      </div>
                      {opt.detail && (
                        <p className="mt-1 text-xs leading-relaxed text-[var(--demo-muted)]">
                          {pickLocalizedText(opt.detail, lang)}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--demo-border)] pt-4">
                <button
                  type="button"
                  disabled={stepIndex === 0}
                  onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-4 py-2 text-xs font-semibold text-[var(--demo-text)] disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Previous' : 'Bước trước'}</span>
                </button>
                <button
                  type="button"
                  disabled={!interactive}
                  onClick={handleNext}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-5 py-2.5 text-sm font-bold text-[var(--demo-accent-text)] hover:opacity-90"
                >
                  <span>
                    {stepIndex === totalSteps - 1
                      ? isEn
                        ? 'Review summary'
                        : 'Xem tóm tắt'
                      : isEn
                        ? 'Next step'
                        : 'Tiếp tục'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
