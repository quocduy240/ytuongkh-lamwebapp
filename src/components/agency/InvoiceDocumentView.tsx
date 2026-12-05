import { useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  Landmark,
  Printer,
  QrCode,
  Smartphone,
} from 'lucide-react';
import {
  AgencyInvoiceRecord,
  ClientPortalInvoiceSummary,
  PaymentGatewayConfig,
} from '../../types/agency';
import { Language } from '../../types/ideaForm';
import {
  buildVietQrImageUrl,
  formatUsd,
  formatVnd,
  isSafeHttpsUrl,
} from '../../utils/agencyHelpers';

interface InvoiceDocumentViewProps {
  invoice: AgencyInvoiceRecord | ClientPortalInvoiceSummary;
  clientName: string;
  brandName: string;
  clientEmail?: string;
  contractNumber?: string;
  gateway: PaymentGatewayConfig;
  lang: Language;
  hideInteractivePaymentRails?: boolean;
  onNotify?: (msg: string) => void;
}

export function InvoiceDocumentView({
  invoice,
  clientName,
  brandName,
  clientEmail,
  contractNumber,
  gateway,
  lang,
  hideInteractivePaymentRails = false,
  onNotify,
}: InvoiceDocumentViewProps) {
  const isEn = lang === 'en';
  const [paymentRegion, setPaymentRegion] = useState<'vn' | 'global'>(
    invoice.currency === 'USD' ? 'global' : 'vn'
  );
  const [qrFailed, setQrFailed] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const balanceVnd = Math.max(0, invoice.totalVnd - (invoice.paidAmountVnd || 0));
  const balanceUsd = Math.max(0, invoice.totalUsd - (invoice.paidAmountUsd || 0));
  const isPaid = invoice.status === 'paid' || balanceVnd === 0;

  const transferMemo = `${invoice.invoiceNumber} ${brandName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .slice(0, 22)}`.trim();

  const vietQrUrl = buildVietQrImageUrl(
    gateway,
    isPaid ? invoice.totalVnd : balanceVnd,
    transferMemo
  );

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onNotify?.(isEn ? 'Copied to clipboard.' : 'Đã sao chép vào bộ nhớ tạm.');
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      onNotify?.(value);
    }
  };

  const statusMeta: Record<string, { labelVi: string; labelEn: string; textClass: string }> = {
    draft: { labelVi: 'Bản nháp', labelEn: 'Draft', textClass: 'text-slate-600' },
    issued: { labelVi: 'Chờ thanh toán', labelEn: 'Amount Due', textClass: 'text-amber-700' },
    deposit_paid: { labelVi: 'Đã nhận cọc', labelEn: 'Partially Paid', textClass: 'text-blue-700' },
    paid: { labelVi: 'Đã tất toán', labelEn: 'Paid in Full', textClass: 'text-emerald-700' },
    overdue: { labelVi: 'Quá hạn thanh toán', labelEn: 'Overdue', textClass: 'text-[#C8102E]' },
    void: { labelVi: 'Đã hủy', labelEn: 'Void', textClass: 'text-slate-400' },
  };
  const st = statusMeta[invoice.status] || statusMeta.issued;

  return (
    <div className="rounded-xl border border-slate-200 bg-white text-[#0B192C]">
      {/* Google-Style Clean Top Action Strip (hidden on print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#F8FAFC] px-6 py-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-mono font-semibold text-[#0B192C]">{invoice.invoiceNumber}</span>
          <span aria-hidden="true">·</span>
          <span className={`font-semibold ${st.textClass}`}>
            {isEn ? st.labelEn : st.labelVi}
          </span>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isEn ? 'Print / Save PDF' : 'In / Lưu PDF chuẩn Google'}</span>
        </button>
      </div>

      {/* Printable Google Billing Style Sheet */}
      <div className="p-6 sm:p-10 space-y-8">
        {/* Header Row */}
        <div className="flex flex-col gap-6 border-b border-slate-200 pb-7 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-display text-2xl font-extrabold tracking-tight text-[#0B192C]">
              {gateway.sellerLegalName || 'DUYVO DIGITAL STUDIO'}
            </p>
            <div className="mt-2 space-y-0.5 text-xs text-slate-600">
              <p>{gateway.sellerBrandName}</p>
              <p>{gateway.sellerAddress}</p>
              {gateway.sellerTaxId && (
                <p className="font-mono">
                  {isEn ? 'Tax ID:' : 'MST:'} {gateway.sellerTaxId}
                </p>
              )}
              <p>
                {gateway.sellerEmail} · {gateway.sellerPhoneZalo}
              </p>
            </div>
          </div>

          <div className="sm:text-right">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#0B192C]">
              {isEn ? 'INVOICE' : 'HÓA ĐƠN DỊCH VỤ'}
            </h2>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-700 tabular-nums">
              {invoice.invoiceNumber}
            </p>
            <p className={`mt-2 text-xs font-bold ${st.textClass}`}>
              {isEn ? st.labelEn : st.labelVi}
            </p>
          </div>
        </div>

        {/* Billing Metadata Grid (Google Cloud Billing style) */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">
              {isEn ? 'Bill to' : 'Thông tin khách hàng'}
            </p>
            <p className="mt-1.5 text-sm font-bold text-[#0B192C]">{brandName}</p>
            <p className="mt-0.5 text-xs text-slate-600">{clientName}</p>
            {clientEmail && <p className="mt-0.5 text-xs text-slate-500">{clientEmail}</p>}
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between gap-4 sm:justify-start">
              <span className="text-slate-500">{isEn ? 'Invoice Date:' : 'Ngày phát hành:'}</span>
              <span className="font-mono font-medium text-[#0B192C] tabular-nums">
                {invoice.issueDate}
              </span>
            </div>
            <div className="flex justify-between gap-4 sm:justify-start">
              <span className="text-slate-500">{isEn ? 'Due Date:' : 'Hạn thanh toán:'}</span>
              <span className="font-mono font-medium text-[#0B192C] tabular-nums">
                {invoice.dueDate}
              </span>
            </div>
            {contractNumber && (
              <div className="flex justify-between gap-4 sm:justify-start">
                <span className="text-slate-500">{isEn ? 'Contract Ref:' : 'Số Hợp đồng:'}</span>
                <span className="font-mono font-medium text-[#0B192C]">{contractNumber}</span>
              </div>
            )}
            <div className="flex justify-between gap-4 sm:justify-start">
              <span className="text-slate-500">{isEn ? 'FX Rate:' : 'Tỷ giá quy đổi:'}</span>
              <span className="font-mono text-slate-700 tabular-nums">
                1 USD = {gateway.vndPerUsd.toLocaleString('vi-VN')}đ
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 sm:text-right">
            <p className="text-xs font-semibold text-slate-500">
              {isPaid
                ? isEn
                  ? 'Total Paid'
                  : 'Đã thanh toán đủ'
                : isEn
                  ? 'Amount Due'
                  : 'Số tiền cần thanh toán'}
            </p>
            <p className="mt-1 font-mono text-2xl font-extrabold text-[#0B192C] tabular-nums">
              {invoice.currency === 'USD'
                ? formatUsd(isPaid ? invoice.totalUsd : balanceUsd)
                : formatVnd(isPaid ? invoice.totalVnd : balanceVnd)}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
              ≈{' '}
              {invoice.currency === 'USD'
                ? formatVnd(isPaid ? invoice.totalVnd : balanceVnd)
                : formatUsd(isPaid ? invoice.totalUsd : balanceUsd)}
            </p>
          </div>
        </div>

        {/* Milestone Summary Line */}
        {invoice.milestoneLabel && (
          <div className="border-y border-slate-200 py-3 text-xs text-slate-600">
            <span className="font-semibold text-[#0B192C]">
              {isEn ? 'Billing Milestone:' : 'Đợt thanh toán:'}
            </span>{' '}
            <span>{invoice.milestoneLabel}</span>
          </div>
        )}

        {/* Itemized Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-300 text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">
                  {isEn ? 'Description' : 'Hạng mục dịch vụ'}
                </th>
                <th className="py-2.5 px-3 text-right font-semibold">{isEn ? 'Qty' : 'SL'}</th>
                <th className="py-2.5 px-3 text-right font-semibold">
                  {isEn ? 'Amount (VND)' : 'Thành tiền (VND)'}
                </th>
                <th className="py-2.5 pl-3 text-right font-semibold">
                  {isEn ? 'Amount (USD)' : 'Quy đổi (USD)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 pr-4 font-medium text-[#0B192C]">{item.title}</td>
                  <td className="py-3 px-3 text-right font-mono text-slate-600 tabular-nums">
                    {item.quantity}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-medium text-[#0B192C] tabular-nums">
                    {formatVnd(item.totalVnd)}
                  </td>
                  <td className="py-3 pl-3 text-right font-mono text-slate-600 tabular-nums">
                    {formatUsd(item.totalUsd)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals Block */}
        <div className="flex justify-end">
          <div className="w-full max-w-sm space-y-2 border-t border-slate-200 pt-4 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>{isEn ? 'Subtotal' : 'Tạm tính'}</span>
              <span className="font-mono tabular-nums">
                {formatVnd(invoice.subtotalVnd)} / {formatUsd(invoice.subtotalUsd)}
              </span>
            </div>
            {invoice.discountVnd > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>{isEn ? 'Promotion / Discount' : 'Ưu đãi / Khuyến mãi'}</span>
                <span className="font-mono tabular-nums">
                  -{formatVnd(invoice.discountVnd)} / -{formatUsd(invoice.discountUsd)}
                </span>
              </div>
            )}
            {invoice.taxPercent > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>
                  {isEn ? `Tax / VAT (${invoice.taxPercent}%)` : `Thuế VAT (${invoice.taxPercent}%)`}
                </span>
                <span className="font-mono tabular-nums">
                  {formatVnd(invoice.taxVnd)} / {formatUsd(invoice.taxUsd)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-300 pt-2.5 text-sm font-bold text-[#0B192C]">
              <span>{isEn ? 'Total' : 'Tổng cộng'}</span>
              <span className="font-mono tabular-nums">
                {formatVnd(invoice.totalVnd)} ({formatUsd(invoice.totalUsd)})
              </span>
            </div>
            {invoice.paidAmountVnd > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>{isEn ? 'Amount Paid' : 'Đã thanh toán'}</span>
                <span className="font-mono tabular-nums">
                  {formatVnd(invoice.paidAmountVnd)} ({formatUsd(invoice.paidAmountUsd)})
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Multi-Method Payment Rails (Vietnam + International Apple Pay / Google Pay / Stripe / PayPal / Wise) */}
        <div
          className={`border-t border-slate-200 pt-7 space-y-5 ${
            hideInteractivePaymentRails ? 'hidden print:block' : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0B192C]">
                {isEn
                  ? 'Payment Methods (Vietnam & International)'
                  : 'Phương thức Thanh toán (Việt Nam & Quốc tế)'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {isEn
                  ? 'Zero card data is stored on this site. Select your preferred regional rail below.'
                  : 'Hệ thống không lưu thông tin thẻ. Chọn kênh thanh toán phù hợp bên dưới để đối soát tức thì.'}
              </p>
            </div>

            <div className="no-print inline-flex rounded-lg border border-slate-200 bg-[#F8FAFC] p-1 text-xs">
              <button
                type="button"
                onClick={() => setPaymentRegion('vn')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold whitespace-nowrap transition-colors ${
                  paymentRegion === 'vn'
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>{isEn ? 'Vietnam (VietQR / MoMo)' : 'Việt Nam (VietQR / MoMo)'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentRegion('global')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold whitespace-nowrap transition-colors ${
                  paymentRegion === 'global'
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>
                  {isEn
                    ? 'International (Apple/Google Pay · Stripe · PayPal · Wise)'
                    : 'Quốc tế (Apple/Google Pay · Stripe · PayPal · Wise)'}
                </span>
              </button>
            </div>
          </div>

          {paymentRegion === 'vn' ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              {/* Dynamic VietQR Napas 247 */}
              <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 text-center">
                {vietQrUrl && !qrFailed ? (
                  <img
                    src={vietQrUrl}
                    alt={`VietQR ${invoice.invoiceNumber}`}
                    referrerPolicy="no-referrer"
                    onError={() => setQrFailed(true)}
                    className="h-56 w-auto rounded-lg border border-slate-200 bg-white p-2 object-contain"
                  />
                ) : (
                  <div className="flex h-48 w-48 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-500">
                    <QrCode className="h-10 w-10 text-slate-400 mb-2" />
                    <p className="font-semibold text-[#0B192C]">VietQR Napas 247</p>
                    <p className="mt-1">
                      {gateway.vietQrBankName} · {gateway.vietQrAccountNumber}
                    </p>
                  </div>
                )}
                <p className="mt-3 text-xs text-slate-500">
                  {isEn
                    ? 'Scan with any Vietnamese banking app (Napas 247 — 0% fee)'
                    : 'Quét bằng mọi ứng dụng Ngân hàng Việt Nam (Napas 247 — 0% phí)'}
                </p>
              </div>

              {/* Exact Transfer Details & MoMo */}
              <div className="md:col-span-7 space-y-4">
                <div className="rounded-xl border border-slate-200 p-4 space-y-3 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[#0B192C]">
                    <Landmark className="h-4 w-4 text-[#C8102E]" />
                    <span>{isEn ? 'Direct Bank Transfer (VND)' : 'Chuyển khoản Ngân hàng 24/7'}</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <p className="text-slate-500">{isEn ? 'Bank' : 'Ngân hàng'}</p>
                      <p className="font-semibold text-[#0B192C]">{gateway.vietQrBankName}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">{isEn ? 'Account Name' : 'Chủ tài khoản'}</p>
                      <p className="font-semibold text-[#0B192C]">{gateway.vietQrAccountName}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 sm:col-span-2 border-t border-slate-100 pt-2">
                      <div>
                        <p className="text-slate-500">{isEn ? 'Account Number' : 'Số tài khoản'}</p>
                        <p className="font-mono text-sm font-bold text-[#0B192C] tabular-nums">
                          {gateway.vietQrAccountNumber}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopy('acc', gateway.vietQrAccountNumber)}
                        className="no-print inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
                      >
                        {copiedKey === 'acc' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{isEn ? 'Copy' : 'Chép'}</span>
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 sm:col-span-2 border-t border-slate-100 pt-2">
                      <div>
                        <p className="text-slate-500">
                          {isEn ? 'Transfer Reference (Required)' : 'Nội dung chuyển khoản'}
                        </p>
                        <p className="font-mono text-xs font-bold text-[#C8102E]">{transferMemo}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopy('memo', transferMemo)}
                        className="no-print inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
                      >
                        {copiedKey === 'memo' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{isEn ? 'Copy' : 'Chép'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {gateway.momoEnabled && gateway.momoPhoneOrLink && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                    <div className="flex items-center gap-2.5">
                      <Smartphone className="h-4 w-4 text-[#C8102E]" />
                      <div>
                        <p className="font-semibold text-[#0B192C]">Ví MoMo / ZaloPay</p>
                        <p className="font-mono text-slate-600">{gateway.momoPhoneOrLink}</p>
                      </div>
                    </div>
                    {isSafeHttpsUrl(gateway.momoPhoneOrLink) ? (
                      <a
                        href={gateway.momoPhoneOrLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="no-print inline-flex items-center gap-1.5 rounded-lg border border-[#0B192C] px-3 py-1.5 font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white whitespace-nowrap"
                      >
                        <span>{isEn ? 'Open MoMo' : 'Mở ví MoMo'}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleCopy('momo', gateway.momoPhoneOrLink)}
                        className="no-print inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:border-[#0B192C]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{isEn ? 'Copy' : 'Chép'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* Express Wallets: Apple Pay, Google Pay & Global Cards via Stripe */}
              {gateway.stripeEnabled && (
                <div className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 text-xs">
                  <div>
                    <div className="flex items-center gap-2 font-semibold text-[#0B192C]">
                      <CreditCard className="h-4 w-4 text-[#C8102E]" />
                      <span>
                        {isEn ? 'Apple Pay · Google Pay · Card' : 'Apple Pay · Google Pay · Thẻ'}
                      </span>
                    </div>
                    <p className="mt-2 leading-relaxed text-slate-600">
                      {isEn
                        ? 'Instant 1-tap encrypted checkout hosted by Stripe. Supports Apple Pay (Safari/iOS), Google Pay (Chrome/Android), Visa, Mastercard & Amex.'
                        : 'Thanh toán 1 chạm bảo mật trực tiếp trên cổng Stripe. Hỗ trợ Apple Pay (iPhone/Mac), Google Pay (Chrome/Android), Visa, Mastercard & Amex.'}
                    </p>
                    <p className="mt-2.5 font-mono text-[11px] text-slate-500">
                      {[
                        gateway.stripeApplePayEnabled ? 'Apple Pay' : null,
                        gateway.stripeGooglePayEnabled ? 'Google Pay' : null,
                        'Visa / Mastercard',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    {isSafeHttpsUrl(gateway.stripePaymentLinkUrl) ? (
                      <a
                        href={gateway.stripePaymentLinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="no-print flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-2 font-semibold text-white hover:bg-[#132845] whitespace-nowrap"
                      >
                        <span>
                          {isEn
                            ? `Pay ${formatUsd(isPaid ? invoice.totalUsd : balanceUsd)} via Stripe`
                            : `Thanh toán ${formatUsd(isPaid ? invoice.totalUsd : balanceUsd)}`}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <p className="text-slate-400">
                        {isEn ? 'Stripe link not yet configured.' : 'Chưa gắn link Stripe trong Backend.'}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* PayPal */}
              {gateway.paypalEnabled && (
                <div className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 text-xs">
                  <div>
                    <p className="font-semibold text-[#0B192C]">PayPal International</p>
                    <p className="mt-2 leading-relaxed text-slate-600">
                      {isEn
                        ? 'Send USD directly via PayPal.Me or PayPal account email with your invoice code in the note.'
                        : 'Chuyển USD trực tiếp qua PayPal.Me hoặc email PayPal kèm mã hóa đơn trong ghi chú.'}
                    </p>
                    {gateway.paypalEmail && (
                      <p className="mt-2 font-mono text-[11px] text-slate-700 break-all">
                        {gateway.paypalEmail}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    {isSafeHttpsUrl(gateway.paypalMeUrl) ? (
                      <a
                        href={`${gateway.paypalMeUrl.replace(/\/+$/, '')}/${Math.round(isPaid ? invoice.totalUsd : balanceUsd)}USD`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="no-print flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3 py-2 font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white whitespace-nowrap"
                      >
                        <span>{isEn ? 'Pay with PayPal' : 'Thanh toán qua PayPal'}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleCopy('paypal', gateway.paypalEmail)}
                        className="no-print w-full rounded-lg border border-slate-300 px-3 py-2 font-semibold text-[#0B192C]"
                      >
                        {isEn ? 'Copy PayPal Email' : 'Chép Email PayPal'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Wise / SWIFT Wire */}
              {gateway.wiseEnabled && (
                <div className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 text-xs">
                  <div className="space-y-1.5">
                    <p className="font-semibold text-[#0B192C]">Wise / ACH / SWIFT Wire</p>
                    <p className="text-slate-600">{gateway.wiseAccountHolder}</p>
                    <p className="text-slate-500">{gateway.wiseBankName}</p>
                    <div className="pt-1 font-mono text-[11px] text-slate-700 space-y-0.5">
                      <p>Routing/IBAN: {gateway.wiseRoutingOrIban}</p>
                      <p>Account: {gateway.wiseAccountNumber}</p>
                      <p>SWIFT/BIC: {gateway.wiseSwiftBic}</p>
                      <p className="text-[#C8102E]">Ref: {invoice.invoiceNumber}</p>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex gap-2">
                    {isSafeHttpsUrl(gateway.wisePaymentLinkUrl) && (
                      <a
                        href={gateway.wisePaymentLinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="no-print flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 px-2.5 py-2 font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                      >
                        <span>Wise Pay</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          'wise',
                          `${gateway.wiseAccountHolder} | ${gateway.wiseBankName} | Routing/IBAN: ${gateway.wiseRoutingOrIban} | Acc: ${gateway.wiseAccountNumber} | SWIFT: ${gateway.wiseSwiftBic} | Ref: ${invoice.invoiceNumber}`
                        )
                      }
                      className="no-print flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 px-2.5 py-2 font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap"
                    >
                      {copiedKey === 'wise' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      <span>{isEn ? 'Copy Wire' : 'Chép SWIFT'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Notes */}
        {invoice.notes && (
          <div className="border-t border-slate-200 pt-4 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">{isEn ? 'Notes:' : 'Ghi chú:'}</span>{' '}
            {invoice.notes}
          </div>
        )}
      </div>
    </div>
  );
}
