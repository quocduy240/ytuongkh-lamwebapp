import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  FilePlus2,
  Receipt,
  Trash2,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  AgencyContractRecord,
  AgencyInvoiceRecord,
  ContractLineItem,
  ContractMilestone,
  InvoiceStatus,
  MilestoneSplitTemplate,
  PaymentRailUsed,
  SourceHandoverMode,
} from '../../types/agency';
import {
  formatUsd,
  formatVnd,
  generateContractNumber,
  generateInvoiceNumber,
} from '../../utils/agencyHelpers';
import { ContractDocumentView } from '../agency/ContractDocumentView';
import { InvoiceDocumentView } from '../agency/InvoiceDocumentView';

interface AdminContractsInvoicesTabProps {
  onNotify: (msg: string) => void;
}

export function AdminContractsInvoicesTab({ onNotify }: AdminContractsInvoicesTabProps) {
  const {
    lang,
    agencyCommerce,
    agencyClients,
    agencyContracts,
    agencyInvoices,
    saveAgencyContract,
    deleteAgencyContract,
    saveAgencyInvoice,
    deleteAgencyInvoice,
    saveAgencyClient,
    isAdmin,
  } = useAppContext();
  const isEn = lang === 'en';

  const [subView, setSubView] = useState<'contracts' | 'invoices' | 'builder'>('contracts');
  const [selectedContractId, setSelectedContractId] = useState<string>(
    () => agencyContracts[0]?.id || ''
  );
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>(
    () => agencyInvoices[0]?.id || ''
  );

  // Contract Builder Form State
  const [builderClientId, setBuilderClientId] = useState<string>(
    () => agencyClients[0]?.id || ''
  );
  const [builderTierId, setBuilderTierId] = useState<string>('pkg_personal_pro');
  const [builderAddonIds, setBuilderAddonIds] = useState<string[]>([]);
  const [builderCareIds, setBuilderCareIds] = useState<string[]>([
    'care_annual_upgrade',
    'care_lifetime_warranty',
  ]);
  const [builderHandoverMode, setBuilderHandoverMode] =
    useState<SourceHandoverMode>('managed_escrow');
  const [builderSplit, setBuilderSplit] = useState<MilestoneSplitTemplate>('split_50_50');
  const [builderApply48h, setBuilderApply48h] = useState(true);
  const [builderApplyFlashSale, setBuilderApplyFlashSale] = useState(false);
  const [builderVoucherCode, setBuilderVoucherCode] = useState('');
  const [builderTaxPercent, setBuilderTaxPercent] = useState(
    agencyCommerce.paymentGateways.defaultTaxRatePercent || 0
  );
  const [builderMaxReq, setBuilderMaxReq] = useState(6);
  const [builderMaxFeat, setBuilderMaxFeat] = useState(2);
  const [builderNotes, setBuilderNotes] = useState('');

  const activeContract = useMemo(
    () => agencyContracts.find((c) => c.id === selectedContractId) || agencyContracts[0] || null,
    [agencyContracts, selectedContractId]
  );

  const activeInvoice = useMemo(
    () => agencyInvoices.find((i) => i.id === selectedInvoiceId) || agencyInvoices[0] || null,
    [agencyInvoices, selectedInvoiceId]
  );

  // Live Builder Calculation
  const builderPreview = useMemo(() => {
    const tier =
      agencyCommerce.packages.find((p) => p.id === builderTierId) || agencyCommerce.packages[0];
    const items: ContractLineItem[] = [];
    if (tier) {
      items.push({
        id: `li_tier_${tier.id}`,
        title: tier.name[lang],
        category: 'package',
        quantity: 1,
        unitPriceVnd: tier.priceVnd,
        unitPriceUsd: tier.priceUsd,
        totalVnd: tier.priceVnd,
        totalUsd: tier.priceUsd,
      });
    }
    builderAddonIds.forEach((aid) => {
      const addon = agencyCommerce.addons.find((a) => a.id === aid);
      if (addon) {
        items.push({
          id: `li_addon_${addon.id}`,
          title: addon.name[lang],
          category: 'addon',
          quantity: 1,
          unitPriceVnd: addon.priceVnd,
          unitPriceUsd: addon.priceUsd,
          totalVnd: addon.priceVnd,
          totalUsd: addon.priceUsd,
        });
      }
    });
    builderCareIds.forEach((cid) => {
      const plan = agencyCommerce.carePlans.find((c) => c.id === cid);
      if (plan) {
        items.push({
          id: `li_care_${plan.id}`,
          title: plan.name[lang],
          category: plan.code === 'lifetime_warranty' ? 'warranty' : 'care_plan',
          quantity: 1,
          unitPriceVnd: plan.priceVnd,
          unitPriceUsd: plan.priceUsd,
          totalVnd: plan.priceVnd,
          totalUsd: plan.priceUsd,
        });
      }
    });

    const subtotalVnd = items.reduce((s, x) => s + x.totalVnd, 0);
    const subtotalUsd = items.reduce((s, x) => s + x.totalUsd, 0);

    let discountVnd = 0;
    const rate = Math.max(1, agencyCommerce.paymentGateways.vndPerUsd || 25400);

    if (builderApply48h && agencyCommerce.fastAction48h.enabled) {
      discountVnd += Math.round((subtotalVnd * agencyCommerce.fastAction48h.discountPercent) / 100);
    } else if (builderApplyFlashSale && agencyCommerce.flashSale.enabled) {
      discountVnd += Math.round((subtotalVnd * agencyCommerce.flashSale.discountPercent) / 100);
    }

    const matchedVoucher = agencyCommerce.vouchers.find(
      (v) => v.active && v.code.toUpperCase() === builderVoucherCode.trim().toUpperCase()
    );
    if (matchedVoucher) {
      if (matchedVoucher.discountType === 'percent') {
        discountVnd += Math.round((subtotalVnd * matchedVoucher.discountValue) / 100);
      } else {
        discountVnd += matchedVoucher.discountValue;
      }
    }

    discountVnd = Math.min(subtotalVnd, discountVnd);
    const discountUsd = Math.round(discountVnd / rate);
    const afterDiscountVnd = Math.max(0, subtotalVnd - discountVnd);
    const afterDiscountUsd = Math.max(0, subtotalUsd - discountUsd);
    const taxVnd = Math.round((afterDiscountVnd * builderTaxPercent) / 100);
    const taxUsd = Math.round((afterDiscountUsd * builderTaxPercent) / 100);
    const totalVnd = afterDiscountVnd + taxVnd;
    const totalUsd = afterDiscountUsd + taxUsd;

    return {
      tier,
      items,
      subtotalVnd,
      subtotalUsd,
      discountVnd,
      discountUsd,
      taxVnd,
      taxUsd,
      totalVnd,
      totalUsd,
      matchedVoucher,
    };
  }, [
    agencyCommerce,
    builderTierId,
    builderAddonIds,
    builderCareIds,
    builderApply48h,
    builderApplyFlashSale,
    builderVoucherCode,
    builderTaxPercent,
    lang,
  ]);

  const handleGenerateContractAndInvoices = async () => {
    const client = agencyClients.find((c) => c.id === builderClientId);
    if (!client) {
      onNotify(isEn ? 'Please select a CRM client first.' : 'Vui lòng chọn khách hàng CRM trước.');
      return;
    }

    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);
    const due3 = new Date(Date.now() + 3 * 86400 * 1000).toISOString().slice(0, 10);
    const contractId = `ctr_${Date.now()}`;
    const contractNumber = generateContractNumber(agencyContracts.length);

    const splits: { percent: number; labelVi: string; labelEn: string; dueVi: string; dueEn: string }[] =
      builderSplit === 'full_100'
        ? [
            {
              percent: 100,
              labelVi: 'Thanh toán trọn gói 1 lần (100%)',
              labelEn: 'Single Full Settlement (100%)',
              dueVi: 'Ngay khi xác nhận hợp đồng',
              dueEn: 'Upon contract acceptance',
            },
          ]
        : builderSplit === 'split_40_40_20'
          ? [
              {
                percent: 40,
                labelVi: 'Đợt 1: Đặt cọc khởi tạo (40%)',
                labelEn: 'Milestone 1: Kickoff Deposit (40%)',
                dueVi: 'Ngay khi xác nhận hợp đồng',
                dueEn: 'Upon contract acceptance',
              },
              {
                percent: 40,
                labelVi: 'Đợt 2: Nghiệm thu bản dựng & tính năng (40%)',
                labelEn: 'Milestone 2: Staging UAT Approval (40%)',
                dueVi: 'Khi hoàn thiện bản Staging kiểm thử',
                dueEn: 'Upon staging UAT sign-off',
              },
              {
                percent: 20,
                labelVi: 'Đợt 3: Golive & Bàn giao mã nguồn GitHub (20%)',
                labelEn: 'Milestone 3: Production Launch & GitHub Handover (20%)',
                dueVi: 'Khi gắn tên miền chính & bàn giao mã nguồn',
                dueEn: 'Upon custom domain launch & source transfer',
              },
            ]
          : [
              {
                percent: 50,
                labelVi: 'Đợt 1: Đặt cọc khởi tạo dự án (50%)',
                labelEn: 'Milestone 1: Kickoff Deposit (50%)',
                dueVi: 'Ngay khi xác nhận hợp đồng',
                dueEn: 'Upon contract acceptance',
              },
              {
                percent: 50,
                labelVi: 'Đợt 2: Nghiệm thu, gắn tên miền & bàn giao mã nguồn (50%)',
                labelEn: 'Milestone 2: Launch & Source Code Handover (50%)',
                dueVi: 'Khi nghiệm thu chính thức & bàn giao GitHub',
                dueEn: 'Upon production launch & GitHub handover',
              },
            ];

    const firstInvoiceId = `inv_${Date.now()}_1`;
    const firstInvoiceNumber = generateInvoiceNumber(agencyInvoices.length);

    const milestones: ContractMilestone[] = splits.map((s, idx) => ({
      id: `ms_${idx + 1}`,
      label: { vi: s.labelVi, en: s.labelEn },
      percent: s.percent,
      amountVnd: Math.round((builderPreview.totalVnd * s.percent) / 100),
      amountUsd: Math.round((builderPreview.totalUsd * s.percent) / 100),
      dueCondition: { vi: s.dueVi, en: s.dueEn },
      invoiceId: idx === 0 ? firstInvoiceId : undefined,
      paid: false,
    }));

    const hasAnnualUpgrade = builderCareIds.includes('care_annual_upgrade');
    const hasLifetime = builderCareIds.includes('care_lifetime_warranty');

    const newContract: AgencyContractRecord = {
      id: contractId,
      contractNumber,
      clientId: client.id,
      clientName: client.fullName,
      brandName: client.brandName,
      demoUrl: client.devOps.demoSubdomainUrl || '',
      language: client.preferredLanguage,
      currency: client.preferredCurrency,
      status: 'sent',
      packageTierId: builderTierId,
      packageTierName: builderPreview.tier?.name[client.preferredLanguage] || 'Webapp Package',
      items: builderPreview.items,
      subtotalVnd: builderPreview.subtotalVnd,
      subtotalUsd: builderPreview.subtotalUsd,
      discountVnd: builderPreview.discountVnd,
      discountUsd: builderPreview.discountUsd,
      voucherCode: builderPreview.matchedVoucher?.code || undefined,
      appliedFastAction48h: builderApply48h,
      appliedFlashSale: !builderApply48h && builderApplyFlashSale,
      taxPercent: builderTaxPercent,
      taxVnd: builderPreview.taxVnd,
      taxUsd: builderPreview.taxUsd,
      totalVnd: builderPreview.totalVnd,
      totalUsd: builderPreview.totalUsd,
      milestoneTemplate: builderSplit,
      milestones,
      sourceHandoverMode: builderHandoverMode,
      includesLifetimeCoreWarranty: hasLifetime,
      upgradeQuotaMaxRequests: hasAnnualUpgrade ? builderMaxReq : 0,
      upgradeQuotaMaxFeatures: hasAnnualUpgrade ? builderMaxFeat : 0,
      deliveryTimeline: builderPreview.tier?.deliveryDays || '7–14 days',
      customTermsNote: builderNotes.trim(),
      createdAt: nowIso,
      updatedAt: nowIso,
      source: isAdmin && client.source === 'firestore' ? 'firestore' : 'mock',
    };

    const firstMs = milestones[0];
    const firstInvoice: AgencyInvoiceRecord = {
      id: firstInvoiceId,
      invoiceNumber: firstInvoiceNumber,
      contractId,
      contractNumber,
      clientId: client.id,
      clientName: client.fullName,
      brandName: client.brandName,
      clientEmail: client.email,
      milestoneLabel: firstMs.label[client.preferredLanguage],
      language: client.preferredLanguage,
      currency: client.preferredCurrency,
      issueDate: today,
      dueDate: due3,
      status: 'issued',
      items: [
        {
          id: `inv_li_${Date.now()}`,
          title: `${firstMs.label[client.preferredLanguage]} — ${contractNumber} (${newContract.packageTierName})`,
          category: 'package',
          quantity: 1,
          unitPriceVnd: firstMs.amountVnd,
          unitPriceUsd: firstMs.amountUsd,
          totalVnd: firstMs.amountVnd,
          totalUsd: firstMs.amountUsd,
        },
      ],
      subtotalVnd: firstMs.amountVnd,
      subtotalUsd: firstMs.amountUsd,
      discountVnd: 0,
      discountUsd: 0,
      taxPercent: 0,
      taxVnd: 0,
      taxUsd: 0,
      totalVnd: firstMs.amountVnd,
      totalUsd: firstMs.amountUsd,
      paidAmountVnd: 0,
      paidAmountUsd: 0,
      notes:
        client.preferredCurrency === 'USD'
          ? 'Pay via Apple Pay, Google Pay (Stripe), PayPal, Wise USD, or VietQR.'
          : 'Thanh toán qua VietQR Napas 247, MoMo hoặc Apple Pay / Google Pay / Stripe.',
      createdAt: nowIso,
      updatedAt: nowIso,
      source: newContract.source,
    };

    await saveAgencyContract(newContract);
    await saveAgencyInvoice(firstInvoice);

    if (hasAnnualUpgrade) {
      await saveAgencyClient({
        ...client,
        selectedTierId: builderTierId,
        activeCarePlanIds: builderCareIds,
        devOps: {
          ...client.devOps,
          sourceHandoverMode: builderHandoverMode,
        },
        upgradeQuota: {
          ...client.upgradeQuota,
          enabled: true,
          maxRequestsPerYear: builderMaxReq,
          maxFeaturesPerYear: builderMaxFeat,
        },
      });
    }

    setSelectedContractId(contractId);
    setSelectedInvoiceId(firstInvoiceId);
    setSubView('contracts');
    onNotify(
      isEn
        ? `Generated Contract ${contractNumber} & Milestone 1 Invoice ${firstInvoiceNumber}!`
        : `Đã tạo Hợp đồng ${contractNumber} & Hóa đơn Đợt 1 (${firstInvoiceNumber}) và đồng bộ lên Cổng Khách Hàng!`
    );
  };

  const handleMarkInvoiceStatus = async (
    inv: AgencyInvoiceRecord,
    nextStatus: InvoiceStatus,
    rail?: PaymentRailUsed
  ) => {
    const isPaid = nextStatus === 'paid';
    const nextInv: AgencyInvoiceRecord = {
      ...inv,
      status: nextStatus,
      paidAmountVnd: isPaid ? inv.totalVnd : nextStatus === 'deposit_paid' ? Math.round(inv.totalVnd / 2) : 0,
      paidAmountUsd: isPaid ? inv.totalUsd : nextStatus === 'deposit_paid' ? Math.round(inv.totalUsd / 2) : 0,
      paymentRailUsed: rail || inv.paymentRailUsed || (inv.currency === 'USD' ? 'apple_pay' : 'vietqr'),
      paidAt: isPaid ? new Date().toISOString() : inv.paidAt,
    };
    await saveAgencyInvoice(nextInv);

    if (isPaid) {
      const client = agencyClients.find((c) => c.id === inv.clientId);
      if (client && (client.stage === 'lead' || client.stage === 'demo_viewed')) {
        await saveAgencyClient({ ...client, stage: 'purchased' });
      }
    }
    onNotify(
      isEn
        ? `Invoice ${inv.invoiceNumber} updated to ${nextStatus}.`
        : `Đã cập nhật Hóa đơn ${inv.invoiceNumber} sang trạng thái ${nextStatus}.`
    );
  };

  const toggleId = (list: string[], id: string, setter: (next: string[]) => void) => {
    if (list.includes(id)) setter(list.filter((x) => x !== id));
    else setter([...list, id]);
  };

  return (
    <div className="space-y-6">
      {/* Top Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="inline-flex rounded-lg border border-slate-200 bg-[#F8FAFC] p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubView('contracts')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold whitespace-nowrap ${
              subView === 'contracts' ? 'bg-[#0B192C] text-white' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>
              {isEn ? 'Contracts' : 'Hợp đồng'} ({agencyContracts.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('invoices')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold whitespace-nowrap ${
              subView === 'invoices' ? 'bg-[#0B192C] text-white' : 'text-slate-600 hover:text-[#0B192C]'
            }`}
          >
            <Receipt className="h-3.5 w-3.5" />
            <span>
              {isEn ? 'Google-Style Invoices' : 'Hóa đơn chuẩn Google'} ({agencyInvoices.length})
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSubView('builder')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="h-3.5 w-3.5" />
          <span>{isEn ? 'Auto-Generate Contract + Invoice' : 'Tạo Hợp đồng & Hóa đơn Tự động'}</span>
        </button>
      </div>

      {/* VIEW 1: Auto Contract Builder */}
      {subView === 'builder' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-5 text-xs">
            <h2 className="font-display text-base font-extrabold text-[#0B192C]">
              {isEn
                ? 'Auto-Contract Builder (Synced with Demo & Pricing)'
                : 'Trình tạo Hợp đồng Tự động từ Demo & Bảng giá'}
            </h2>

            {/* Step A: Client & Core Tier */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">
                  {isEn ? 'Select CRM Client' : 'Chọn Khách hàng CRM'}
                </label>
                <select
                  value={builderClientId}
                  onChange={(e) => setBuilderClientId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {agencyClients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.brandName} — {c.fullName} ({c.preferredCurrency})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">
                  {isEn ? 'Core Package Tier' : 'Chọn Gói Thiết kế Chính'}
                </label>
                <select
                  value={builderTierId}
                  onChange={(e) => setBuilderTierId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {agencyCommerce.packages
                    .filter((p) => p.enabled)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name[lang]} — {formatVnd(p.priceVnd)} / {formatUsd(p.priceUsd)}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Step B: Add-ons */}
            <div>
              <p className="font-semibold text-[#0B192C] mb-2">
                {isEn ? 'Modular Add-ons' : 'Tính năng mở rộng (Add-ons)'}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {agencyCommerce.addons
                  .filter((a) => a.enabled)
                  .map((addon) => (
                    <label
                      key={addon.id}
                      className={`flex items-start gap-2 rounded-lg border p-3 cursor-pointer ${
                        builderAddonIds.includes(addon.id)
                          ? 'border-[#0B192C] bg-[#F8FAFC]'
                          : 'border-slate-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={builderAddonIds.includes(addon.id)}
                        onChange={() => toggleId(builderAddonIds, addon.id, setBuilderAddonIds)}
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0B192C]">{addon.name[lang]}</p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          +{formatVnd(addon.priceVnd)} / {formatUsd(addon.priceUsd)}
                        </p>
                      </div>
                    </label>
                  ))}
              </div>
            </div>

            {/* Step C: Care, Upgrade Quota & Lifetime Warranty */}
            <div>
              <p className="font-semibold text-[#0B192C] mb-2">
                {isEn
                  ? 'Post-Sale Care, Upgrade Quota & Lifetime Warranty'
                  : 'Dịch vụ Sau bán hàng, Nâng cấp Năm & Bảo hành Trọn đời'}
              </p>
              <div className="space-y-2">
                {agencyCommerce.carePlans
                  .filter((c) => c.enabled)
                  .map((plan) => (
                    <label
                      key={plan.id}
                      className={`flex items-start justify-between gap-3 rounded-lg border p-3 cursor-pointer ${
                        builderCareIds.includes(plan.id)
                          ? 'border-[#0B192C] bg-[#F8FAFC]'
                          : 'border-slate-200'
                      }`}
                    >
                      <span className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          checked={builderCareIds.includes(plan.id)}
                          onChange={() => toggleId(builderCareIds, plan.id, setBuilderCareIds)}
                          className="mt-0.5"
                        />
                        <span>
                          <span className="block font-semibold text-[#0B192C]">{plan.name[lang]}</span>
                          <span className="text-[11px] text-slate-500">{plan.summary[lang]}</span>
                        </span>
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#0B192C] shrink-0 tabular-nums">
                        {plan.priceVnd === 0
                          ? isEn
                            ? 'Bundled'
                            : 'Đi kèm'
                          : `${formatVnd(plan.priceVnd)} / ${formatUsd(plan.priceUsd)}`}
                      </span>
                    </label>
                  ))}
              </div>

              {builderCareIds.includes('care_annual_upgrade') && (
                <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {isEn ? 'Max Enhancement Requests / Year' : 'Số yêu cầu cải tiến tối đa / năm'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={builderMaxReq}
                      onChange={(e) => setBuilderMaxReq(Number(e.target.value) || 6)}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {isEn ? 'Max New Feature Modules / Year' : 'Số tính năng mới tối đa / năm'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={builderMaxFeat}
                      onChange={(e) => setBuilderMaxFeat(Number(e.target.value) || 2)}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Step D: Handover Policy, Milestones & Promos */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">
                  {isEn ? 'Source Code Handover Policy' : 'Chính sách Bàn giao Mã nguồn'}
                </label>
                <select
                  value={builderHandoverMode}
                  onChange={(e) => setBuilderHandoverMode(e.target.value as SourceHandoverMode)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="managed_escrow">
                    {isEn
                      ? 'Studio Managed + GitHub Handover on 100% Settlement'
                      : 'Studio vận hành + Bàn giao GitHub khi tất toán 100%'}
                  </option>
                  <option value="full_handover">
                    {isEn
                      ? 'Full Ownership Transfer (GitHub + Deploy Guide)'
                      : 'Bàn giao Toàn quyền Repo + Hướng dẫn tự Deploy'}
                  </option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#0B192C] mb-1">
                  {isEn ? 'Milestone Payment Split' : 'Lịch Chia mốc Thanh toán'}
                </label>
                <select
                  value={builderSplit}
                  onChange={(e) => setBuilderSplit(e.target.value as MilestoneSplitTemplate)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="split_50_50">50% Cọc / 50% Bàn giao & Mã nguồn</option>
                  <option value="split_40_40_20">40% Cọc / 40% UAT / 20% Golive</option>
                  <option value="full_100">100% Trọn gói 1 lần</option>
                </select>
              </div>
            </div>

            {/* Promotions & Tax */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 border-t border-slate-200 pt-4">
              <label className="flex items-center gap-2 font-medium text-[#0B192C]">
                <input
                  type="checkbox"
                  checked={builderApply48h}
                  onChange={(e) => {
                    setBuilderApply48h(e.target.checked);
                    if (e.target.checked) setBuilderApplyFlashSale(false);
                  }}
                />
                <span>
                  {isEn
                    ? `48h Demo Offer (-${agencyCommerce.fastAction48h.discountPercent}%)`
                    : `Ưu đãi 48h sau Demo (-${agencyCommerce.fastAction48h.discountPercent}%)`}
                </span>
              </label>

              <label className="flex items-center gap-2 font-medium text-[#0B192C]">
                <input
                  type="checkbox"
                  checked={builderApplyFlashSale}
                  onChange={(e) => {
                    setBuilderApplyFlashSale(e.target.checked);
                    if (e.target.checked) setBuilderApply48h(false);
                  }}
                />
                <span>
                  {isEn
                    ? `Flash Sale Slot (-${agencyCommerce.flashSale.discountPercent}%)`
                    : `Suất Flash Sale (-${agencyCommerce.flashSale.discountPercent}%)`}
                </span>
              </label>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={builderVoucherCode}
                  onChange={(e) => setBuilderVoucherCode(e.target.value.toUpperCase())}
                  placeholder={isEn ? 'Voucher (FRIEND10)' : 'Mã Voucher (FRIEND10)'}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs uppercase"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'VAT / Tax (%)' : 'Thuế VAT (%)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={builderTaxPercent}
                  onChange={(e) => setBuilderTaxPercent(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Custom Contract Note' : 'Ghi chú điều khoản riêng'}
                </label>
                <input
                  type="text"
                  value={builderNotes}
                  onChange={(e) => setBuilderNotes(e.target.value)}
                  placeholder={isEn ? 'e.g. Includes 3 bonus maintenance months' : 'VD: Tặng thêm 3 tháng bảo trì Edge'}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
            </div>
          </div>

          {/* Live Summary Sticky Card */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-xs">
            <h3 className="font-display text-sm font-bold text-[#0B192C]">
              {isEn ? 'Live Contract Pricing Summary' : 'Tổng hợp Báo giá & Hợp đồng'}
            </h3>
            <div className="divide-y divide-slate-200">
              {builderPreview.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-2 py-2">
                  <span className="text-slate-700">{item.title}</span>
                  <span className="font-mono font-semibold text-[#0B192C] shrink-0 tabular-nums">
                    {formatVnd(item.totalVnd)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 border-t border-slate-200 pt-3">
              <div className="flex justify-between text-slate-600">
                <span>{isEn ? 'Subtotal' : 'Tạm tính'}</span>
                <span className="font-mono tabular-nums">
                  {formatVnd(builderPreview.subtotalVnd)} ({formatUsd(builderPreview.subtotalUsd)})
                </span>
              </div>
              {builderPreview.discountVnd > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>{isEn ? 'Incentives / Voucher' : 'Ưu đãi áp dụng'}</span>
                  <span className="font-mono tabular-nums">
                    -{formatVnd(builderPreview.discountVnd)} (-{formatUsd(builderPreview.discountUsd)})
                  </span>
                </div>
              )}
              {builderPreview.taxVnd > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>VAT ({builderTaxPercent}%)</span>
                  <span className="font-mono tabular-nums">{formatVnd(builderPreview.taxVnd)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-300 pt-2.5 text-sm font-extrabold text-[#0B192C]">
                <span>{isEn ? 'Grand Total' : 'Tổng cộng'}</span>
                <span className="font-mono tabular-nums">
                  {formatVnd(builderPreview.totalVnd)} · {formatUsd(builderPreview.totalUsd)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleGenerateContractAndInvoices()}
              className="w-full rounded-lg bg-[#C8102E] px-4 py-3 text-xs font-bold text-white hover:bg-[#A50D26]"
            >
              {isEn
                ? 'Generate Contract + Milestone 1 Invoice & Sync Portal'
                : 'Xuất Hợp đồng + Hóa đơn Đợt 1 & Đồng bộ Cổng Khách Hàng'}
            </button>
          </div>
        </div>
      )}

      {/* VIEW 2: Contracts List + Document Preview */}
      {subView === 'contracts' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 overflow-hidden">
            {agencyContracts.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                {isEn ? 'No contracts generated yet.' : 'Chưa có hợp đồng nào.'}
              </p>
            ) : (
              agencyContracts.map((ctr) => {
                const selected = activeContract?.id === ctr.id;
                return (
                  <button
                    key={ctr.id}
                    type="button"
                    onClick={() => setSelectedContractId(ctr.id)}
                    className={`w-full p-4 text-left transition-colors ${
                      selected ? 'bg-[#0B192C] text-white' : 'bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold">{ctr.contractNumber}</span>
                      <span className={`text-[11px] font-semibold ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                        {ctr.status}
                      </span>
                    </div>
                    <p className="mt-1 font-display text-sm font-bold truncate">{ctr.brandName}</p>
                    <p className={`mt-1 font-mono text-xs tabular-nums ${selected ? 'text-slate-200' : 'text-slate-600'}`}>
                      {formatVnd(ctr.totalVnd)} · {formatUsd(ctr.totalUsd)}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8 space-y-4">
            {activeContract ? (
              <>
                <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#0B192C]">
                      {isEn ? 'Contract Status:' : 'Trạng thái Hợp đồng:'}
                    </span>
                    {(['draft', 'sent', 'accepted', 'completed'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          void saveAgencyContract({ ...activeContract, status: st });
                          onNotify(`${activeContract.contractNumber} → ${st}`);
                        }}
                        className={`rounded-md px-2.5 py-1 font-semibold ${
                          activeContract.status === st
                            ? 'bg-[#0B192C] text-white'
                            : 'border border-slate-200 text-slate-600 hover:border-[#0B192C]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void deleteAgencyContract(activeContract.id);
                      onNotify(isEn ? 'Contract deleted.' : 'Đã xóa hợp đồng.');
                    }}
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-[#C8102E]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Delete' : 'Xóa'}</span>
                  </button>
                </div>

                <ContractDocumentView
                  contract={activeContract}
                  clientName={activeContract.clientName}
                  brandName={activeContract.brandName}
                  demoUrl={activeContract.demoUrl}
                  gateway={agencyCommerce.paymentGateways}
                  lang={lang}
                  acceptedByName={activeContract.clientAcceptedName}
                  acceptedAt={activeContract.clientAcceptedAt}
                />
              </>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                {isEn ? 'Select a contract or click Auto-Generate above.' : 'Chọn một hợp đồng hoặc bấm Tạo tự động.'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 3: Google-Style Invoices List + Interactive Payment Preview */}
      {subView === 'invoices' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 overflow-hidden">
            {agencyInvoices.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                {isEn ? 'No invoices yet.' : 'Chưa có hóa đơn nào.'}
              </p>
            ) : (
              agencyInvoices.map((inv) => {
                const selected = activeInvoice?.id === inv.id;
                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => setSelectedInvoiceId(inv.id)}
                    className={`w-full p-4 text-left transition-colors ${
                      selected ? 'bg-[#0B192C] text-white' : 'bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold">{inv.invoiceNumber}</span>
                      <span
                        className={`text-[11px] font-semibold ${
                          selected
                            ? 'text-slate-300'
                            : inv.status === 'paid'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </div>
                    <p className="mt-1 font-display text-sm font-bold truncate">{inv.brandName}</p>
                    <p className={`mt-1 font-mono text-xs tabular-nums ${selected ? 'text-slate-200' : 'text-slate-600'}`}>
                      {formatVnd(inv.totalVnd)} · {formatUsd(inv.totalUsd)}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8 space-y-4">
            {activeInvoice ? (
              <>
                <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleMarkInvoiceStatus(activeInvoice, 'paid', 'vietqr')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{isEn ? 'Mark Paid (VietQR)' : 'Xác nhận Đã thanh toán (VietQR)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMarkInvoiceStatus(activeInvoice, 'paid', 'apple_pay')}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0B192C] px-3 py-1.5 font-semibold text-white hover:bg-[#132845] whitespace-nowrap"
                    >
                      <span>{isEn ? 'Mark Paid (Apple/Google Pay)' : 'Đã thanh toán (Apple/Google Pay)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMarkInvoiceStatus(activeInvoice, 'issued')}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-700 hover:border-[#0B192C]"
                    >
                      {isEn ? 'Set Pending' : 'Chờ thanh toán'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void deleteAgencyInvoice(activeInvoice.id);
                      onNotify(isEn ? 'Invoice deleted.' : 'Đã xóa hóa đơn.');
                    }}
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-[#C8102E]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Delete' : 'Xóa'}</span>
                  </button>
                </div>

                <InvoiceDocumentView
                  invoice={activeInvoice}
                  clientName={activeInvoice.clientName}
                  brandName={activeInvoice.brandName}
                  clientEmail={activeInvoice.clientEmail}
                  contractNumber={activeInvoice.contractNumber}
                  gateway={agencyCommerce.paymentGateways}
                  lang={lang}
                  onNotify={onNotify}
                />
              </>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                {isEn ? 'Select an invoice to view.' : 'Chọn một hóa đơn để xem.'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
