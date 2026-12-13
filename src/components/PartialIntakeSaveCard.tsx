import { useRef } from 'react';
import { Clock, Loader2, MessageCircle, Send } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { FormStep, IdeaFormData, ValidationErrors } from '../types/ideaForm';
import { TurnstileWidget } from './TurnstileWidget';

interface PartialIntakeSaveCardProps {
  step: 1 | 2;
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
  onSubmitPartial: (step: FormStep) => void;
}

export function PartialIntakeSaveCard({
  step,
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
  onSubmitPartial,
}: PartialIntakeSaveCardProps) {
  const { lang, siteSettings, isAdmin } = useAppContext();
  const isEn = lang === 'en';

  // Capture on mount whether user already had valid contact info before entering this step.
  // Keeping this in a ref prevents the card from disappearing mid-typing!
  const hadContactOnMountRef = useRef<boolean>(
    data.fullName.trim().length >= 2 && data.phoneZalo.trim().length >= 7
  );

  if (hadContactOnMountRef.current) {
    return null;
  }

  const securityCfg = siteSettings.security;
  const isCooldownLocked = !isAdmin && cooldownHours > 0 && cooldownRemainingMs > 0;

  return (
    <section
      aria-label={isEn ? 'Quick contact fallback' : 'Gửi nhanh phần đã điền'}
      className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 sm:p-5"
    >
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
          <label htmlFor={`partial_fax_step_${step}`}>Leave this field empty</label>
          <input
            id={`partial_fax_step_${step}`}
            name="company_fax_verify"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypotValue}
            onChange={(e) => onHoneypotChange(e.target.value)}
          />
        </div>
      )}

      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B192C]/10 text-[#0B192C]">
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-sm font-bold text-[#0B192C]">
            {isEn
              ? "Short on time? Leave your Zalo and we'll advise on the rest"
              : 'Bận? Để lại Zalo, chúng tôi gọi tư vấn phần còn lại'}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {isEn
              ? 'Everything you already filled above will be sent right away — no need to finish all 3 steps.'
              : 'Mọi thông tin bạn vừa chọn ở trên sẽ được gửi kèm ngay — không cần điền hết 3 bước.'}
          </p>
        </div>
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div data-field="fullName" className="sm:col-span-4">
          <label htmlFor={`partialFullName-${step}`} className="sr-only">
            {isEn ? 'Your name' : 'Tên của bạn'}
          </label>
          <input
            id={`partialFullName-${step}`}
            type="text"
            autoComplete="name"
            value={data.fullName}
            onChange={(e) => onChange('fullName', e.target.value)}
            placeholder={isEn ? 'Your name *' : 'Tên của bạn *'}
            aria-invalid={Boolean(errors.fullName)}
            className={`block min-h-[44px] w-full rounded-xl border bg-white px-3 py-2 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none ${
              errors.fullName ? 'border-[#C8102E] bg-red-50/30' : 'border-slate-300'
            }`}
          />
          {errors.fullName && (
            <p role="alert" className="mt-1 text-[11px] font-medium text-[#C8102E]">
              {errors.fullName}
            </p>
          )}
        </div>

        <div data-field="phoneZalo" className="sm:col-span-5">
          <label htmlFor={`partialPhoneZalo-${step}`} className="sr-only">
            {isEn ? 'Zalo / Phone number' : 'Zalo / SĐT'}
          </label>
          <input
            id={`partialPhoneZalo-${step}`}
            type="text"
            inputMode="tel"
            autoComplete="tel"
            value={data.phoneZalo}
            onChange={(e) => onChange('phoneZalo', e.target.value)}
            placeholder={isEn ? 'Zalo / Phone number *' : 'Số Zalo / SĐT *'}
            aria-invalid={Boolean(errors.phoneZalo)}
            className={`block min-h-[44px] w-full rounded-xl border bg-white px-3 py-2 text-base sm:text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none ${
              errors.phoneZalo ? 'border-[#C8102E] bg-red-50/30' : 'border-slate-300'
            }`}
          />
          {errors.phoneZalo && (
            <p role="alert" className="mt-1 text-[11px] font-medium text-[#C8102E]">
              {errors.phoneZalo}
            </p>
          )}
        </div>

        <div className="sm:col-span-3">
          <button
            type="button"
            disabled={isSubmitting || isCooldownLocked}
            onClick={() => onSubmitPartial(step)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B192C] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#132845] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>{isEn ? 'Sending...' : 'Đang gửi...'}</span>
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? 'Send now' : 'Gửi luôn'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {securityCfg?.enableTurnstile && securityCfg.turnstileSiteKey.trim() && (
        <div className="mt-3">
          <TurnstileWidget
            siteKey={securityCfg.turnstileSiteKey.trim()}
            onToken={onTurnstileToken}
          />
        </div>
      )}

      {isCooldownLocked && (
        <p className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] text-amber-800">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {isEn
              ? `Recent submission cooldown active — or message Zalo ${siteSettings.contactZalo}.`
              : `Bạn vừa gửi yêu cầu gần đây — hoặc nhắn trực tiếp Zalo ${siteSettings.contactZalo}.`}
          </span>
        </p>
      )}

      {submitError && (
        <p role="alert" className="mt-2 text-xs font-medium text-[#C8102E]">
          {submitError}
        </p>
      )}
    </section>
  );
}
