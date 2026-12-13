import { useMemo } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Edit3,
  Loader2,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { CONTACT_CHANNEL_OPTIONS } from '../data/defaultConfig';
import { ContactChannel, FormStep, IdeaFormData, ValidationErrors } from '../types/ideaForm';
import { computeInstantPackageEstimate } from '../utils/packageEstimator';
import {
  formatFileSize,
  resolveAiAutomationTaskLabels,
  resolveContactChannelLabel,
  resolveDesignBudgetLabel,
  resolveDomainSummary,
  resolveFeatureLabels,
  resolveMaintenanceBudgetLabel,
  resolvePrimaryGoalLabel,
  resolveTimelineLabel,
  resolveVisualStyleLabel,
  resolveWebsiteTypeLabel,
} from '../utils/promptGenerator';
import { InfoTooltip } from './InfoTooltip';
import { TurnstileWidget } from './TurnstileWidget';

const EMAIL_SIMPLE_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Step3ReviewConfirmProps {
  data: IdeaFormData;
  errors?: ValidationErrors;
  isSubmitting: boolean;
  submitError: string | null;
  cooldownRemainingMs?: number;
  cooldownHours?: number;
  honeypotValue: string;
  onHoneypotChange: (val: string) => void;
  onTurnstileToken: (token: string) => void;
  onChange: <K extends keyof IdeaFormData>(field: K, value: IdeaFormData[K]) => void;
  onJumpToStep: (step: FormStep) => void;
  onSubmit: () => void;
}

function formatCooldownShort(ms: number, lang: 'vi' | 'en'): string {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (lang === 'en') {
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  }
  if (hours > 0) return `${hours}g ${mins}p`;
  return `${mins} phút`;
}

export function Step3ReviewConfirm({
  data,
  errors = {},
  isSubmitting,
  submitError,
  cooldownRemainingMs = 0,
  cooldownHours = 24,
  honeypotValue,
  onHoneypotChange,
  onTurnstileToken,
  onChange,
  onJumpToStep,
  onSubmit,
}: Step3ReviewConfirmProps) {
  const { lang, t, catalog, siteSettings, isAdmin } = useAppContext();
  const isEn = lang === 'en';
  const activeChannelObj =
    CONTACT_CHANNEL_OPTIONS.find((c) => c.id === data.contactChannel) ||
    CONTACT_CHANNEL_OPTIONS[0];
  const isNameValid = data.fullName.trim().length >= 2 && !errors.fullName;
  const isEmailValid = EMAIL_SIMPLE_RE.test(data.email.trim()) && !errors.email;
  const isPhoneValid = data.phoneZalo.trim().length >= 7 && !errors.phoneZalo;

  const selectedFeatureLabels = resolveFeatureLabels(catalog, data.features, lang);
  const selectedAiTasks = data.features.includes('ai_web_automation')
    ? resolveAiAutomationTaskLabels(data.aiAutomationTasks || [], lang)
    : [];
  const validLinks = data.referenceLinks.filter((l) => l.url.trim().length > 0);
  const securityCfg = siteSettings.security;
  const isCooldownLocked = !isAdmin && cooldownHours > 0 && cooldownRemainingMs > 0;

  const estimate = useMemo(() => computeInstantPackageEstimate(data, lang), [data, lang]);

  const quickPreferences = isEn
    ? [
        'Priority: Need interactive Demo within 24–48h',
        'Preference: Optimize budget for phased rollout',
      ]
    : [
        'Ưu tiên: Cần xem bản Demo tương tác sớm trong 24–48 giờ',
        'Mong muốn: Tư vấn phương án tối ưu chi phí theo từng giai đoạn',
      ];

  const handleToggleQuickPref = (prefLine: string) => {
    const current = data.freeformNotes || '';
    if (current.includes(prefLine)) {
      const next = current
        .split('\n')
        .filter((line) => line.trim() !== prefLine)
        .join('\n')
        .trim();
      onChange('freeformNotes', next);
    } else {
      const next = current.trim() ? `${current.trim()}\n${prefLine}` : prefLine;
      onChange('freeformNotes', next);
    }
  };

  return (
    <div className="space-y-9">
      {/* Invisible Honeypot Decoy Field (Controlled by Backend security.enableHoneypot) */}
      {securityCfg?.enableHoneypot && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '-9999px',
            width: '1px',
            height: '1px',
            overflow: 'hidden',
          }}
        >
          <label htmlFor="company_fax_verify">Leave this field empty</label>
          <input
            id="company_fax_verify"
            name="company_fax_verify"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypotValue}
            onChange={(e) => onHoneypotChange(e.target.value)}
          />
        </div>
      )}

      {/* 01. Instant Transparent Package & Timeline Estimate */}
      <section aria-label={isEn ? 'Instant package estimate' : 'Ước tính gói và lộ trình'}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-200/80">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-xs font-semibold text-[#C8102E] tabular-nums">01</span>
            <h2 className="font-display text-lg font-bold tracking-tight text-[#0B192C] sm:text-xl">
              {isEn
                ? 'Transparent Estimate & Delivery Roadmap'
                : 'Ước tính Gói & Lộ trình minh bạch tức thì'}
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Compass className="h-3.5 w-3.5 text-[#0B192C]" aria-hidden="true" />
            <span>{isEn ? 'Auto-calibrated from your brief' : 'Tự tính từ yêu cầu Bước 1–2'}</span>
          </span>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200/90 bg-[#FAFBFD] overflow-hidden">
          <div className="grid grid-cols-1 divide-y divide-slate-200/80 sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
            <div className="p-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                {isEn ? 'Recommended Tier' : 'Gói giải pháp đề xuất'}
              </p>
              <p className="mt-1.5 font-display text-base font-bold text-[#0B192C]">
                {estimate.tierName}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{estimate.tierTagline}</p>
            </div>

            <div className="p-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                {isEn ? 'Reference Investment' : 'Khoảng đầu tư tham khảo'}
              </p>
              <p className="mt-1.5 font-display text-xl font-extrabold tracking-tight text-[#0B192C] tabular-nums">
                {estimate.priceRangeLabel}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {isEn
                  ? 'Finalized transparently after you inspect the complimentary live Demo.'
                  : 'Chốt chi tiết minh bạch sau khi bạn xem và duyệt bản Demo miễn phí.'}
              </p>
            </div>

            <div className="p-5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                {isEn ? 'Interactive Demo Turnaround' : 'Mốc nhận bản Demo tương tác'}
              </p>
              <p className="mt-1.5 font-display text-xl font-extrabold tracking-tight text-[#C8102E] tabular-nums">
                {estimate.demoEtaLabel}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {isEn
                  ? `Full production launch: ${estimate.launchEtaLabel}`
                  : `Bàn giao chạy thật: ${estimate.launchEtaLabel}`}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-200/80 bg-white px-5 py-4">
            <ul className="grid grid-cols-1 gap-2.5 text-xs text-slate-600 sm:grid-cols-3">
              {estimate.recommendedHighlights.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <Check
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C8102E]"
                    aria-hidden="true"
                  />
                  <span className="leading-relaxed">{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 02. Freeform Notes & Quick Preferences */}
      <section>
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200/80">
          <span className="font-mono text-xs font-semibold text-[#C8102E] tabular-nums">02</span>
          <h2 className="font-display text-lg font-bold tracking-tight text-[#0B192C] sm:text-xl">
            {t.step3.sec1Title}
          </h2>
          <InfoTooltip guideKey="freeformNotes" />
        </div>

        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {quickPreferences.map((pref) => {
              const active = (data.freeformNotes || '').includes(pref);
              return (
                <button
                  key={pref}
                  type="button"
                  onClick={() => handleToggleQuickPref(pref)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#0B192C] bg-[#0B192C] text-white'
                      : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]'
                  }`}
                >
                  <Check
                    className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span>{pref}</span>
                </button>
              );
            })}
          </div>

          <div>
            <label htmlFor="freeformNotes" className="block text-sm text-slate-600">
              {t.step3.notesDesc}
            </label>
            <textarea
              id="freeformNotes"
              rows={4}
              value={data.freeformNotes}
              onChange={(e) => onChange('freeformNotes', e.target.value)}
              placeholder={t.step3.notesPh}
              className="mt-2.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base sm:text-sm leading-relaxed text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* 03. Quick Review */}
      <section>
        <div className="flex items-baseline gap-2.5 pb-4 border-b border-slate-200/80">
          <span className="font-mono text-xs font-semibold text-[#C8102E] tabular-nums">03</span>
          <h2 className="font-display text-lg font-bold tracking-tight text-[#0B192C] sm:text-xl">
            {t.step3.sec2Title}
          </h2>
        </div>

        <div className="mt-5 divide-y divide-slate-200/80 rounded-xl border border-slate-200/90 bg-[#F8FAFC]">
          <div className="p-4 sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-sm font-bold text-[#0B192C]">
                {t.step3.summaryBlock1}
              </h3>
              <button
                type="button"
                onClick={() => onJumpToStep(1)}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-[#C8102E] hover:underline whitespace-nowrap shrink-0"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{t.step3.editBtn}</span>
              </button>
            </div>

            <dl className="mt-3.5 grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-xs text-slate-500">{t.step3.clientLabel}</dt>
                <dd className="mt-0.5 font-medium text-[#0B192C] break-words">
                  {data.fullName || '—'} ·{' '}
                  <span className="text-slate-500">
                    {resolveContactChannelLabel(data.contactChannel, lang)}:
                  </span>{' '}
                  <span className="tabular-nums">{data.phoneZalo || '—'}</span>
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-slate-500">Email</dt>
                <dd className="mt-0.5 font-medium text-[#0B192C] break-all">
                  {data.email || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{t.step3.brandLabel}</dt>
                <dd className="mt-0.5 font-medium text-[#0B192C]">{data.brandName || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{t.step3.typeLabel}</dt>
                <dd className="mt-0.5 font-medium text-[#0B192C]">
                  {resolveWebsiteTypeLabel(catalog, data.websiteType, lang)}
                  {data.templateReferenceUrl.trim() && (
                    <span className="mt-0.5 block truncate font-mono text-xs text-slate-500">
                      {data.templateReferenceUrl.trim()}
                    </span>
                  )}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">{t.step3.industryTimelineLabel}</dt>
                <dd className="mt-0.5 font-medium text-[#0B192C]">
                  {data.industry || '—'} · {resolvePrimaryGoalLabel(catalog, data.primaryGoal, lang)}
                  {data.primaryGoal === 'goal_other' && data.primaryGoalDetail.trim()
                    ? ` (${data.primaryGoalDetail.trim()})`
                    : ''}{' '}
                  · {resolveTimelineLabel(catalog, data.timeline, lang)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="p-4 sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-sm font-bold text-[#0B192C]">
                {t.step3.summaryBlock2}
              </h3>
              <button
                type="button"
                onClick={() => onJumpToStep(2)}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-[#C8102E] hover:underline whitespace-nowrap shrink-0"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{t.step3.editBtn}</span>
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">{t.step3.featuresLabel}</dt>
                <dd className="mt-0.5 font-medium text-[#0B192C]">
                  {selectedFeatureLabels.length > 0
                    ? selectedFeatureLabels.join(' · ')
                    : t.step3.noFeatureFallback}
                  {selectedAiTasks.length > 0 && (
                    <span className="mt-1 block text-xs font-normal text-slate-600">
                      {lang === 'en' ? 'Automated Ops:' : 'Tự động hoá vận hành:'}{' '}
                      {selectedAiTasks.join(' · ')}
                    </span>
                  )}
                  {data.otherFeature.trim() ? ` · ${data.otherFeature.trim()}` : ''}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-slate-500">{t.step3.styleLabel}</dt>
                <dd className="mt-0.5 font-medium text-[#0B192C]">
                  {resolveVisualStyleLabel(catalog, data.visualStyle, lang)}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-slate-500">{t.step3.colorsLabel}</dt>
                <dd className="mt-1 flex items-center gap-2 font-medium text-[#0B192C]">
                  {data.brandColors.length > 0 ? (
                    data.brandColors.map((hex) => (
                      <span
                        key={hex}
                        className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tabular-nums"
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-sm border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                        {hex}
                      </span>
                    ))
                  ) : (
                    <span>{t.step3.adviseFallback}</span>
                  )}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-slate-500">{t.step3.domainAssetsLabel}</dt>
                <dd className="mt-0.5 font-medium text-[#0B192C]">
                  {resolveDomainSummary(catalog, data, lang)}
                  {validLinks.length > 0 ? ` · ${validLinks.length} ${t.step3.linksCount}` : ''}
                  {data.uploadedAssets.length > 0
                    ? ` · ${data.uploadedAssets.length} ${t.step3.imagesCount} (${formatFileSize(
                        data.uploadedAssets.reduce((sum, a) => sum + a.size, 0)
                      )})`
                    : ''}
                </dd>
              </div>

              {siteSettings.enableBudgetSection && (
                <div>
                  <dt className="text-xs text-slate-500">{t.step3.budgetLabel}</dt>
                  <dd className="mt-0.5 font-medium text-[#0B192C] tabular-nums">
                    {t.step3.designShort}:{' '}
                    {resolveDesignBudgetLabel(catalog, data.designBudget, lang)} ·{' '}
                    {t.step3.maintShort}:{' '}
                    {resolveMaintenanceBudgetLabel(catalog, data.maintenanceBudget, lang)}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </section>

      {/* 3. Progressive Disclosure Contact Info (Asked right before Demo delivery) */}
      <section className="rounded-2xl border-2 border-[#0B192C]/15 bg-[#FAFBFD] p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2 pb-3.5 border-b border-slate-200">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C8102E]">
              {isEn ? 'FINAL STEP · DEMO DELIVERY' : 'BƯỚC CUỐI · NHẬN LINK DEMO 0Đ'}
            </p>
            <h3 className="mt-1 font-display text-base sm:text-lg font-bold text-[#0B192C]">
              {isEn
                ? 'Where should we send your interactive Demo link?'
                : 'Thông tin nhận link Demo tương tác & Mã theo dõi 24–48h'}
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isEn ? 'AES-256-GCM Protected' : 'Mã hóa AES-256-GCM'}</span>
          </span>
        </div>

        <div className="mt-4 space-y-4">
          <div data-field="fullName">
            <label htmlFor="fullName" className="block text-sm font-semibold text-[#0B192C]">
              {t.step1.fullNameLabel} <span className="text-[#C8102E]">*</span>
            </label>
            <div className="relative mt-1.5">
              <input
                id="fullName"
                data-testid="full-fullname-input"
                type="text"
                autoComplete="name"
                value={data.fullName}
                onChange={(e) => onChange('fullName', e.target.value)}
                placeholder={t.step1.fullNamePh}
                aria-invalid={Boolean(errors.fullName)}
                className={`block min-h-[46px] w-full rounded-xl border bg-white px-3.5 py-2.5 pr-9 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 transition-colors focus:border-[#0B192C] focus:outline-none ${
                  errors.fullName
                    ? 'border-[#C8102E] bg-red-50/30'
                    : isNameValid
                      ? 'border-emerald-500/60'
                      : 'border-slate-300'
                }`}
              />
              {isNameValid && (
                <CheckCircle2
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600"
                  aria-hidden="true"
                />
              )}
            </div>
            {errors.fullName && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#C8102E]">
                {errors.fullName}
              </p>
            )}
          </div>

          <div data-field="phoneZalo">
            <label htmlFor="phoneZalo" className="block text-sm font-semibold text-[#0B192C]">
              {t.step1.phoneLabel} <span className="text-[#C8102E]">*</span>
            </label>
            <div
              role="group"
              aria-label={isEn ? 'Preferred messaging channel' : 'Chọn kênh liên hệ ưu tiên'}
              className="mt-2 flex snap-x snap-mandatory items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
            >
              {CONTACT_CHANNEL_OPTIONS.map((ch) => {
                const active = (data.contactChannel || 'zalo') === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange('contactChannel', ch.id as ContactChannel)}
                    className={`min-h-[42px] sm:min-h-[38px] snap-start rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#0B192C] bg-[#0B192C] text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-[#0B192C]'
                    }`}
                  >
                    {ch.label[lang]}
                  </button>
                );
              })}
            </div>
            <div className="relative mt-2">
              <input
                id="phoneZalo"
                data-testid="full-phone-input"
                type={
                  data.contactChannel === 'messenger' || data.contactChannel === 'telegram'
                    ? 'text'
                    : 'tel'
                }
                inputMode={
                  data.contactChannel === 'messenger' || data.contactChannel === 'telegram'
                    ? 'text'
                    : 'tel'
                }
                autoComplete="tel"
                value={data.phoneZalo}
                onChange={(e) => onChange('phoneZalo', e.target.value)}
                placeholder={activeChannelObj.placeholder[lang]}
                aria-invalid={Boolean(errors.phoneZalo)}
                className={`block min-h-[46px] w-full rounded-xl border bg-white px-3.5 py-2.5 pr-9 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 transition-colors focus:border-[#0B192C] focus:outline-none tabular-nums ${
                  errors.phoneZalo
                    ? 'border-[#C8102E] bg-red-50/30'
                    : isPhoneValid
                      ? 'border-emerald-500/60'
                      : 'border-slate-300'
                }`}
              />
              {isPhoneValid && (
                <CheckCircle2
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600"
                  aria-hidden="true"
                />
              )}
            </div>
            {errors.phoneZalo && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#C8102E]">
                {errors.phoneZalo}
              </p>
            )}
          </div>

          <div data-field="email">
            <label htmlFor="email" className="block text-sm font-semibold text-[#0B192C]">
              {t.step1.emailLabel}{' '}
              <span className="font-normal text-slate-400">{t.step1.optionalTag}</span>
            </label>
            <div className="relative mt-1.5">
              <input
                id="email"
                data-testid="full-email-input"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={data.email}
                onChange={(e) => onChange('email', e.target.value)}
                placeholder={t.step1.emailPh}
                aria-invalid={Boolean(errors.email)}
                className={`block min-h-[46px] w-full rounded-xl border bg-white px-3.5 py-2.5 pr-9 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 transition-colors focus:border-[#0B192C] focus:outline-none ${
                  errors.email
                    ? 'border-[#C8102E] bg-red-50/30'
                    : isEmailValid
                      ? 'border-emerald-500/60'
                      : 'border-slate-300'
                }`}
              />
              {isEmailValid && (
                <CheckCircle2
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600"
                  aria-hidden="true"
                />
              )}
            </div>
            {errors.email ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#C8102E]">
                {errors.email}
              </p>
            ) : (
              <p className="mt-1.5 text-[11px] text-slate-500">
                {isEn
                  ? 'Add email to receive your tracking link'
                  : 'Thêm email để nhận link theo dõi tiến độ'}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Optional Cloudflare Turnstile Human Verification (Toggled in Backend) */}
      {securityCfg?.enableTurnstile && securityCfg.turnstileSiteKey.trim().length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
          <TurnstileWidget
            siteKey={securityCfg.turnstileSiteKey}
            onToken={onTurnstileToken}
          />
        </div>
      )}

      {/* Friendly Submission Error Alert (Preserves all user form data for retry) */}
      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#A50D26]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C8102E]" aria-hidden="true" />
          <p className="leading-relaxed">{submitError}</p>
        </div>
      )}

      {/* Friendly Cooldown Guard Banner (Layer 1) */}
      {isCooldownLocked && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900"
        >
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            {lang === 'en' ? (
              <>
                You recently submitted a brief. To ensure focused support for every client, a new
                request opens in{' '}
                <strong className="font-mono tabular-nums">
                  {formatCooldownShort(cooldownRemainingMs, 'en')}
                </strong>
                . Need to add urgent notes? Message us directly on Zalo{' '}
                <strong className="tabular-nums">{siteSettings.contactZalo}</strong>.
              </>
            ) : (
              <>
                Bạn vừa gửi một yêu cầu gần đây. Để đảm bảo chất lượng phục vụ và chống spam, bạn có
                thể gửi yêu cầu mới sau{' '}
                <strong className="font-mono tabular-nums">
                  {formatCooldownShort(cooldownRemainingMs, 'vi')}
                </strong>
                . Nếu cần bổ sung gấp cho hồ sơ vừa gửi, vui lòng nhắn trực tiếp qua Zalo{' '}
                <strong className="tabular-nums">{siteSettings.contactZalo}</strong>.
              </>
            )}
          </p>
        </div>
      )}

      {/* 3. Submit CTA */}
      <div className="flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center">
        <p className="text-xs leading-relaxed text-slate-500 max-w-md">{t.step3.privacyNote}</p>

        <button
          type="button"
          data-testid="full-submit-btn"
          onClick={onSubmit}
          disabled={isSubmitting || isCooldownLocked}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#C8102E] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#A50D26] active:scale-[0.99] disabled:opacity-55 disabled:cursor-not-allowed sm:w-auto whitespace-nowrap shrink-0"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>{t.step3.submittingBtn}</span>
            </>
          ) : isCooldownLocked ? (
            <>
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span className="tabular-nums">
                {lang === 'en'
                  ? `Next request in ${formatCooldownShort(cooldownRemainingMs, 'en')}`
                  : `Gửi yêu cầu mới sau ${formatCooldownShort(cooldownRemainingMs, 'vi')}`}
              </span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{t.step3.submitBtn}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
