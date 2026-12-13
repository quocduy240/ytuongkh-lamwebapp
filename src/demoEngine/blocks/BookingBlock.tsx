import { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, RotateCcw, User } from 'lucide-react';
import { pickLocalizedText, type BookingBlockData } from '../../types/demoEngine';
import type { DemoBlockProps } from './HeroBlock';
import {
  DEMO_COMPLETION_NOTICE,
  generateDemoBookingCode,
  generateSlotAvailability,
  generateUpcomingDays,
} from '../interactiveUtils';

export function BookingBlock({
  data,
  viewport,
  interactive,
  lang,
  brandName,
  slug = 'demo',
  onAction,
  onTrackInteraction,
}: DemoBlockProps<BookingBlockData>) {
  const isMobile = viewport === 'mobile';
  const isEn = lang === 'en';

  const upcomingDays = useMemo(
    () => generateUpcomingDays(data.daysAhead ?? 14),
    [data.daysAhead]
  );

  const [selectedServiceId, setSelectedServiceId] = useState<string>(data.services[0]?.id || '');
  const [selectedStaffId, setSelectedStaffId] = useState<string>(data.staff?.[0]?.id || '');
  const [selectedDateIso, setSelectedDateIso] = useState<string>(upcomingDays[0]?.isoDate || '');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedCode, setConfirmedCode] = useState<string | null>(null);

  const slotStatuses = useMemo(
    () => generateSlotAvailability(slug, selectedDateIso, data.slots),
    [slug, selectedDateIso, data.slots]
  );

  const firstOpenSlot = slotStatuses.find((s) => s.available)?.slot || data.slots[0] || '';
  const [selectedSlot, setSelectedSlot] = useState<string>(firstOpenSlot);

  const effectiveSlot = slotStatuses.some((s) => s.slot === selectedSlot && s.available)
    ? selectedSlot
    : firstOpenSlot;

  const heading = pickLocalizedText(data.heading, lang);
  const subheading = pickLocalizedText(data.subheading, lang);
  const ctaLabel = pickLocalizedText(data.ctaLabel, lang);
  const note = pickLocalizedText(data.note, lang);
  const staffLabel =
    pickLocalizedText(data.staffLabel, lang) ||
    (isEn ? 'Choose specialist' : 'Chọn chuyên viên / phụ trách');

  const activeService = data.services.find((s) => s.id === selectedServiceId) || data.services[0];
  const activeStaff = data.staff?.find((st) => st.id === selectedStaffId) || data.staff?.[0];
  const activeDay = upcomingDays.find((d) => d.isoDate === selectedDateIso) || upcomingDays[0];

  const hasStaff = Boolean(data.staff && data.staff.length > 0);

  const handleConfirm = () => {
    if (!interactive) return;
    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.replace(/[^\d]/g, '');

    if (cleanName.length < 2) {
      setFormError(isEn ? 'Please enter your name (demo only).' : 'Vui lòng nhập tên của bạn (chỉ dùng thử).');
      return;
    }
    if (cleanPhone.length < 9) {
      setFormError(
        isEn
          ? 'Please enter a 9–11 digit sample phone (e.g. 0900000123).'
          : 'Vui lòng nhập số điện thoại thử gồm 9–11 số (VD: 0900000123).'
      );
      return;
    }

    setFormError(null);
    const code = generateDemoBookingCode(
      slug.slice(0, 4) || 'BOOK',
      `${slug}|${selectedServiceId}|${selectedDateIso}|${effectiveSlot}`
    );
    setConfirmedCode(code);
    onTrackInteraction?.('booking', 'confirm');
    onAction?.(`${ctaLabel}: ${effectiveSlot}`);
  };

  const handleReset = () => {
    setConfirmedCode(null);
    setFormError(null);
  };

  return (
    <section
      id="demo-booking-section"
      data-testid="demo-booking-block"
      className="border-b border-[var(--demo-border)] bg-[var(--demo-surface)]"
    >
      <div className={`mx-auto max-w-6xl ${isMobile ? 'px-5 py-9' : 'px-6 py-12 sm:px-8 sm:py-14'}`}>
        <div
          className={`grid gap-6 ${
            isMobile ? 'grid-cols-1' : 'grid-cols-1 items-start lg:grid-cols-12'
          }`}
        >
          <div className={isMobile ? '' : 'lg:col-span-4'}>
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
              isMobile ? '' : 'lg:col-span-8'
            }`}
          >
            {confirmedCode ? (
              <div
                data-testid="booking-confirmation"
                className="rounded-[var(--demo-radius)] border border-[var(--demo-accent)] bg-[var(--demo-surface)] p-5"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--demo-accent)]">
                      {isEn ? 'Booking Confirmed (Demo)' : 'Xác nhận giữ lịch (Minh họa)'}
                    </p>
                    <h3 className="mt-1 text-lg font-extrabold text-[var(--demo-text)] [font-family:var(--demo-font-display)]">
                      {isEn ? 'Booking code:' : 'Mã đặt lịch:'}{' '}
                      <span data-testid="booking-code" className="font-mono text-[var(--demo-accent)]">
                        {confirmedCode}
                      </span>
                    </h3>

                    <dl className="mt-3 grid gap-2 border-y border-[var(--demo-border)] py-3 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-[var(--demo-muted)]">{isEn ? 'Service' : 'Dịch vụ'}</dt>
                        <dd className="font-semibold text-[var(--demo-text)]">
                          {activeService ? pickLocalizedText(activeService.name, lang) : ''}
                        </dd>
                      </div>
                      {activeStaff && (
                        <div>
                          <dt className="text-[var(--demo-muted)]">{staffLabel}</dt>
                          <dd className="font-semibold text-[var(--demo-text)]">
                            {pickLocalizedText(activeStaff.name, lang)}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-[var(--demo-muted)]">{isEn ? 'Date & Time' : 'Ngày & Giờ'}</dt>
                        <dd className="font-mono font-semibold text-[var(--demo-text)]">
                          {activeDay
                            ? `${isEn ? activeDay.weekdayEn : activeDay.weekdayVi}, ${activeDay.dayOfMonth}/${activeDay.monthNumber}`
                            : selectedDateIso}{' '}
                          · {effectiveSlot}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--demo-muted)]">{isEn ? 'Guest' : 'Khách đặt'}</dt>
                        <dd className="font-semibold text-[var(--demo-text)]">
                          {customerName.trim()} ({brandName})
                        </dd>
                      </div>
                    </dl>

                    <p
                      data-testid="demo-completion-notice"
                      className="mt-3 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--demo-text)]"
                    >
                      {DEMO_COMPLETION_NOTICE[lang]}
                    </p>

                    <button
                      type="button"
                      onClick={handleReset}
                      className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] px-4 py-2 text-xs font-semibold text-[var(--demo-text)] hover:opacity-85"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? 'Book another slot' : 'Thử đặt lịch khác'}</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Step 1: Service */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--demo-muted)]">
                    {isEn ? '1. Select service' : '1. Chọn dịch vụ'}
                  </p>
                  <div
                    className={`mt-2.5 grid gap-2.5 ${
                      isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                    }`}
                  >
                    {data.services.map((svc) => {
                      const active = svc.id === activeService?.id;
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          data-testid={`booking-service-${svc.id}`}
                          aria-pressed={active}
                          disabled={!interactive}
                          onClick={() => {
                            setSelectedServiceId(svc.id);
                            onTrackInteraction?.('booking', 'select_service');
                          }}
                          className={`min-h-[44px] rounded-[var(--demo-radius)] border p-3.5 text-left transition-colors disabled:cursor-default ${
                            active
                              ? 'border-[var(--demo-accent)] bg-[var(--demo-surface)] ring-1 ring-[var(--demo-accent)]'
                              : 'border-[var(--demo-border)] bg-[var(--demo-bg)] hover:border-[var(--demo-accent)]/60'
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
                </div>

                {/* Optional Step 2: Staff / Vehicle / Trainer */}
                {hasStaff && data.staff && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--demo-muted)]">
                      2. {staffLabel}
                    </p>
                    <div
                      className={`mt-2.5 grid gap-2 ${
                        isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
                      }`}
                    >
                      {data.staff.map((st) => {
                        const active = st.id === activeStaff?.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            data-testid={`booking-staff-${st.id}`}
                            aria-pressed={active}
                            disabled={!interactive}
                            onClick={() => {
                              setSelectedStaffId(st.id);
                              onTrackInteraction?.('booking', 'select_staff');
                            }}
                            className={`flex min-h-[44px] items-center gap-2.5 rounded-[var(--demo-radius)] border px-3 py-2.5 text-left transition-colors disabled:cursor-default ${
                              active
                                ? 'border-[var(--demo-accent)] bg-[var(--demo-surface)] ring-1 ring-[var(--demo-accent)]'
                                : 'border-[var(--demo-border)] bg-[var(--demo-bg)]'
                            }`}
                          >
                            <User className="h-4 w-4 shrink-0 text-[var(--demo-accent)]" aria-hidden="true" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[var(--demo-text)]">
                                {pickLocalizedText(st.name, lang)}
                              </p>
                              {st.role && (
                                <p className="truncate text-[11px] text-[var(--demo-muted)]">
                                  {pickLocalizedText(st.role, lang)}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Date Picker (14 days) */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--demo-muted)]">
                    {hasStaff
                      ? isEn
                        ? '3. Choose date (next 14 days)'
                        : '3. Chọn ngày (14 ngày tới)'
                      : isEn
                        ? '2. Choose date (next 14 days)'
                        : '2. Chọn ngày (14 ngày tới)'}
                  </p>
                  <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1.5">
                    {upcomingDays.map((day, idx) => {
                      const active = day.isoDate === selectedDateIso;
                      return (
                        <button
                          key={day.isoDate}
                          type="button"
                          data-testid={`booking-day-${idx}`}
                          aria-pressed={active}
                          disabled={!interactive}
                          onClick={() => {
                            setSelectedDateIso(day.isoDate);
                            onTrackInteraction?.('booking', 'select_date');
                          }}
                          className={`flex min-h-[52px] min-w-[60px] shrink-0 flex-col items-center justify-center rounded-[var(--demo-radius)] border px-2.5 py-1.5 text-center transition-colors disabled:cursor-default ${
                            active
                              ? 'border-[var(--demo-accent)] bg-[var(--demo-accent)] text-[var(--demo-accent-text)]'
                              : 'border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-text)]'
                          }`}
                        >
                          <span className="text-[10px] font-semibold uppercase opacity-80">
                            {isEn ? day.weekdayEn : day.weekdayVi}
                          </span>
                          <span className="font-mono text-sm font-extrabold tabular-nums">
                            {day.dayOfMonth}/{day.monthNumber}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Time Slots with deterministic availability */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--demo-muted)]">
                      {hasStaff
                        ? isEn
                          ? '4. Select available time'
                          : '4. Chọn khung giờ trống'
                        : isEn
                          ? '3. Select available time'
                          : '3. Chọn khung giờ trống'}
                    </p>
                    <span className="text-[11px] text-[var(--demo-muted)]">
                      {isEn ? 'Dimmed slots are booked' : 'Khung mờ là đã kín lịch'}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {slotStatuses.map(({ slot, available }) => {
                      const active = available && slot === effectiveSlot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          data-testid={`booking-slot-${slot.replace(':', '')}`}
                          data-available={available ? 'true' : 'false'}
                          aria-pressed={active}
                          disabled={!interactive || !available}
                          onClick={() => {
                            setSelectedSlot(slot);
                            onTrackInteraction?.('booking', 'select_slot');
                          }}
                          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--demo-radius)] border px-3.5 py-2 font-mono text-xs font-semibold tabular-nums transition-colors ${
                            !available
                              ? 'cursor-not-allowed border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-muted)] line-through opacity-45'
                              : active
                                ? 'border-[var(--demo-accent)] bg-[var(--demo-accent)] text-[var(--demo-accent-text)]'
                                : 'border-[var(--demo-border)] bg-[var(--demo-surface)] text-[var(--demo-text)] hover:border-[var(--demo-accent)]'
                          }`}
                        >
                          <span>{slot}</span>
                          {!available && (
                            <span className="font-sans text-[10px] font-normal no-underline">
                              ({isEn ? 'Full' : 'Kín'})
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Contact Info (client-side only) */}
                <div className="border-t border-[var(--demo-border)] pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--demo-muted)]">
                    {hasStaff
                      ? isEn
                        ? '5. Guest info (demo only — not saved)'
                        : '5. Thông tin giữ chỗ (chỉ chạy thử trên trình duyệt)'
                      : isEn
                        ? '4. Guest info (demo only — not saved)'
                        : '4. Thông tin giữ chỗ (chỉ chạy thử trên trình duyệt)'}
                  </p>
                  <div className={`mt-2.5 grid gap-3 ${isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                    <div>
                      <label htmlFor={`booking-name-${slug}`} className="sr-only">
                        {isEn ? 'Your name' : 'Họ và tên'}
                      </label>
                      <input
                        id={`booking-name-${slug}`}
                        data-testid="booking-name-input"
                        type="text"
                        disabled={!interactive}
                        value={customerName}
                        onChange={(e) => {
                          setCustomerName(e.target.value);
                          setFormError(null);
                        }}
                        placeholder={isEn ? 'Your name (e.g. Minh Anh)' : 'Họ tên (VD: Minh Anh)'}
                        className="min-h-[44px] w-full rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-3.5 py-2 text-sm text-[var(--demo-text)] placeholder:text-[var(--demo-muted)] focus:border-[var(--demo-accent)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor={`booking-phone-${slug}`} className="sr-only">
                        {isEn ? 'Sample phone' : 'Số điện thoại thử'}
                      </label>
                      <input
                        id={`booking-phone-${slug}`}
                        data-testid="booking-phone-input"
                        type="tel"
                        disabled={!interactive}
                        value={customerPhone}
                        onChange={(e) => {
                          setCustomerPhone(e.target.value);
                          setFormError(null);
                        }}
                        placeholder={isEn ? 'Sample phone (0900 000 123)' : 'SĐT thử (VD: 0900 000 123)'}
                        className="min-h-[44px] w-full rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-3.5 py-2 text-sm text-[var(--demo-text)] placeholder:text-[var(--demo-muted)] focus:border-[var(--demo-accent)] focus:outline-none"
                      />
                    </div>
                  </div>
                  {formError && (
                    <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
                      {formError}
                    </p>
                  )}
                </div>

                {/* Footer CTA */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--demo-border)] pt-4">
                  <div className="flex items-center gap-2 text-xs text-[var(--demo-muted)]">
                    <Calendar className="h-4 w-4 shrink-0 text-[var(--demo-accent)]" aria-hidden="true" />
                    <span>
                      {activeService ? pickLocalizedText(activeService.name, lang) : ''} ·{' '}
                      {activeDay ? `${activeDay.dayOfMonth}/${activeDay.monthNumber}` : ''} · {effectiveSlot}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="booking-confirm-btn"
                    disabled={!interactive}
                    onClick={handleConfirm}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-5 py-2.5 text-sm font-bold text-[var(--demo-accent-text)] transition-opacity hover:opacity-90 disabled:cursor-default"
                  >
                    <span>{ctaLabel}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
