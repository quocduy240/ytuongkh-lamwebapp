import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Globe,
  Landmark,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  AgencyInvoiceRecord,
  ClientPortalInvoiceSummary,
  PaymentGatewayConfig,
  PaymentRailUsed,
} from '../../types/agency';
import { Language } from '../../types/ideaForm';
import {
  formatUsd,
  formatVnd,
  isSafeHttpsUrl,
} from '../../utils/agencyHelpers';
import {
  buildStripePaymentLinkUrl,
  createStripeCheckoutSession,
  generateVietQrUrl,
  sanitizeVietQrDescription,
  type StripeCheckoutSessionParams,
  type StripeCheckoutSessionResult,
  type StripeWalletMethod,
} from '../../services/paymentService';

export interface PaymentIntentPayload {
  rail: PaymentRailUsed;
  invoiceId: string;
  invoiceNumber: string;
  currency: 'VND' | 'USD';
  amountVnd: number;
  amountUsd: number;
  splitMode: 'full' | 'deposit_50';
  memo: string;
  checkoutUrl: string | null;
}

export interface PaymentMethodSelectorProps {
  invoice: AgencyInvoiceRecord | ClientPortalInvoiceSummary;
  brandName: string;
  gateway: PaymentGatewayConfig;
  lang: Language;
  onNotify?: (msg: string) => void;
  onSelectMethod?: (method: PaymentRailUsed) => void;
  onProcessPayment?: (intent: PaymentIntentPayload) => void | Promise<void>;
  onConfirmManualTransfer?: (payload: {
    invoiceNumber: string;
    amountVnd: number;
    memo: string;
  }) => void | Promise<void>;
  onVietQrGenerated?: (payload: { qrUrl: string | null; amountVnd: number; memo: string }) => void;
  onCreateStripeSession?: (
    params: StripeCheckoutSessionParams
  ) => Promise<StripeCheckoutSessionResult>;
  onApplePay?: (payload: { checkoutUrl: string | null; amountUsd: number; invoiceNumber: string }) => void;
  onGooglePay?: (payload: { checkoutUrl: string | null; amountUsd: number; invoiceNumber: string }) => void;
  onStripeCheckout?: (payload: { checkoutUrl: string | null; amountUsd: number; invoiceNumber: string }) => void;
}

type PaymentRegion = 'vn' | 'global';
export type VietQrTemplateOption = 'compact2' | 'compact' | 'qr_only';
export type PaymentSplitMode = 'full' | 'deposit_50';
export type {
  StripeWalletMethod,
  StripeCheckoutSessionParams,
  StripeCheckoutSessionResult,
};

export interface DynamicVietQrParams {
  bankBin: string;
  accountNumber: string;
  accountName?: string;
  amountVnd: number;
  memo: string;
  template?: VietQrTemplateOption;
  cacheBuster?: number;
}

/**
 * Dynamic VietQR Napas 247 URL generator (delegates to paymentService.generateVietQrUrl)
 * Sanitizes bank BIN, account number, transfer memo, and amount before constructing the image URL.
 */
export function generateDynamicVietQrUrl({
  bankBin,
  accountNumber,
  accountName,
  amountVnd,
  memo,
  template = 'compact2',
  cacheBuster = 0,
}: DynamicVietQrParams): string | null {
  return generateVietQrUrl({
    orderAmount: amountVnd,
    description: memo,
    bankAccount: {
      bankBin,
      accountNumber,
      accountName,
    },
    template,
    cacheBuster,
  });
}

export interface OrderVietQrPayload {
  qrUrl: string | null;
  amountVnd: number;
  memo: string;
  bankBin: string;
  accountNumber: string;
  accountName: string;
  template: VietQrTemplateOption;
}

/**
 * Derives a dynamic VietQR image URL and normalized transfer memo
 * directly from an order amount and gateway configuration via paymentService.
 */
export function buildOrderVietQrPayload(params: {
  orderAmountVnd: number;
  invoiceNumber: string;
  brandName: string;
  gateway: PaymentGatewayConfig;
  splitMode?: PaymentSplitMode;
  template?: VietQrTemplateOption;
  cacheBuster?: number;
}): OrderVietQrPayload {
  const safeAmount = Math.max(0, Math.round(Number(params.orderAmountVnd) || 0));
  const template: VietQrTemplateOption =
    params.template || params.gateway.vietQrTemplate || 'compact2';
  const asciiBrand = sanitizeVietQrDescription(params.brandName, 20);
  const memo = sanitizeVietQrDescription(
    `${params.invoiceNumber}${params.splitMode === 'deposit_50' ? ' COC50' : ''} ${asciiBrand}`,
    60
  );

  const qrUrl = params.gateway.vietQrEnabled
    ? generateVietQrUrl({
        orderAmount: safeAmount,
        description: memo,
        bankAccount: {
          bankBin: params.gateway.vietQrBankBin,
          accountNumber: params.gateway.vietQrAccountNumber,
          accountName: params.gateway.vietQrAccountName,
          bankName: params.gateway.vietQrBankName,
        },
        template,
        cacheBuster: params.cacheBuster ?? 0,
      })
    : null;

  return {
    qrUrl,
    amountVnd: safeAmount,
    memo,
    bankBin: params.gateway.vietQrBankBin,
    accountNumber: params.gateway.vietQrAccountNumber,
    accountName: params.gateway.vietQrAccountName,
    template,
  };
}

/**
 * Backwards-compatible alias delegating directly to paymentService.createStripeCheckoutSession
 * so all Stripe Checkout sessions (Apple Pay, Google Pay, and international cards) flow through
 * the server-side /api/payments/stripe/create-checkout-session endpoint.
 */
export const triggerStripeCheckoutSession = createStripeCheckoutSession;

function buildSafeHttpsRedirect(rawUrl?: string | null): string | null {
  if (!isSafeHttpsUrl(rawUrl)) return null;
  try {
    const parsed = new URL(rawUrl!.trim());
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function PaymentMethodSelector({
  invoice,
  brandName,
  gateway,
  lang,
  onNotify,
  onSelectMethod,
  onProcessPayment,
  onConfirmManualTransfer,
  onVietQrGenerated,
  onCreateStripeSession,
  onApplePay,
  onGooglePay,
  onStripeCheckout,
}: PaymentMethodSelectorProps) {
  const isEn = lang === 'en';
  const [region, setRegion] = useState<PaymentRegion>(
    invoice.currency === 'USD' ? 'global' : 'vn'
  );
  const [qrTemplate, setQrTemplate] = useState<VietQrTemplateOption>(
    gateway.vietQrTemplate || 'compact2'
  );
  const [splitMode, setSplitMode] = useState<PaymentSplitMode>('full');
  const [qrFailed, setQrFailed] = useState(false);
  const [qrRefreshKey, setQrRefreshKey] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeExpressRail, setActiveExpressRail] = useState<PaymentRailUsed | null>(null);
  const [processingRail, setProcessingRail] = useState<PaymentRailUsed | null>(null);
  const [transferConfirmed, setTransferConfirmed] = useState(false);
  const [lastStripeSession, setLastStripeSession] = useState<StripeCheckoutSessionResult | null>(
    null
  );
  const [stripeSessionError, setStripeSessionError] = useState<string | null>(null);

  // Keep region aligned when switching between invoices with different primary currencies
  useEffect(() => {
    setRegion(invoice.currency === 'USD' ? 'global' : 'vn');
    setSplitMode('full');
    setQrFailed(false);
    setLastStripeSession(null);
    setStripeSessionError(null);
  }, [invoice.id, invoice.currency]);

  const balanceVnd = Math.max(0, invoice.totalVnd - (invoice.paidAmountVnd || 0));
  const balanceUsd = Math.max(0, invoice.totalUsd - (invoice.paidAmountUsd || 0));
  const isPaid = invoice.status === 'paid' || (balanceVnd === 0 && balanceUsd === 0);
  const canSplitDeposit = !isPaid && (invoice.paidAmountVnd || 0) === 0 && (invoice.paidAmountUsd || 0) === 0;

  const basePayableVnd = isPaid ? invoice.totalVnd : balanceVnd;
  const basePayableUsd = isPaid ? invoice.totalUsd : balanceUsd;

  const payableVnd =
    canSplitDeposit && splitMode === 'deposit_50'
      ? Math.round(basePayableVnd * 0.5)
      : basePayableVnd;
  const payableUsd =
    canSplitDeposit && splitMode === 'deposit_50'
      ? Math.round(basePayableUsd * 0.5 * 100) / 100
      : basePayableUsd;

  const effectiveSplitMode: PaymentSplitMode = canSplitDeposit ? splitMode : 'full';
  const orderVietQr = buildOrderVietQrPayload({
    orderAmountVnd: payableVnd,
    invoiceNumber: invoice.invoiceNumber,
    brandName,
    gateway,
    splitMode: effectiveSplitMode,
    template: qrTemplate,
    cacheBuster: qrRefreshKey,
  });
  const transferMemo = orderVietQr.memo;
  const vietQrUrl = orderVietQr.qrUrl;

  useEffect(() => {
    if (region === 'vn' && vietQrUrl) {
      onVietQrGenerated?.({
        qrUrl: vietQrUrl,
        amountVnd: payableVnd,
        memo: transferMemo,
      });
    }
  }, [region, vietQrUrl, payableVnd, transferMemo, onVietQrGenerated]);

  const applePayUrl = buildStripePaymentLinkUrl(
    gateway.stripePaymentLinkUrl,
    invoice.invoiceNumber,
    'apple_pay'
  );
  const googlePayUrl = buildStripePaymentLinkUrl(
    gateway.stripePaymentLinkUrl,
    invoice.invoiceNumber,
    'google_pay'
  );
  const stripeCardUrl = buildStripePaymentLinkUrl(
    gateway.stripePaymentLinkUrl,
    invoice.invoiceNumber,
    'card'
  );

  const paypalBase = buildSafeHttpsRedirect(gateway.paypalMeUrl);
  const paypalAmountUrl = paypalBase
    ? `${paypalBase.replace(/\/+$/, '')}/${Math.max(1, Math.round(payableUsd))}USD`
    : null;
  const wisePayUrl = buildSafeHttpsRedirect(gateway.wisePaymentLinkUrl);
  const momoSafeUrl = buildSafeHttpsRedirect(gateway.momoPhoneOrLink);

  const handleCopy = async (key: string, value: string, successLabel?: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onNotify?.(
        successLabel || (isEn ? 'Copied to clipboard.' : 'Đã sao chép vào bộ nhớ tạm.')
      );
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      onNotify?.(value);
    }
  };

  const handleExpressCheckoutClick = async (
    rail: PaymentRailUsed,
    fallbackPaymentLinkUrl: string | null,
    label: string
  ) => {
    setActiveExpressRail(rail);
    setProcessingRail(rail);
    setStripeSessionError(null);
    onSelectMethod?.(rail);

    const walletMethod: StripeWalletMethod =
      rail === 'apple_pay' ? 'apple_pay' : rail === 'google_pay' ? 'google_pay' : 'card';

    try {
      const sessionCreator = onCreateStripeSession ?? createStripeCheckoutSession;
      const sessionResult = await sessionCreator({
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        brandName,
        amountUsd: payableUsd,
        amountCents: Math.round(payableUsd * 100),
        currency: 'usd',
        walletMethod,
        splitMode: effectiveSplitMode,
        stripePaymentLinkUrl: fallbackPaymentLinkUrl ?? gateway.stripePaymentLinkUrl,
      });

      setLastStripeSession(sessionResult);
      const resolvedUrl = sessionResult.checkoutUrl ?? fallbackPaymentLinkUrl;

      const hookPayload = {
        checkoutUrl: resolvedUrl,
        amountUsd: payableUsd,
        invoiceNumber: invoice.invoiceNumber,
      };
      if (rail === 'apple_pay') onApplePay?.(hookPayload);
      if (rail === 'google_pay') onGooglePay?.(hookPayload);
      if (rail === 'stripe_card') onStripeCheckout?.(hookPayload);

      if (onProcessPayment) {
        await onProcessPayment({
          rail,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          currency: 'USD',
          amountVnd: payableVnd,
          amountUsd: payableUsd,
          splitMode: effectiveSplitMode,
          memo: transferMemo,
          checkoutUrl: resolvedUrl,
        });
      }

      if (!resolvedUrl) {
        onNotify?.(
          isEn
            ? `${label} checkout session prepared (${formatUsd(payableUsd)}). Configure STRIPE_SECRET_KEY on the server or attach a Stripe Payment Link to launch live checkout.`
            : `Đã khởi tạo phiên thanh toán ${label} (${formatUsd(payableUsd)}). Cấu hình STRIPE_SECRET_KEY trên máy chủ hoặc gắn Stripe Payment Link để mở cổng thanh toán trực tiếp.`
        );
        return;
      }
      onNotify?.(
        isEn
          ? `${label} Stripe Checkout session ready for ${invoice.invoiceNumber}. Click Continue to complete payment securely.`
          : `Phiên thanh toán Stripe (${label}) cho ${invoice.invoiceNumber} đã sẵn sàng. Nhấn Tiếp tục để thanh toán bảo mật.`
      );
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : isEn
            ? `Unable to initialize ${label} Stripe session.`
            : `Không thể khởi tạo phiên Stripe cho ${label}.`;
      setStripeSessionError(errMsg);
      onNotify?.(errMsg);
    } finally {
      setProcessingRail(null);
    }
  };

  const handleConfirmVietQrTransfer = async () => {
    setProcessingRail('vietqr');
    onSelectMethod?.('vietqr');
    try {
      await onConfirmManualTransfer?.({
        invoiceNumber: invoice.invoiceNumber,
        amountVnd: payableVnd,
        memo: transferMemo,
      });
      await onProcessPayment?.({
        rail: 'vietqr',
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        currency: 'VND',
        amountVnd: payableVnd,
        amountUsd: payableUsd,
        splitMode: canSplitDeposit ? splitMode : 'full',
        memo: transferMemo,
        checkoutUrl: vietQrUrl,
      });
      setTransferConfirmed(true);
      onNotify?.(
        isEn
          ? `Transfer confirmation recorded for ${invoice.invoiceNumber}. Studio will verify shortly.`
          : `Đã ghi nhận thông báo chuyển khoản cho hóa đơn ${invoice.invoiceNumber}. Studio sẽ xác nhận ngay.`
      );
    } finally {
      setProcessingRail(null);
    }
  };

  const handleRefreshQr = () => {
    setQrFailed(false);
    setTransferConfirmed(false);
    setQrRefreshKey((prev) => prev + 1);
    onSelectMethod?.('vietqr');
    onVietQrGenerated?.({
      qrUrl: vietQrUrl,
      amountVnd: payableVnd,
      memo: transferMemo,
    });
    onNotify?.(isEn ? 'VietQR code refreshed.' : 'Đã tạo lại mã VietQR mới nhất.');
  };

  return (
    <section
      aria-label={isEn ? 'Payment Method Selector' : 'Chọn phương thức thanh toán'}
      className="no-print overflow-hidden rounded-2xl border border-slate-200 bg-white text-[#0B192C]"
    >
      {/* Top Bar: Title, Payable Summary & Region Segmented Switcher */}
      <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-mono font-semibold text-[#0B192C]">{invoice.invoiceNumber}</span>
            <span aria-hidden="true">·</span>
            <span>
              {isPaid
                ? isEn
                  ? 'Paid in Full'
                  : 'Đã thanh toán đủ'
                : isEn
                  ? 'Select Checkout Rail'
                  : 'Chọn kênh thanh toán trực tuyến'}
            </span>
          </div>
          <h2 className="mt-1 font-display text-lg font-extrabold tracking-tight text-[#0B192C]">
            {isEn ? 'Pay Invoice Securely' : 'Thanh toán Hóa đơn Nhanh & An toàn'}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <p className="font-mono text-xs text-slate-600 tabular-nums">
              <strong className="text-sm font-extrabold text-[#0B192C]">
                {region === 'global' ? formatUsd(payableUsd) : formatVnd(payableVnd)}
              </strong>{' '}
              <span className="text-slate-400">
                ({region === 'global' ? formatVnd(payableVnd) : formatUsd(payableUsd)})
              </span>
            </p>
            {canSplitDeposit && (
              <div
                className="inline-flex items-center rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5 text-[11px]"
                role="group"
                aria-label={isEn ? 'Payment Milestone Split' : 'Chọn mức thanh toán'}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSplitMode('full');
                    setQrFailed(false);
                  }}
                  className={`rounded-md px-2 py-0.5 font-semibold whitespace-nowrap transition-colors ${
                    splitMode === 'full'
                      ? 'bg-[#0B192C] text-white'
                      : 'text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  {isEn ? '100% Full' : 'Đủ 100%'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSplitMode('deposit_50');
                    setQrFailed(false);
                  }}
                  className={`rounded-md px-2 py-0.5 font-semibold whitespace-nowrap transition-colors ${
                    splitMode === 'deposit_50'
                      ? 'bg-[#C8102E] text-white'
                      : 'text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  {isEn ? '50% Deposit' : 'Cọc 50%'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Region Segmented Control (Interactive Filter Buttons — 2-col full-width on mobile, inline on sm+) */}
        <div
          role="tablist"
          aria-label={isEn ? 'Payment Region' : 'Khu vực thanh toán'}
          className="grid w-full grid-cols-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 text-xs sm:inline-flex sm:w-auto lg:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={region === 'vn'}
            onClick={() => {
              setRegion('vn');
              onSelectMethod?.('vietqr');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold whitespace-nowrap transition-colors sm:px-3.5 ${
              region === 'vn'
                ? 'bg-[#0B192C] text-white'
                : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {isEn ? 'Vietnam · VietQR' : 'Việt Nam · VietQR'}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={region === 'global'}
            onClick={() => {
              setRegion('global');
              onSelectMethod?.('stripe_card');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 font-semibold whitespace-nowrap transition-colors sm:px-3.5 ${
              region === 'global'
                ? 'bg-[#0B192C] text-white'
                : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {isEn ? 'International · USD' : 'Quốc tế · USD'}
            </span>
          </button>
        </div>
      </div>

      {/* Body: Local VietQR Generation OR International Apple Pay / Google Pay / Stripe */}
      <div className="p-5 sm:p-6">
        {isPaid && (
          <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <p>
              {isEn
                ? `This invoice (${invoice.invoiceNumber}) has been settled in full. Payment rails below remain visible for reference only.`
                : `Hóa đơn ${invoice.invoiceNumber} đã được tất toán đầy đủ. Thông tin thanh toán bên dưới chỉ mang tính tham khảo.`}
            </p>
          </div>
        )}

        {region === 'vn' ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            {/* Left: Dynamic VietQR Generator Stage */}
            <div className="lg:col-span-5 flex flex-col items-center rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 text-center">
              <div className="flex w-full items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <span className="text-xs font-bold text-[#0B192C]">VietQR Napas 247</span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px]">
                  {(
                    [
                      { id: 'compact2', label: isEn ? 'Full' : 'Đầy đủ' },
                      { id: 'compact', label: isEn ? 'Compact' : 'Gọn' },
                      { id: 'qr_only', label: 'QR' },
                    ] as const
                  ).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setQrTemplate(tpl.id);
                        setQrFailed(false);
                        onSelectMethod?.('vietqr');
                      }}
                      className={`rounded-md px-2 py-1 font-semibold whitespace-nowrap transition-colors ${
                        qrTemplate === tpl.id
                          ? 'bg-[#0B192C] text-white'
                          : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex min-h-[236px] w-full items-center justify-center">
                {vietQrUrl && !qrFailed ? (
                  <img
                    key={vietQrUrl}
                    src={vietQrUrl}
                    alt={`VietQR ${invoice.invoiceNumber} - ${gateway.vietQrBankName}`}
                    referrerPolicy="no-referrer"
                    onError={() => setQrFailed(true)}
                    className="max-h-60 w-auto rounded-lg border border-slate-200 bg-white p-2 object-contain"
                  />
                ) : (
                  <div className="flex h-52 w-52 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-500">
                    <QrCode className="h-10 w-10 text-slate-400 mb-2" aria-hidden="true" />
                    <p className="font-semibold text-[#0B192C]">
                      {gateway.vietQrEnabled
                        ? 'VietQR Napas 247'
                        : isEn
                          ? 'VietQR Paused'
                          : 'VietQR tạm ẩn'}
                    </p>
                    <p className="mt-1 font-mono text-[11px]">
                      {gateway.vietQrBankName} · {gateway.vietQrAccountNumber}
                    </p>
                  </div>
                )}
              </div>

              <p className="mt-3 text-xs text-slate-600 leading-relaxed">
                {isEn
                  ? 'Scan with any Vietnamese banking app. Amount & invoice reference are pre-filled automatically.'
                  : 'Mở ứng dụng Ngân hàng bất kỳ và quét mã — số tiền và nội dung hóa đơn đã được điền sẵn chính xác.'}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleRefreshQr}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Regenerate QR' : 'Tạo lại mã QR'}</span>
                </button>
                {vietQrUrl && !qrFailed && (
                  <a
                    href={vietQrUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={`VietQR-${invoice.invoiceNumber}.png`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Open / Save QR' : 'Mở / Lưu ảnh QR'}</span>
                  </a>
                )}
              </div>
            </div>

            {/* Right: Copyable Bank Details & MoMo / ZaloPay */}
            <div className="lg:col-span-7 space-y-4 text-xs">
              <div className="rounded-xl border border-slate-200 p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-display text-sm font-bold text-[#0B192C]">
                    <Landmark className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                    <span>
                      {isEn ? 'Direct Bank Transfer (Napas 24/7)' : 'Chuyển khoản Ngân hàng 24/7'}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-emerald-700 font-semibold">
                    {isEn ? '0% Fee · Instant' : '0% phí · Tức thì'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-slate-100 pt-3">
                  <div>
                    <p className="text-slate-500">{isEn ? 'Bank Name' : 'Ngân hàng'}</p>
                    <p className="mt-0.5 font-semibold text-[#0B192C]">
                      {gateway.vietQrBankName} (BIN {gateway.vietQrBankBin})
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">{isEn ? 'Account Holder' : 'Chủ tài khoản'}</p>
                    <p className="mt-0.5 font-semibold text-[#0B192C]">
                      {gateway.vietQrAccountName}
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="text-slate-500">{isEn ? 'Account Number' : 'Số tài khoản'}</p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-[#0B192C] tabular-nums">
                        {gateway.vietQrAccountNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          'vn_acc',
                          gateway.vietQrAccountNumber,
                          isEn ? 'Account number copied!' : 'Đã chép số tài khoản!'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'vn_acc' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isEn ? 'Copy' : 'Chép'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="text-slate-500">{isEn ? 'Exact Amount' : 'Số tiền chính xác'}</p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-[#0B192C] tabular-nums">
                        {formatVnd(payableVnd)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          'vn_amt',
                          String(Math.round(payableVnd)),
                          isEn ? 'Amount copied!' : 'Đã chép số tiền!'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'vn_amt' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isEn ? 'Copy' : 'Chép'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2.5">
                    <div className="min-w-0">
                      <p className="text-slate-500">
                        {isEn ? 'Transfer Reference (Required)' : 'Nội dung chuyển khoản (Bắt buộc)'}
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-bold text-[#C8102E] break-all">
                        {transferMemo}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          'vn_memo',
                          transferMemo,
                          isEn ? 'Transfer reference copied!' : 'Đã chép nội dung chuyển khoản!'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'vn_memo' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isEn ? 'Copy' : 'Chép'}</span>
                    </button>
                  </div>
                </div>

                {!isPaid && (
                  <div className="border-t border-slate-100 pt-3.5 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[11px] text-slate-500">
                      {transferConfirmed
                        ? isEn
                          ? 'Confirmation sent — awaiting bank settlement verification.'
                          : 'Đã gửi xác nhận — Studio đang đối soát giao dịch.'
                        : isEn
                          ? 'Completed the VietQR transfer? Notify Studio for instant verification.'
                          : 'Đã quét mã VietQR thành công? Bấm xác nhận để Studio đối soát ngay.'}
                    </p>
                    <button
                      type="button"
                      disabled={processingRail === 'vietqr'}
                      onClick={() => void handleConfirmVietQrTransfer()}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                        transferConfirmed
                          ? 'bg-emerald-700 hover:bg-emerald-800'
                          : 'bg-[#C8102E] hover:bg-[#A50D26]'
                      }`}
                    >
                      {processingRail === 'vietqr' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {transferConfirmed
                          ? isEn
                            ? 'Transfer Reported'
                            : 'Đã báo chuyển khoản'
                          : isEn
                            ? 'I Have Transferred'
                            : 'Tôi đã chuyển khoản'}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Optional MoMo / ZaloPay Local Wallet */}
              {gateway.momoEnabled && gateway.momoPhoneOrLink && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center gap-2.5">
                    <Smartphone className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-[#0B192C]">
                        {isEn ? 'MoMo / ZaloPay E-Wallet' : 'Ví điện tử MoMo / ZaloPay'}
                      </p>
                      <p className="font-mono text-slate-600">{gateway.momoPhoneOrLink}</p>
                    </div>
                  </div>
                  {momoSafeUrl ? (
                    <a
                      href={momoSafeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onSelectMethod?.('momo')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3.5 py-2 font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white whitespace-nowrap shrink-0"
                    >
                      <span>{isEn ? 'Open MoMo' : 'Mở ví MoMo'}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectMethod?.('momo');
                        void handleCopy(
                          'vn_momo',
                          gateway.momoPhoneOrLink,
                          isEn ? 'MoMo number copied!' : 'Đã chép số ví MoMo!'
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'vn_momo' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isEn ? 'Copy Number' : 'Chép số ví'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* International Clients: Dedicated Apple Pay, Google Pay & Stripe Integrated Buttons + PayPal/Wise */
          <div className="space-y-6">
            {/* Primary Express & Card Checkout Panel */}
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0B192C]">
                    {isEn
                      ? 'Express Wallet & Card Checkout (USD)'
                      : 'Thanh toán Quốc tế 1 Chạm & Thẻ (USD)'}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {isEn
                      ? 'Processed on Stripe PCI-DSS Level 1 Checkout. Invoice reference is attached automatically.'
                      : 'Xử lý mã hóa trực tiếp trên cổng Stripe chuẩn PCI-DSS Level 1. Tự động gắn mã hóa đơn khi thanh toán.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      'intl_ref',
                      invoice.invoiceNumber,
                      isEn ? 'Invoice reference copied!' : 'Đã chép mã hóa đơn!'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                >
                  {copiedKey === 'intl_ref' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span className="font-mono">{invoice.invoiceNumber}</span>
                </button>
              </div>

              {/* 3 Dedicated Integrated Payment Buttons: Apple Pay, Google Pay, Stripe */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {/* 1. Apple Pay Integrated Button */}
                {gateway.stripeEnabled && gateway.stripeApplePayEnabled && (
                  <button
                    type="button"
                    disabled={processingRail !== null}
                    onClick={() => void handleExpressCheckoutClick('apple_pay', applePayUrl, 'Apple Pay')}
                    aria-label={
                      isEn
                        ? `Pay ${formatUsd(payableUsd)} with Apple Pay`
                        : `Thanh toán ${formatUsd(payableUsd)} bằng Apple Pay`
                    }
                    className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-black px-4 text-sm font-semibold text-white transition-transform hover:bg-neutral-900 active:scale-[0.99] disabled:opacity-70 whitespace-nowrap ${
                      activeExpressRail === 'apple_pay' ? 'ring-2 ring-[#0B192C] ring-offset-2' : ''
                    }`}
                  >
                    {processingRail === 'apple_pay' ? (
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        className="h-4 w-4 fill-current shrink-0 -mt-0.5"
                        aria-hidden="true"
                      >
                        <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                      </svg>
                    )}
                    <span className="tracking-tight">Apple Pay</span>
                    <span className="font-mono text-xs text-neutral-300 tabular-nums">
                      {formatUsd(payableUsd)}
                    </span>
                  </button>
                )}

                {/* 2. Google Pay Integrated Button */}
                {gateway.stripeEnabled && gateway.stripeGooglePayEnabled && (
                  <button
                    type="button"
                    disabled={processingRail !== null}
                    onClick={() => void handleExpressCheckoutClick('google_pay', googlePayUrl, 'Google Pay')}
                    aria-label={
                      isEn
                        ? `Pay ${formatUsd(payableUsd)} with Google Pay`
                        : `Thanh toán ${formatUsd(payableUsd)} bằng Google Pay`
                    }
                    className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#0B192C] transition-colors hover:border-[#0B192C] hover:bg-slate-50 active:scale-[0.99] disabled:opacity-70 whitespace-nowrap ${
                      activeExpressRail === 'google_pay' ? 'ring-2 ring-[#0B192C] ring-offset-2' : ''
                    }`}
                  >
                    {processingRail === 'google_pay' ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#0B192C] shrink-0" aria-hidden="true" />
                    ) : (
                      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.99-3.1z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1c.95-2.84 3.6-4.95 6.72-4.95z"
                        />
                      </svg>
                    )}
                    <span>Google Pay</span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {formatUsd(payableUsd)}
                    </span>
                  </button>
                )}

                {/* 3. Stripe Integrated Card Checkout Button */}
                {gateway.stripeEnabled && (
                  <button
                    type="button"
                    disabled={processingRail !== null}
                    onClick={() => void handleExpressCheckoutClick('stripe_card', stripeCardUrl, 'Stripe')}
                    aria-label={
                      isEn
                        ? `Pay ${formatUsd(payableUsd)} with Stripe Card Checkout`
                        : `Thanh toán ${formatUsd(payableUsd)} qua thẻ Stripe`
                    }
                    className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#A50D26] active:scale-[0.99] disabled:opacity-70 whitespace-nowrap ${
                      activeExpressRail === 'stripe_card' ? 'ring-2 ring-[#C8102E] ring-offset-2' : ''
                    }`}
                  >
                    {processingRail === 'stripe_card' ? (
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                    ) : (
                      <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{isEn ? 'Credit Card · Stripe' : 'Thẻ tín dụng · Stripe'}</span>
                  </button>
                )}
              </div>

              {stripeSessionError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#C8102E]/30 bg-rose-50 px-3.5 py-2.5 text-xs text-[#8B0A1F]"
                >
                  {stripeSessionError}
                </div>
              )}

              {lastStripeSession && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="h-4 w-4 text-[#0B192C] shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0B192C]">
                        {lastStripeSession.checkoutUrl
                          ? isEn
                            ? `Stripe Checkout Session Ready (${formatUsd(lastStripeSession.amountCents / 100)})`
                            : `Phiên Thanh toán Stripe Đã sẵn sàng (${formatUsd(lastStripeSession.amountCents / 100)})`
                          : isEn
                            ? `Checkout session prepared for ${lastStripeSession.invoiceNumber} (${formatUsd(lastStripeSession.amountCents / 100)}).`
                            : `Đã sẵn sàng phiên thanh toán cho ${lastStripeSession.invoiceNumber} (${formatUsd(lastStripeSession.amountCents / 100)}).`}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums truncate">
                        {lastStripeSession.sessionId}
                      </p>
                    </div>
                  </div>
                  {lastStripeSession.checkoutUrl && (
                    <a
                      href={lastStripeSession.checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132845] whitespace-nowrap shrink-0"
                    >
                      <span>{isEn ? 'Continue to Stripe Checkout' : 'Mở Cổng Thanh toán Stripe'}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}

              {!gateway.stripeEnabled && (
                <p className="text-xs text-slate-500">
                  {isEn
                    ? 'Stripe Express checkout is currently disabled in Studio settings. Please use PayPal or Wire Transfer below.'
                    : 'Cổng thanh toán Stripe hiện đang tắt trong cấu hình Studio. Vui lòng dùng PayPal hoặc Wise/SWIFT bên dưới.'}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Apple Pay (Safari/iOS) · Google Pay (Chrome/Android) · Visa / Mastercard / Amex'
                      : 'Apple Pay (iPhone/Mac) · Google Pay (Chrome/Android) · Visa / Mastercard / Amex'}
                  </span>
                </span>
                <span className="font-mono tabular-nums">
                  1 USD = {gateway.vndPerUsd.toLocaleString('vi-VN')}đ
                </span>
              </div>
            </div>

            {/* Alternative International Rails: PayPal & Wise / SWIFT Wire */}
            {(gateway.paypalEnabled || gateway.wiseEnabled) && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                {gateway.paypalEnabled && (
                  <div className="flex flex-col justify-between rounded-xl border border-slate-200 p-4">
                    <div>
                      <p className="font-display text-sm font-bold text-[#0B192C]">
                        PayPal International
                      </p>
                      <p className="mt-1 text-slate-600 leading-relaxed">
                        {isEn
                          ? 'Pay directly in USD via PayPal.Me or send to our business PayPal email with your invoice number.'
                          : 'Thanh toán trực tiếp bằng USD qua PayPal.Me hoặc email PayPal doanh nghiệp kèm mã hóa đơn.'}
                      </p>
                      {gateway.paypalEmail && (
                        <p className="mt-2 font-mono text-[11px] text-slate-700 break-all">
                          {gateway.paypalEmail}
                        </p>
                      )}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                      {paypalAmountUrl && (
                        <a
                          href={paypalAmountUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onSelectMethod?.('paypal')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 font-semibold text-white hover:bg-[#132845] whitespace-nowrap"
                        >
                          <span>
                            {isEn
                              ? `Pay ${formatUsd(payableUsd)} via PayPal`
                              : `Thanh toán ${formatUsd(payableUsd)} qua PayPal`}
                          </span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                      {gateway.paypalEmail && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectMethod?.('paypal');
                            void handleCopy(
                              'intl_paypal',
                              gateway.paypalEmail,
                              isEn ? 'PayPal email copied!' : 'Đã chép email PayPal!'
                            );
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                        >
                          {copiedKey === 'intl_paypal' ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{isEn ? 'Copy Email' : 'Chép Email'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {gateway.wiseEnabled && (
                  <div className="flex flex-col justify-between rounded-xl border border-slate-200 p-4">
                    <div className="space-y-1">
                      <p className="font-display text-sm font-bold text-[#0B192C]">
                        Wise / ACH / SWIFT Wire
                      </p>
                      <p className="text-slate-600">
                        {gateway.wiseAccountHolder} · {gateway.wiseBankName}
                      </p>
                      <div className="pt-1 font-mono text-[11px] text-slate-700 space-y-0.5 tabular-nums">
                        <p>Routing / IBAN: {gateway.wiseRoutingOrIban}</p>
                        <p>Account: {gateway.wiseAccountNumber}</p>
                        <p>SWIFT / BIC: {gateway.wiseSwiftBic}</p>
                        <p className="text-[#C8102E] font-semibold">Ref: {invoice.invoiceNumber}</p>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                      {wisePayUrl && (
                        <a
                          href={wisePayUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onSelectMethod?.('wise_swift')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3.5 py-2 font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white whitespace-nowrap"
                        >
                          <span>{isEn ? 'Open Wise Pay' : 'Mở Wise Pay'}</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onSelectMethod?.('wise_swift');
                          void handleCopy(
                            'intl_wise',
                            `${gateway.wiseAccountHolder} | ${gateway.wiseBankName} | Routing/IBAN: ${gateway.wiseRoutingOrIban} | Acc: ${gateway.wiseAccountNumber} | SWIFT: ${gateway.wiseSwiftBic} | Ref: ${invoice.invoiceNumber}`,
                            isEn ? 'Wire details copied!' : 'Đã chép thông tin chuyển khoản SWIFT!'
                          );
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                      >
                        {copiedKey === 'intl_wise' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isEn ? 'Copy Wire Details' : 'Chép thông tin SWIFT'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
