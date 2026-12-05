import { CheckCircle2, Code2, Printer, ShieldCheck } from 'lucide-react';
import {
  AgencyContractRecord,
  ClientPortalContractSummary,
  PaymentGatewayConfig,
} from '../../types/agency';
import { Language } from '../../types/ideaForm';
import {
  formatUsd,
  formatVnd,
  getSourceHandoverLabel,
} from '../../utils/agencyHelpers';

interface ContractDocumentViewProps {
  contract: AgencyContractRecord | ClientPortalContractSummary;
  clientName: string;
  brandName: string;
  demoUrl?: string;
  gateway: PaymentGatewayConfig;
  lang: Language;
  acceptedByName?: string;
  acceptedAt?: string;
}

export function ContractDocumentView({
  contract,
  clientName,
  brandName,
  demoUrl,
  gateway,
  lang,
  acceptedByName,
  acceptedAt,
}: ContractDocumentViewProps) {
  const isEn = lang === 'en';

  return (
    <div className="rounded-xl border border-slate-200 bg-white text-[#0B192C]">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#F8FAFC] px-6 py-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-mono font-semibold text-[#0B192C]">{contract.contractNumber}</span>
          <span aria-hidden="true">·</span>
          <span>{contract.packageTierName}</span>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isEn ? 'Print / Save PDF' : 'In / Lưu PDF Hợp đồng'}</span>
        </button>
      </div>

      <div className="p-6 sm:p-10 space-y-7 text-xs sm:text-sm leading-relaxed">
        {/* Title Header */}
        <div className="border-b border-slate-200 pb-6 text-center">
          <p className="font-mono text-xs font-semibold text-slate-500">
            {isEn ? 'WEBAPP DESIGN & CLOUD DELIVERY AGREEMENT' : 'HỢP ĐỒNG THIẾT KẾ & TRIỂN KHAI WEBAPP'}
          </p>
          <h2 className="mt-1.5 font-display text-xl sm:text-2xl font-extrabold text-[#0B192C]">
            {isEn
              ? `Service Agreement ${contract.contractNumber}`
              : `Hợp đồng Dịch vụ số ${contract.contractNumber}`}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {isEn ? 'Issued Date:' : 'Ngày lập:'} {contract.createdAt.slice(0, 10)} ·{' '}
            {isEn ? 'Delivery Timeline:' : 'Tiến độ dự kiến:'} {contract.deliveryTimeline}
          </p>
        </div>

        {/* Parties */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-1 text-xs">
            <p className="font-bold text-[#0B192C]">
              {isEn ? 'PARTY A — CLIENT' : 'BÊN A — KHÁCH HÀNG'}
            </p>
            <p className="font-semibold text-[#0B192C]">{brandName}</p>
            <p className="text-slate-600">
              {isEn ? 'Representative:' : 'Đại diện:'} {clientName}
            </p>
            {demoUrl && (
              <p className="font-mono text-[11px] text-slate-500 break-all">
                {isEn ? 'Approved Demo:' : 'Bản Demo tham chiếu:'} {demoUrl}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-1 text-xs">
            <p className="font-bold text-[#0B192C]">
              {isEn ? 'PARTY B — STUDIO PROVIDER' : 'BÊN B — ĐƠN VỊ TRIỂN KHAI'}
            </p>
            <p className="font-semibold text-[#0B192C]">{gateway.sellerLegalName}</p>
            <p className="text-slate-600">{gateway.sellerBrandName}</p>
            <p className="text-slate-600">
              {gateway.sellerEmail} · {gateway.sellerPhoneZalo}
            </p>
          </div>
        </div>

        {/* 1. Scope & Financial Table */}
        <section className="space-y-3">
          <h3 className="font-display text-sm font-bold text-[#0B192C]">
            {isEn
              ? '1. Scope of Work & Commercial Pricing'
              : 'Điều 1. Phạm vi Công việc & Bảng giá Thống nhất'}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">{isEn ? 'Deliverable / Plan' : 'Hạng mục'}</th>
                  <th className="py-2 px-3 text-right font-semibold">VND</th>
                  <th className="py-2 pl-3 text-right font-semibold">USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {contract.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3 font-medium text-[#0B192C]">{item.title}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatVnd(item.totalVnd)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono text-slate-600 tabular-nums">
                      {formatUsd(item.totalUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                {contract.discountVnd > 0 && (
                  <tr className="border-t border-slate-200 text-emerald-700">
                    <td className="py-2 pr-3 font-medium">
                      {isEn ? 'Applied Incentives' : 'Ưu đãi áp dụng'}
                      {contract.voucherCode ? ` (${contract.voucherCode})` : ''}
                      {contract.appliedFastAction48h ? ' · 48h Fast-Action' : ''}
                      {contract.appliedFlashSale ? ' · Flash Sale' : ''}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">
                      -{formatVnd(contract.discountVnd)}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono tabular-nums">
                      -{formatUsd(contract.discountUsd)}
                    </td>
                  </tr>
                )}
                <tr className="border-t border-slate-300 font-bold text-[#0B192C]">
                  <td className="py-2.5 pr-3">
                    {isEn ? 'Total Contract Value' : 'Tổng giá trị Hợp đồng'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {formatVnd(contract.totalVnd)}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono tabular-nums">
                    {formatUsd(contract.totalUsd)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* 2. Payment Milestones */}
        <section className="space-y-2.5">
          <h3 className="font-display text-sm font-bold text-[#0B192C]">
            {isEn ? '2. Payment Schedule & Milestones' : 'Điều 2. Lộ trình Thanh toán theo Mốc'}
          </h3>
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {contract.milestones.map((ms) => (
              <div
                key={ms.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#0B192C]">{ms.label[lang]}</p>
                  <p className="text-slate-500">{ms.dueCondition[lang]}</p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="font-bold text-[#0B192C]">
                    {formatVnd(ms.amountVnd)} ({formatUsd(ms.amountUsd)})
                  </p>
                  <p className={ms.paid ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                    {ms.percent}% · {ms.paid ? (isEn ? 'Paid' : 'Đã thanh toán') : isEn ? 'Scheduled' : 'Theo tiến độ'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Source Code Handover & Lifetime Core Warranty Guardrails */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-[#0B192C]">
              <Code2 className="h-4 w-4 text-[#C8102E]" />
              <span>
                {isEn
                  ? '3. Source Code Ownership & Handover'
                  : 'Điều 3. Bàn giao Mã nguồn & Quyền sở hữu'}
              </span>
            </div>
            <p className="font-semibold text-[#0B192C]">
              {getSourceHandoverLabel(contract.sourceHandoverMode, lang)}
            </p>
            <p className="text-slate-600 leading-relaxed">
              {isEn
                ? 'Upon 100% contract settlement, Party A receives full access/ownership of the project GitHub repository, environment variable checklist (.env.example), and Cloudflare/Firebase deployment documentation.'
                : 'Ngay khi Bên A hoàn tất thanh toán 100% giá trị hợp đồng, Bên B bàn giao đầy đủ mã nguồn dự án qua kho GitHub, danh sách biến môi trường (.env.example) và tài liệu hướng dẫn triển khai lên Cloudflare / Firebase.'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-[#0B192C]">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              <span>
                {isEn
                  ? '4. Lifetime Core Warranty & Upgrade Quota'
                  : 'Điều 4. Bảo hành Lõi Trọn đời & Hạn mức Nâng cấp'}
              </span>
            </div>
            <p className="text-slate-600 leading-relaxed">
              {contract.includesLifetimeCoreWarranty
                ? isEn
                  ? 'Party B provides a Lifetime Core Warranty covering free fixes for core code defects, SSL/DNS, and runtime stability while hosted on Studio-managed Cloudflare/Google infrastructure and unmodified by unauthorized third parties.'
                  : 'Bên B cam kết Bảo hành Lõi Trọn đời miễn phí đối với các lỗi kỹ thuật phát sinh từ mã nguồn gốc, chứng chỉ SSL/DNS và độ ổn định vận hành chừng nào dự án chạy trên hạ tầng Cloudflare/Google do Studio quản lý và không bị bên thứ 3 tự ý can thiệp mã nguồn.'
                : isEn
                  ? 'Standard 90-day post-launch bug warranty included.'
                  : 'Bao gồm bảo hành kỹ thuật tiêu chuẩn 90 ngày sau bàn giao.'}
            </p>
            {(contract.upgradeQuotaMaxRequests > 0 || contract.upgradeQuotaMaxFeatures > 0) && (
              <p className="font-mono text-[11px] font-semibold text-[#0B192C] pt-1">
                {isEn
                  ? `Annual Upgrade Quota Included: max ${contract.upgradeQuotaMaxRequests} enhancement requests & ${contract.upgradeQuotaMaxFeatures} new features/year.`
                  : `Hạn mức Gói Nâng cấp Năm: tối đa ${contract.upgradeQuotaMaxRequests} yêu cầu cải tiến & ${contract.upgradeQuotaMaxFeatures} tính năng mới/năm.`}
              </p>
            )}
          </div>
        </section>

        {contract.customTermsNote && (
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 text-xs text-slate-700">
            <p className="font-semibold text-[#0B192C]">
              {isEn ? 'Additional Notes & Commitments' : 'Thỏa thuận bổ sung'}
            </p>
            <p className="mt-1">{contract.customTermsNote}</p>
          </div>
        )}

        {/* Signatures / Digital Acceptance */}
        <div className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-6 sm:grid-cols-2 text-xs">
          <div>
            <p className="font-bold text-[#0B192C]">
              {isEn ? 'Party A (Client Acceptance)' : 'Đại diện Bên A (Khách hàng)'}
            </p>
            {acceptedAt ? (
              <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-900">
                <p className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  <span>{isEn ? 'Digitally Accepted' : 'Đã xác nhận đồng ý điện tử'}</span>
                </p>
                <p className="mt-1 font-semibold">{acceptedByName || clientName}</p>
                <p className="font-mono text-[11px] text-emerald-800">{acceptedAt.slice(0, 19).replace('T', ' ')} UTC</p>
              </div>
            ) : (
              <p className="mt-3 text-slate-400 italic">
                {isEn
                  ? 'Awaiting client digital acceptance in Client Portal.'
                  : 'Đang chờ Khách hàng bấm xác nhận trên Cổng Khách Hàng.'}
              </p>
            )}
          </div>

          <div>
            <p className="font-bold text-[#0B192C]">
              {isEn ? 'Party B (Studio Provider)' : 'Đại diện Bên B (Studio)'}
            </p>
            <div className="mt-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
              <p className="font-semibold text-[#0B192C]">{gateway.sellerLegalName}</p>
              <p className="font-mono text-[11px] text-slate-500">
                {gateway.sellerBrandName} · {contract.contractNumber}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
