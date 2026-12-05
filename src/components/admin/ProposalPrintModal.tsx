import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Printer, QrCode, X } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import type { SubmittedRecord } from '../../types/ideaForm';
import { computeInstantPackageEstimate } from '../../utils/packageEstimator';

interface ProposalPrintModalProps {
  record: SubmittedRecord;
  demoUrl?: string;
  qaScore?: number | null;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const VND_FMT = new Intl.NumberFormat('vi-VN');

function parseEstimatedBaseVnd(priceRangeLabel: string, tierKey: 'starter' | 'growth' | 'flagship'): number {
  const matches = priceRangeLabel.match(/(\d+(?:\.\d+)?)/g);
  if (matches && matches.length > 0 && !priceRangeLabel.includes('$')) {
    const firstMillion = Number(matches[0]);
    if (Number.isFinite(firstMillion) && firstMillion >= 2 && firstMillion <= 200) {
      return Math.round(firstMillion * 1_000_000);
    }
  }
  return tierKey === 'flagship' ? 14_000_000 : tierKey === 'growth' ? 9_500_000 : 6_000_000;
}

export function ProposalPrintModal({
  record,
  demoUrl,
  qaScore,
  onClose,
  onNotify,
}: ProposalPrintModalProps) {
  const { lang, agencyCommerce } = useAppContext();
  const isEn = lang === 'en';

  const estimate = useMemo(
    () => computeInstantPackageEstimate(record.formData, lang),
    [record.formData, lang]
  );

  const gw = agencyCommerce?.paymentGateways;
  const [totalVnd, setTotalVnd] = useState<number>(() =>
    parseEstimatedBaseVnd(estimate.priceRangeLabel, estimate.tierKey)
  );
  const [depositPct, setDepositPct] = useState<number>(40);
  const [bankCode, setBankCode] = useState<string>(gw?.vietQrBankBin || 'MB');
  const [accountNumber, setAccountNumber] = useState<string>(gw?.vietQrAccountNumber || '0987654321');
  const [accountName, setAccountName] = useState<string>(gw?.vietQrAccountName || 'VO THUC DUONG');
  const [copiedZalo, setCopiedZalo] = useState(false);

  const depositVnd = Math.round((totalVnd * depositPct) / 100);
  const finalVnd = Math.max(0, totalVnd - depositVnd);
  const transferContent = `COC ${record.requestCode} ${record.formData.brandName || 'WEB'}`
    .replace(/[^A-Za-z0-9 ]/g, '')
    .toUpperCase()
    .slice(0, 40);

  const vietQrUrl = `https://img.vietqr.io/image/${encodeURIComponent(
    bankCode.trim() || 'MB'
  )}-${encodeURIComponent(accountNumber.replace(/\s+/g, '') || '0987654321')}-compact2.png?amount=${depositVnd}&addInfo=${encodeURIComponent(
    transferContent
  )}&accountName=${encodeURIComponent(accountName.trim())}`;

  const effectiveDemoUrl = demoUrl || record.deliveredDemoUrl || '';

  const zaloMessage = useMemo(() => {
    const brand = record.formData.brandName || record.formData.fullName;
    return [
      `🎯 BÁO GIÁ & CHỐT TRIỂN KHAI DỰ ÁN ${record.requestCode} — ${brand}`,
      `• Gói đề xuất: ${estimate.tierName}`,
      `• Tổng chi phí trọn gói: ${VND_FMT.format(totalVnd)} VNĐ (Tạm ứng ${depositPct}%: ${VND_FMT.format(depositVnd)} VNĐ | Nghiệm thu bàn giao: ${VND_FMT.format(finalVnd)} VNĐ)`,
      `• Tiến độ hoàn thiện: ${estimate.launchEtaLabel}`,
      ...(effectiveDemoUrl ? [`• Bản Demo tương tác: ${effectiveDemoUrl}`] : []),
      ...(typeof qaScore === 'number' ? [`• Điểm kiểm định chất lượng Pre-Flight QA: ${qaScore}/100`] : []),
      `• Thông tin đặt cọc nhanh (VietQR): ${bankCode} · STK ${accountNumber} · ${accountName} · Nội dung: ${transferContent}`,
      `Anh/chị xem qua bản Demo và phản hồi nếu muốn đặt lịch họp 15 phút duyệt giao diện trước khi lên sóng chính thức nhé!`,
    ].join('\n');
  }, [
    record,
    estimate,
    totalVnd,
    depositPct,
    depositVnd,
    finalVnd,
    effectiveDemoUrl,
    qaScore,
    bankCode,
    accountNumber,
    accountName,
    transferContent,
  ]);

  const handleCopyZalo = async () => {
    try {
      await navigator.clipboard.writeText(zaloMessage);
      setCopiedZalo(true);
      window.setTimeout(() => setCopiedZalo(false), 2000);
      onNotify(
        isEn
          ? 'Copied Zalo Proposal & Deposit message.'
          : 'Đã sao chép tin nhắn Zalo Báo giá & VietQR đặt cọc.'
      );
    } catch {
      onNotify(isEn ? 'Could not copy message.' : 'Không thể truy cập clipboard.');
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="proposal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6 overflow-y-auto print:static print:bg-white print:p-0"
    >
      <div className="relative my-auto w-full max-w-4xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden print:max-w-none print:border-0 print:shadow-none">
        {/* Top Action Bar (Hidden in Print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#FAFBFD] px-5 py-3 print:hidden">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-[#C8102E]" />
            <h2 id="proposal-modal-title" className="font-display text-sm font-bold text-[#0B192C]">
              {isEn
                ? `A4 Proposal & Dynamic VietQR — ${record.requestCode}`
                : `Báo Giá A4 & VietQR Đặt Cọc Động — ${record.requestCode}`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyZalo()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
            >
              {copiedZalo ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedZalo ? (isEn ? 'Copied Zalo' : 'Đã chép Zalo') : (isEn ? 'Copy Zalo Closing' : 'Copy tin Zalo chốt đơn')}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#132845]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{isEn ? 'Print / Save A4 PDF' : 'In / Lưu PDF chuẩn A4'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-[#0B192C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Editable Quick Commercial Controls (Hidden in Print) */}
        <div className="grid grid-cols-2 gap-2.5 border-b border-slate-200 bg-white px-5 py-3 text-xs sm:grid-cols-5 print:hidden">
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500">Tổng giá trị (VNĐ)</label>
            <input
              type="number"
              step={500000}
              min={1000000}
              value={totalVnd}
              onChange={(e) => setTotalVnd(Math.max(1000000, Number(e.target.value) || 0))}
              className="mt-1 w-full rounded border border-slate-200 bg-[#FAFBFD] px-2.5 py-1.5 font-mono font-semibold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500">Tỷ lệ đặt cọc (%)</label>
            <select
              value={depositPct}
              onChange={(e) => setDepositPct(Number(e.target.value))}
              className="mt-1 w-full rounded border border-slate-200 bg-[#FAFBFD] px-2.5 py-1.5 font-semibold"
            >
              <option value={30}>30% Cọc khởi tạo</option>
              <option value={40}>40% Tiêu chuẩn</option>
              <option value={50}>50% Ưu tiên gấp</option>
              <option value={100}>100% Thanh toán trọn gói</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500">Ngân hàng (BIN/Code)</label>
            <input
              type="text"
              value={bankCode}
              onChange={(e) => setBankCode(e.target.value.toUpperCase())}
              className="mt-1 w-full rounded border border-slate-200 bg-[#FAFBFD] px-2.5 py-1.5 font-mono uppercase"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500">Số tài khoản</label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="mt-1 w-full rounded border border-slate-200 bg-[#FAFBFD] px-2.5 py-1.5 font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500">Chủ tài khoản</label>
            <input
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value.toUpperCase())}
              className="mt-1 w-full rounded border border-slate-200 bg-[#FAFBFD] px-2.5 py-1.5 font-mono uppercase"
            />
          </div>
        </div>

        {/* Printable A4 Proposal Body */}
        <div className="max-h-[75vh] overflow-y-auto p-6 sm:p-8 space-y-6 bg-white print:max-h-none print:overflow-visible print:p-6">
          {/* Document Header */}
          <div className="flex flex-col gap-3 border-b-2 border-[#0B192C] pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#C8102E]">
                ĐỀ XUẤT GIẢI PHÁP & BÁO GIÁ TRIỂN KHAI WEBAPP
              </p>
              <h1 className="mt-1 font-display text-2xl font-extrabold text-[#0B192C]">
                {record.formData.brandName || record.formData.fullName}
              </h1>
              <p className="text-xs text-slate-500">
                Mã hồ sơ: <span className="font-mono font-semibold text-[#0B192C]">{record.requestCode}</span> · Ngày lập:{' '}
                {new Date().toLocaleDateString('vi-VN')}
              </p>
            </div>
            <div className="text-left sm:text-right text-xs text-slate-600">
              <p className="font-display font-bold text-[#0B192C]">ytuongkh.duyvo.win</p>
              <p>Hạ tầng Cloudflare Workers · D1 · KV · R2</p>
              <p>Chuẩn Clean Architecture & Google Workspace</p>
            </div>
          </div>

          {/* Client & Scope Summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div className="rounded-lg border border-slate-200 bg-[#FAFBFD] p-4 space-y-1">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                THÔNG TIN KHÁCH HÀNG
              </p>
              <p className="font-bold text-[#0B192C]">{record.formData.fullName}</p>
              <p className="text-slate-600">Liên hệ / Zalo: {record.formData.phoneZalo}</p>
              {record.formData.email && <p className="text-slate-600">Email: {record.formData.email}</p>}
              <p className="text-slate-600">Lĩnh vực: {record.formData.industry || 'Theo yêu cầu'}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-[#FAFBFD] p-4 space-y-1">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                PHẠM VI & TIẾN ĐỘ CAM KẾT
              </p>
              <p className="font-bold text-[#0B192C]">{estimate.tierName}</p>
              <p className="text-slate-600">Thời gian hoàn thiện: {estimate.launchEtaLabel}</p>
              {effectiveDemoUrl && (
                <p className="text-slate-600 truncate">
                  Bản Demo:{' '}
                  <a
                    href={effectiveDemoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[#0B192C] underline inline-flex items-center gap-0.5"
                  >
                    <span>{effectiveDemoUrl}</span>
                    <ExternalLink className="h-3 w-3 print:hidden" />
                  </a>
                </p>
              )}
              {typeof qaScore === 'number' && (
                <p className="font-semibold text-emerald-700">
                  Điểm kiểm định Pre-Flight QA: {qaScore}/100
                </p>
              )}
            </div>
          </div>

          {/* Deliverables Table */}
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#FAFBFD] text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Hạng mục triển khai</th>
                  <th className="px-4 py-2.5 font-semibold">Chuẩn kỹ thuật & Bàn giao</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Giá trị (VNĐ)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#0B192C]">
                    1. Thiết kế & Dựng WebApp Clean Architecture
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    Giao diện full-responsive đa thiết bị, tối ưu tốc độ tải trang, SEO Schema & trải nghiệm chuyển đổi cao.
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-[#0B192C]">
                    {VND_FMT.format(Math.round(totalVnd * 0.7))} đ
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#0B192C]">
                    2. Triển khai Hạ tầng Cloudflare Free-Tier Max & Bảo mật
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    Cloudflare Workers, D1 SQLite, KV Cache, R2 Media, SSL/HSTS/CSP, tên miền & kết nối Google Workspace.
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-[#0B192C]">
                    {VND_FMT.format(totalVnd - Math.round(totalVnd * 0.7))} đ
                  </td>
                </tr>
                <tr className="bg-[#FAFBFD] font-bold">
                  <td colSpan={2} className="px-4 py-3 text-[#0B192C]">
                    TỔNG CHI PHÍ TRỌN GÓI (Đã bao gồm bản Demo & 2 đợt tinh chỉnh trực quan)
                  </td>
                  <td className="px-4 py-3 text-right font-display text-sm text-[#C8102E]">
                    {VND_FMT.format(totalVnd)} đ
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Payment Milestones + Dynamic VietQR */}
          <div className="grid grid-cols-1 gap-5 rounded-xl border border-slate-200 bg-[#FAFBFD] p-5 sm:grid-cols-12 items-center">
            <div className="sm:col-span-7 space-y-2.5 text-xs tabular-nums">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#C8102E]">
                LỘ TRÌNH THANH TOÁN & ĐẶT CỌC NHANH VIETQR
              </p>
              <div className="space-y-1.5">
                <p className="text-[#0B192C]">
                  <strong>Đợt 1 — Đặt cọc triển khai ({depositPct}%):</strong>{' '}
                  <span className="font-mono font-bold text-[#C8102E]">{VND_FMT.format(depositVnd)} đ</span>
                </p>
                <p className="text-slate-600">
                  <strong>Đợt 2 — Nghiệm thu & Bàn giao ({100 - depositPct}%):</strong>{' '}
                  <span className="font-mono font-semibold text-[#0B192C]">{VND_FMT.format(finalVnd)} đ</span>
                </p>
              </div>
              <div className="border-t border-slate-200 pt-2.5 space-y-1 text-[11px] text-slate-600">
                <p>Ngân hàng: <strong className="text-[#0B192C]">{bankCode}</strong> · STK: <strong className="font-mono text-[#0B192C]">{accountNumber}</strong></p>
                <p>Chủ tài khoản: <strong className="text-[#0B192C]">{accountName}</strong></p>
                <p>Nội dung CK: <strong className="font-mono text-[#C8102E]">{transferContent}</strong></p>
              </div>
            </div>

            <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-3">
              <img
                src={vietQrUrl}
                alt={`VietQR ${transferContent}`}
                className="h-44 w-44 object-contain"
              />
              <p className="mt-1.5 text-[10px] font-medium text-slate-500 text-center">
                Quét bằng mọi ứng dụng Ngân hàng / MoMo (Tự điền sẵn số tiền & nội dung)
              </p>
            </div>
          </div>

          {/* Signature Footer */}
          <div className="grid grid-cols-2 gap-6 pt-4 text-center text-xs">
            <div>
              <p className="font-bold text-[#0B192C]">ĐẠI DIỆN KHÁCH HÀNG XÁC NHẬN</p>
              <p className="mt-1 text-[11px] text-slate-500">(Ký tên / Xác nhận qua Zalo)</p>
              <div className="mt-12 border-t border-slate-300 pt-2 font-semibold text-[#0B192C]">
                {record.formData.fullName}
              </div>
            </div>
            <div>
              <p className="font-bold text-[#0B192C]">ĐẠI DIỆN STUDIO TRIỂN KHAI</p>
              <p className="mt-1 text-[11px] text-slate-500">ytuongkh.duyvo.win</p>
              <div className="mt-12 border-t border-slate-300 pt-2 font-semibold text-[#0B192C]">
                {accountName}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
