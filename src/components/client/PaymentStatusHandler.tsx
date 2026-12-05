import { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  QrCode,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { ClientPortalInvoiceSummary, PaymentRailUsed } from '../../types/agency';
import { Language } from '../../types/ideaForm';
import { formatUsd, formatVnd } from '../../utils/agencyHelpers';

export type PaymentTransactionState =
  | 'idle'
  | 'processing'
  | 'pending_verification'
  | 'succeeded'
  | 'failed'
  | 'cancelled';

export type PaymentProviderKind = 'vietqr' | 'stripe';

export interface PaymentStatusEvent {
  status: PaymentTransactionState;
  provider: PaymentProviderKind;
  rail: PaymentRailUsed;
  invoiceId: string;
  invoiceNumber: string;
  currency: 'VND' | 'USD';
  amountVnd: number;
  amountUsd: number;
  splitMode: 'full' | 'deposit_50';
  referenceId?: string;
  message?: string;
  timestampIso: string;
}

export interface PaymentStatusHandlerProps {
  event: PaymentStatusEvent | null;
  lang: Language;
  activeInvoice?: ClientPortalInvoiceSummary | null;
  onDismiss?: () => void;
  onRetry?: (event: PaymentStatusEvent) => void;
  onConfirmSettlement?: (event: PaymentStatusEvent) => void;
  onSimulateFailure?: (event: PaymentStatusEvent) => void;
  onReturnRedirectDetected?: (event: PaymentStatusEvent) => void;
}

const RAIL_LABELS: Record<PaymentRailUsed, { vi: string; en: string }> = {
  vietqr: { vi: 'VietQR · Napas 247', en: 'VietQR · Napas 247' },
  momo: { vi: 'Ví MoMo', en: 'MoMo Wallet' },
  apple_pay: { vi: 'Apple Pay (Stripe)', en: 'Apple Pay (Stripe)' },
  google_pay: { vi: 'Google Pay (Stripe)', en: 'Google Pay (Stripe)' },
  stripe_card: { vi: 'Thẻ tín dụng (Stripe)', en: 'Credit Card (Stripe)' },
  paypal: { vi: 'PayPal International', en: 'PayPal International' },
  wise_swift: { vi: 'Wise / SWIFT Wire', en: 'Wise / SWIFT Wire' },
  manual_bank: { vi: 'Chuyển khoản ngân hàng', en: 'Bank Transfer' },
};

function sanitizeQueryToken(raw: string | null, maxLen = 72): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-.]/g, '').slice(0, maxLen);
  return cleaned || undefined;
}

/**
 * Manages user-facing success, pending verification, cancellation, and failure feedback
 * for both Stripe (Apple Pay, Google Pay, Card) and VietQR transactions.
 * Also inspects Stripe Checkout redirect query params (`payment_status` / `stripe_status`)
 * on load so returning clients get immediate confirmation and portal state updates.
 */
export function PaymentStatusHandler({
  event,
  lang,
  activeInvoice,
  onDismiss,
  onRetry,
  onConfirmSettlement,
  onSimulateFailure,
  onReturnRedirectDetected,
}: PaymentStatusHandlerProps) {
  const isEn = lang === 'en';
  const redirectProcessedRef = useRef(false);

  // Detect Stripe Checkout return URL parameters (e.g., ?payment_status=success&session_id=cs_...)
  useEffect(() => {
    if (redirectProcessedRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const rawStatus = (
      params.get('payment_status') ||
      params.get('stripe_status') ||
      ''
    )
      .trim()
      .toLowerCase();

    if (!rawStatus) return;

    const mappedStatus: PaymentTransactionState | null =
      rawStatus === 'success' || rawStatus === 'paid' || rawStatus === 'succeeded'
        ? 'succeeded'
        : rawStatus === 'cancel' || rawStatus === 'canceled' || rawStatus === 'cancelled'
          ? 'cancelled'
          : rawStatus === 'failed' || rawStatus === 'error'
            ? 'failed'
            : null;

    if (!mappedStatus) return;

    redirectProcessedRef.current = true;
    const rawRail = (params.get('rail') || '').trim().toLowerCase();
    const rail: PaymentRailUsed =
      rawRail === 'vietqr'
        ? 'vietqr'
        : rawRail === 'apple_pay'
          ? 'apple_pay'
          : rawRail === 'google_pay'
            ? 'google_pay'
            : 'stripe_card';
    const provider: PaymentProviderKind = rail === 'vietqr' ? 'vietqr' : 'stripe';
    const sessionId = sanitizeQueryToken(
      params.get('session_id') || params.get('payment_intent') || params.get('ref')
    );
    const invoiceNumber =
      sanitizeQueryToken(params.get('invoice'), 32) || activeInvoice?.invoiceNumber || 'PORTAL';

    const amountVnd = activeInvoice
      ? Math.max(0, activeInvoice.totalVnd - (activeInvoice.paidAmountVnd || 0)) ||
        activeInvoice.totalVnd
      : 0;
    const amountUsd = activeInvoice
      ? Math.max(0, activeInvoice.totalUsd - (activeInvoice.paidAmountUsd || 0)) ||
        activeInvoice.totalUsd
      : 0;

    onReturnRedirectDetected?.({
      status: mappedStatus,
      provider,
      rail,
      invoiceId: activeInvoice?.id || `redirect_${invoiceNumber}`,
      invoiceNumber,
      currency: provider === 'vietqr' ? 'VND' : 'USD',
      amountVnd,
      amountUsd,
      splitMode: 'full',
      referenceId: sessionId,
      timestampIso: new Date().toISOString(),
    });

    // Clean transient payment redirect params from the address bar while preserving ?client=...&lang=...
    ['payment_status', 'stripe_status', 'session_id', 'payment_intent', 'rail', 'invoice'].forEach(
      (key) => params.delete(key)
    );
    const cleanQuery = params.toString();
    const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);
  }, [activeInvoice, onReturnRedirectDetected]);

  if (!event || event.status === 'idle') {
    return null;
  }

  const railLabel = RAIL_LABELS[event.rail]?.[lang] || event.rail;
  const formattedAmount =
    event.currency === 'USD' ? formatUsd(event.amountUsd) : formatVnd(event.amountVnd);
  const secondaryAmount =
    event.currency === 'USD' && event.amountVnd > 0
      ? formatVnd(event.amountVnd)
      : event.currency === 'VND' && event.amountUsd > 0
        ? formatUsd(event.amountUsd)
        : null;

  const ProviderIcon = event.provider === 'vietqr' ? QrCode : CreditCard;

  if (event.status === 'processing') {
    return (
      <section
        role="status"
        aria-live="polite"
        className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B192C]/5 text-[#0B192C]">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-[#0B192C]">
                {isEn
                  ? `Processing ${railLabel} payment...`
                  : `Đang xử lý giao dịch ${railLabel}...`}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {event.invoiceNumber} · <span className="font-mono tabular-nums">{formattedAmount}</span>
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (event.status === 'succeeded') {
    return (
      <section
        role="status"
        aria-live="polite"
        className="no-print rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm sm:text-base font-extrabold text-emerald-950">
                  {isEn ? 'Payment Confirmed & Portal Updated' : 'Thanh toán Thành công & Đã cập nhật Hồ sơ'}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <ProviderIcon className="h-3 w-3" aria-hidden="true" />
                  <span>{railLabel}</span>
                </span>
              </div>
              <p className="text-xs text-emerald-900 leading-relaxed">
                {event.message ||
                  (isEn
                    ? `Received ${formattedAmount} for ${event.invoiceNumber}${event.splitMode === 'deposit_50' ? ' (50% Kickoff Deposit)' : ''}. Your invoice status and contract milestone progress have been updated automatically.`
                    : `Đã ghi nhận ${formattedAmount} cho ${event.invoiceNumber}${event.splitMode === 'deposit_50' ? ' (Đặt cọc 50%)' : ''}. Trạng thái hóa đơn và tiến độ hợp đồng trên Cổng Khách Hàng đã được cập nhật tự động.`)}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 font-mono text-[11px] text-emerald-800 tabular-nums">
                <span>
                  {isEn ? 'Amount:' : 'Số tiền:'} <strong>{formattedAmount}</strong>
                  {secondaryAmount ? ` (~${secondaryAmount})` : ''}
                </span>
                {event.referenceId && (
                  <span>
                    {isEn ? 'Ref:' : 'Mã GD:'} {event.referenceId}
                  </span>
                )}
              </div>
            </div>
          </div>

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label={isEn ? 'Dismiss notice' : 'Đóng thông báo'}
              className="rounded-lg p-1.5 text-emerald-800 hover:bg-emerald-100 shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    );
  }

  if (event.status === 'pending_verification') {
    return (
      <section
        role="status"
        aria-live="polite"
        className="no-print rounded-2xl border border-[#0B192C]/20 bg-white p-5 sm:p-6 shadow-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B192C] text-white">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[#0B192C]">
                  {event.provider === 'vietqr'
                    ? isEn
                      ? 'VietQR Transfer Recorded — Awaiting Confirmation'
                      : 'Đã ghi nhận Chuyển khoản VietQR — Chờ xác nhận'
                    : isEn
                      ? 'Stripe Checkout Session Initiated'
                      : 'Đã khởi tạo Phiên Thanh toán Stripe'}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-semibold text-[#0B192C]">
                  <ProviderIcon className="h-3 w-3" aria-hidden="true" />
                  <span>{railLabel}</span>
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {event.message ||
                  (event.provider === 'vietqr'
                    ? isEn
                      ? `Transfer of ${formattedAmount} for ${event.invoiceNumber} has been logged. Confirm below once your banking app shows completed transfer to update your portal status immediately.`
                      : `Thông báo chuyển khoản ${formattedAmount} cho ${event.invoiceNumber} đã được ghi nhận. Nhấn xác nhận hoàn tất bên dưới sau khi ứng dụng ngân hàng báo thành công để cập nhật ngay trạng thái trên cổng.`
                    : isEn
                      ? `Your ${railLabel} checkout session (${formattedAmount}) for ${event.invoiceNumber} is ready. Complete the Stripe checkout window or confirm completion below to update your invoice balance.`
                      : `Phiên thanh toán ${railLabel} (${formattedAmount}) cho ${event.invoiceNumber} đã sẵn sàng. Hoàn tất trên cửa sổ Stripe hoặc xác nhận kết quả bên dưới để cập nhật số dư hóa đơn.`)}
              </p>
              {event.referenceId && (
                <p className="pt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                  {isEn ? 'Reference:' : 'Mã tham chiếu:'} {event.referenceId}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-2.5">
                {onConfirmSettlement && (
                  <button
                    type="button"
                    onClick={() => onConfirmSettlement(event)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132845] whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isEn ? 'Confirm Payment Completed' : 'Xác nhận Đã thanh toán xong'}
                    </span>
                  </button>
                )}
                {onSimulateFailure && (
                  <button
                    type="button"
                    onClick={() => onSimulateFailure(event)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#C8102E] hover:text-[#C8102E] whitespace-nowrap"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Report Issue / Failed' : 'Báo lỗi giao dịch'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label={isEn ? 'Dismiss notice' : 'Đóng thông báo'}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    );
  }

  // Failed or Cancelled state
  const isCancelled = event.status === 'cancelled';

  return (
    <section
      role="alert"
      aria-live="assertive"
      className="no-print rounded-2xl border border-[#C8102E]/30 bg-rose-50/70 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C8102E] text-white">
            <XCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-sm sm:text-base font-extrabold text-[#8B0A1F]">
                {isCancelled
                  ? isEn
                    ? 'Payment Checkout Cancelled'
                    : 'Giao dịch Thanh toán đã bị Hủy'
                  : isEn
                    ? 'Payment Could Not Be Completed'
                    : 'Giao dịch Thanh toán Không thành công'}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#C8102E]">
                <ProviderIcon className="h-3 w-3" aria-hidden="true" />
                <span>{railLabel}</span>
              </span>
            </div>
            <p className="text-xs text-rose-950/90 leading-relaxed">
              {event.message ||
                (isCancelled
                  ? isEn
                    ? `No charge was made for ${event.invoiceNumber} (${formattedAmount}). You can resume checkout or choose another payment method below.`
                    : `Chưa có khoản tiền nào bị trừ cho ${event.invoiceNumber} (${formattedAmount}). Bạn có thể thử lại hoặc chọn phương thức thanh toán khác bên dưới.`
                  : isEn
                    ? `The ${railLabel} transaction for ${event.invoiceNumber} (${formattedAmount}) did not complete. Please verify your card/bank balance or switch between VietQR and Stripe.`
                    : `Giao dịch ${railLabel} cho ${event.invoiceNumber} (${formattedAmount}) chưa thể hoàn tất. Vui lòng kiểm tra lại hạn mức thẻ/tài khoản hoặc chuyển đổi giữa VietQR và Stripe.`)}
            </p>
            {event.referenceId && (
              <p className="pt-0.5 font-mono text-[11px] text-rose-800/80 tabular-nums">
                {isEn ? 'Ref:' : 'Mã tham chiếu:'} {event.referenceId}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-2.5">
              {onRetry && (
                <button
                  type="button"
                  onClick={() => onRetry(event)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Try Another Method / Retry' : 'Thử lại Thanh toán'}</span>
                </button>
              )}
              {onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                >
                  <span>{isEn ? 'Dismiss' : 'Đóng'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={isEn ? 'Dismiss alert' : 'Đóng cảnh báo'}
            className="rounded-lg p-1.5 text-rose-800 hover:bg-rose-100 shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
