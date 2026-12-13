import { useState } from 'react';
import { Award, CheckCircle2, Search, Sparkles } from 'lucide-react';
import { pickLocalizedText, type LoyaltyBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';
import { DEMO_COMPLETION_NOTICE, computeDemoLoyaltyPoints } from '../interactiveUtils';

export function LoyaltyBlock({
  data,
  viewport,
  interactive,
  lang,
  brandName,
  onAction,
  onTrackInteraction,
}: DemoBlockProps<LoyaltyBlockData>) {
  const isMobile = viewport === 'mobile';
  const isEn = lang === 'en';

  const samplePhones =
    data.samplePhones && data.samplePhones.length > 0
      ? data.samplePhones
      : ['0900 000 101', '0900 000 202'];

  const [phoneInput, setPhoneInput] = useState<string>(samplePhones[0] || '');
  const [checkedPhone, setCheckedPhone] = useState<string | null>(null);
  const [points, setPoints] = useState<number | null>(null);

  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);
  const programName = pickLocalizedText(data.programName, lang);
  const unitLabel = pickLocalizedText(data.unitLabel, lang);
  const rewardLabel = pickLocalizedText(data.rewardLabel, lang);
  const note = pickLocalizedText(data.note, lang);

  const handleLookup = (input: string) => {
    if (!interactive) return;
    const digits = input.replace(/[^\d]/g, '');
    if (digits.length < 6) return;
    const computed = computeDemoLoyaltyPoints(digits, data.targetPoints);
    setCheckedPhone(input.trim());
    setPoints(computed);
    onTrackInteraction?.('loyalty', 'lookup_points');
    onAction?.(programName);
  };

  const progressPct =
    points !== null ? Math.min(100, Math.round((points / Math.max(1, data.targetPoints)) * 100)) : 0;

  const currentTier =
    points !== null
      ? [...data.tiers]
          .sort((a, b) => b.minPoints - a.minPoints)
          .find((tier) => points >= tier.minPoints) || data.tiers[0]
      : null;

  return (
    <section
      data-testid="demo-loyalty-block"
      className="border-b border-[var(--demo-border)] bg-[var(--demo-bg)]"
    >
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-5 py-9' : 'px-6 py-12 sm:px-8 sm:py-14'}`}>
        <div
          className={`grid gap-6 ${
            isMobile ? 'grid-cols-1' : 'grid-cols-1 items-start lg:grid-cols-12'
          }`}
        >
          {/* Left: Program & Lookup */}
          <div className={isMobile ? '' : 'lg:col-span-6'}>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--demo-accent)]">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{programName}</span>
            </p>
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[var(--demo-text)] text-balance [font-family:var(--demo-font-display)] sm:text-3xl">
              {heading}
            </h2>
            {subheading && (
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--demo-muted)]">{subheading}</p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <label htmlFor={`loyalty-phone-${brandName}`} className="sr-only">
                {isEn ? 'Sample member phone' : 'Số điện thoại thành viên thử'}
              </label>
              <input
                id={`loyalty-phone-${brandName}`}
                data-testid="loyalty-phone-input"
                type="tel"
                disabled={!interactive}
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="0900 000 101"
                className="min-h-[44px] min-w-[180px] flex-1 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-3.5 py-2 font-mono text-sm text-[var(--demo-text)] focus:border-[var(--demo-accent)] focus:outline-none"
              />
              <button
                type="button"
                data-testid="loyalty-lookup-btn"
                disabled={!interactive}
                onClick={() => handleLookup(phoneInput)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-4 py-2 text-sm font-bold text-[var(--demo-accent-text)] hover:opacity-90 disabled:cursor-default"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? 'Check points' : 'Tra điểm thử'}</span>
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[var(--demo-muted)]">
              <span>{isEn ? 'Try sample:' : 'Thử nhanh SĐT giả:'}</span>
              {samplePhones.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  disabled={!interactive}
                  onClick={() => {
                    setPhoneInput(sp);
                    handleLookup(sp);
                  }}
                  className="min-h-[36px] rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-2.5 py-1 font-mono text-xs text-[var(--demo-text)] hover:border-[var(--demo-accent)]"
                >
                  {sp}
                </button>
              ))}
            </div>

            {note && <p className="mt-3 text-xs text-[var(--demo-muted)]">{note}</p>}
          </div>

          {/* Right: Visual Member Card + Tiers */}
          <div
            className={`rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] p-5 shadow-[var(--demo-shadow)] sm:p-6 ${
              isMobile ? '' : 'lg:col-span-6'
            }`}
          >
            <div className="rounded-[var(--demo-radius)] bg-[var(--demo-accent)] p-5 text-[var(--demo-accent-text)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider opacity-90">
                  {brandName} · {programName}
                </span>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>

              {points !== null && checkedPhone ? (
                <div data-testid="loyalty-result" className="mt-4">
                  <p className="font-mono text-xs opacity-85">{checkedPhone}</p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono text-3xl font-extrabold tabular-nums">{points}</span>
                    <span className="text-xs font-semibold opacity-90">
                      / {data.targetPoints} {unitLabel}
                    </span>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/20">
                    <div
                      className="h-full rounded-full bg-white transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs opacity-90">
                    {currentTier ? `${pickLocalizedText(currentTier.name, lang)} · ` : ''}
                    {isEn ? 'Next reward:' : 'Quà sắp đạt:'} {rewardLabel}
                  </p>
                </div>
              ) : (
                <div className="mt-4">
                  <p className="text-sm font-bold">
                    {isEn ? 'Enter a sample phone to preview member points' : 'Nhập số điện thoại thử để xem thẻ tích điểm'}
                  </p>
                  <p className="mt-1 text-xs opacity-85">
                    {isEn ? 'Goal:' : 'Đổi quà khi đạt'} {data.targetPoints} {unitLabel}: {rewardLabel}
                  </p>
                </div>
              )}
            </div>

            {points !== null && (
              <div className="mt-3 flex items-start gap-2 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] px-3.5 py-2.5 text-xs text-[var(--demo-text)]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <p data-testid="demo-completion-notice">{DEMO_COMPLETION_NOTICE[lang]}</p>
              </div>
            )}

            <ul className="mt-4 divide-y divide-[var(--demo-border)] text-xs">
              {data.tiers.map((tier, idx) => (
                <li key={idx} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-bold text-[var(--demo-text)]">
                      {pickLocalizedText(tier.name, lang)}
                    </p>
                    <p className="text-[var(--demo-muted)]">{pickLocalizedText(tier.perk, lang)}</p>
                  </div>
                  <span className="shrink-0 font-mono font-bold text-[var(--demo-accent)] tabular-nums">
                    {tier.minPoints}+ {unitLabel}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
