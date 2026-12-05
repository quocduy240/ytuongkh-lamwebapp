import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileText,
  QrCode,
  Receipt,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react';
import {
  ClientPortalInvoiceSummary,
  InvoiceStatus,
  PaymentRailUsed,
} from '../../types/agency';
import { Language } from '../../types/ideaForm';
import { formatUsd, formatVnd } from '../../utils/agencyHelpers';

export interface PaymentHistoryProps {
  invoices: ClientPortalInvoiceSummary[];
  selectedInvoiceId?: string;
  preferredCurrency?: 'VND' | 'USD';
  lang: Language;
  onSelectInvoice?: (invoiceId: string) => void;
  onPayInvoice?: (invoiceId: string) => void;
}

type StatusFilter = 'all' | 'paid' | 'pending';
type MethodFilter = 'all' | 'vietqr' | 'stripe';
type PaymentRailGroup = 'vietqr' | 'stripe' | 'other' | 'unassigned';

function getMethodGroup(rail?: PaymentRailUsed): PaymentRailGroup {
  if (!rail) return 'unassigned';
  if (rail === 'vietqr' || rail === 'momo' || rail === 'manual_bank') return 'vietqr';
  if (rail === 'stripe_card' || rail === 'apple_pay' || rail === 'google_pay') return 'stripe';
  return 'other';
}

function getMethodMeta(
  invoice: ClientPortalInvoiceSummary,
  isEn: boolean
): {
  group: PaymentRailGroup;
  primaryLabel: string;
  detailLabel: string;
  isStripe: boolean;
  isVietQr: boolean;
} {
  const rail = invoice.paymentRailUsed;

  if (rail === 'vietqr') {
    return {
      group: 'vietqr',
      primaryLabel: 'VietQR',
      detailLabel: isEn ? 'Napas 24/7 Bank QR' : 'Chuyển khoản Napas 24/7',
      isStripe: false,
      isVietQr: true,
    };
  }
  if (rail === 'momo') {
    return {
      group: 'vietqr',
      primaryLabel: 'VietQR · MoMo',
      detailLabel: isEn ? 'Vietnam Instant Wallet' : 'Ví điện tử Việt Nam',
      isStripe: false,
      isVietQr: true,
    };
  }
  if (rail === 'manual_bank') {
    return {
      group: 'vietqr',
      primaryLabel: isEn ? 'VietQR · Bank Transfer' : 'VietQR · Chuyển khoản',
      detailLabel: isEn ? 'Direct Bank Settlement' : 'Chuyển khoản trực tiếp',
      isStripe: false,
      isVietQr: true,
    };
  }
  if (rail === 'apple_pay') {
    return {
      group: 'stripe',
      primaryLabel: 'Stripe · Apple Pay',
      detailLabel: isEn ? 'Express Wallet' : 'Thanh toán quốc tế',
      isStripe: true,
      isVietQr: false,
    };
  }
  if (rail === 'google_pay') {
    return {
      group: 'stripe',
      primaryLabel: 'Stripe · Google Pay',
      detailLabel: isEn ? 'Express Wallet' : 'Thanh toán quốc tế',
      isStripe: true,
      isVietQr: false,
    };
  }
  if (rail === 'stripe_card') {
    return {
      group: 'stripe',
      primaryLabel: 'Stripe',
      detailLabel: isEn ? 'International Card' : 'Thẻ quốc tế Stripe',
      isStripe: true,
      isVietQr: false,
    };
  }
  if (rail === 'paypal') {
    return {
      group: 'other',
      primaryLabel: 'PayPal',
      detailLabel: isEn ? 'International' : 'Quốc tế',
      isStripe: false,
      isVietQr: false,
    };
  }
  if (rail === 'wise_swift') {
    return {
      group: 'other',
      primaryLabel: 'Wise / SWIFT',
      detailLabel: isEn ? 'International Wire' : 'Chuyển khoản quốc tế',
      isStripe: false,
      isVietQr: false,
    };
  }

  // Unpaid or legacy invoice without recorded rail yet
  if (invoice.status === 'paid' || invoice.status === 'deposit_paid') {
    const inferredVietQr = invoice.currency === 'VND';
    return {
      group: inferredVietQr ? 'vietqr' : 'stripe',
      primaryLabel: inferredVietQr ? 'VietQR' : 'Stripe',
      detailLabel: inferredVietQr
        ? isEn
          ? 'Vietnam Bank Rail'
          : 'Cổng nội địa VN'
        : isEn
          ? 'International Checkout'
          : 'Cổng quốc tế',
      isStripe: !inferredVietQr,
      isVietQr: inferredVietQr,
    };
  }

  return {
    group: 'unassigned',
    primaryLabel: invoice.currency === 'USD' ? 'Stripe / VietQR' : 'VietQR / Stripe',
    detailLabel: isEn ? 'Ready at checkout' : 'Chọn khi thanh toán',
    isStripe: false,
    isVietQr: false,
  };
}

function getStatusMeta(status: InvoiceStatus, isEn: boolean): {
  label: string;
  colorClass: string;
  icon: typeof CheckCircle2;
} {
  switch (status) {
    case 'paid':
      return {
        label: isEn ? 'Paid' : 'Đã thanh toán',
        colorClass: 'text-emerald-700',
        icon: CheckCircle2,
      };
    case 'deposit_paid':
      return {
        label: isEn ? 'Deposit Paid' : 'Đã cọc 50%',
        colorClass: 'text-amber-700',
        icon: Clock,
      };
    case 'overdue':
      return {
        label: isEn ? 'Overdue' : 'Quá hạn',
        colorClass: 'text-[#C8102E]',
        icon: AlertCircle,
      };
    case 'void':
      return {
        label: isEn ? 'Void' : 'Đã hủy',
        colorClass: 'text-slate-400',
        icon: XCircle,
      };
    case 'draft':
      return {
        label: isEn ? 'Draft' : 'Bản nháp',
        colorClass: 'text-slate-500',
        icon: FileText,
      };
    case 'issued':
    default:
      return {
        label: isEn ? 'Awaiting Payment' : 'Chờ thanh toán',
        colorClass: 'text-[#0B192C]',
        icon: Clock,
      };
  }
}

function formatDateShort(raw?: string): string {
  if (!raw) return '—';
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return trimmed.slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function PaymentHistory({
  invoices,
  selectedInvoiceId,
  preferredCurrency = 'VND',
  lang,
  onSelectInvoice,
  onPayInvoice,
}: PaymentHistoryProps) {
  const isEn = lang === 'en';

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const summary = useMemo(() => {
    let totalPaidVnd = 0;
    let totalPaidUsd = 0;
    let outstandingVnd = 0;
    let outstandingUsd = 0;
    let paidCount = 0;
    let pendingCount = 0;

    for (const inv of invoices) {
      if (inv.status === 'void') continue;
      const paidVnd =
        inv.status === 'paid' ? inv.totalVnd : Math.min(inv.totalVnd, inv.paidAmountVnd || 0);
      const paidUsd =
        inv.status === 'paid' ? inv.totalUsd : Math.min(inv.totalUsd, inv.paidAmountUsd || 0);

      totalPaidVnd += paidVnd;
      totalPaidUsd += paidUsd;

      if (inv.status === 'paid') {
        paidCount += 1;
      } else {
        pendingCount += 1;
        outstandingVnd += Math.max(0, inv.totalVnd - paidVnd);
        outstandingUsd += Math.max(0, inv.totalUsd - paidUsd);
      }
    }

    return {
      totalPaidVnd,
      totalPaidUsd: Math.round(totalPaidUsd * 100) / 100,
      outstandingVnd,
      outstandingUsd: Math.round(outstandingUsd * 100) / 100,
      paidCount,
      pendingCount,
    };
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter === 'paid' && inv.status !== 'paid') return false;
      if (statusFilter === 'pending' && (inv.status === 'paid' || inv.status === 'void')) {
        return false;
      }

      if (methodFilter !== 'all') {
        const meta = getMethodMeta(inv, isEn);
        const railGroup = getMethodGroup(inv.paymentRailUsed);
        const effectiveGroup = railGroup !== 'unassigned' ? railGroup : meta.group;
        if (effectiveGroup !== methodFilter) return false;
      }

      if (q) {
        const haystack = [
          inv.invoiceNumber,
          inv.milestoneLabel,
          inv.paymentReference || '',
          inv.paymentRailUsed || '',
          inv.issueDate,
          inv.dueDate,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [invoices, statusFilter, methodFilter, searchQuery, isEn]);

  const hasActiveFilters =
    statusFilter !== 'all' || methodFilter !== 'all' || searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setStatusFilter('all');
    setMethodFilter('all');
    setSearchQuery('');
  };

  const handleExportCsv = () => {
    if (filteredInvoices.length === 0) return;
    const headers = [
      'Invoice Number',
      'Milestone',
      'Issue Date',
      'Due Date',
      'Paid Date',
      'Status',
      'Payment Method',
      'Reference',
      'Currency',
      'Total VND',
      'Total USD',
      'Paid VND',
      'Paid USD',
    ];
    const rows = filteredInvoices.map((inv) => {
      const method = getMethodMeta(inv, isEn);
      const status = getStatusMeta(inv.status, isEn);
      return [
        inv.invoiceNumber,
        inv.milestoneLabel,
        formatDateShort(inv.issueDate),
        formatDateShort(inv.dueDate),
        formatDateShort(inv.paidAt),
        status.label,
        method.primaryLabel,
        inv.paymentReference || '',
        inv.currency,
        String(inv.totalVnd),
        String(inv.totalUsd),
        String(inv.paidAmountVnd || 0),
        String(inv.paidAmountUsd || 0),
      ].map(escapeCsvCell);
    });

    const csvContent = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join(
      '\n'
    );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `payment-history-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-labelledby="payment-history-heading"
      className="no-print rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      {/* Top Header & Financial Ledger Totals */}
      <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="payment-history-heading"
              className="font-display text-base font-extrabold text-[#0B192C]"
            >
              {isEn ? 'Payment History & Invoices' : 'Lịch sử Hóa đơn & Thanh toán'}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-mono tabular-nums text-[#0B192C] font-semibold">
                {invoices.length} {isEn ? 'invoices' : 'hóa đơn'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {isEn ? 'Settled:' : 'Đã thanh toán:'}{' '}
                <strong className="font-mono tabular-nums text-emerald-700">
                  {preferredCurrency === 'USD'
                    ? formatUsd(summary.totalPaidUsd)
                    : formatVnd(summary.totalPaidVnd)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {isEn ? 'Balance due:' : 'Còn lại:'}{' '}
                <strong
                  className={`font-mono tabular-nums ${
                    summary.outstandingVnd > 0 || summary.outstandingUsd > 0
                      ? 'text-[#C8102E]'
                      : 'text-slate-700'
                  }`}
                >
                  {preferredCurrency === 'USD'
                    ? formatUsd(summary.outstandingUsd)
                    : formatVnd(summary.outstandingVnd)}
                </strong>
              </span>
            </p>
          </div>

          {invoices.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredInvoices.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] transition-colors hover:border-[#0B192C] disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Export CSV' : 'Xuất CSV'}</span>
            </button>
          )}
        </div>

        {/* Filter & Search Toolbar */}
        {invoices.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {/* Status Segmented Control */}
              <div
                role="group"
                aria-label={isEn ? 'Filter by invoice status' : 'Lọc theo trạng thái hóa đơn'}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAFC] p-1 border border-slate-200"
              >
                {(
                  [
                    {
                      id: 'all',
                      label: `${isEn ? 'All' : 'Tất cả'} (${invoices.length})`,
                    },
                    {
                      id: 'paid',
                      label: `${isEn ? 'Paid' : 'Đã TT'} (${summary.paidCount})`,
                    },
                    {
                      id: 'pending',
                      label: `${isEn ? 'Pending' : 'Chờ TT'} (${summary.pendingCount})`,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStatusFilter(item.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      statusFilter === item.id
                        ? 'bg-[#0B192C] text-white'
                        : 'text-slate-600 hover:text-[#0B192C]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Payment Rail Filter */}
              <div
                role="group"
                aria-label={isEn ? 'Filter by payment method' : 'Lọc theo phương thức thanh toán'}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAFC] p-1 border border-slate-200"
              >
                {(
                  [
                    { id: 'all', label: isEn ? 'All Rails' : 'Mọi cổng' },
                    { id: 'vietqr', label: 'VietQR' },
                    { id: 'stripe', label: 'Stripe' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMethodFilter(item.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      methodFilter === item.id
                        ? 'bg-white text-[#0B192C] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B192C]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-60">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isEn ? 'Search invoice or ref...' : 'Tìm mã hóa đơn, mã giao dịch...'
                }
                aria-label={isEn ? 'Search invoices' : 'Tìm kiếm hóa đơn'}
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Empty State: No Invoices Issued Yet */}
      {invoices.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <Receipt className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#0B192C]">
            {isEn ? 'No invoices recorded yet' : 'Chưa có lịch sử hóa đơn'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
            {isEn
              ? 'Once your contract milestones are billed or paid via VietQR or Stripe, every invoice and transaction receipt will be listed here.'
              : 'Khi các đợt thanh toán hợp đồng được phát hành hoặc hoàn tất qua VietQR / Stripe, toàn bộ hóa đơn và biên lai giao dịch sẽ hiển thị tại đây.'}
          </p>
        </div>
      ) : filteredInvoices.length === 0 ? (
        /* Empty State: Active Filters Return 0 Results */
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-semibold text-[#0B192C]">
            {isEn
              ? 'No invoices match your current filter'
              : 'Không có hóa đơn phù hợp với bộ lọc'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {isEn
              ? 'Try clearing your search term or switching back to all statuses and payment methods.'
              : 'Thử xóa từ khóa tìm kiếm hoặc chọn lại tất cả trạng thái và cổng thanh toán.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132845]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Reset Filters' : 'Đặt lại bộ lọc'}</span>
            </button>
          )}
        </div>
      ) : (
        /* Populated High-Density Ledger Table */
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold text-slate-500">
                <th scope="col" className="px-5 py-3 sm:px-6 whitespace-nowrap">
                  {isEn ? 'Invoice & Milestone' : 'Mã Hóa đơn & Đợt thanh toán'}
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  {isEn ? 'Date' : 'Ngày phát hành / TT'}
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  {isEn ? 'Payment Method' : 'Phương thức'}
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  {isEn ? 'Status' : 'Trạng thái'}
                </th>
                <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">
                  {isEn ? 'Amount' : 'Số tiền'}
                </th>
                <th scope="col" className="px-5 py-3 sm:px-6 text-right whitespace-nowrap">
                  {isEn ? 'Action' : 'Thao tác'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredInvoices.map((inv) => {
                const isSelected = selectedInvoiceId === inv.id;
                const isPending = inv.status !== 'paid' && inv.status !== 'void';
                const statusMeta = getStatusMeta(inv.status, isEn);
                const StatusIcon = statusMeta.icon;
                const methodMeta = getMethodMeta(inv, isEn);

                const primaryTotal =
                  inv.currency === 'USD' ? formatUsd(inv.totalUsd) : formatVnd(inv.totalVnd);
                const secondaryTotal =
                  inv.currency === 'USD' ? formatVnd(inv.totalVnd) : formatUsd(inv.totalUsd);

                const remainingVnd = Math.max(0, inv.totalVnd - (inv.paidAmountVnd || 0));
                const remainingUsd = Math.max(
                  0,
                  Math.round((inv.totalUsd - (inv.paidAmountUsd || 0)) * 100) / 100
                );

                return (
                  <tr
                    key={inv.id}
                    onClick={() => onSelectInvoice?.(inv.id)}
                    className={`transition-colors ${
                      onSelectInvoice ? 'cursor-pointer' : ''
                    } ${
                      isSelected
                        ? 'bg-[#0B192C]/[0.04]'
                        : 'bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {/* Invoice Number + Milestone + Reference */}
                    <td className="px-5 py-3.5 sm:px-6 align-top">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#0B192C] tabular-nums">
                          {inv.invoiceNumber}
                        </span>
                        {isSelected && (
                          <span className="text-[11px] font-semibold text-[#C8102E]">
                            · {isEn ? 'Viewing' : 'Đang xem'}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-slate-600 max-w-xs truncate" title={inv.milestoneLabel}>
                        {inv.milestoneLabel}
                      </p>
                      {inv.paymentReference && (
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {isEn ? 'Ref:' : 'Mã GD:'} {inv.paymentReference}
                        </p>
                      )}
                    </td>

                    {/* Issue / Paid / Due Dates */}
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <p className="font-mono text-[#0B192C] tabular-nums">
                        {formatDateShort(inv.issueDate)}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                        {inv.paidAt
                          ? `${isEn ? 'Paid' : 'TT'}: ${formatDateShort(inv.paidAt)}`
                          : `${isEn ? 'Due' : 'Hạn'}: ${formatDateShort(inv.dueDate)}`}
                      </p>
                    </td>

                    {/* Associated Payment Method (VietQR or Stripe) */}
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-semibold text-[#0B192C]">
                        {methodMeta.isVietQr ? (
                          <QrCode className="h-3.5 w-3.5 text-[#C8102E] shrink-0" aria-hidden="true" />
                        ) : methodMeta.isStripe ? (
                          <CreditCard
                            className="h-3.5 w-3.5 text-[#0B192C] shrink-0"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span>{methodMeta.primaryLabel}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">{methodMeta.detailLabel}</p>
                    </td>

                    {/* Semantic Status (Icon + Text, Zero Pill Enclosures) */}
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <div className={`inline-flex items-center gap-1.5 font-semibold ${statusMeta.colorClass}`}>
                        <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{statusMeta.label}</span>
                      </div>
                      {inv.status === 'deposit_paid' && (
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                          {isEn ? 'Due:' : 'Còn:'}{' '}
                          {inv.currency === 'USD'
                            ? formatUsd(remainingUsd)
                            : formatVnd(remainingVnd)}
                        </p>
                      )}
                    </td>

                    {/* Amount (Right-Aligned Tabular Numerals) */}
                    <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                      <p className="font-mono font-bold text-[#0B192C] tabular-nums">
                        {primaryTotal}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                        ≈ {secondaryTotal}
                      </p>
                    </td>

                    {/* Action Button */}
                    <td
                      className="px-5 py-3.5 sm:px-6 align-top text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isPending && onPayInvoice ? (
                        <button
                          type="button"
                          onClick={() => onPayInvoice(inv.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#A50D26] whitespace-nowrap shrink-0"
                        >
                          <span>{isEn ? 'Pay Now' : 'Thanh toán'}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectInvoice?.(inv.id)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            isSelected
                              ? 'border-[#0B192C] bg-[#0B192C] text-white'
                              : 'border-slate-300 bg-white text-[#0B192C] hover:border-[#0B192C]'
                          }`}
                        >
                          <span>
                            {isSelected
                              ? isEn
                                ? 'Selected'
                                : 'Đang mở'
                              : isEn
                                ? 'View Receipt'
                                : 'Xem hóa đơn'}
                          </span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
