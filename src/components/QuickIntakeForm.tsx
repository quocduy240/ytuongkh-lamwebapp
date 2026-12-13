import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Globe,
  HelpCircle,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { CONTACT_CHANNEL_OPTIONS } from '../data/defaultConfig';
import { ContactChannel, IdeaFormData, ValidationErrors } from '../types/ideaForm';
import { TurnstileWidget } from './TurnstileWidget';

interface QuickIntakeFormProps {
  data: IdeaFormData;
  errors: ValidationErrors;
  isSubmitting: boolean;
  submitError: string | null;
  cooldownRemainingMs?: number;
  cooldownHours?: number;
  honeypotValue: string;
  onHoneypotChange: (val: string) => void;
  onTurnstileToken: (token: string) => void;
  onChange: <K extends keyof IdeaFormData>(field: K, value: IdeaFormData[K]) => void;
  onSwitchToFull: () => void;
  onSubmit: () => void;
}

type QuickNeedId = 'new_web' | 'upgrade_old' | 'ecommerce' | 'unsure';

interface QuickNeedOption {
  id: QuickNeedId;
  labelVi: string;
  labelEn: string;
  subVi: string;
  subEn: string;
  websiteType: string;
  icon: typeof Globe;
}

const QUICK_NEED_OPTIONS: QuickNeedOption[] = [
  {
    id: 'new_web',
    labelVi: 'Web mới',
    labelEn: 'New website',
    subVi: 'Giới thiệu công ty, dịch vụ, thương hiệu',
    subEn: 'Company, services, or brand site',
    websiteType: 'company_profile',
    icon: Globe,
  },
  {
    id: 'upgrade_old',
    labelVi: 'Nâng cấp web cũ',
    labelEn: 'Upgrade old site',
    subVi: 'Tăng tốc, làm mới giao diện, giữ SEO',
    subEn: 'Faster load, modern UX, keep SEO',
    websiteType: 'company_profile',
    icon: RefreshCw,
  },
  {
    id: 'ecommerce',
    labelVi: 'Bán hàng online',
    labelEn: 'Online store',
    subVi: 'Sản phẩm, giỏ hàng, thanh toán QR',
    subEn: 'Catalog, cart, quick checkout',
    websiteType: 'ecommerce',
    icon: ShoppingBag,
  },
  {
    id: 'unsure',
    labelVi: 'Chưa rõ, nhờ tư vấn',
    labelEn: 'Not sure — advise me',
    subVi: 'Chia sẻ ý tưởng để Studio gợi ý mẫu',
    subEn: 'Share your idea and we will guide you',
    websiteType: 'unsure',
    icon: HelpCircle,
  },
];

const UPGRADE_NOTE_TAG_VI = '[Nhu cầu: Nâng cấp web cũ]';
const UPGRADE_NOTE_TAG_EN = '[Need: Upgrade existing website]';

function inferInitialQuickNeed(data: IdeaFormData): QuickNeedId | null {
  if (!data.websiteType) return null;
  if (data.websiteType === 'ecommerce') return 'ecommerce';
  if (data.websiteType === 'unsure') return 'unsure';
  if (
    data.domainStatus === 'have_domain' ||
    data.freeformNotes.includes(UPGRADE_NOTE_TAG_VI) ||
    data.freeformNotes.includes(UPGRADE_NOTE_TAG_EN)
  ) {
    return 'upgrade_old';
  }
  return 'new_web';
}

function formatCooldownShort(ms: number, lang: 'vi' | 'en'): string {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (lang === 'en') {
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  }
  return hours > 0 ? `${hours}g ${mins}p` : `${mins} phút`;
}

export function QuickIntakeForm({
  data,
  errors,
  isSubmitting,
  submitError,
  cooldownRemainingMs = 0,
  cooldownHours = 24,
  honeypotValue,
  onHoneypotChange,
  onTurnstileToken,
  onChange,
  onSwitchToFull,
  onSubmit,
}: QuickIntakeFormProps) {
  const { lang, siteSettings, isAdmin } = useAppContext();
  const isEn = lang === 'en';
  const [selectedNeed, setSelectedNeed] = useState<QuickNeedId | null>(() =>
    inferInitialQuickNeed(data)
  );

  const securityCfg = siteSettings.security;
  const isCooldownLocked = !isAdmin && cooldownHours > 0 && cooldownRemainingMs > 0;
  const activeChannelObj =
    CONTACT_CHANNEL_OPTIONS.find((c) => c.id === data.contactChannel) ||
    CONTACT_CHANNEL_OPTIONS[0];
  const isNameValid = data.fullName.trim().length >= 2 && !errors.fullName;
  const isPhoneValid = data.phoneZalo.trim().length >= 7 && !errors.phoneZalo;

  const handleSelectNeed = (opt: QuickNeedOption) => {
    setSelectedNeed(opt.id);
    onChange('websiteType', opt.websiteType);

    if (opt.id === 'upgrade_old') {
      if (data.domainStatus !== 'have_domain') {
        onChange('domainStatus', 'have_domain');
      }
      const tag = isEn ? UPGRADE_NOTE_TAG_EN : UPGRADE_NOTE_TAG_VI;
      const existing = (data.freeformNotes || '').trim();
      if (!existing.includes(UPGRADE_NOTE_TAG_VI) && !existing.includes(UPGRADE_NOTE_TAG_EN)) {
        onChange('freeformNotes', existing ? `${existing}\n${tag}` : tag);
      }
    } else if (opt.id === 'ecommerce') {
      if (!data.primaryGoal) {
        onChange('primaryGoal', 'grow_leads');
      }
    }
  };

  const summaryLen = (data.businessSummary || '').length;

  return (
    <div className="space-y-6">
      {/* Invisible Honeypot Decoy Field (Parity with Step 3) */}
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
          <label htmlFor="quick_company_fax_verify">Leave this field empty</label>
          <input
            id="quick_company_fax_verify"
            name="company_fax_verify"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypotValue}
            onChange={(e) => onHoneypotChange(e.target.value)}
          />
        </div>
      )}

      {/* 1. What do you need? — 4 large chips */}
      <div data-field="websiteType" tabIndex={-1} className="focus:outline-none">
        <div className="flex items-baseline justify-between gap-2">
          <label className="block font-display text-base font-bold text-[#0B192C] sm:text-lg">
            {isEn ? '1. What do you need?' : '1. Bạn cần gì?'}{' '}
            <span className="text-[#C8102E]">*</span>
          </label>
          <span className="text-[11px] font-medium text-slate-500">
            {isEn ? 'Pick 1 option' : 'Chọn 1 mục'}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {QUICK_NEED_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active =
              selectedNeed === opt.id ||
              (selectedNeed === null && data.websiteType === opt.websiteType && opt.id !== 'upgrade_old');
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`quick-need-${opt.id}`}
                aria-pressed={active}
                onClick={() => handleSelectNeed(opt)}
                className={`flex min-h-[68px] items-start gap-3 rounded-xl border p-3.5 text-left transition-all active:scale-[0.99] ${
                  active
                    ? 'border-[#0B192C] bg-[#0B192C] text-white shadow-xs'
                    : 'border-slate-200 bg-white text-[#0B192C] hover:border-[#0B192C]/60'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    active ? 'bg-white/15 text-white' : 'bg-[#F8FAFC] text-[#0B192C]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2 font-display text-sm font-bold">
                    <span>{isEn ? opt.labelEn : opt.labelVi}</span>
                    {active && <Check className="h-4 w-4 shrink-0 text-[#FCA5A5]" aria-hidden="true" />}
                  </span>
                  <span
                    className={`mt-0.5 block text-xs leading-snug ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {isEn ? opt.subEn : opt.subVi}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {errors.websiteType && (
          <p
            role="alert"
            data-testid="quick-error-websiteType"
            className="mt-2 text-xs font-medium text-[#C8102E]"
          >
            {errors.websiteType}
          </p>
        )}
      </div>

      {/* 2. Short 1-2 sentence description (optional, max 500 chars) */}
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor="quickBusinessSummary"
            className="block font-display text-base font-bold text-[#0B192C] sm:text-lg"
          >
            {isEn ? '2. Brief note (1–2 sentences)' : '2. Mô tả ngắn 1–2 câu'}{' '}
            <span className="font-sans text-xs font-normal text-slate-400">
              {isEn ? '(optional)' : '(không bắt buộc)'}
            </span>
          </label>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {summaryLen}/500
          </span>
        </div>
        <textarea
          id="quickBusinessSummary"
          data-testid="quick-summary-input"
          rows={3}
          maxLength={500}
          value={data.businessSummary}
          onChange={(e) => onChange('businessSummary', e.target.value.slice(0, 500))}
          placeholder={
            isEn
              ? 'E.g. Dental clinic in District 1 — need booking & price table, modern clean style.'
              : 'VD: Phòng khám nha khoa ở Q.1 — cần bảng giá, đặt lịch hẹn và nút nhắn Zalo, giao diện gọn sáng.'
          }
          className="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm leading-relaxed text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
        />
      </div>

      {/* 3. Name + Contact Channel / Zalo or Phone */}
      <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-display text-base font-bold text-[#0B192C] sm:text-lg">
            {isEn ? '3. Where should we send your Demo?' : '3. Gửi Demo 0đ cho bạn qua đâu?'}
          </p>
          <span className="text-[11px] font-medium text-slate-500">
            {isEn ? 'No email required' : 'Không cần Email'}
          </span>
        </div>

        {/* Contact Channel Selector */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={isEn ? 'Contact channel' : 'Kênh liên hệ'}>
          {CONTACT_CHANNEL_OPTIONS.map((ch) => {
            const active = (data.contactChannel || 'zalo') === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange('contactChannel', ch.id as ContactChannel)}
                className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#0B192C] bg-[#0B192C] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                }`}
              >
                {ch.label[lang]}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div data-field="fullName">
            <label htmlFor="quickFullName" className="block text-sm font-semibold text-[#0B192C]">
              {isEn ? 'Your name' : 'Tên của bạn'} <span className="text-[#C8102E]">*</span>
            </label>
            <div className="relative mt-1.5">
              <input
                id="quickFullName"
                data-testid="quick-fullname-input"
                type="text"
                autoComplete="name"
                value={data.fullName}
                onChange={(e) => onChange('fullName', e.target.value)}
                placeholder={isEn ? 'e.g. Alex Nguyen' : 'VD: Anh Minh / Chị Lan'}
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
              <p
                role="alert"
                data-testid="quick-error-fullName"
                className="mt-1.5 text-xs font-medium text-[#C8102E]"
              >
                {errors.fullName}
              </p>
            )}
          </div>

          <div data-field="phoneZalo">
            <label htmlFor="quickPhoneZalo" className="block text-sm font-semibold text-[#0B192C]">
              {isEn ? `${activeChannelObj.label.en} / Phone` : `${activeChannelObj.label.vi} / SĐT`}{' '}
              <span className="text-[#C8102E]">*</span>
            </label>
            <div className="relative mt-1.5">
              <input
                id="quickPhoneZalo"
                data-testid="quick-phone-input"
                type="text"
                inputMode={
                  data.contactChannel === 'zalo' ||
                  data.contactChannel === 'phone' ||
                  data.contactChannel === 'whatsapp'
                    ? 'tel'
                    : 'text'
                }
                autoComplete="tel"
                value={data.phoneZalo}
                onChange={(e) => onChange('phoneZalo', e.target.value)}
                placeholder={activeChannelObj.placeholder[lang]}
                aria-invalid={Boolean(errors.phoneZalo)}
                className={`block min-h-[46px] w-full rounded-xl border bg-white px-3.5 py-2.5 pr-9 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 transition-colors focus:border-[#0B192C] focus:outline-none ${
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
              <p
                role="alert"
                data-testid="quick-error-phoneZalo"
                className="mt-1.5 text-xs font-medium text-[#C8102E]"
              >
                {errors.phoneZalo}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Optional Cloudflare Turnstile Widget (Parity with Step 3) */}
      {securityCfg?.enableTurnstile && securityCfg.turnstileSiteKey.trim() && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#0B192C]">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>
              {isEn ? 'Human verification' : 'Xác minh bảo mật chống spam'}
            </span>
          </div>
          <TurnstileWidget
            siteKey={securityCfg.turnstileSiteKey.trim()}
            onToken={onTurnstileToken}
          />
        </div>
      )}

      {/* Cooldown Notice */}
      {isCooldownLocked && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
        >
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="leading-relaxed">
            {isEn
              ? `You recently submitted a request. Please wait ${formatCooldownShort(cooldownRemainingMs, 'en')} or message us on Zalo ${siteSettings.contactZalo}.`
              : `Bạn vừa gửi yêu cầu gần đây. Vui lòng chờ ${formatCooldownShort(cooldownRemainingMs, 'vi')} hoặc nhắn trực tiếp Zalo ${siteSettings.contactZalo}.`}
          </p>
        </div>
      )}

      {/* Submit Error Alert */}
      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-[#C8102E]/30 bg-red-50 px-4 py-3 text-xs font-medium text-[#C8102E]"
        >
          {submitError}
        </div>
      )}

      {/* Primary CTA + Trust Microcopy + Switch to Detailed Form */}
      <div className="space-y-3 pt-1">
        <button
          type="button"
          data-testid="quick-submit-btn"
          disabled={isSubmitting || isCooldownLocked}
          onClick={onSubmit}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-6 py-3.5 text-base font-bold text-white shadow-sm transition-colors hover:bg-[#A50D26] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>{isEn ? 'Sending your brief...' : 'Đang gửi yêu cầu...'}</span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? 'Send & Get Free 0đ Demo' : 'Gửi & Nhận Demo 0đ'}</span>
            </>
          )}
        </button>

        <p className="text-center text-xs text-slate-500">
          {isEn
            ? 'We message on Zalo during business hours · No spam'
            : 'Chúng tôi nhắn Zalo trong giờ làm việc · Không spam'}
        </p>

        <div className="flex justify-center pt-1">
          <button
            type="button"
            data-testid="quick-switch-full-btn"
            onClick={onSwitchToFull}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#0B192C] underline-offset-4 hover:text-[#C8102E] hover:underline transition-colors"
          >
            <span>
              {isEn
                ? 'Want to describe more details? Switch to detailed brief'
                : 'Muốn mô tả kỹ hơn? Chuyển sang phiếu chi tiết'}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
