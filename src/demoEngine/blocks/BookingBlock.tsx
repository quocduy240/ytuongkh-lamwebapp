import { useState } from 'react';
import { Calendar, CheckCircle2, Clock } from 'lucide-react';
import { pickLocalizedText, type BookingBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';

export function BookingBlock({
  data,
  viewport,
  interactive,
  lang,
  onAction,
}: DemoBlockProps<BookingBlockData>) {
  const isMobile = viewport === 'mobile';
  const [selectedServiceId, setSelectedServiceId] = useState<string>(data.services[0]?.id || '');
  const [selectedSlot, setSelectedSlot] = useState<string>(data.slots[0] || '');
  const [confirmed, setConfirmed] = useState(false);

  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);
  const ctaLabel = pickLocalizedText(data.ctaLabel, lang);
  const note = pickLocalizedText(data.note, lang);

  const activeService = data.services.find((s) => s.id === selectedServiceId) || data.services[0];

  return (
    <section className="border-b border-[var(--demo-border)] bg-[var(--demo-surface)]">
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-5 py-9' : 'px-6 py-12 sm:px-8 sm:py-14'}`}>
        <div
          className={`grid gap-6 ${
            isMobile ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12 items-start'
          }`}
        >
          <div className={isMobile ? '' : 'lg:col-span-5'}>
            <h2 className="text-2xl font-extrabold tracking-tight text-[var(--demo-text)] text-balance [font-family:var(--demo-font-display)] sm:text-3xl">
              {heading}
            </h2>
            {subheading && (
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--demo-muted)]">
                {subheading}
              </p>
            )}
            {note && (
              <p className="mt-4 border-l-2 border-[var(--demo-accent)] pl-3 text-xs leading-relaxed text-[var(--demo-muted)]">
                {note}
              </p>
            )}
          </div>

          <div
            className={`rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] p-5 shadow-[var(--demo-shadow)] sm:p-6 ${
              isMobile ? '' : 'lg:col-span-7'
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--demo-muted)]">
              {lang === 'en' ? '1. Select service' : '1. Chọn dịch vụ'}
            </p>
            <div className={`mt-3 grid gap-2.5 ${isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
              {data.services.map((svc) => {
                const active = svc.id === activeService?.id;
                return (
                  <button
                    key={svc.id}
                    type="button"
                    disabled={!interactive}
                    onClick={() => {
                      setSelectedServiceId(svc.id);
                      setConfirmed(false);
                    }}
                    className={`rounded-[var(--demo-radius)] border p-3.5 text-left transition-colors disabled:cursor-default ${
                      active
                        ? 'border-[var(--demo-accent)] bg-[var(--demo-surface)] ring-1 ring-[var(--demo-accent)]'
                        : 'border-[var(--demo-border)] bg-[var(--demo-bg)]'
                    }`}
                  >
                    <p className="text-sm font-bold text-[var(--demo-text)]">
                      {pickLocalizedText(svc.name, lang)}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[var(--demo-accent)] tabular-nums">
                        {svc.price}
                      </span>
                      {svc.duration && (
                        <span className="inline-flex items-center gap-1 text-[var(--demo-muted)]">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {svc.duration}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-[var(--demo-muted)]">
              {lang === 'en' ? '2. Preferred time slot' : '2. Khung giờ dự kiến'}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {data.slots.map((slot) => {
                const active = slot === selectedSlot;
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={!interactive}
                    onClick={() => {
                      setSelectedSlot(slot);
                      setConfirmed(false);
                    }}
                    className={`rounded-[var(--demo-radius)] border px-3 py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors disabled:cursor-default ${
                      active
                        ? 'border-[var(--demo-accent)] bg-[var(--demo-accent)] text-[var(--demo-accent-text)]'
                        : 'border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-text)]'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--demo-border)] pt-4">
              <div className="flex items-center gap-2 text-xs text-[var(--demo-muted)]">
                <Calendar className="h-4 w-4 text-[var(--demo-accent)]" aria-hidden="true" />
                <span>
                  {activeService ? pickLocalizedText(activeService.name, lang) : ''} · {selectedSlot}
                </span>
              </div>
              <button
                type="button"
                disabled={!interactive}
                onClick={() => {
                  setConfirmed(true);
                  onAction?.(`${ctaLabel}: ${selectedSlot}`);
                }}
                className="inline-flex items-center gap-2 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--demo-accent-text)] transition-opacity hover:opacity-90 disabled:cursor-default"
              >
                {confirmed && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                <span>
                  {confirmed
                    ? lang === 'en'
                      ? 'Slot preview selected'
                      : 'Đã giữ khung giờ minh họa'
                    : ctaLabel}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
