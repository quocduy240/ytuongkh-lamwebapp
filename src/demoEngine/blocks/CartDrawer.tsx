import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type { ProductGridVietQrDemo } from '../../types/demoEngine';
import type { Language } from '../../types/ideaForm';
import {
  DEMO_COMPLETION_NOTICE,
  calculateCartTotals,
  formatVnd,
  generateDemoBookingCode,
} from '../interactiveUtils';

export interface DemoCartItem {
  id: string;
  name: string;
  unitPriceVnd: number;
  quantity: number;
  unitLabel?: string;
  note?: string;
}

export interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: DemoCartItem[];
  onChangeQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
  mode: 'zalo' | 'vietqr';
  brandName: string;
  slug: string;
  lang: Language;
  zaloDisplay?: string;
  shippingFreeOverVnd?: number;
  vietqrDemo?: ProductGridVietQrDemo;
  onCheckoutEvent?: (action: string) => void;
}

function DemoQrPlaceholderSvg({ memoCode }: { memoCode: string }) {
  return (
    <svg
      data-testid="demo-vietqr-svg"
      viewBox="0 0 220 220"
      role="img"
      aria-label={`Mã QR minh họa DEMO ${memoCode}`}
      className="mx-auto h-48 w-48 rounded-lg border border-slate-200 bg-white p-2 text-slate-900"
    >
      <rect width="220" height="220" fill="#FFFFFF" />
      {/* Three stylized QR finder corners */}
      <rect x="14" y="14" width="52" height="52" rx="4" fill="#0F172A" />
      <rect x="22" y="22" width="36" height="36" rx="2" fill="#FFFFFF" />
      <rect x="30" y="30" width="20" height="20" rx="2" fill="#0F172A" />

      <rect x="154" y="14" width="52" height="52" rx="4" fill="#0F172A" />
      <rect x="162" y="22" width="36" height="36" rx="2" fill="#FFFFFF" />
      <rect x="170" y="30" width="20" height="20" rx="2" fill="#0F172A" />

      <rect x="14" y="154" width="52" height="52" rx="4" fill="#0F172A" />
      <rect x="22" y="162" width="36" height="36" rx="2" fill="#FFFFFF" />
      <rect x="30" y="170" width="20" height="20" rx="2" fill="#0F172A" />

      {/* Decorative non-scannable demo matrix blocks */}
      <rect x="78" y="18" width="12" height="12" fill="#0F172A" />
      <rect x="102" y="18" width="12" height="12" fill="#0F172A" />
      <rect x="126" y="18" width="12" height="12" fill="#0F172A" />
      <rect x="90" y="34" width="12" height="12" fill="#0F172A" />
      <rect x="114" y="34" width="12" height="12" fill="#0F172A" />
      <rect x="78" y="50" width="24" height="12" fill="#0F172A" />
      <rect x="126" y="50" width="12" height="12" fill="#0F172A" />

      <rect x="18" y="82" width="12" height="24" fill="#0F172A" />
      <rect x="42" y="82" width="12" height="12" fill="#0F172A" />
      <rect x="18" y="122" width="24" height="12" fill="#0F172A" />
      <rect x="182" y="82" width="20" height="12" fill="#0F172A" />
      <rect x="170" y="106" width="12" height="24" fill="#0F172A" />
      <rect x="190" y="122" width="12" height="12" fill="#0F172A" />

      <rect x="82" y="162" width="12" height="12" fill="#0F172A" />
      <rect x="106" y="158" width="24" height="12" fill="#0F172A" />
      <rect x="142" y="162" width="12" height="24" fill="#0F172A" />
      <rect x="166" y="162" width="24" height="12" fill="#0F172A" />
      <rect x="82" y="186" width="36" height="12" fill="#0F172A" />
      <rect x="130" y="190" width="12" height="12" fill="#0F172A" />
      <rect x="158" y="186" width="36" height="12" fill="#0F172A" />

      {/* Center explicit DEMO stamp (guarantees non-real QR) */}
      <rect x="52" y="82" width="116" height="56" rx="8" fill="#C8102E" />
      <text
        x="110"
        y="108"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="20"
        fontWeight="800"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        DEMO QR
      </text>
      <text
        x="110"
        y="126"
        textAnchor="middle"
        fill="#FFE4E6"
        fontSize="10"
        fontWeight="600"
        fontFamily="ui-monospace, monospace"
      >
        KHÔNG CHUYỂN TIỀN THẬT
      </text>
    </svg>
  );
}

export function CartDrawer({
  open,
  onClose,
  items,
  onChangeQty,
  onRemoveItem,
  onClearCart,
  mode,
  brandName,
  slug,
  lang,
  zaloDisplay,
  shippingFreeOverVnd,
  vietqrDemo,
  onCheckoutEvent,
}: CartDrawerProps) {
  const isEn = lang === 'en';
  const [step, setStep] = useState<'cart' | 'checkout' | 'done'>('cart');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const totals = calculateCartTotals(
    items.map((item) => ({
      id: item.id,
      unitPriceVnd: item.unitPriceVnd,
      quantity: item.quantity,
    })),
    { freeShippingOverVnd: shippingFreeOverVnd ?? 300_000 }
  );

  const orderCode = generateDemoBookingCode(
    vietqrDemo?.memoPrefix || slug.slice(0, 4) || 'DEMO',
    `${slug}|${totals.totalVnd}|${totals.itemCount}`
  );

  const summaryText = [
    `${isEn ? 'Demo Order' : 'Đơn hàng minh họa'} — ${brandName} (${orderCode})`,
    ...items.map(
      (item) =>
        `• ${item.name} x${item.quantity} = ${formatVnd(item.unitPriceVnd * item.quantity)}${
          item.note ? ` (${item.note})` : ''
        }`
    ),
    `${isEn ? 'Shipping' : 'Phí giao hàng'}: ${
      totals.shippingFeeVnd === 0
        ? isEn
          ? 'Free'
          : 'Miễn phí'
        : formatVnd(totals.shippingFeeVnd)
    }`,
    `${isEn ? 'Total' : 'Tổng thanh toán'}: ${formatVnd(totals.totalVnd)}`,
  ].join('\n');

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      onCheckoutEvent?.('copy_order');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenCheckout = () => {
    setStep('checkout');
    onCheckoutEvent?.(mode === 'vietqr' ? 'vietqr_open' : 'zalo_open');
  };

  const handleCompleteDemo = () => {
    setStep('done');
    onCheckoutEvent?.(mode === 'vietqr' ? 'vietqr_confirm' : 'zalo_confirm');
  };

  const handleClose = () => {
    setStep('cart');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Demo shopping cart' : 'Giỏ hàng minh họa'}
      data-testid="demo-cart-drawer"
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={handleClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-[var(--demo-border)] bg-[var(--demo-bg)] text-[var(--demo-text)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--demo-border)] bg-[var(--demo-surface)] px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[var(--demo-accent)]" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold [font-family:var(--demo-font-display)]">
                {step === 'cart'
                  ? isEn
                    ? `Cart (${totals.itemCount})`
                    : `Giỏ hàng (${totals.itemCount})`
                  : step === 'checkout'
                    ? mode === 'vietqr'
                      ? isEn
                        ? 'Demo VietQR Payment'
                        : 'Thanh toán VietQR (Minh họa)'
                      : isEn
                        ? 'Send Order via Zalo (Demo)'
                        : 'Đặt hàng qua Zalo (Minh họa)'
                    : isEn
                      ? 'Demo Order Recorded'
                      : 'Đã hoàn tất thử đơn hàng'}
              </h3>
              <p className="text-[11px] text-[var(--demo-muted)]">{brandName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={isEn ? 'Close cart' : 'Đóng giỏ hàng'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--demo-radius)] border border-[var(--demo-border)] text-[var(--demo-text)] hover:opacity-80"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <ShoppingBag className="h-10 w-10 text-[var(--demo-muted)] opacity-50" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-[var(--demo-text)]">
                {isEn ? 'Your demo cart is empty' : 'Giỏ hàng minh họa đang trống'}
              </p>
              <p className="mt-1 text-xs text-[var(--demo-muted)]">
                {isEn
                  ? 'Add any item from the catalog to test cart and checkout.'
                  : 'Chọn thêm sản phẩm để bấm thử giỏ hàng và thanh toán.'}
              </p>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] p-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--demo-text)]">{item.name}</p>
                      <p className="mt-0.5 font-mono text-xs text-[var(--demo-muted)] tabular-nums">
                        {formatVnd(item.unitPriceVnd)}
                        {item.unitLabel ? ` / ${item.unitLabel}` : ''}
                      </p>
                      {item.note && (
                        <p className="mt-1 text-xs italic text-[var(--demo-muted)]">
                          {isEn ? 'Note:' : 'Ghi chú:'} {item.note}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={isEn ? `Remove ${item.name}` : `Xóa ${item.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[var(--demo-radius)] text-[var(--demo-muted)] hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="inline-flex items-center rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)]">
                      <button
                        type="button"
                        onClick={() => onChangeQty(item.id, -1)}
                        aria-label={isEn ? 'Decrease quantity' : 'Giảm số lượng'}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--demo-text)] hover:opacity-75"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="min-w-[2.25rem] text-center font-mono text-sm font-bold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onChangeQty(item.id, 1)}
                        aria-label={isEn ? 'Increase quantity' : 'Tăng số lượng'}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--demo-text)] hover:opacity-75"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <span className="font-mono text-sm font-extrabold text-[var(--demo-accent)] tabular-nums">
                      {formatVnd(item.unitPriceVnd * item.quantity)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : step === 'checkout' ? (
            mode === 'vietqr' ? (
              <div data-testid="demo-vietqr-panel" className="space-y-4">
                <div className="rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] p-4 text-center">
                  <DemoQrPlaceholderSvg memoCode={orderCode} />
                  <p className="mt-3 text-xs font-bold uppercase tracking-wider text-rose-600">
                    {isEn
                      ? 'Sample QR only — Do NOT transfer real money'
                      : 'Mã QR minh họa — KHÔNG chuyển tiền thật'}
                  </p>
                </div>

                <dl className="space-y-2 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] p-4 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--demo-muted)]">{isEn ? 'Bank' : 'Ngân hàng'}</dt>
                    <dd className="font-semibold text-[var(--demo-text)]">
                      {vietqrDemo?.bankLabel || 'Ngân hàng Minh Họa (DEMO)'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--demo-muted)]">{isEn ? 'Account' : 'Số tài khoản'}</dt>
                    <dd className="font-mono font-bold text-[var(--demo-text)]">
                      {vietqrDemo?.accountLabel || 'DEMO-0000-0000'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--demo-muted)]">{isEn ? 'Account holder' : 'Chủ tài khoản'}</dt>
                    <dd className="font-semibold text-[var(--demo-text)]">
                      {vietqrDemo?.accountName || brandName.toUpperCase()}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-[var(--demo-border)] pt-2">
                    <dt className="text-[var(--demo-muted)]">{isEn ? 'Amount' : 'Số tiền'}</dt>
                    <dd
                      data-testid="demo-vietqr-amount"
                      className="font-mono text-sm font-extrabold text-[var(--demo-accent)] tabular-nums"
                    >
                      {formatVnd(totals.totalVnd)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--demo-muted)]">{isEn ? 'Transfer memo' : 'Nội dung CK'}</dt>
                    <dd className="font-mono font-bold text-[var(--demo-text)]">{orderCode}</dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={handleCompleteDemo}
                  data-testid="demo-vietqr-confirm-btn"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-4 py-3 text-sm font-bold text-[var(--demo-accent-text)] transition-opacity hover:opacity-90"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{isEn ? 'Simulate payment received' : 'Giả lập đã chuyển khoản'}</span>
                </button>
              </div>
            ) : (
              <div data-testid="demo-zalo-panel" className="space-y-4">
                <div className="rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--demo-accent)]">
                    {isEn ? 'Formatted Zalo message preview' : 'Nội dung đơn gửi Zalo (Minh họa)'}
                  </p>
                  <p className="mt-1 text-xs text-[var(--demo-muted)]">
                    {isEn ? 'Sample Zalo:' : 'Zalo minh họa:'} {zaloDisplay || '0900 000 000'}
                  </p>
                  <pre className="mt-3 whitespace-pre-wrap rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--demo-text)]">
                    {summaryText}
                  </pre>
                </div>

                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--demo-text)] hover:opacity-85"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {copied
                        ? isEn
                          ? 'Order summary copied'
                          : 'Đã sao chép nội dung đơn'
                        : isEn
                          ? 'Copy order summary'
                          : 'Sao chép nội dung đơn'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteDemo}
                    data-testid="demo-zalo-confirm-btn"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-4 py-3 text-sm font-bold text-[var(--demo-accent-text)] hover:opacity-90"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>{isEn ? 'Simulate send via Zalo' : 'Giả lập gửi đơn qua Zalo'}</span>
                  </button>
                </div>
              </div>
            )
          ) : (
            <div
              data-testid="demo-cart-done"
              className="rounded-[var(--demo-radius)] border border-[var(--demo-accent)] bg-[var(--demo-surface)] p-5 text-center"
            >
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
              <h4 className="mt-3 text-base font-extrabold text-[var(--demo-text)]">
                {isEn ? `Demo Order ${orderCode}` : `Mã đơn minh họa ${orderCode}`}
              </h4>
              <p className="mt-1 font-mono text-sm font-bold text-[var(--demo-accent)] tabular-nums">
                {formatVnd(totals.totalVnd)}
              </p>
              <p
                data-testid="demo-completion-notice"
                className="mt-3 rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[var(--demo-text)]"
              >
                {DEMO_COMPLETION_NOTICE[lang]}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClearCart();
                  setStep('cart');
                  onClose();
                }}
                className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--demo-text)]"
              >
                {isEn ? 'Clear demo cart & continue' : 'Làm mới giỏ minh họa'}
              </button>
            </div>
          )}
        </div>

        {/* Footer totals & CTA */}
        {items.length > 0 && step !== 'done' && (
          <div className="border-t border-[var(--demo-border)] bg-[var(--demo-surface)] px-5 py-4">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[var(--demo-muted)]">
                <span>{isEn ? 'Subtotal' : 'Tạm tính'}</span>
                <span className="font-mono tabular-nums">{formatVnd(totals.subtotalVnd)}</span>
              </div>
              <div className="flex justify-between text-[var(--demo-muted)]">
                <span>{isEn ? 'Shipping' : 'Phí giao hàng'}</span>
                <span className="font-mono tabular-nums">
                  {totals.shippingFeeVnd === 0
                    ? isEn
                      ? 'Free'
                      : 'Miễn phí'
                    : formatVnd(totals.shippingFeeVnd)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[var(--demo-border)] pt-2 text-sm font-extrabold text-[var(--demo-text)]">
                <span>{isEn ? 'Total' : 'Tổng cộng'}</span>
                <span data-testid="demo-cart-total" className="font-mono tabular-nums text-[var(--demo-accent)]">
                  {formatVnd(totals.totalVnd)}
                </span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                data-testid="demo-cart-checkout-btn"
                onClick={handleOpenCheckout}
                className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--demo-radius)] bg-[var(--demo-accent)] px-4 py-3 text-sm font-bold text-[var(--demo-accent-text)] transition-opacity hover:opacity-90"
              >
                {mode === 'vietqr' ? (
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {mode === 'vietqr'
                    ? isEn
                      ? 'Pay with VietQR (Demo)'
                      : 'Thanh toán VietQR (Demo)'
                    : isEn
                      ? 'Order via Zalo (Demo)'
                      : 'Đặt hàng qua Zalo (Demo)'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-[var(--demo-radius)] border border-[var(--demo-border)] bg-[var(--demo-bg)] px-4 py-2 text-xs font-semibold text-[var(--demo-text)]"
              >
                {isEn ? 'Back to cart items' : 'Quay lại chỉnh giỏ hàng'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
