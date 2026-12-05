import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Globe,
  Link2,
  MessageSquareText,
  Zap,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { CONTACT_CHANNEL_OPTIONS } from '../data/defaultConfig';
import { ContactChannel, DemoStyleId, IdeaFormData, ValidationErrors } from '../types/ideaForm';
import type { AiIntakeAutofillFields } from '../types/refinement';
import { AiIntakeAutoFillBar } from './AiIntakeAutoFillBar';
import { InfoTooltip } from './InfoTooltip';

interface Step1BasicInfoProps {
  data: IdeaFormData;
  errors: ValidationErrors;
  onChange: <K extends keyof IdeaFormData>(field: K, value: IdeaFormData[K]) => void;
  onApplyPreset?: (patch: Partial<IdeaFormData>, label: string) => void;
  onPreviewDemo: (styleId: DemoStyleId) => void;
  onAiAutofill?: (fields: AiIntakeAutofillFields, summary: string) => void;
  onUndoAiAutofill?: () => void;
  canUndoAiAutofill?: boolean;
}

interface QuickStartPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  subVi: string;
  subEn: string;
  websiteType: string;
  primaryGoal: string;
  features: string[];
  visualStyle: string;
}

const QUICK_START_PRESETS: QuickStartPreset[] = [
  {
    id: 'preset_ecom',
    labelVi: 'Shop / Bán hàng online',
    labelEn: 'Online Store / E-com',
    subVi: 'Giỏ hàng, QR thanh toán, Zalo',
    subEn: 'Cart, QR checkout, quick chat',
    websiteType: 'ecommerce',
    primaryGoal: 'grow_leads',
    features: ['cart_payment', 'cms', 'zalo_messenger', 'basic_seo'],
    visualStyle: 'friendly_creative',
  },
  {
    id: 'preset_corp',
    labelVi: 'Giới thiệu Công ty',
    labelEn: 'Corporate Profile',
    subVi: 'Hồ sơ năng lực, dịch vụ, SEO',
    subEn: 'Company profile, services, SEO',
    websiteType: 'company_profile',
    primaryGoal: 'brand_trust',
    features: ['contact_booking', 'cms', 'zalo_messenger', 'basic_seo'],
    visualStyle: 'corporate_pro',
  },
  {
    id: 'preset_booking',
    labelVi: 'Đặt lịch Spa / Dịch vụ',
    labelEn: 'Booking / Salon & Spa',
    subVi: 'Bảng giá, đặt lịch hẹn, Zalo',
    subEn: 'Menu, online booking, chat',
    websiteType: 'booking_service',
    primaryGoal: 'automate_booking',
    features: ['contact_booking', 'zalo_messenger', 'basic_seo', 'cms'],
    visualStyle: 'luxury_premium',
  },
  {
    id: 'preset_landing',
    labelVi: 'Landing Page Chạy Ads',
    labelEn: 'Campaign Landing Page',
    subVi: 'Trang đơn chốt đơn nhanh',
    subEn: 'High-conversion single page',
    websiteType: 'landing_page',
    primaryGoal: 'product_launch',
    features: ['contact_booking', 'zalo_messenger', 'basic_seo'],
    visualStyle: 'minimal_modern',
  },
];

const EMAIL_SIMPLE_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Step1BasicInfo({
  data,
  errors,
  onChange,
  onApplyPreset,
  onPreviewDemo,
  onAiAutofill,
  onUndoAiAutofill,
  canUndoAiAutofill = false,
}: Step1BasicInfoProps) {
  const { lang, t, catalog, siteSettings } = useAppContext();
  const isEn = lang === 'en';

  const activeWebsiteTypes = catalog.websiteTypes.filter((item) => item.enabled);
  const activeGoals = catalog.primaryGoals.filter((item) => item.enabled);
  const activeTimelines = catalog.timelines.filter((item) => item.enabled);

  const [showGoalDetail, setShowGoalDetail] = useState<boolean>(
    () => data.primaryGoal === 'goal_other' || data.primaryGoalDetail.trim().length > 0
  );

  useEffect(() => {
    if (data.primaryGoal === 'goal_other') {
      setShowGoalDetail(true);
    }
  }, [data.primaryGoal]);

  const activeChannelObj =
    CONTACT_CHANNEL_OPTIONS.find((c) => c.id === data.contactChannel) ||
    CONTACT_CHANNEL_OPTIONS[0];

  const selectedTypeObj = activeWebsiteTypes.find((item) => item.id === data.websiteType);
  const isUnsureType = data.websiteType === 'unsure';

  // Live deterministic completion tracker for Step 1 required fields
  const step1Completion = useMemo(() => {
    const checks = [
      data.fullName.trim().length >= 2,
      EMAIL_SIMPLE_RE.test(data.email.trim()),
      data.phoneZalo.trim().length >= 7,
      data.brandName.trim().length >= 1,
      Boolean(data.websiteType),
      data.industry.trim().length >= 2,
    ];
    const done = checks.filter(Boolean).length;
    return {
      done,
      total: checks.length,
      pct: Math.round((done / checks.length) * 100),
    };
  }, [
    data.fullName,
    data.email,
    data.phoneZalo,
    data.brandName,
    data.websiteType,
    data.industry,
  ]);

  const isEmailValid = EMAIL_SIMPLE_RE.test(data.email.trim()) && !errors.email;
  const isPhoneValid = data.phoneZalo.trim().length >= 7 && !errors.phoneZalo;
  const isNameValid = data.fullName.trim().length >= 2 && !errors.fullName;
  const isBrandValid = data.brandName.trim().length >= 1 && !errors.brandName;

  const handleSelectPreset = (preset: QuickStartPreset) => {
    if (onApplyPreset) {
      onApplyPreset(
        {
          websiteType: preset.websiteType,
          primaryGoal: preset.primaryGoal,
          visualStyle: data.visualStyle || preset.visualStyle,
          features: data.features.length > 0 ? data.features : preset.features,
        },
        isEn ? preset.labelEn : preset.labelVi
      );
      return;
    }
    onChange('websiteType', preset.websiteType);
    onChange('primaryGoal', preset.primaryGoal);
    if (data.features.length === 0) {
      onChange('features', preset.features);
    }
  };

  return (
    <div className="space-y-8">
      {/* Live Step 1 Readiness Strip */}
      <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#0B192C]">
            {isEn ? 'Step 1 Quick Readiness' : 'Tiến độ thông tin bắt buộc (Bước 1)'}
          </span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              step1Completion.done === step1Completion.total
                ? 'text-emerald-700'
                : 'text-slate-600'
            }`}
          >
            {step1Completion.done}/{step1Completion.total}{' '}
            {isEn ? 'completed' : 'mục đã xong'}
          </span>
        </div>
        <div
          className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-valuenow={step1Completion.pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              step1Completion.done === step1Completion.total ? 'bg-emerald-600' : 'bg-[#0B192C]'
            }`}
            style={{ width: `${step1Completion.pct}%` }}
          />
        </div>
      </div>

      {/* 1-Tap Quick-Start Scenarios for Effortless Mobile & First-Time Client Input */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B192C]">
            <Zap className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
            <span>
              {isEn
                ? '1-Tap Quick Start — pick your closest goal'
                : 'Chọn nhanh 1 chạm theo nhu cầu phổ biến'}
            </span>
          </p>
          <span className="text-[11px] text-slate-500">
            {isEn ? 'Auto-selects type & starter features' : 'Tự chọn sẵn loại web & tính năng gợi ý'}
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_START_PRESETS.map((preset) => {
            const active =
              data.websiteType === preset.websiteType && data.primaryGoal === preset.primaryGoal;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectPreset(preset)}
                className={`flex min-h-[56px] flex-col justify-center rounded-xl border px-3.5 py-2.5 text-left transition-all active:scale-[0.99] ${
                  active
                    ? 'border-[#0B192C] bg-[#0B192C] text-white'
                    : 'border-slate-200 bg-white text-[#0B192C] hover:border-[#0B192C]/60'
                }`}
              >
                <span className="flex items-center justify-between gap-2 font-display text-xs font-bold">
                  <span className="truncate">{isEn ? preset.labelEn : preset.labelVi}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-white" />}
                </span>
                <span
                  className={`mt-0.5 text-[11px] truncate ${
                    active ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {isEn ? preset.subEn : preset.subVi}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* AI Zero-Friction Quick Intake Bar (Text + URL + Sample Design Image) */}
      {onAiAutofill && (
        <AiIntakeAutoFillBar
          lang={lang}
          onApplyFields={onAiAutofill}
          onUndoApply={onUndoAiAutofill}
          canUndo={canUndoAiAutofill}
        />
      )}

      {/* Section 1: Contact & Project Identity */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3.5 border-b border-slate-200">
          <h2 className="font-display text-lg font-bold text-[#0B192C] sm:text-xl">
            {t.step1.sec1Title}
          </h2>
          <span className="text-xs text-slate-500">
            <span className="font-semibold text-[#C8102E]">*</span> {t.step1.requiredNote}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="fullName" className="block text-sm font-semibold text-[#0B192C]">
              {t.step1.fullNameLabel} <span className="text-[#C8102E]">*</span>
            </label>
            <div className="relative mt-1.5">
              <input
                id="fullName"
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

          <div>
            <label htmlFor="email" className="block text-sm font-semibold text-[#0B192C]">
              {t.step1.emailLabel} <span className="text-[#C8102E]">*</span>
            </label>
            <div className="relative mt-1.5">
              <input
                id="email"
                type="email"
                inputMode="email"
                required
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
            {errors.email && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#C8102E]">
                {errors.email}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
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
                    className={`min-h-[44px] sm:min-h-[40px] snap-start rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#0B192C] bg-[#0B192C] text-white'
                        : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-400 hover:text-[#0B192C]'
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

          <div className="sm:col-span-2">
            <label htmlFor="brandName" className="block text-sm font-semibold text-[#0B192C]">
              {t.step1.brandLabel} <span className="text-[#C8102E]">*</span>
            </label>
            <div className="relative mt-1.5">
              <input
                id="brandName"
                type="text"
                value={data.brandName}
                onChange={(e) => onChange('brandName', e.target.value)}
                placeholder={t.step1.brandPh}
                aria-invalid={Boolean(errors.brandName)}
                className={`block min-h-[46px] w-full rounded-xl border bg-white px-3.5 py-2.5 pr-9 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 transition-colors focus:border-[#0B192C] focus:outline-none ${
                  errors.brandName
                    ? 'border-[#C8102E] bg-red-50/30'
                    : isBrandValid
                      ? 'border-emerald-500/60'
                      : 'border-slate-300'
                }`}
              />
              {isBrandValid && (
                <CheckCircle2
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600"
                  aria-hidden="true"
                />
              )}
            </div>
            {errors.brandName && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#C8102E]">
                {errors.brandName}
              </p>
            )}
          </div>

          {/* Optional Existing Website Field */}
          <div className="sm:col-span-2">
            <label
              htmlFor="step1ExistingDomain"
              className="block text-sm font-semibold text-[#0B192C]"
            >
              {isEn ? 'Current website' : 'Website hiện tại'}{' '}
              <span className="font-normal text-slate-400">{t.step1.optionalTag}</span>
            </label>
            <div className="relative mt-1.5">
              <Globe
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="step1ExistingDomain"
                type="text"
                inputMode="url"
                value={data.existingDomain}
                onChange={(e) => {
                  const val = e.target.value;
                  onChange('existingDomain', val);
                  if (val.trim().length > 0 && data.domainStatus !== 'have_domain') {
                    onChange('domainStatus', 'have_domain');
                  }
                }}
                placeholder={
                  isEn
                    ? 'e.g. yourcompany.com (skip if building from scratch)'
                    : 'VD: tenmienhientai.vn (bỏ qua nếu làm website mới hoàn toàn)'
                }
                className="block min-h-[46px] w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Website / Webapp Type */}
      <div id="websiteTypeGroup" tabIndex={-1} className="focus:outline-none">
        <div className="flex items-center gap-2 pb-3.5 border-b border-slate-200">
          <h2 className="font-display text-lg font-bold text-[#0B192C] sm:text-xl">
            {t.step1.sec2Title} <span className="text-[#C8102E]">*</span>
          </h2>
          <InfoTooltip guideKey="websiteType" />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {activeWebsiteTypes.map((type) => {
            const isSelected = data.websiteType === type.id;
            return (
              <div
                key={type.id}
                onClick={() => onChange('websiteType', type.id)}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onChange('websiteType', type.id);
                  }
                }}
                className={`group flex min-h-[116px] cursor-pointer flex-col justify-between rounded-xl border p-4 text-left transition-all active:scale-[0.99] ${
                  isSelected
                    ? 'border-[#0B192C] bg-[#0B192C]/[0.04] ring-1 ring-[#0B192C]'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#0B192C]">
                      {type.label[lang]}
                    </span>
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isSelected
                          ? 'border-[#C8102E] bg-[#C8102E] text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                  </div>
                  {type.desc && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{type.desc[lang]}</p>
                  )}
                </div>

                {siteSettings.enableDemoShowcase && type.demoStyleId && (
                  <div className="mt-3 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreviewDemo(type.demoStyleId!);
                      }}
                      className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#C8102E] hover:underline whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.step1.viewDemoShort}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Contextual Similar Website URL Input */}
        {selectedTypeObj && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label
                htmlFor="templateReferenceUrl"
                className="block text-xs font-semibold text-[#0B192C] sm:text-sm"
              >
                {isUnsureType ? t.step1.unsureRefLabel : t.step1.templateRefLabel}{' '}
                <span className="font-normal text-slate-400">{t.step1.optionalTag}</span>
              </label>
              <span className="text-[11px] font-medium text-slate-500">
                {selectedTypeObj.label[lang]}
              </span>
            </div>
            <div className="relative mt-2">
              <Link2
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="templateReferenceUrl"
                type="url"
                inputMode="url"
                value={data.templateReferenceUrl}
                onChange={(e) => onChange('templateReferenceUrl', e.target.value)}
                placeholder={isUnsureType ? t.step1.unsureRefPh : t.step1.templateRefPh}
                aria-invalid={Boolean(errors.templateReferenceUrl)}
                className={`block min-h-[46px] w-full rounded-xl border bg-white py-2.5 pl-10 pr-3.5 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 transition-colors focus:border-[#0B192C] focus:outline-none ${
                  errors.templateReferenceUrl ? 'border-[#C8102E]' : 'border-slate-300'
                }`}
              />
            </div>
            {errors.templateReferenceUrl && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#C8102E]">
                {errors.templateReferenceUrl}
              </p>
            )}
          </div>
        )}

        {errors.websiteType && (
          <p role="alert" className="mt-2 text-xs font-medium text-[#C8102E]">
            {errors.websiteType}
          </p>
        )}
      </div>

      {/* Section 3: Industry, Goal & Timeline */}
      <div>
        <div className="pb-3.5 border-b border-slate-200">
          <h2 className="font-display text-lg font-bold text-[#0B192C] sm:text-xl">
            {t.step1.sec3Title}
          </h2>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <label htmlFor="industry" className="block text-sm font-semibold text-[#0B192C]">
              {t.step1.industryLabel} <span className="text-[#C8102E]">*</span>
            </label>
            <input
              id="industry"
              type="text"
              value={data.industry}
              onChange={(e) => onChange('industry', e.target.value)}
              placeholder={t.step1.industryPh}
              aria-invalid={Boolean(errors.industry)}
              className={`mt-1.5 block min-h-[46px] w-full rounded-xl border bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 transition-colors focus:border-[#0B192C] focus:outline-none ${
                errors.industry ? 'border-[#C8102E] bg-red-50/30' : 'border-slate-300'
              }`}
            />
            {errors.industry && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#C8102E]">
                {errors.industry}
              </p>
            )}
            <div className="mt-2.5 flex flex-wrap gap-2">
              {catalog.industrySuggestions.map((item) => {
                const label = item[lang];
                const active = data.industry === label;
                return (
                  <button
                    key={item.vi}
                    type="button"
                    onClick={() => onChange('industry', label)}
                    className={`min-h-[42px] sm:min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#0B192C] bg-[#0B192C] text-white'
                        : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-400 hover:text-[#0B192C]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:gap-5 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="primaryGoal" className="block text-sm font-semibold text-[#0B192C]">
                  {t.step1.goalLabel}
                </label>
                {data.primaryGoal === 'goal_other' && (
                  <button
                    type="button"
                    onClick={() => setShowGoalDetail((prev) => !prev)}
                    aria-expanded={showGoalDetail}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#0B192C] bg-white px-2.5 py-1 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.step1.goalOtherDetailBtn}</span>
                    {showGoalDetail ? (
                      <ChevronUp className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
              <select
                id="primaryGoal"
                value={data.primaryGoal}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  onChange('primaryGoal', nextVal);
                  if (nextVal === 'goal_other') {
                    setShowGoalDetail(true);
                  }
                }}
                className="mt-1.5 block min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
              >
                {activeGoals.map((goal) => (
                  <option key={goal.id} value={goal.id}>
                    {goal.label[lang]}
                  </option>
                ))}
              </select>

              {data.primaryGoal === 'goal_other' && showGoalDetail && (
                <div className="mt-2.5">
                  <textarea
                    id="primaryGoalDetail"
                    rows={2}
                    value={data.primaryGoalDetail}
                    onChange={(e) => onChange('primaryGoalDetail', e.target.value)}
                    placeholder={t.step1.goalOtherDetailPh}
                    className="block w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3.5 py-2.5 text-base sm:text-xs leading-relaxed text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:bg-white focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div>
              <label htmlFor="timeline" className="block text-sm font-semibold text-[#0B192C]">
                {t.step1.timelineLabel}
              </label>
              <select
                id="timeline"
                value={data.timeline}
                onChange={(e) => onChange('timeline', e.target.value)}
                className="mt-1.5 block min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
              >
                {activeTimelines.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label[lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="businessSummary" className="block text-sm font-semibold text-[#0B192C]">
              {t.step1.summaryLabel}{' '}
              <span className="font-normal text-slate-400">{t.step1.optionalTag}</span>
            </label>
            <textarea
              id="businessSummary"
              rows={3}
              value={data.businessSummary}
              onChange={(e) => onChange('businessSummary', e.target.value)}
              placeholder={t.step1.summaryPh}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm leading-relaxed text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
