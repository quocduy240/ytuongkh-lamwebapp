import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileArchive,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { Language } from '../types/ideaForm';
import {
  buildStarterKitZipFilename,
  type StarterKitPaymentProvider,
  type StarterKitPublicConfig,
  type StarterKitSnapshot,
} from '../types/starterKit';

export interface StarterKitModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  publicConfig: StarterKitPublicConfig;
  snapshot: StarterKitSnapshot;
}

interface CheckoutResponseData {
  ok?: boolean;
  configured?: boolean;
  mode?: string;
  provider?: StarterKitPaymentProvider;
  orderId?: string;
  orderCode?: string;
  downloadToken?: string;
  checkoutUrl?: string | null;
  verifyUrl?: string;
  amountVnd?: number;
  transferContent?: string;
  vietQrUrl?: string;
  bankInfo?: { bankCode: string; accountNumber: string; accountName: string };
  message?: string;
  error?: string;
}

const VND_FMT = new Intl.NumberFormat('vi-VN');

export default function StarterKitModal({
  isOpen,
  onClose,
  lang,
  publicConfig,
  snapshot,
}: StarterKitModalProps) {
  const isEn = lang === 'en';
  const enabledProviders = (
    ['stripe', 'vietqr', 'lemonsqueezy', 'paypal'] as StarterKitPaymentProvider[]
  ).filter((p) => publicConfig.gateways[p]);

  const [provider, setProvider] = useState<StarterKitPaymentProvider>(
    enabledProviders[0] || 'vietqr'
  );
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState(snapshot.phone || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [checkoutResult, setCheckoutResult] = useState<CheckoutResponseData | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setCheckoutResult(null);
      setCustomerPhone(snapshot.phone || '');
      if (enabledProviders.length > 0 && !enabledProviders.includes(provider)) {
        setProvider(enabledProviders[0]);
      }
    }
  }, [isOpen, snapshot.phone]);

  if (!isOpen) return null;

  const priceUsd = (publicConfig.priceUsdCents / 100).toFixed(2);
  const priceVndFormatted = `${VND_FMT.format(publicConfig.priceVnd)} đ`;
  const zipFilename = buildStarterKitZipFilename(publicConfig, {
    brandName: snapshot.brandName,
    industrySlug: snapshot.industrySlug,
    orderCode: 'KIT-NEW',
    themeId: snapshot.themeId,
  });

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const resp = await fetch('/api/starter-kit/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentProvider: provider,
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          snapshot: {
            ...snapshot,
            phone: customerPhone.trim() || snapshot.phone,
            lang,
          },
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as CheckoutResponseData;
      if (!resp.ok || !data.ok) {
        setErrorMsg(
          data.error ||
            (isEn
              ? 'Unable to start checkout. Please try again.'
              : 'Không thể khởi tạo thanh toán. Vui lòng thử lại.')
        );
        return;
      }

      if (data.checkoutUrl && /^https?:\/\//i.test(data.checkoutUrl)) {
        window.location.assign(data.checkoutUrl);
        return;
      }

      setCheckoutResult(data);
    } catch {
      setErrorMsg(
        isEn
          ? 'Network error while connecting to checkout server.'
          : 'Lỗi kết nối máy chủ thanh toán. Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const providerMeta: Record<
    StarterKitPaymentProvider,
    { label: string; sub: string; priceTag: string }
  > = {
    stripe: {
      label: isEn ? 'Card / Apple Pay / Google Pay' : 'Thẻ Visa/Master · Apple/Google Pay',
      sub: 'Stripe Instant Checkout',
      priceTag: `$${priceUsd}`,
    },
    vietqr: {
      label: isEn ? 'VietQR Bank Transfer (24/7)' : 'Chuyển khoản VietQR 24/7 (VNĐ)',
      sub: isEn ? 'Auto-reconcile in seconds' : 'Quét mã ngân hàng VN, tự mở khóa',
      priceTag: priceVndFormatted,
    },
    lemonsqueezy: {
      label: 'Lemon Squeezy (Global Tax / VAT)',
      sub: isEn ? 'Global cards & PayPal invoice' : 'Hóa đơn quốc tế, thẻ & PayPal',
      priceTag: `$${priceUsd}`,
    },
    paypal: {
      label: 'PayPal Express',
      sub: isEn ? 'Pay with PayPal balance or card' : 'Thanh toán nhanh bằng tài khoản PayPal',
      priceTag: `$${priceUsd}`,
    },
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Instant Starter Kit Checkout' : 'Mua Bộ Mã Nguồn Starter Kit'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative my-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white text-[#0B192C] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-[#0B192C] px-5 py-4 text-white">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              {isEn ? 'Instant Source Download (.zip)' : 'Tải Ngay Mã Nguồn Cá Nhân Hóa (.zip)'}
            </p>
            <h2 className="mt-0.5 truncate font-display text-lg font-extrabold">
              {isEn
                ? `Starter Kit — ${snapshot.brandName}`
                : `Bộ Starter Kit — ${snapshot.brandName}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Đóng'}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[82vh] overflow-y-auto p-5 space-y-4">
          {/* Package Summary Card */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-[#0B192C]">
                <FileArchive className="h-4 w-4 text-[#C8102E] shrink-0" aria-hidden="true" />
                <span className="font-mono text-[11px] break-all">{zipFilename}</span>
              </div>
              <span className="font-display text-base font-extrabold text-[#C8102E] tabular-nums">
                ${priceUsd} <span className="text-[11px] font-medium text-slate-500">/ {priceVndFormatted}</span>
              </span>
            </div>

            <ul className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-[11px] text-slate-700">
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>
                  {isEn
                    ? `React + Cloudflare Worker (${publicConfig.cfBindingsPreset})`
                    : `Source React + Cloudflare (${publicConfig.cfBindingsPreset})`}
                </span>
              </li>
              {publicConfig.includeGmailGuide && (
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>
                    {isEn
                      ? '1-Gmail Playbook: AI Studio -> GitHub -> CF'
                      : 'Cẩm nang 1 Gmail: AI Studio -> GitHub -> CF'}
                  </span>
                </li>
              )}
              {publicConfig.includeAiStudioPrompt && (
                <li className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>
                    {isEn ? 'AI Studio Clean Architecture Prompt' : 'Prompt AI Studio chuẩn kiến trúc'}
                  </span>
                </li>
              )}
              {publicConfig.creditBackEnabled && (
                <li className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                  <span className="font-semibold text-[#0B192C]">
                    {isEn
                      ? `100% Credit-Back ($${priceUsd}) on Full Upgrade`
                      : `Hoàn 100% phí ($${priceUsd}) khi nâng cấp trọn gói`}
                  </span>
                </li>
              )}
            </ul>
          </div>

          {/* Step 2: VietQR or Stub Result View */}
          {checkoutResult ? (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
              {checkoutResult.provider === 'vietqr' && checkoutResult.vietQrUrl ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#0B192C]">
                      <QrCode className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                      <span>
                        {isEn ? 'Scan VietQR to Unlock .ZIP' : 'Quét mã VietQR để mở khóa file .ZIP'}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#C8102E]">
                      {checkoutResult.orderCode}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                    <img
                      src={checkoutResult.vietQrUrl}
                      alt="VietQR Payment"
                      className="h-44 w-44 rounded-xl border border-slate-200 bg-white p-1.5 object-contain shrink-0"
                    />
                    <div className="w-full space-y-2 text-xs text-slate-700">
                      <div className="rounded-lg bg-slate-50 p-2.5">
                        <p className="text-[11px] text-slate-500">
                          {isEn ? 'Amount' : 'Số tiền chuyển khoản'}
                        </p>
                        <p className="font-display text-base font-extrabold text-[#0B192C] tabular-nums">
                          {VND_FMT.format(checkoutResult.amountVnd || publicConfig.priceVnd)} đ
                        </p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-500">
                            {isEn ? 'Exact Transfer Content' : 'Nội dung chuyển khoản chính xác'}
                          </p>
                          <p className="font-mono text-sm font-bold text-[#C8102E]">
                            {checkoutResult.transferContent}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy('content', checkoutResult.transferContent || '')
                          }
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#0B192C]"
                        >
                          {copiedKey === 'content' ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{copiedKey === 'content' ? 'OK' : 'Copy'}</span>
                        </button>
                      </div>
                      {checkoutResult.bankInfo && (
                        <p className="text-[11px] text-slate-500">
                          {checkoutResult.bankInfo.bankCode} · {checkoutResult.bankInfo.accountNumber}{' '}
                          ({checkoutResult.bankInfo.accountName})
                        </p>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-2 text-xs text-slate-700">
                  <p className="font-semibold text-[#0B192C]">
                    {isEn ? 'Order created:' : 'Đã tạo mã đơn hàng:'}{' '}
                    <span className="font-mono text-[#C8102E]">{checkoutResult.orderCode}</span>
                  </p>
                  <p className="leading-relaxed text-slate-600">{checkoutResult.message}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setCheckoutResult(null)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
                >
                  {isEn ? 'Change method' : 'Đổi cổng thanh toán'}
                </button>
                {checkoutResult.verifyUrl && (
                  <a
                    href={checkoutResult.verifyUrl}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-bold text-white hover:bg-[#162C4A]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'Check Payment & Download .ZIP'
                        : 'Tôi đã thanh toán -> Kiểm tra & Tải .ZIP'}
                    </span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          ) : (
            /* Step 1: Checkout Form */
            <form onSubmit={handleCheckout} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isEn ? 'Email (for receipt & link)' : 'Email nhận link tải (Khuyên điền)'}
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="ban@gmail.com"
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isEn ? 'Zalo / Phone (optional)' : 'SĐT / Zalo hỗ trợ (tùy chọn)'}
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="090x xxx xxx"
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-slate-700">
                  {isEn ? 'Select payment gateway' : 'Chọn phương thức thanh toán'}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {enabledProviders.map((id) => {
                    const meta = providerMeta[id];
                    const active = provider === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setProvider(id)}
                        className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-all ${
                          active
                            ? 'border-[#C8102E] bg-red-50/40 ring-1 ring-[#C8102E]'
                            : 'border-slate-200 bg-white hover:border-slate-400'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0B192C]">{meta.label}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">{meta.sub}</p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-extrabold text-[#C8102E] tabular-nums">
                          {meta.priceTag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-col gap-2.5 border-t border-slate-200 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>
                    {isEn
                      ? `Up to ${publicConfig.maxDownloads} downloads · Valid ${publicConfig.linkExpiryDays} days`
                      : `Tải tối đa ${publicConfig.maxDownloads} lần · Hiệu lực ${publicConfig.linkExpiryDays} ngày`}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || enabledProviders.length === 0}
                  data-testid="starter-kit-checkout-submit-btn"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#C8102E] px-5 py-2.5 text-xs font-bold text-white shadow hover:bg-[#a60d26] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {submitting
                      ? isEn
                        ? 'Preparing checkout...'
                        : 'Đang tạo đơn...'
                      : provider === 'vietqr'
                        ? isEn
                          ? `Pay ${priceVndFormatted} via VietQR`
                          : `Lấy mã VietQR (${priceVndFormatted})`
                        : isEn
                          ? `Checkout $${priceUsd} & Download`
                          : `Thanh toán $${priceUsd} & Tải ngay`}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
