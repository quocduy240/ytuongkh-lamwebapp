import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Clock,
  Code2,
  ExternalLink,
  FileCheck2,
  Gift,
  Loader2,
  Receipt,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  getClientPortalFromFirestore,
  submitClientPortalAcceptance,
  submitClientPortalUpgradeRequest,
} from '../../services/agencyFirestoreService';
import {
  ClientPortalContractSummary,
  ClientPortalInvoiceSummary,
  ClientPortalSnapshot,
  PaymentRailUsed,
} from '../../types/agency';
import { APP_DOMAIN, Language } from '../../types/ideaForm';
import {
  formatUsd,
  formatVnd,
  getSourceHandoverLabel,
  getStageLabel,
  isSafeHttpsUrl,
} from '../../utils/agencyHelpers';
import { ContractDocumentView } from '../agency/ContractDocumentView';
import { InvoiceDocumentView } from '../agency/InvoiceDocumentView';
import {
  PaymentIntentPayload,
  PaymentMethodSelector,
} from './PaymentMethodSelector';
import {
  PaymentProviderKind,
  PaymentStatusEvent,
  PaymentStatusHandler,
} from './PaymentStatusHandler';
import { PaymentHistory } from './PaymentHistory';
import { ReferralDashboard } from './ReferralDashboard';
import { ReferralPerformanceTab } from './ReferralPerformanceTab';

interface ClientPortalPageProps {
  portalToken: string;
  onExit?: () => void;
}

interface PublicDemoProgressEvent {
  id: string;
  category: string;
  title: string;
  content: string;
  eventAt: string;
  versionTag: string;
}

interface PublicDemoProgressPayload {
  projectCode: string;
  requestCode: string;
  brandName: string;
  industry: string;
  stage: string;
  stageLabelVi: string;
  demoUrl: string;
  liveUrl: string;
  targetLaunchDate: string;
  packageScope: string;
  createdAt: string;
  updatedAt: string;
  publicEvents: PublicDemoProgressEvent[];
}

const DEMO_STAGE_STEPS: Array<{ key: string; vi: string; en: string }> = [
  { key: 'intake', vi: 'Tiếp nhận', en: 'Intake' },
  { key: 'consulting', vi: 'Tư vấn', en: 'Consult' },
  { key: 'demo', vi: 'Dựng Demo', en: 'Build Demo' },
  { key: 'deposit', vi: 'Chốt & Cọc', en: 'Deposit' },
  { key: 'in_progress', vi: 'Triển khai', en: 'Build' },
  { key: 'handed_over', vi: 'Bàn giao', en: 'Launch' },
];

function resolveStageIndex(stage: string): number {
  if (stage === 'maintenance') return 5;
  const idx = DEMO_STAGE_STEPS.findIndex((s) => s.key === stage);
  return idx >= 0 ? idx : 0;
}

/**
 * Builds an invoice-compatible payment summary from a pending contract's next unpaid milestone
 * (or full contract balance) so PaymentMethodSelector works even before a formal invoice is issued.
 */
function buildContractPaymentSummary(
  contract: ClientPortalContractSummary,
  lang: Language
): ClientPortalInvoiceSummary {
  const nextMilestone = contract.milestones.find((m) => !m.paid);
  const amountVnd = nextMilestone ? nextMilestone.amountVnd : contract.totalVnd;
  const amountUsd = nextMilestone ? nextMilestone.amountUsd : contract.totalUsd;
  const issueDate = contract.createdAt
    ? contract.createdAt.slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  return {
    id: `contract_pay_${contract.id}`,
    invoiceNumber: contract.contractNumber,
    milestoneLabel: nextMilestone
      ? `${nextMilestone.label[lang]} (${nextMilestone.percent}%)`
      : contract.packageTierName,
    issueDate,
    dueDate: issueDate,
    status: 'issued',
    currency: contract.currency,
    items: contract.items,
    subtotalVnd: amountVnd,
    subtotalUsd: amountUsd,
    discountVnd: 0,
    discountUsd: 0,
    taxPercent: 0,
    taxVnd: 0,
    taxUsd: 0,
    totalVnd: amountVnd,
    totalUsd: amountUsd,
    paidAmountVnd: 0,
    paidAmountUsd: 0,
    notes: contract.customTermsNote || '',
  };
}

export function ClientPortalPage({ portalToken, onExit }: ClientPortalPageProps) {
  const {
    lang,
    setLang,
    agencyCommerce,
    findClientPortalInMemory,
    applyClientPortalLocalAcceptance,
    applyClientPortalLocalUpgradeNote,
    applyClientPortalLocalPayment,
  } = useAppContext();
  const isEn = lang === 'en';

  const [snapshot, setSnapshot] = useState<ClientPortalSnapshot | null>(null);
  const [demoProgress, setDemoProgress] = useState<PublicDemoProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<
    'contract' | 'invoices' | 'warranty' | 'referral' | 'referral_analytics'
  >('contract');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [signerName, setSignerName] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [upgradeNote, setUpgradeNote] = useState('');
  const [sendingUpgrade, setSendingUpgrade] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [paymentStatusEvent, setPaymentStatusEvent] = useState<PaymentStatusEvent | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2800);
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const [remote, progressRes] = await Promise.all([
        getClientPortalFromFirestore(portalToken).catch(() => null),
        fetch(`/api/crm/public/progress/${encodeURIComponent(portalToken)}`)
          .then(async (res) => {
            if (!res.ok) return null;
            const json = (await res.json()) as {
              ok?: boolean;
              progress?: PublicDemoProgressPayload;
            };
            return json.ok && json.progress ? json.progress : null;
          })
          .catch(() => null),
      ]);

      const resolved = remote || findClientPortalInMemory(portalToken);
      if (active) {
        setSnapshot(resolved);
        setDemoProgress(progressRes);
        const firstPending = resolved?.invoices?.find(
          (inv) => inv.status !== 'paid' && inv.status !== 'void'
        );
        const initialInvoice = firstPending || resolved?.invoices?.[0];
        if (initialInvoice) {
          setSelectedInvoiceId(initialInvoice.id);
        }
        if (resolved?.clientDisplayName) {
          setSignerName(resolved.clientDisplayName);
        }
        setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [portalToken, findClientPortalInMemory]);

  const handleAcceptContract = async () => {
    if (!snapshot || !signerName.trim()) {
      showToast(
        isEn ? 'Please enter your full name to confirm.' : 'Vui lòng nhập họ tên đại diện để xác nhận.'
      );
      return;
    }
    setAccepting(true);
    const nowIso = new Date().toISOString();
    await submitClientPortalAcceptance(portalToken, signerName.trim());
    applyClientPortalLocalAcceptance(portalToken, signerName.trim());
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            clientAcceptedContract: true,
            clientAcceptedAt: nowIso,
            clientAcceptedName: signerName.trim(),
          }
        : prev
    );
    setAccepting(false);
    showToast(
      isEn
        ? 'Contract digitally accepted! Proceed to Milestone 1 invoice.'
        : 'Đã xác nhận Hợp đồng điện tử thành công! Bạn có thể thanh toán Đợt 1 ngay.'
    );
  };

  const handleSubmitUpgradeNote = async () => {
    if (!snapshot || !upgradeNote.trim()) return;
    setSendingUpgrade(true);
    const nowIso = new Date().toISOString();
    await submitClientPortalUpgradeRequest(portalToken, upgradeNote.trim());
    applyClientPortalLocalUpgradeNote(portalToken, upgradeNote.trim());
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            clientUpgradeRequestNote: upgradeNote.trim(),
            clientUpgradeRequestedAt: nowIso,
          }
        : prev
    );
    setUpgradeNote('');
    setSendingUpgrade(false);
    showToast(
      isEn
        ? 'Upgrade request received by Studio team!'
        : 'Đã gửi yêu cầu nâng cấp đến đội ngũ kỹ thuật Studio!'
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <Loader2 className="h-6 w-6 animate-spin text-[#0B192C]" />
      </div>
    );
  }

  // Phase 2.3: Standalone 6-Stage Demo 24–48h Progress Tracker (available immediately after form submission)
  if (!snapshot && demoProgress) {
    const activeStageIdx = resolveStageIndex(demoProgress.stage);
    const hasDemoUrl = isSafeHttpsUrl(demoProgress.demoUrl);
    const hasLiveUrl = isSafeHttpsUrl(demoProgress.liveUrl);

    return (
      <div className="min-h-screen bg-[#FAFBFD] text-[#0B192C]">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              {onExit && (
                <button
                  type="button"
                  onClick={onExit}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Back' : 'Trang chủ'}</span>
                </button>
              )}
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C8102E]">
                  {isEn ? 'DEMO 24–48H PROGRESS TRACKER' : 'THEO DÕI TIẾN ĐỘ BẢN DEMO 24–48H'}
                </p>
                <h1 className="truncate font-display text-sm sm:text-base font-extrabold text-[#0B192C]">
                  {demoProgress.brandName || demoProgress.projectCode}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLang('vi')}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  lang === 'vi' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  lang === 'en' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
          {/* Header Meta Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{demoProgress.stageLabelVi}</span>
                </div>
                <h2 className="mt-3 font-display text-xl sm:text-2xl font-extrabold text-[#0B192C]">
                  {demoProgress.brandName}
                </h2>
                <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  {demoProgress.projectCode}
                  {demoProgress.requestCode ? ` · ${demoProgress.requestCode}` : ''}
                  {demoProgress.industry ? ` · ${demoProgress.industry}` : ''}
                </p>
              </div>

              {(hasDemoUrl || hasLiveUrl) && (
                <div className="flex flex-wrap gap-2">
                  {hasDemoUrl && (
                    <a
                      href={demoProgress.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#C8102E] px-4 py-2 text-xs font-bold text-white hover:bg-[#A50D26]"
                    >
                      <span>{isEn ? 'Open Interactive Demo' : 'Mở bản Demo tương tác'}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {hasLiveUrl && (
                    <a
                      href={demoProgress.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0B192C] px-4 py-2 text-xs font-bold text-white hover:bg-[#132845]"
                    >
                      <span>{isEn ? 'Open Live Site' : 'Mở Website chính thức'}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </div>

            {demoProgress.packageScope && (
              <p className="mt-4 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <strong className="font-semibold text-[#0B192C]">
                  {isEn ? 'Estimated Scope: ' : 'Phạm vi dự kiến: '}
                </strong>
                {demoProgress.packageScope}
              </p>
            )}

            {/* 6-Stage Visual Stepper */}
            <div className="mt-6">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                {isEn ? '6-STAGE PRODUCTION PIPELINE' : 'LỘ TRÌNH 6 CHẶNG MINH BẠCH'}
              </p>
              <ol className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                {DEMO_STAGE_STEPS.map((step, idx) => {
                  const isDone = idx < activeStageIdx;
                  const isCurrent = idx === activeStageIdx;
                  return (
                    <li
                      key={step.key}
                      className={`rounded-xl border p-3 transition-colors ${
                        isCurrent
                          ? 'border-[#0B192C] bg-[#0B192C] text-white'
                          : isDone
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                            : 'border-slate-200 bg-white text-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] font-bold opacity-80">
                          0{idx + 1}
                        </span>
                        {isDone && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        )}
                      </div>
                      <p className="mt-1.5 font-display text-xs font-bold leading-snug">
                        {isEn ? step.en : step.vi}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>

          {/* Sanitized Public Milestones Timeline */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-xs">
            <h3 className="font-display text-base font-bold text-[#0B192C]">
              {isEn ? 'Live Project Updates' : 'Nhật ký cập nhật tiến độ công khai'}
            </h3>
            {demoProgress.publicEvents.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                {isEn
                  ? 'Your project brief has been received. Our studio architect is preparing your interactive Demo right now.'
                  : 'Hồ sơ của bạn đã được tiếp nhận. Đội ngũ kỹ thuật đang lên khung giao diện và dựng bản Demo tương tác 0đ trong 24–48 giờ tới.'}
              </p>
            ) : (
              <ol className="mt-4 space-y-3">
                {demoProgress.publicEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-display text-sm font-bold text-[#0B192C]">{ev.title}</p>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {ev.eventAt ? new Date(ev.eventAt).toLocaleString(isEn ? 'en-US' : 'vi-VN') : ''}
                      </span>
                    </div>
                    {ev.content && (
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{ev.content}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}

            <div className="mt-6 flex items-center gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-500">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                {isEn
                  ? `Private read-only tracker · Personal contact details are never exposed on this page (${APP_DOMAIN}).`
                  : `Trang theo dõi chỉ đọc bảo mật · Thông tin liên hệ cá nhân (SĐT/Email) hoàn toàn không hiển thị công khai trên link này (${APP_DOMAIN}).`}
              </span>
            </div>
          </section>
        </main>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] p-6 text-center">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8">
          <h1 className="font-display text-xl font-extrabold text-[#0B192C]">
            {isEn ? 'Client Portal Link Not Found' : 'Không tìm thấy Cổng Khách Hàng'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {isEn
              ? 'This private link may be invalid or not yet synced. Please contact the Studio team to receive your latest portal URL.'
              : 'Đường dẫn riêng này chưa hợp lệ hoặc chưa được đồng bộ. Vui lòng liên hệ Studio để nhận lại link Cổng Khách Hàng.'}
          </p>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{isEn ? 'Back to Portal' : 'Quay về trang chính'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const pendingInvoices = snapshot.invoices.filter(
    (inv) => inv.status !== 'paid' && inv.status !== 'void'
  );
  const activeInvoice =
    snapshot.invoices.find((i) => i.id === selectedInvoiceId) ||
    pendingInvoices[0] ||
    snapshot.invoices[0] ||
    null;

  const hasPendingContract = Boolean(
    snapshot.activeContract &&
      snapshot.activeContract.status !== 'completed' &&
      snapshot.activeContract.status !== 'cancelled' &&
      (snapshot.activeContract.milestones.length === 0 ||
        snapshot.activeContract.milestones.some((m) => !m.paid))
  );

  const contractFallbackInvoice =
    hasPendingContract && snapshot.activeContract
      ? buildContractPaymentSummary(snapshot.activeContract, lang)
      : null;

  // Primary payment target for pending contract / unpaid invoice checkout
  const pendingPaymentTarget = pendingInvoices[0] || contractFallbackInvoice;
  const invoicesTabPaymentTarget = activeInvoice || contractFallbackInvoice;

  const handlePaymentMethodSelected = (method: PaymentRailUsed) => {
    const labelMap: Record<PaymentRailUsed, string> = {
      vietqr: 'VietQR',
      momo: 'MoMo',
      apple_pay: 'Apple Pay',
      google_pay: 'Google Pay',
      stripe_card: 'Stripe',
      paypal: 'PayPal',
      wise_swift: 'Wise / SWIFT',
      manual_bank: isEn ? 'Bank Transfer' : 'Chuyển khoản ngân hàng',
    };
    showToast(
      isEn
        ? `Selected ${labelMap[method]} payment method.`
        : `Đã chọn phương thức thanh toán ${labelMap[method]}.`
    );
  };

  const scrollToContractPayment = () => {
    const targetEl = document.getElementById('contract-payment-section');
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      setActiveTab('invoices');
    }
  };

  /**
   * Applies a completed Stripe or VietQR payment directly to ClientPortalPage snapshot state
   * and syncs with AppContext so invoices, contract milestones, and stage update immediately.
   */
  const applyCompletedPaymentToPortal = (completed: PaymentStatusEvent) => {
    const nowIso = completed.timestampIso || new Date().toISOString();

    setSnapshot((prev) => {
      if (!prev) return prev;

      const updatedInvoices = prev.invoices.map((inv) => {
        const isMatch =
          inv.id === completed.invoiceId || inv.invoiceNumber === completed.invoiceNumber;
        if (!isMatch) return inv;

        const nextPaidVnd = Math.min(
          inv.totalVnd,
          (inv.paidAmountVnd || 0) + (completed.amountVnd || 0)
        );
        const nextPaidUsd = Math.min(
          inv.totalUsd,
          Math.round(((inv.paidAmountUsd || 0) + (completed.amountUsd || 0)) * 100) / 100
        );
        const isFullySettled =
          completed.splitMode !== 'deposit_50' ||
          (inv.totalVnd > 0 && nextPaidVnd >= inv.totalVnd) ||
          (inv.totalUsd > 0 && nextPaidUsd >= inv.totalUsd);

        return {
          ...inv,
          paidAmountVnd: isFullySettled ? inv.totalVnd : nextPaidVnd,
          paidAmountUsd: isFullySettled ? inv.totalUsd : nextPaidUsd,
          status: isFullySettled ? ('paid' as const) : ('deposit_paid' as const),
          paymentRailUsed: completed.rail,
          paymentReference: completed.referenceId || inv.paymentReference,
          paidAt: nowIso,
        };
      });

      let updatedContract = prev.activeContract;
      if (updatedContract && updatedContract.status !== 'cancelled') {
        let markedOne = false;
        const nextMilestones = updatedContract.milestones.map((m) => {
          if (!m.paid && !markedOne) {
            markedOne = true;
            return { ...m, paid: true };
          }
          return m;
        });
        const allMilestonesPaid =
          nextMilestones.length > 0 && nextMilestones.every((m) => m.paid);
        updatedContract = {
          ...updatedContract,
          milestones: nextMilestones,
          status: allMilestonesPaid
            ? 'completed'
            : updatedContract.status === 'draft' || updatedContract.status === 'sent'
              ? 'accepted'
              : updatedContract.status,
        };
      }

      return {
        ...prev,
        stage: prev.stage === 'expansion' ? 'expansion' : 'purchased',
        activeContract: updatedContract,
        invoices: updatedInvoices,
        updatedAt: nowIso,
      };
    });

    applyClientPortalLocalPayment(portalToken, {
      invoiceId: completed.invoiceId,
      invoiceNumber: completed.invoiceNumber,
      amountVnd: completed.amountVnd,
      amountUsd: completed.amountUsd,
      rail: completed.rail,
      referenceId: completed.referenceId,
      splitMode: completed.splitMode,
    });
  };

  const handlePortalProcessPayment = async (intent: PaymentIntentPayload) => {
    const provider: PaymentProviderKind =
      intent.rail === 'vietqr' || intent.rail === 'momo' || intent.rail === 'manual_bank'
        ? 'vietqr'
        : 'stripe';
    const nowIso = new Date().toISOString();
    const referenceId =
      provider === 'vietqr'
        ? intent.memo
        : `cs_${intent.invoiceNumber.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}_${Date.now().toString(36)}`;

    setPaymentStatusEvent({
      status: 'pending_verification',
      provider,
      rail: intent.rail,
      invoiceId: intent.invoiceId,
      invoiceNumber: intent.invoiceNumber,
      currency: intent.currency,
      amountVnd: intent.amountVnd,
      amountUsd: intent.amountUsd,
      splitMode: intent.splitMode,
      referenceId,
      timestampIso: nowIso,
    });
  };

  const handleConfirmSettlement = (pendingEvent: PaymentStatusEvent) => {
    const completedEvent: PaymentStatusEvent = {
      ...pendingEvent,
      status: 'succeeded',
      timestampIso: new Date().toISOString(),
    };
    applyCompletedPaymentToPortal(completedEvent);
    setPaymentStatusEvent(completedEvent);
    showToast(
      isEn
        ? `Payment confirmed for ${completedEvent.invoiceNumber}! Client portal updated.`
        : `Đã xác nhận thanh toán cho ${completedEvent.invoiceNumber}! Hồ sơ Cổng Khách Hàng đã cập nhật.`
    );
  };

  const handleSimulatePaymentFailure = (pendingEvent: PaymentStatusEvent) => {
    const failedEvent: PaymentStatusEvent = {
      ...pendingEvent,
      status: 'failed',
      timestampIso: new Date().toISOString(),
    };
    setPaymentStatusEvent(failedEvent);
    showToast(
      isEn
        ? `Transaction could not be completed for ${failedEvent.invoiceNumber}. Please retry.`
        : `Giao dịch cho ${failedEvent.invoiceNumber} chưa hoàn tất. Vui lòng thử lại.`
    );
  };

  const handleReturnRedirectDetected = (redirectEvent: PaymentStatusEvent) => {
    if (redirectEvent.status === 'succeeded') {
      applyCompletedPaymentToPortal(redirectEvent);
      showToast(
        isEn
          ? `Stripe payment verified for ${redirectEvent.invoiceNumber}!`
          : `Đã xác thực thanh toán Stripe cho ${redirectEvent.invoiceNumber}!`
      );
    }
    setPaymentStatusEvent(redirectEvent);
  };

  const handleRetryPayment = () => {
    setPaymentStatusEvent(null);
    if (activeTab !== 'invoices') {
      scrollToContractPayment();
    }
  };

  const handleSelectHistoryInvoice = (invoiceId: string) => {
    setSelectedInvoiceId(invoiceId);
    window.setTimeout(() => {
      const el = document.getElementById('active-invoice-document');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 40);
  };

  const handlePayHistoryInvoice = (invoiceId: string) => {
    setSelectedInvoiceId(invoiceId);
    window.setTimeout(() => {
      const el = document.getElementById('invoices-payment-selector');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 40);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0B192C]">
      {/* Clean 3-Zone Top Bar */}
      <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-3.5 sm:px-6">
          <span className="font-display text-base font-extrabold tracking-tight text-[#0B192C] whitespace-nowrap shrink-0">
            {APP_DOMAIN}
          </span>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            {[
              { id: 'contract', label: isEn ? 'Contract' : 'Hợp đồng' },
              {
                id: 'invoices',
                label:
                  pendingInvoices.length > 0
                    ? `${isEn ? 'Invoices & Pay' : 'Hóa đơn & Thanh toán'} (${pendingInvoices.length})`
                    : isEn
                      ? 'Invoices & Pay'
                      : 'Hóa đơn & Thanh toán',
              },
              { id: 'warranty', label: isEn ? 'Warranty & Quota' : 'Bảo hành & Nâng cấp' },
              { id: 'referral', label: isEn ? 'Refer & Earn' : 'Giới thiệu bạn bè' },
              {
                id: 'referral_analytics',
                label: isEn ? 'Referral Analytics' : 'Hiệu suất Giới thiệu',
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id as typeof activeTab)}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === item.id ? 'text-[#C8102E]' : 'hover:text-[#0B192C]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="inline-flex rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLang('vi')}
                className={`rounded px-2 py-1 font-semibold ${
                  lang === 'vi' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded px-2 py-1 font-semibold ${
                  lang === 'en' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                }`}
              >
                EN
              </button>
            </div>
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{isEn ? 'Exit' : 'Thoát'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        {/* Project Executive Hero Header */}
        <section className="no-print rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-slate-500">
                {snapshot.clientCode} · {getStageLabel(snapshot.stage, lang)} · {snapshot.industry}
              </p>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#0B192C]">
                {snapshot.brandName}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                {isEn ? 'Private Client Workspace for' : 'Cổng quản trị dự án riêng dành cho'}{' '}
                <strong className="text-[#0B192C]">{snapshot.clientDisplayName}</strong>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {isSafeHttpsUrl(snapshot.demoSubdomainUrl) && (
                <a
                  href={snapshot.demoSubdomainUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white whitespace-nowrap"
                >
                  <span>{isEn ? 'Open Live Demo' : 'Mở bản Demo'}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {snapshot.productionDomain && (
                <a
                  href={
                    snapshot.productionDomain.startsWith('http')
                      ? snapshot.productionDomain
                      : `https://${snapshot.productionDomain}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap"
                >
                  <span>{snapshot.productionDomain}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>

          {/* 4-Metric Trust Strip */}
          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-200 pt-5 lg:grid-cols-4 text-xs">
            <div>
              <p className="text-slate-500">{isEn ? 'Lifetime Core Warranty' : 'Bảo hành Lõi Trọn đời'}</p>
              <p className="mt-1 font-mono font-bold text-emerald-700">
                {snapshot.lifetimeWarranty.active
                  ? snapshot.lifetimeWarranty.certificateCode
                  : isEn
                    ? 'Standard Support'
                    : 'Hỗ trợ theo yêu cầu'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">{isEn ? 'Source Code Handover' : 'Bàn giao Mã nguồn'}</p>
              <p className="mt-1 font-semibold text-[#0B192C]">
                {snapshot.sourceHandoverStatus === 'handed_over'
                  ? isEn
                    ? 'Handed Over (GitHub)'
                    : 'Đã bàn giao (GitHub)'
                  : isEn
                    ? 'Included on 100% Settlement'
                    : 'Bàn giao khi tất toán 100%'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">{isEn ? 'Annual Upgrade Quota' : 'Hạn mức Nâng cấp Năm'}</p>
              <p className="mt-1 font-mono font-bold text-[#0B192C] tabular-nums">
                {snapshot.upgradeQuota.usedRequests}/{snapshot.upgradeQuota.maxRequestsPerYear}{' '}
                {isEn ? 'req' : 'lượt'} · {snapshot.upgradeQuota.usedFeatures}/
                {snapshot.upgradeQuota.maxFeaturesPerYear} {isEn ? 'feat' : 'tính năng'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">{isEn ? 'Personal Referral Code' : 'Mã Giới thiệu Cá nhân'}</p>
              <p className="mt-1 font-mono font-bold text-[#C8102E]">{snapshot.referralCode}</p>
            </div>
          </div>

          {/* Mobile Tab Switcher */}
          <div className="mt-5 flex overflow-x-auto gap-1.5 border-t border-slate-200 pt-4 text-xs">
            {[
              { id: 'contract', icon: FileCheck2, label: isEn ? 'Contract' : 'Hợp đồng' },
              {
                id: 'invoices',
                icon: Receipt,
                label:
                  pendingInvoices.length > 0
                    ? `${isEn ? 'Invoices & Pay' : 'Hóa đơn & Thanh toán'} (${pendingInvoices.length})`
                    : isEn
                      ? 'Invoices & Pay'
                      : 'Hóa đơn & Thanh toán',
              },
              { id: 'warranty', icon: ShieldCheck, label: isEn ? 'Warranty & Upgrades' : 'Bảo hành & Nâng cấp' },
              { id: 'referral', icon: Gift, label: isEn ? 'Refer & Earn' : 'Giới thiệu Bạn bè' },
              {
                id: 'referral_analytics',
                icon: BarChart3,
                label: isEn ? 'Referral Analytics' : 'Hiệu suất Giới thiệu',
              },
            ].map((tItem) => {
              const Icon = tItem.icon;
              return (
                <button
                  key={tItem.id}
                  type="button"
                  onClick={() => setActiveTab(tItem.id as typeof activeTab)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    activeTab === tItem.id
                      ? 'bg-[#0B192C] text-white'
                      : 'bg-[#F8FAFC] text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tItem.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Global Stripe & VietQR Payment Status Handler */}
        <PaymentStatusHandler
          event={paymentStatusEvent}
          lang={lang}
          activeInvoice={invoicesTabPaymentTarget}
          onDismiss={() => setPaymentStatusEvent(null)}
          onRetry={handleRetryPayment}
          onConfirmSettlement={handleConfirmSettlement}
          onSimulateFailure={handleSimulatePaymentFailure}
          onReturnRedirectDetected={handleReturnRedirectDetected}
        />

        {/* TAB 1: Contract & Digital Acceptance */}
        {activeTab === 'contract' && (
          <div className="space-y-5">
            {snapshot.activeContract ? (
              <>
                {!snapshot.clientAcceptedContract && (
                  <div className="no-print rounded-xl border border-slate-200 bg-white p-5 flex flex-wrap items-end justify-between gap-4">
                    <div className="max-w-xl">
                      <h2 className="font-display text-sm font-bold text-[#0B192C]">
                        {isEn
                          ? 'Digital Contract Acceptance'
                          : 'Xác nhận Đồng ý Hợp đồng Điện tử'}
                      </h2>
                      <p className="mt-1 text-xs text-slate-600">
                        {isEn
                          ? 'Review the scope, Lifetime Core Warranty, and Source Code Handover terms below, then confirm with your full name to initiate kickoff.'
                          : 'Vui lòng xem kỹ phạm vi, điều khoản Bảo hành Lõi Trọn đời và Bàn giao mã nguồn bên dưới, sau đó nhập họ tên đại diện để xác nhận triển khai.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={signerName}
                        onChange={(e) => setSignerName(e.target.value)}
                        placeholder={isEn ? 'Full Name' : 'Họ tên người đại diện'}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
                      />
                      <button
                        type="button"
                        disabled={accepting}
                        onClick={() => void handleAcceptContract()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-bold text-white hover:bg-[#A50D26] whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {accepting
                            ? isEn
                              ? 'Confirming...'
                              : 'Đang xác nhận...'
                            : isEn
                              ? 'Confirm & Accept Contract'
                              : 'Xác nhận Đồng ý Hợp đồng'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {snapshot.clientAcceptedContract && pendingPaymentTarget && (
                  <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-3.5 text-xs text-emerald-950">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                      <p>
                        <strong className="font-semibold">
                          {isEn ? 'Contract Digitally Accepted' : 'Hợp đồng đã được xác nhận điện tử'}
                        </strong>
                        {snapshot.clientAcceptedName ? ` · ${snapshot.clientAcceptedName}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={scrollToContractPayment}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-1.5 font-semibold text-white hover:bg-[#132845] whitespace-nowrap shrink-0"
                    >
                      <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? 'Proceed to Payment' : 'Thanh toán Hóa đơn ngay'}</span>
                    </button>
                  </div>
                )}

                <ContractDocumentView
                  contract={snapshot.activeContract}
                  clientName={snapshot.clientDisplayName}
                  brandName={snapshot.brandName}
                  demoUrl={snapshot.demoSubdomainUrl}
                  gateway={agencyCommerce.paymentGateways}
                  lang={lang}
                  acceptedByName={snapshot.clientAcceptedName}
                  acceptedAt={snapshot.clientAcceptedAt}
                />

                {pendingPaymentTarget && (
                  <div id="contract-payment-section" className="no-print space-y-3 pt-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-base font-extrabold text-[#0B192C]">
                          {isEn
                            ? 'Payment Options for This Contract'
                            : 'Phương thức Thanh toán cho Hợp đồng này'}
                        </h2>
                        <p className="text-xs text-slate-600">
                          {isEn
                            ? `Pay via dynamic VietQR (Vietnam) or Apple Pay, Google Pay & Stripe (International) for ${pendingPaymentTarget.invoiceNumber}.`
                            : `Thanh toán nhanh qua VietQR tự động (Việt Nam) hoặc Apple Pay, Google Pay & Stripe (Quốc tế) cho ${pendingPaymentTarget.invoiceNumber}.`}
                        </p>
                      </div>
                      {snapshot.invoices.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('invoices')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                        >
                          <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isEn ? 'View Full Invoice' : 'Xem chi tiết Hóa đơn'}</span>
                        </button>
                      )}
                    </div>
                    <PaymentMethodSelector
                      invoice={pendingPaymentTarget}
                      brandName={snapshot.brandName}
                      gateway={agencyCommerce.paymentGateways}
                      lang={lang}
                      onNotify={showToast}
                      onSelectMethod={handlePaymentMethodSelected}
                      onProcessPayment={handlePortalProcessPayment}
                    />
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-5">
                <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                  {isEn
                    ? 'Your contract is being prepared by the Studio team.'
                    : 'Hợp đồng của bạn đang được Studio soạn thảo và sẽ hiển thị tại đây.'}
                </div>
                {pendingPaymentTarget && (
                  <PaymentMethodSelector
                    invoice={pendingPaymentTarget}
                    brandName={snapshot.brandName}
                    gateway={agencyCommerce.paymentGateways}
                    lang={lang}
                    onNotify={showToast}
                    onSelectMethod={handlePaymentMethodSelected}
                    onProcessPayment={handlePortalProcessPayment}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Payment History, Invoices & Multi-Method Checkout */}
        {activeTab === 'invoices' && (
          <div className="space-y-6">
            <PaymentHistory
              invoices={snapshot.invoices}
              selectedInvoiceId={activeInvoice?.id}
              preferredCurrency={snapshot.preferredCurrency}
              lang={lang}
              onSelectInvoice={handleSelectHistoryInvoice}
              onPayInvoice={handlePayHistoryInvoice}
            />

            {invoicesTabPaymentTarget ? (
              <div className="space-y-6">
                {!activeInvoice && snapshot.activeContract && (
                  <div className="no-print rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-xs text-slate-700">
                    {isEn
                      ? `Showing payment options for pending contract ${snapshot.activeContract.contractNumber} (${invoicesTabPaymentTarget.milestoneLabel}). A formal receipt invoice will be issued automatically upon confirmation.`
                      : `Đang hiển thị cổng thanh toán cho hợp đồng chờ thanh toán ${snapshot.activeContract.contractNumber} (${invoicesTabPaymentTarget.milestoneLabel}). Hóa đơn chính thức sẽ được phát hành ngay khi xác nhận.`}
                  </div>
                )}
                <div id="invoices-payment-selector">
                  <PaymentMethodSelector
                    invoice={invoicesTabPaymentTarget}
                    brandName={snapshot.brandName}
                    gateway={agencyCommerce.paymentGateways}
                    lang={lang}
                    onNotify={showToast}
                    onSelectMethod={handlePaymentMethodSelected}
                    onProcessPayment={handlePortalProcessPayment}
                  />
                </div>
                {activeInvoice && (
                  <div id="active-invoice-document">
                    <InvoiceDocumentView
                      invoice={activeInvoice}
                      clientName={snapshot.clientDisplayName}
                      brandName={snapshot.brandName}
                      contractNumber={snapshot.activeContract?.contractNumber}
                      gateway={agencyCommerce.paymentGateways}
                      lang={lang}
                      hideInteractivePaymentRails
                      onNotify={showToast}
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                {isEn
                  ? 'No pending contracts or invoices requiring payment right now.'
                  : 'Hiện chưa có hợp đồng hay hóa đơn nào đang chờ thanh toán.'}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Lifetime Core Warranty, Source Handover & Annual Upgrade Quota */}
        {activeTab === 'warranty' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start text-xs">
            <div className="lg:col-span-7 space-y-5">
              {/* Annual Upgrade Quota Bars */}
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <h2 className="font-display text-base font-extrabold text-[#0B192C]">
                  {isEn ? 'Annual Upgrade Retainer Quota' : 'Sổ Hạn mức Nâng cấp Trọn gói Năm'}
                </h2>
                <p className="text-slate-600">
                  {snapshot.upgradeQuota.planName} ({snapshot.upgradeQuota.startsAt} →{' '}
                  {snapshot.upgradeQuota.expiresAt})
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-2">
                    <div className="flex justify-between font-semibold">
                      <span>{isEn ? 'Enhancement Requests' : 'Yêu cầu Cải tiến'}</span>
                      <span className="font-mono tabular-nums">
                        {snapshot.upgradeQuota.usedRequests} /{' '}
                        {snapshot.upgradeQuota.maxRequestsPerYear}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-[#0B192C]"
                        style={{
                          width: `${Math.min(
                            100,
                            (snapshot.upgradeQuota.usedRequests /
                              Math.max(1, snapshot.upgradeQuota.maxRequestsPerYear)) *
                              100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-2">
                    <div className="flex justify-between font-semibold">
                      <span>{isEn ? 'New Feature Modules' : 'Tính năng Mới'}</span>
                      <span className="font-mono tabular-nums text-[#C8102E]">
                        {snapshot.upgradeQuota.usedFeatures} /{' '}
                        {snapshot.upgradeQuota.maxFeaturesPerYear}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-[#C8102E]"
                        style={{
                          width: `${Math.min(
                            100,
                            (snapshot.upgradeQuota.usedFeatures /
                              Math.max(1, snapshot.upgradeQuota.maxFeaturesPerYear)) *
                              100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Submit Quick Upgrade Request */}
                <div className="border-t border-slate-200 pt-4 space-y-2.5">
                  <label className="block font-semibold text-[#0B192C]">
                    {isEn
                      ? 'Submit a New Enhancement or Feature Request'
                      : 'Gửi Yêu cầu Cải tiến / Bổ sung Tính năng Mới'}
                  </label>
                  <textarea
                    rows={3}
                    value={upgradeNote}
                    onChange={(e) => setUpgradeNote(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Describe the improvement or new module you would like us to build next...'
                        : 'Mô tả ngắn gọn cải tiến hoặc tính năng bạn muốn bổ sung cho website...'
                    }
                    className="w-full rounded-lg border border-slate-300 p-3 text-xs focus:border-[#0B192C] focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={sendingUpgrade || !upgradeNote.trim()}
                      onClick={() => void handleSubmitUpgradeNote()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 font-semibold text-white hover:bg-[#132845] disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{isEn ? 'Send Upgrade Request' : 'Gửi Yêu cầu Nâng cấp'}</span>
                    </button>
                  </div>
                  {snapshot.clientUpgradeRequestNote && (
                    <p className="text-[11px] text-emerald-700 font-medium">
                      {isEn ? 'Latest request sent:' : 'Yêu cầu gần nhất đã gửi:'}{' '}
                      {snapshot.clientUpgradeRequestNote}
                    </p>
                  )}
                </div>
              </div>

              {/* Release Changelog */}
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn ? 'Deployment & Upgrade History' : 'Lịch sử Triển khai & Nâng cấp'}
                </h3>
                {snapshot.recentChangelog.length === 0 ? (
                  <p className="text-slate-400">
                    {isEn ? 'Initial release in progress.' : 'Đang triển khai phiên bản đầu tiên.'}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {snapshot.recentChangelog.map((c) => (
                      <div key={c.id} className="flex items-start justify-between gap-3 py-3">
                        <div>
                          <p className="font-semibold text-[#0B192C]">
                            <span className="font-mono text-[#C8102E] mr-2">{c.version}</span>
                            {c.title}
                          </p>
                          {c.notes && <p className="mt-0.5 text-slate-500">{c.notes}</p>}
                        </div>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                          {c.date}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Warranty Cert & Source Handover */}
            <div className="lg:col-span-5 space-y-5">
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-[#0B192C]">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  <span>{isEn ? 'Lifetime Core Warranty Certificate' : 'Chứng nhận Bảo hành Lõi Trọn đời'}</span>
                </div>
                <p className="font-mono text-base font-extrabold text-emerald-700">
                  {snapshot.lifetimeWarranty.certificateCode}
                </p>
                <p className="leading-relaxed text-slate-600">
                  {isEn
                    ? 'Covers lifetime free bug fixes for core source code, Cloudflare Edge SSL/DNS stability, and platform compatibility while hosted on Studio-managed infrastructure without unauthorized 3rd-party code edits.'
                    : 'Bảo hành miễn phí trọn đời cho các lỗi phát sinh từ mã nguồn gốc, chứng chỉ SSL/DNS và độ ổn định hạ tầng Cloudflare/Google khi dự án vận hành trên hệ thống do Studio quản lý và chưa bị bên thứ 3 tự ý chỉnh sửa mã nguồn.'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-[#0B192C]">
                  <Code2 className="h-4 w-4 text-[#C8102E]" />
                  <span>{isEn ? 'Source Code Handover Package' : 'Hồ sơ Bàn giao Mã nguồn'}</span>
                </div>
                <p className="font-semibold text-[#0B192C]">
                  {getSourceHandoverLabel(snapshot.sourceHandoverMode, lang)}
                </p>
                {snapshot.githubRepoDisplay && (
                  <p className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-[11px] text-slate-700">
                    GitHub: {snapshot.githubRepoDisplay} · {snapshot.githubReleaseTag}
                  </p>
                )}
                <p className="text-slate-500">
                  {snapshot.sourceHandoverStatus === 'handed_over'
                    ? isEn
                      ? `Completed on ${snapshot.sourceHandoverDate || 'launch'}.`
                      : `Đã bàn giao đầy đủ vào ngày ${snapshot.sourceHandoverDate || 'nghiệm thu'}.`
                    : isEn
                      ? 'GitHub access & Cloudflare/Firebase deployment runbook unlock automatically upon 100% settlement.'
                      : 'Quyền truy cập kho mã nguồn GitHub & tài liệu triển khai Cloudflare/Firebase sẽ được mở ngay khi tất toán 100%.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: 2-Sided Referral Engine (ReferralDashboard with Code, Credit Progress & Zalo/Facebook Quick-Share) */}
        {activeTab === 'referral' && (
          <ReferralDashboard
            snapshot={snapshot}
            commerce={agencyCommerce}
            lang={lang}
            onNotify={showToast}
          />
        )}

        {/* TAB 5: Referral Performance Analytics (Conversion Funnel, Rate Metrics & Earned Reward Ledger) */}
        {activeTab === 'referral_analytics' && (
          <ReferralPerformanceTab
            snapshot={snapshot}
            commerce={agencyCommerce}
            lang={lang}
            onNotify={showToast}
            onOpenShareTab={() => setActiveTab('referral')}
          />
        )}
      </main>

      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-50 max-w-sm rounded-lg bg-[#0B192C] px-4 py-3 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
