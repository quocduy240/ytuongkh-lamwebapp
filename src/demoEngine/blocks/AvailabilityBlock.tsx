import { useMemo, useState } from 'react';
import { CalendarDays, Check, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import { pickLocalizedText, type AvailabilityBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';
import {
  DEMO_COMPLETION_NOTICE,
  generateDemoBookingCode,
  generateMonthAvailability,
} from '../interactiveUtils';

const MONTH_NAMES_VI = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
  'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];
const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function AvailabilityBlock({
  data,
  viewport,
  interactive,
  lang,
  slug = 'demo',
  onAction,
  onTrackInteraction,
}: DemoBlockProps<AvailabilityBlockData>) {
  const isMobile = viewport === 'mobile';
  const isEn = lang === 'en';

  const now = useMemo(() => new Date(), []);
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedPackageId, setSelectedPackageId] = useState<string>(data.packages[0]?.id || '');
  const [reservedCode, setReservedCode] = useState<string | null>(null);

  const viewDate = useMemo(
    () => new Date(now.getFullYear(), now.getMonth() + monthOffset, 1),
    [now, monthOffset]
  );

  const days = useMemo(
    () => generateMonthAvailability(slug, viewDate.getFullYear(), viewDate.getMonth()),
    [slug, viewDate]
  );

  const firstOpenDay = days.find((d) => d.status !== 'booked') || days[0];
  const [selectedIso, setSelectedIso] = useState<string>(firstOpenDay?.isoDate || '');
  const effectiveIso = days.some((d) => d.isoDate === selectedIso && d.status !== 'booked')
    ? selectedIso
    : firstOpenDay?.isoDate || '';

  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);
  const ctaLabel = pickLocalizedText(data.ctaLabel, lang);
  const note = pickLocalizedText(data.note, lang);

  const activePackage = data.packages.find((p) => p.id === selectedPackageId) || data.packages[0];
  const leadingBlanks = days[0]?.weekday ?? 0;

  return (
    <section
      data-testid="demo-availability-block"
      className="border-b border-[var(--demo-border)] bg-[var(--demo-surface)]"
    >
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-5 py-9' : 'px-6 py-12 sm:px-8 sm:py-14'}`}>
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--demo-accent)]">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Live Date Availability' : 'Kiểm tra ngày trống theo tháng'}</span>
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
          {/* Calendar */}
          <div
            className={`rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] p-5 shadow-[var(--demo-shadow)] ${
              isMobile ? '' : 'lg:col-span-7'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={!interactive || monthOffset <= 0}
                onClick={() => {
                  setMonthOffset((m) => Math.max(0, m - 1));
                  setReservedCode(null);
                }}
                aria-label={isEn ? 'Previous month' : 'Tháng trước'}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-text)] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <p className="text-sm font-extrabold text-[var(--demo-text)] [font-family:var(--demo-font-display)]">
                {isEn ? MONTH_NAMES_EN[viewDate.getMonth()] : MONTH_NAMES_VI[viewDate.getMonth()]}{' '}
                {viewDate.getFullYear()}
              </p>
              <button
                type="button"
                disabled={!interactive || monthOffset >= 5}
                onClick={() => {
                  setMonthOffset((m) => Math.min(5, m + 1));
                  setReservedCode(null);
                }}
                aria-label={isEn ? 'Next month' : 'Tháng sau'}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-text)] disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[var(--demo-muted)]">
              {(isEn ? ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] : ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']).map(
                (label) => (
                  <span key={label} className="py-1">
                    {label}
                  </span>
                )
              )}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {Array.from({ length: leadingBlanks }).map((_, idx) => (
                <div key={`blank-${idx}`} aria-hidden="true" />
              ))}
              {days.map((d) => {
                const isBooked = d.status === 'booked';
                const isLimited = d.status === 'limited';
                const active = d.isoDate === effectiveIso;
                return (
                  <button
                    key={d.isoDate}
                    type="button"
                    disabled={!interactive || isBooked}
                    aria-pressed={active}
                    onClick={() => {
                      setSelectedIso(d.isoDate);
                      setReservedCode(null);
                      onTrackInteraction?.('availability', 'select_date');
                    }}
                    className={`flex min-h-[44px] flex-col items-center justify-center rounded-[var(--demo-radius)] border font-mono text-xs font-bold tabular-nums transition-colors ${
                      isBooked
                        ? 'cursor-not-allowed border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-muted)] line-through opacity-40'
                        : active
                          ? 'border-[var(--demo-accent)] bg-[var(--demo-accent)] text-[var(--demo-accent-text)]'
                          : isLimited
                            ? 'border-amber-500/60 bg-[var(--demo-surface)] text-[var(--demo-text)]'
                            : 'border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-text)] hover:border-[var(--demo-accent)]'
                    }`}
                  >
                    <span>{d.day}</span>
                    {!isBooked && (
                      <span
                        className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                          active
                            ? 'bg-[var(--demo-accent-text)]'
                            : isLimited
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap gap-4 border-t border-[var(--demo-border)] pt-3 text-[11px] text-[var(--demo-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {isEn ? 'Available' : 'Còn sảnh trống'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                {isEn ? '1 slot left' : 'Còn ít khung giờ'}
              </span>
              <span className="inline-flex items-center gap-1.5 opacity-60">
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                {isEn ? 'Booked' : 'Đã kín lịch'}
              </span>
            </div>
          </div>

          {/* Package Picker + Hold CTA */}
          <div
            className={`space-y-4 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] p-5 shadow-[var(--demo-shadow)] ${
              isMobile ? '' : 'lg:col-span-5'
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--demo-muted)]">
              {isEn ? 'Choose event package' : 'Chọn gói sảnh & dịch vụ'}
            </p>
            <div className="space-y-2.5">
              {data.packages.map((pkg) => {
                const active = pkg.id === activePackage?.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    aria-pressed={active}
                    disabled={!interactive}
                    onClick={() => {
                      setSelectedPackageId(pkg.id);
                      setReservedCode(null);
                      onTrackInteraction?.('availability', 'select_package');
                    }}
                    className={`w-full min-h-[44px] rounded-[var(--demo-radius)] border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-[var(--demo-accent)] bg-[var(--demo-surface)] ring-1 ring-[var(--demo-accent)]'
                        : 'border-[var(--demo-border)] bg-[var(--demo-bg)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-[var(--demo-text)]">
                        {pickLocalizedText(pkg.name, lang)}
                      </p>
                      <span className="shrink-0 font-mono text-xs font-bold text-[var(--demo-accent)]">
                        {pkg.priceLabel}
                      </span>
                    </div>
                    {pkg.capacityLabel && (
                      <p className="mt-1 text-xs text-[var(--demo-muted)]">
                        {pickLocalizedText(pkg.capacityLabel, lang)}
                      </p>
                    )}
                    {pkg.highlights && pkg.highlights.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {pkg.highlights.map((hl, idx) => (
                          <li key={idx} className="inline-flex items-center gap-1.5 pr-3 text-[11px] text-[var(--demo-muted)]">
                            <Check className="h-3 w-3 text-[var(--demo-accent)]" aria-hidden="true" />
                            <span>{pickLocalizedText(hl, lang)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="border-t border-[var(--demo-border)] pt-3 text-xs text-[var(--demo-muted)]">
              <span>{isEn ? 'Selected date:' : 'Ngày đang chọn:'} </span>
              <strong className="font-mono text-[var(--demo-text)]">{effectiveIso}</strong>
            </div>

            {note && <p className="text-xs text-[var(--demo-muted)]">{note}</p>}

            <button
              type="button"
              data-testid="availability-reserve-btn"
              disabled={!interactive || !effectiveIso}
              onClick={() => {
                const code = generateDemoBookingCode(
                  'EVNT',
                  `${slug}|${effectiveIso}|${selectedPackageId}`
                );
                setReservedCode(code);
                onTrackInteraction?.('availability', 'hold_date');
                onAction?.(`${ctaLabel}: ${effectiveIso}`);
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-5 py-3 text-sm font-bold text-[var(--demo-accent-text)] hover:opacity-90 disabled:cursor-default"
            >
              <span>{ctaLabel}</span>
            </button>

            {reservedCode && (
              <div
                data-testid="availability-confirmation"
                className="rounded-[var(--demo-radius)] border border-[var(--demo-accent)] bg-[var(--demo-surface)] p-3.5 text-xs"
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <div>
                    <p className="font-bold text-[var(--demo-text)]">
                      {isEn ? `Date held (Demo ${reservedCode})` : `Đã giữ tạm ngày ${effectiveIso} (${reservedCode})`}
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
