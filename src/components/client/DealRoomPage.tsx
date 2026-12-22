import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Gift,
  Layers,
  Loader2,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  applyStarterKitCreditToDeal,
  fetchPublicDealRoom,
  pingDealPaymentIntent,
  sendDealRoomBeacon,
  submitDealRoomClientAction,
  submitDealRoomObjection,
} from '../../services/dealRoomService';
import {
  generateVietQrUrl,
  sanitizeVietQrDescription,
} from '../../services/paymentService';
import {
  computeDealRoomEffectivePricing,
  type DealRoomRecord,
} from '../../types/dealRoom';
import { APP_DOMAIN } from '../../types/ideaForm';
import {
  buildZaloContactUrl,
  buildZaloPrefillMessage,
  buildZaloReferralShareMessage,
  buildZaloShareToBossMessage,
} from '../../utils/zaloDeepLink';
import { BeforeAfterSlider } from '../BeforeAfterSlider';

interface DealRoomPageProps {
  dealToken: string;
  onExit?: () => void;
}

const VND_FMT = new Intl.NumberFormat('vi-VN');

function formatCountdown(targetIso: string, nowMs: number): string {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return '00:00:00';
  const totalSec = Math.floor(diff / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export function DealRoomPage({ dealToken, onExit }: DealRoomPageProps) {
  const { siteSettings } = useAppContext();
  const [room, setRoom] = useState<DealRoomRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Deal Room 2.0: À la carte selected add-on IDs
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);

  // 1-Click Approval & Deposit states
  const [signerName, setSignerName] = useState('');
  const [approvalNote, setApprovalNote] = useState('');
  const [submittingApprove, setSubmittingApprove] = useState(false);
  const [depositRef, setDepositRef] = useState('');
  const [submittingDeposit, setSubmittingDeposit] = useState(false);
  const [copiedTransfer, setCopiedTransfer] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedZaloNote, setCopiedZaloNote] = useState(false);

  // Post-Launch Rating & Referral Flywheel
  const [rating, setRating] = useState(5);
  const [testimonialText, setTestimonialText] = useState('');
  const [allowPublic, setAllowPublic] = useState(true);
  const [submittingRating, setSubmittingRating] = useState(false);
  const [copiedRefLink, setCopiedRefLink] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [kitCodeInput, setKitCodeInput] = useState('');
  const [applyingKit, setApplyingKit] = useState(false);
  const [submittingObjection, setSubmittingObjection] = useState<string | null>(null);

  const openedAtRef = useRef<number>(Date.now());
  const payPingSentRef = useRef<boolean>(false);

  const firePaymentIntentPingOnce = () => {
    if (payPingSentRef.current || !room) return;
    if (room.status === 'deposit_reported' || room.status === 'completed') return;
    payPingSentRef.current = true;
    void pingDealPaymentIntent(room.dealToken);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchPublicDealRoom(dealToken);
        if (!active) return;
        setRoom(res.dealRoom);
        setSelectedAddonIds(res.dealRoom.selectedAddonIds || []);
        setSignerName(res.dealRoom.approvedByName || res.dealRoom.clientName || '');
        if (res.dealRoom.clientRating > 0) setRating(res.dealRoom.clientRating);
        if (res.dealRoom.clientTestimonial) setTestimonialText(res.dealRoom.clientTestimonial);
      } catch (err) {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Không tìm thấy Phòng Chốt Deal hoặc liên kết đã hết hạn.'
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [dealToken]);

  // 1-second timer for 48h Fast-Action countdown
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Lightweight engagement duration beacon on unmount / page hide
  useEffect(() => {
    const flushDuration = () => {
      const elapsedSec = Math.round((Date.now() - openedAtRef.current) / 1000);
      if (elapsedSec >= 5) {
        openedAtRef.current = Date.now();
        void sendDealRoomBeacon(dealToken, {
          eventType: 'qa_expand',
          durationSec: Math.min(600, elapsedSec),
          deviceHint: window.innerWidth < 768 ? 'mobile' : 'desktop',
        });
      }
    };
    window.addEventListener('pagehide', flushDuration);
    return () => {
      window.removeEventListener('pagehide', flushDuration);
      flushDuration();
    };
  }, [dealToken]);

  const pricing = useMemo(() => {
    if (!room) return null;
    return computeDealRoomEffectivePricing(room, selectedAddonIds);
  }, [room, selectedAddonIds]);

  const transferContent = useMemo(() => {
    if (!room) return '';
    return sanitizeVietQrDescription(`COC ${room.requestCode}`, 40).toUpperCase();
  }, [room]);

  const vietQrUrl = useMemo(() => {
    if (!room || !pricing) return '';
    return (
      generateVietQrUrl({
        orderAmount: pricing.effectiveDepositVnd,
        description: transferContent,
        bankAccount: {
          bankBin: room.bankCode || 'MB',
          accountNumber: room.accountNumber || '0987654321',
          accountName: room.accountName || '',
        },
        template: 'compact2',
      }) || ''
    );
  }, [room, pricing, transferContent]);

  const referralShareUrl = useMemo(() => {
    if (!room) return '';
    const origin = window.location.origin || `https://${APP_DOMAIN}`;
    return `${origin}/?ref=${encodeURIComponent(room.referralCode || room.requestCode)}`;
  }, [room]);

  const referralZaloMessage = useMemo(() => {
    if (!room) return '';
    return buildZaloReferralShareMessage({
      referralCode: room.referralCode || room.requestCode,
      brandName: room.brandName,
      shareUrl: referralShareUrl,
    });
  }, [room, referralShareUrl]);

  const currentDealUrl = useMemo(() => {
    try {
      return window.location.href;
    } catch {
      return `https://${APP_DOMAIN}/?deal=${encodeURIComponent(dealToken)}`;
    }
  }, [dealToken]);

  const zaloContactUrl = useMemo(
    () => buildZaloContactUrl(siteSettings.contactZalo || '0908 000 000'),
    [siteSettings.contactZalo]
  );

  const zaloDepositMessage = useMemo(() => {
    if (!room || !pricing) return '';
    return buildZaloPrefillMessage({
      requestCode: room.requestCode,
      brandName: room.brandName,
      action:
        room.status === 'deposit_reported' || room.status === 'approved'
          ? 'deposit_confirm'
          : 'deal_approve',
      amountVnd: pricing.effectiveDepositVnd,
      dealUrl: currentDealUrl,
      selectedAddonTitles: pricing.selectedAddons.map((a) => a.titleVi),
    });
  }, [room, pricing, currentDealUrl]);

  const toggleAddon = (addonId: string) => {
    if (room?.status === 'completed') return;
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId]
    );
  };

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room || !pricing) return;
    setSubmittingApprove(true);
    try {
      const res = await submitDealRoomClientAction(dealToken, {
        action: 'approve',
        signerName: signerName.trim() || room.clientName,
        note: approvalNote.trim(),
        selectedAddonIds: pricing.validSelectedIds,
        effectiveTotalVnd: pricing.effectiveTotalVnd,
        effectiveDepositVnd: pricing.effectiveDepositVnd,
      });
      setRoom(res.dealRoom);
      setSelectedAddonIds(res.dealRoom.selectedAddonIds || pricing.validSelectedIds);
      showToast('Đã ghi nhận cấu hình & xác nhận duyệt! Mời anh/chị quét mã VietQR đặt cọc bên dưới.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể xác nhận lúc này.');
    } finally {
      setSubmittingApprove(false);
    }
  };

  const handleReportDeposit = async () => {
    if (!room || !pricing) return;
    setSubmittingDeposit(true);
    try {
      const res = await submitDealRoomClientAction(dealToken, {
        action: 'report_deposit',
        depositReference: depositRef.trim() || transferContent,
        selectedAddonIds: pricing.validSelectedIds,
        effectiveTotalVnd: pricing.effectiveTotalVnd,
        effectiveDepositVnd: pricing.effectiveDepositVnd,
      });
      setRoom(res.dealRoom);
      setSelectedAddonIds(res.dealRoom.selectedAddonIds || pricing.validSelectedIds);
      showToast('Đã báo chuyển khoản thành công! Studio sẽ xác nhận và khởi tạo hạ tầng ngay.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi gửi xác nhận chuyển khoản.');
    } finally {
      setSubmittingDeposit(false);
    }
  };

  const handleSubmitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room) return;
    setSubmittingRating(true);
    try {
      const res = await submitDealRoomClientAction(dealToken, {
        action: 'testimonial',
        rating,
        testimonial:
          testimonialText.trim() || 'Giao diện sắc nét, tốc độ tải rất nhanh và hỗ trợ tận tâm.',
        allowPublicCaseStudy: allowPublic,
      });
      setRoom(res.dealRoom);
      showToast('Cảm ơn đánh giá của anh/chị! Liên kết giới thiệu ưu đãi đã được kích hoạt.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể gửi đánh giá.');
    } finally {
      setSubmittingRating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFBFD]">
        <div className="flex items-center gap-2.5 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-[#0B192C]" />
          <span>Đang mở Phòng Chốt Deal trực tuyến...</span>
        </div>
      </div>
    );
  }

  if (errorMsg || !room || !pricing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFBFD] p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-4">
          <p className="text-xs font-semibold text-[#C8102E]">Hồ sơ dự án</p>
          <h1 className="font-display text-lg font-extrabold text-[#0B192C]">
            {errorMsg || 'Liên kết không tồn tại hoặc đã hết hạn'}
          </h1>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Về trang chủ {APP_DOMAIN}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const isApprovedOrBeyond =
    room.status === 'approved' || room.status === 'deposit_reported' || room.status === 'completed';
  const offerRemainingMs = Math.max(0, new Date(room.offerExpiresAt).getTime() - nowMs);
  const remainingClock = formatCountdown(room.offerExpiresAt, nowMs);
  const revisionUsed = room.revisionRoundUsed ?? 0;
  const revisionLimit = room.revisionRoundLimit ?? 2;

  const scrollToActionSection = () => {
    const targetId = isApprovedOrBeyond ? 'deal-deposit-section' : 'deal-approve-section';
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-[#0B192C]">
      {/* Top Studio Sticky Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                aria-label="Back"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#C8102E]">
                Duyệt bản Demo & Triển khai · {room.requestCode}
              </p>
              <h1 className="font-display text-sm sm:text-base font-extrabold text-[#0B192C] truncate">
                {room.brandName}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#C8102E] font-bold">
            <Clock className="h-3.5 w-3.5" />
            <span>Giữ ưu đãi: {remainingClock}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-6 pb-28 sm:px-6 sm:py-8 md:pb-10 space-y-6">
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"
          >
            {toast}
          </div>
        )}

        {/* Section 1: Live Demo Launch Card + Revision Round Counter */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                  01 · BẢN DEMO TƯƠNG TÁC TRỰC TUYẾN
                </p>
                <span
                  data-testid="deal-revision-badge"
                  className="inline-flex items-center rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 tabular-nums"
                >
                  Vòng góp ý miễn phí: {revisionUsed} / {revisionLimit}
                </span>
              </div>
              <h2 className="font-display text-lg font-extrabold text-[#0B192C]">
                Chào {room.clientName}, bản Demo cho {room.brandName} đã sẵn sàng!
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                Anh/chị bấm mở bản Demo bên phải để trải nghiệm trực tiếp trên điện thoại và máy
                tính. Gói đề xuất: <strong className="text-[#0B192C]">{room.tierName}</strong> ·
                Hoàn thiện: <strong className="text-[#0B192C]">{room.launchEtaLabel}</strong>
                {pricing.extraDays > 0 && (
                  <span className="font-semibold text-[#C8102E]">
                    {' '}
                    (+{pricing.extraDays} ngày cho module nâng cao)
                  </span>
                )}
                .
              </p>
            </div>

            {room.demoUrl && (
              <a
                href={room.demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  void sendDealRoomBeacon(dealToken, {
                    eventType: 'demo_click',
                    deviceHint: window.innerWidth < 768 ? 'mobile' : 'desktop',
                  })
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B192C] px-5 py-3 text-xs font-bold text-white hover:bg-[#132845] whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-4 w-4 text-[#C8102E]" />
                <span>Mở Bản Demo Live</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </section>

        {/* Section 2: Before vs After QA Speed Proof & ROI Payback */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Before vs After QA */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              <h3 className="font-display text-sm font-bold text-[#0B192C]">
                Kiểm Định Chất Lượng & So Sánh Trước – Sau
              </h3>
            </div>

            {room.qaComparison ? (
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">Web hiện tại</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-slate-600">
                    {room.qaComparison.oldScore !== null
                      ? `${room.qaComparison.oldScore}/100`
                      : 'Chưa có'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {room.qaComparison.oldTtfbMs
                      ? `Phản hồi: ${room.qaComparison.oldTtfbMs} ms`
                      : 'Website cũ / chưa tối ưu'}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                  <p className="text-[11px] font-semibold text-emerald-700">Bản Demo mới</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-emerald-800">
                    {room.qaComparison.demoScore !== null
                      ? `${room.qaComparison.demoScore}/100`
                      : '94/100'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-700 font-semibold">
                    {room.qaComparison.demoTtfbMs
                      ? `Phản hồi: ${room.qaComparison.demoTtfbMs} ms`
                      : 'Tốc độ tải siêu nhanh'}
                    {room.qaComparison.speedGainPct && room.qaComparison.speedGainPct > 0
                      ? ` · Nhanh hơn ${room.qaComparison.speedGainPct}%`
                      : ''}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-4 text-xs leading-relaxed text-slate-600 space-y-1">
                <p className="font-semibold text-[#0B192C]">Chuẩn tốc độ cao & Bảo mật toàn diện</p>
                <p>
                  Giao diện hiển thị sắc nét trên mọi thiết bị, mở trang dưới 1 giây trên di động và
                  sẵn sàng mở rộng tính năng bán hàng, đặt lịch theo nhu cầu.
                </p>
              </div>
            )}
          </div>

          {/* Deterministic ROI Estimator */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#C8102E]" />
              <h3 className="font-display text-sm font-bold text-[#0B192C]">
                Ước Tính Hiệu Quả Kinh Doanh & Hoàn Vốn (ROI)
              </h3>
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
              <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3">
                <p className="font-display text-lg font-extrabold text-[#0B192C]">
                  +{room.roiEstimate.conversionLiftPct}%
                </p>
                <p className="text-[10px] text-slate-500">Tăng chuyển đổi</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3">
                <p className="font-display text-lg font-extrabold text-[#0B192C]">
                  {room.roiEstimate.hoursSavedPerMonth}h
                </p>
                <p className="text-[10px] text-slate-500">Tiết kiệm / tháng</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-3">
                <p className="font-display text-lg font-extrabold text-[#C8102E]">
                  ~{room.roiEstimate.paybackWeeks} tuần
                </p>
                <p className="text-[10px] text-slate-500">Ước tính hoàn vốn</p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 tabular-nums">
              Giá trị vận hành & đơn hàng tăng thêm dự kiến:{' '}
              <strong className="text-[#0B192C]">
                {VND_FMT.format(room.roiEstimate.monthlyValueVnd)} đ/tháng
              </strong>
              .
            </p>
          </div>
        </section>

        {/* Interactive Before/After Visual Slider */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
          <BeforeAfterSlider
            compact
            data={{
              beforeLabel: `TRƯỚC · ${room.brandName} (Bản cũ / Chưa tối ưu)`,
              afterLabel: `SAU · ${room.brandName} (${room.tierName})`,
              beforeSpeed: room.qaComparison?.oldTtfbMs
                ? `${room.qaComparison.oldTtfbMs}ms TTFB`
                : '5.4s LCP',
              afterSpeed: room.qaComparison?.demoTtfbMs
                ? `${room.qaComparison.demoTtfbMs}ms TTFB`
                : '0.7s LCP',
              beforeMobileScore:
                room.qaComparison?.oldScore !== null && room.qaComparison?.oldScore !== undefined
                  ? `${room.qaComparison.oldScore}/100`
                  : '41/100',
              afterMobileScore:
                room.qaComparison?.demoScore !== null && room.qaComparison?.demoScore !== undefined
                  ? `${room.qaComparison.demoScore}/100`
                  : '96/100',
            }}
          />
        </section>

        {/* 48h Priority Implementation Offer Countdown Banner */}
        <section
          data-testid="deal-priority-offer-banner"
          className="rounded-2xl border border-amber-200/90 bg-amber-50/70 px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3 min-w-0">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#C8102E]" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="text-xs font-extrabold text-[#0B192C]">
                {isApprovedOrBeyond
                  ? 'Đã khóa suất triển khai ưu tiên kèm quà tặng Edge SEO'
                  : offerRemainingMs > 0
                    ? 'Đặc quyền giữ suất triển khai ưu tiên trong 48 giờ'
                    : 'Suất ưu đãi 48 giờ đã kết thúc — Nhắn Zalo để gia hạn giữ lịch'}
              </p>
              <p className="text-[11px] leading-relaxed text-slate-700">
                {isApprovedOrBeyond
                  ? 'Studio đã ghi nhận quyền lợi tặng kèm Gói Cài đặt Edge SEO & Nạp sẵn nội dung mẫu cho hồ sơ này.'
                  : 'Duyệt cấu hình trước khi đồng hồ về 00:00:00 để nhận miễn phí Gói Cài đặt Edge SEO + Nạp sẵn nội dung mẫu lên website.'}
              </p>
            </div>
          </div>
          {!isApprovedOrBeyond && (
            <div className="shrink-0 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Thời gian còn lại
              </p>
              <p
                data-testid="deal-priority-countdown"
                className="font-mono text-base font-extrabold text-[#C8102E] tabular-nums"
              >
                {remainingClock}
              </p>
            </div>
          )}
        </section>

        {/* Section 3 (Deal Room 2.0): À la carte Add-ons Toggle + Realtime Pricing + Dynamic VietQR */}
        <section className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden">
          <div className="border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-[#C8102E]" />
              <h2 className="font-display text-sm font-bold text-[#0B192C]">
                02 · Tùy Chọn Module Nâng Cao, Duyệt Phương Án & VietQR Cọc Động ({room.depositPct}%)
              </h2>
            </div>
            <span
              data-testid="deal-effective-total"
              className="font-mono text-xs font-bold text-[#0B192C] tabular-nums"
            >
              Tổng cấu hình: {VND_FMT.format(pricing.effectiveTotalVnd)} đ
            </span>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* À la carte Add-on Toggles */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-[#0B192C]" aria-hidden="true" />
                  <h3 className="font-display text-xs sm:text-sm font-bold text-[#0B192C]">
                    Chọn thêm Module Nâng Cao (tuỳ chọn — giá & mã VietQR tự cập nhật ngay)
                  </h3>
                </div>
                {pricing.addonsTotalVnd > 0 && (
                  <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                    +{VND_FMT.format(pricing.addonsTotalVnd)} đ
                    {pricing.extraDays > 0 ? ` · +${pricing.extraDays} ngày` : ''}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {pricing.availableAddons.map((addon) => {
                  const isChecked = pricing.validSelectedIds.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      role="switch"
                      aria-checked={isChecked}
                      data-testid={`deal-addon-toggle-${addon.id}`}
                      disabled={room.status === 'completed'}
                      onClick={() => toggleAddon(addon.id)}
                      className={`group flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-all ${
                        isChecked
                          ? 'border-[#0B192C] bg-[#0B192C]/[0.03] ring-1 ring-[#0B192C]/15'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      } disabled:opacity-60`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-[#0B192C] leading-snug">
                            {addon.titleVi}
                          </span>
                          {addon.recommended && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              Đề xuất
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] leading-relaxed text-slate-600">
                          {addon.descVi}
                        </p>
                        <p className="font-mono text-[11px] font-bold text-[#C8102E] tabular-nums">
                          +{VND_FMT.format(addon.priceVnd)} đ
                          {addon.etaExtraDays > 0 ? (
                            <span className="ml-1.5 font-sans font-medium text-slate-500">
                              · +{addon.etaExtraDays} ngày
                            </span>
                          ) : (
                            <span className="ml-1.5 font-sans font-medium text-emerald-700">
                              · Không tăng thời gian
                            </span>
                          )}
                        </p>
                      </div>

                      {/* Accessible toggle pill */}
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                          isChecked ? 'bg-[#0B192C]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                            isChecked ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Price Summary Line + Starter Kit Credit-Back */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs tabular-nums space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600">
                  <span>
                    Gói gốc ({room.tierName}):{' '}
                    <strong className="text-[#0B192C]">{VND_FMT.format(room.totalVnd)} đ</strong>
                  </span>
                  <span>
                    Module thêm ({pricing.selectedAddons.length}):{' '}
                    <strong className="text-[#0B192C]">
                      +{VND_FMT.format(pricing.addonsTotalVnd)} đ
                    </strong>
                  </span>
                </div>
                <div className="font-mono text-sm font-extrabold text-[#0B192C]">
                  Tổng: {VND_FMT.format(pricing.effectiveTotalVnd)} đ
                </div>
              </div>

              {pricing.starterKitCreditVnd > 0 ? (
                <div
                  data-testid="deal-starter-kit-credit-badge"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-900"
                >
                  <span className="font-semibold">
                    ✓ Đã khấu trừ 100% phí Starter Kit ({room.starterKitOrderCode || 'KIT'})
                  </span>
                  <strong className="font-mono text-emerald-700">
                    -{VND_FMT.format(pricing.starterKitCreditVnd)} đ
                  </strong>
                </div>
              ) : (
                room.status !== 'completed' && (
                  <div className="flex flex-col gap-2 border-t border-slate-200/80 pt-2 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-[11px] text-slate-600">
                      Đã mua gói <strong>$10 Starter Kit</strong>? Nhập mã đơn để khấu trừ 100% vào tiền cọc:
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        data-testid="deal-starter-kit-code-input"
                        value={kitCodeInput}
                        onChange={(e) => setKitCodeInput(e.target.value.toUpperCase())}
                        placeholder="KIT-XXXXXX"
                        className="w-32 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono text-[11px] uppercase text-[#0B192C]"
                      />
                      <button
                        type="button"
                        data-testid="deal-apply-kit-btn"
                        disabled={applyingKit || !kitCodeInput.trim()}
                        onClick={() => {
                          void (async () => {
                            setApplyingKit(true);
                            try {
                              const res = await applyStarterKitCreditToDeal(
                                room.dealToken,
                                kitCodeInput.trim()
                              );
                              setRoom(res.dealRoom);
                              setKitCodeInput('');
                              showToast(
                                `Đã khấu trừ 100% phí Starter Kit (-${VND_FMT.format(res.creditVnd)} đ) vào đợt cọc!`
                              );
                            } catch (err) {
                              showToast(
                                err instanceof Error
                                  ? err.message
                                  : 'Không tìm thấy mã Starter Kit đã thanh toán.'
                              );
                            } finally {
                              setApplyingKit(false);
                            }
                          })();
                        }}
                        className="rounded-md bg-[#0B192C] px-3 py-1 text-[11px] font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        {applyingKit ? '...' : 'Áp dụng'}
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Financial Milestone Breakdown */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs tabular-nums">
              <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4">
                <p className="font-mono text-[10px] font-bold uppercase text-[#C8102E]">
                  ĐỢT 1 · ĐẶT CỌC TRIỂN KHAI ({room.depositPct}%)
                </p>
                <p
                  data-testid="deal-effective-deposit"
                  className="mt-1 font-display text-xl font-extrabold text-[#0B192C]"
                >
                  {VND_FMT.format(pricing.effectiveDepositVnd)} đ
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Khóa lịch triển khai, cấu hình tên miền & bảo mật và hoàn thiện đầy đủ tính năng.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4">
                <p className="font-mono text-[10px] font-bold uppercase text-slate-400">
                  ĐỢT 2 · NGHIỆM THU BÀN GIAO ({100 - room.depositPct}%)
                </p>
                <p className="mt-1 font-display text-xl font-extrabold text-[#0B192C]">
                  {VND_FMT.format(pricing.finalVnd)} đ
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Thanh toán sau khi anh/chị kiểm tra vận hành hoàn chỉnh trên tên miền thật.
                </p>
              </div>
            </div>

            {!isApprovedOrBeyond ? (
              <form
                id="deal-approve-section"
                onSubmit={(e) => void handleApprove(e)}
                className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 sm:p-5 space-y-3 scroll-mt-24"
              >
                <p className="text-xs font-bold text-[#0B192C]">
                  Bước xác nhận nhanh (lưu cấu hình & mở ngay mã VietQR đặt cọc tự động):
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder="Họ tên người xác nhận duyệt *"
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-[#0B192C]"
                  />
                  <input
                    type="text"
                    value={approvalNote}
                    onChange={(e) => setApprovalNote(e.target.value)}
                    placeholder="Ghi chú tinh chỉnh nhỏ trước khi lên sóng (tuỳ chọn)"
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-[#0B192C]"
                  />
                </div>
                <button
                  type="submit"
                  data-testid="deal-approve-btn"
                  disabled={submittingApprove}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-6 py-3 text-xs font-bold text-white hover:bg-[#A50D26] disabled:opacity-60"
                >
                  {submittingApprove ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  <span>Duyệt cấu hình & Chốt báo giá ({VND_FMT.format(pricing.effectiveTotalVnd)} đ)</span>
                </button>

                {/* Objection Branching: 3 zero-friction alternatives when client needs flexibility */}
                <div
                  data-testid="deal-objection-branching"
                  className="border-t border-slate-200/80 pt-3 space-y-2"
                >
                  <p className="text-[11px] font-semibold text-slate-500">
                    Chưa sẵn sàng chốt ngay? Chọn nhanh phương án phù hợp nhất với anh/chị:
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      data-testid="deal-objection-lite"
                      disabled={submittingObjection !== null}
                      onClick={() => {
                        void (async () => {
                          setSubmittingObjection('split_lite_mvp');
                          try {
                            const res = await submitDealRoomObjection(room.dealToken, 'split_lite_mvp');
                            setRoom(res.dealRoom);
                            showToast('Đã chuyển sang gói Lite MVP 4.9tr (chia 2 đợt nhẹ hơn)!');
                          } catch {
                            showToast('Không thể cập nhật phương án lúc này.');
                          } finally {
                            setSubmittingObjection(null);
                          }
                        })();
                      }}
                      className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-[11px] font-bold text-[#0B192C] hover:border-[#0B192C] transition-colors text-left"
                    >
                      Chia 2 đợt / Gói Lite MVP
                    </button>
                    <button
                      type="button"
                      data-testid="deal-objection-boss"
                      disabled={submittingObjection !== null}
                      onClick={() => {
                        void (async () => {
                          setSubmittingObjection('share_boss');
                          try {
                            await submitDealRoomObjection(room.dealToken, 'share_boss');
                            const snapRes = await fetch('/api/demo-snapshot', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                slug: room.industry || 'ke-toan-luat',
                                themeId: 'minimal_modern',
                                brandName: room.brandName,
                                tagline: `Bản Demo & Báo giá ${room.tierName} cho ${room.brandName}`,
                                selectedFeatureIds: pricing.validSelectedIds,
                                estimatedMinVnd: pricing.effectiveTotalVnd,
                                estimatedMaxVnd: pricing.effectiveTotalVnd,
                                estimatedDays: 7 + pricing.extraDays,
                                parentDealToken: room.dealToken,
                              }),
                            });
                            const snapJson = (await snapRes.json().catch(() => ({}))) as {
                              shortId?: string;
                              shareUrl?: string;
                            };
                            const shareUrl =
                              snapJson.shareUrl ||
                              (snapJson.shortId
                                ? `${window.location.origin}/snap/${snapJson.shortId}`
                                : window.location.href);
                            const msg = buildZaloShareToBossMessage({
                              brandName: room.brandName,
                              industryLabel: room.industry,
                              snapshotUrl: shareUrl,
                              estimatedRangeText: `${VND_FMT.format(pricing.effectiveTotalVnd)} đ`,
                            });
                            await navigator.clipboard.writeText(msg).catch(() => {});
                            showToast('Đã tạo link gửi Sếp/Đối tác xem cùng & chép tin nhắn Zalo!');
                          } catch {
                            showToast('Đã sao chép link phòng duyệt để gửi Sếp/Đối tác!');
                          } finally {
                            setSubmittingObjection(null);
                          }
                        })();
                      }}
                      className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-[11px] font-bold text-[#0B192C] hover:border-[#0B192C] transition-colors text-left"
                    >
                      Gửi Sếp / Đối tác xem cùng
                    </button>
                    <button
                      type="button"
                      data-testid="deal-objection-remind"
                      disabled={submittingObjection !== null}
                      onClick={() => {
                        void (async () => {
                          setSubmittingObjection('remind_7d');
                          try {
                            const res = await submitDealRoomObjection(room.dealToken, 'remind_7d');
                            setRoom(res.dealRoom);
                            showToast('Đã đặt lịch nhắc nhẹ sau 7 ngày — giữ nguyên báo giá cho anh/chị!');
                          } catch {
                            showToast('Không thể đặt lịch nhắc lúc này.');
                          } finally {
                            setSubmittingObjection(null);
                          }
                        })();
                      }}
                      className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-[11px] font-bold text-[#0B192C] hover:border-[#0B192C] transition-colors text-left"
                    >
                      Hẹn nhắc sau 7 ngày
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <div
                id="deal-deposit-section"
                className="grid grid-cols-1 gap-5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 md:grid-cols-12 items-center scroll-mt-24"
              >
                <div className="md:col-span-7 space-y-3 text-xs">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Đã xác nhận duyệt bởi {room.approvedByName || room.clientName}
                      {room.approvedAt
                        ? ` (${new Date(room.approvedAt).toLocaleString('vi-VN')})`
                        : ''}
                    </span>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2 tabular-nums">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p>
                        Ngân hàng: <strong className="text-[#0B192C]">{room.bankCode}</strong> ·
                        STK:{' '}
                        <strong className="font-mono text-[#0B192C]">{room.accountNumber}</strong>
                      </p>
                      <button
                        type="button"
                        onClick={async () => {
                          firePaymentIntentPingOnce();
                          await navigator.clipboard
                            .writeText(room.accountNumber.replace(/\s+/g, ''))
                            .catch(() => {});
                          setCopiedAccount(true);
                          window.setTimeout(() => setCopiedAccount(false), 1800);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-[#FAFBFD] px-2 py-0.5 text-[11px] font-semibold text-[#0B192C]"
                      >
                        {copiedAccount ? (
                          <Check className="h-3 w-3 text-emerald-700" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedAccount ? 'Đã chép STK' : 'Copy STK'}</span>
                      </button>
                    </div>

                    <p>
                      Chủ tài khoản: <strong className="text-[#0B192C]">{room.accountName}</strong>
                    </p>
                    <p>
                      Số tiền cọc ({room.depositPct}%):{' '}
                      <strong className="font-mono text-[#C8102E]">
                        {VND_FMT.format(pricing.effectiveDepositVnd)} đ
                      </strong>
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                      <span>
                        Nội dung CK:{' '}
                        <strong className="font-mono text-[#0B192C]">{transferContent}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          firePaymentIntentPingOnce();
                          await navigator.clipboard.writeText(transferContent).catch(() => {});
                          setCopiedTransfer(true);
                          window.setTimeout(() => setCopiedTransfer(false), 1800);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-[#FAFBFD] px-2 py-0.5 text-[11px] font-semibold text-[#0B192C]"
                      >
                        {copiedTransfer ? (
                          <Check className="h-3 w-3 text-emerald-700" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedTransfer ? 'Đã chép' : 'Copy nội dung CK'}</span>
                      </button>
                    </div>
                  </div>

                  {room.status === 'deposit_reported' || room.status === 'completed' ? (
                    <div className="rounded-lg border border-emerald-300 bg-emerald-100/70 px-3.5 py-2.5 font-semibold text-emerald-900">
                      ✓ Đã ghi nhận thông báo chuyển khoản ({room.depositReference || transferContent}
                      ). Studio đang triển khai dự án!
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={depositRef}
                        onChange={(e) => setDepositRef(e.target.value)}
                        placeholder="Mã giao dịch / ghi chú (tuỳ chọn)"
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        data-testid="deal-report-deposit-btn"
                        disabled={submittingDeposit}
                        onClick={() => void handleReportDeposit()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-bold text-white hover:bg-[#132845] whitespace-nowrap"
                      >
                        {submittingDeposit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Xác nhận đã chuyển cọc</span>
                      </button>
                    </div>
                  )}

                  {/* Zalo-First 1-Tap Receipt & Confirmation Loop */}
                  {zaloContactUrl && (
                    <div className="rounded-lg border border-sky-200 bg-sky-50/80 p-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0B192C]">
                          Gửi ảnh biên lai & trao đổi nhanh qua Zalo Studio
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Tự động sao chép sẵn tin nhắn kèm mã {room.requestCode} và số tiền cọc.
                        </p>
                      </div>
                      <a
                        href={zaloContactUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="deal-zalo-confirm-btn"
                        onClick={() => {
                          if (zaloDepositMessage) {
                            void navigator.clipboard.writeText(zaloDepositMessage).catch(() => {});
                            setCopiedZaloNote(true);
                            showToast('Đã sao chép nội dung xác nhận — chỉ cần dán vào Zalo!');
                            window.setTimeout(() => setCopiedZaloNote(false), 2600);
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0068FF] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0057D9] whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {copiedZaloNote ? 'Đã chép · Đang mở Zalo' : 'Mở Zalo xác nhận'}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>

                <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                  {vietQrUrl ? (
                    <>
                      <img
                        data-testid="deal-vietqr-img"
                        src={vietQrUrl}
                        alt={`VietQR ${transferContent}`}
                        className="h-52 w-52 object-contain"
                      />
                      <p className="text-center text-[11px] text-slate-500">
                        Quét VietQR tự điền sẵn{' '}
                        <strong className="text-[#0B192C]">
                          {VND_FMT.format(pricing.effectiveDepositVnd)} đ
                        </strong>
                      </p>
                      <a
                        href={vietQrUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={`vietqr-${room.requestCode}.png`}
                        onClick={() => firePaymentIntentPingOnce()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#FAFBFD] px-3 py-1.5 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tải ảnh mã QR</span>
                      </a>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500 text-center">
                      Chưa đủ thông tin ngân hàng để tạo mã VietQR.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Section 4: Post-Launch 1-Tap Rating & Referral Growth Flywheel */}
        {isApprovedOrBeyond && (
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Gift className="h-4 w-4 text-[#C8102E]" />
              <h2 className="font-display text-sm font-bold text-[#0B192C]">
                03 · Đánh Giá Trải Nghiệm & Nhận Link Giới Thiệu Tặng Tháng Bảo Trì
              </h2>
            </div>

            <form onSubmit={(e) => void handleSubmitRating(e)} className="space-y-3">
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} sao`}
                    className="p-1"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        star <= rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 text-xs font-semibold text-slate-600">{rating}/5 sao</span>
              </div>

              <textarea
                rows={2}
                value={testimonialText}
                onChange={(e) => setTestimonialText(e.target.value)}
                placeholder="Chia sẻ ngắn cảm nhận của anh/chị về bản Demo & tốc độ làm việc của Studio..."
                className="w-full rounded-lg border border-slate-200 bg-[#FAFBFD] px-3.5 py-2.5 text-xs text-[#0B192C]"
              />

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowPublic}
                  onChange={(e) => setAllowPublic(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#0B192C]"
                />
                <span>
                  Cho phép hiển thị dự án làm Case Study tiêu biểu (tặng thêm 1 tháng bảo trì miễn
                  phí)
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submittingRating}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132845]"
                >
                  {submittingRating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Gửi Đánh Giá 1-Chạm</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(referralShareUrl).catch(() => {});
                    setCopiedRefLink(true);
                    window.setTimeout(() => setCopiedRefLink(false), 2000);
                    showToast('Đã sao chép liên kết giới thiệu riêng của anh/chị!');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#FAFBFD] px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                >
                  {copiedRefLink ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>Copy Link Giới Thiệu ({room.referralCode})</span>
                </button>
              </div>
            </form>

            {/* Thẻ Đối tác Giới thiệu (Referral Partner Card) */}
            {room.referralCode &&
              (room.status === 'approved' ||
                room.status === 'deposit_reported' ||
                room.status === 'completed' ||
                (room.clientRating ?? 0) >= 4) && (
                <div
                  data-testid="deal-referral-partner-card"
                  className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                      <h3 className="font-display text-sm font-bold text-[#0B192C]">
                        Giới thiệu bạn bè làm Web — Nhận ngay ưu đãi bảo trì / hoa hồng
                      </h3>
                    </div>
                    <span className="rounded-md border border-emerald-300 bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-800">
                      {room.referralCode}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-700">
                    Mỗi đối tác / chủ doanh nghiệp đăng ký qua liên kết riêng dưới đây sẽ được ưu
                    tiên dựng Demo 0đ, tự động ghi nhận mã{' '}
                    <strong className="font-mono text-[#0B192C]">{room.referralCode}</strong> và
                    tặng ngay tháng bảo trì hoặc hoa hồng khi hoàn tất đặt cọc.
                  </p>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="flex-1 truncate rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-xs text-[#0B192C]">
                      {referralShareUrl}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="deal-copy-ref-btn"
                        onClick={async () => {
                          await navigator.clipboard.writeText(referralShareUrl).catch(() => {});
                          setCopiedRefLink(true);
                          window.setTimeout(() => setCopiedRefLink(false), 2000);
                          showToast('Đã sao chép link giới thiệu đối tác!');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3.5 py-2 text-xs font-bold text-[#0B192C] hover:bg-slate-50 transition-colors"
                      >
                        {copiedRefLink ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedRefLink ? 'Đã chép link' : 'Copy link giới thiệu'}</span>
                      </button>

                      <a
                        href={zaloContactUrl || 'https://zalo.me'}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="deal-zalo-ref-share-btn"
                        onClick={() => {
                          void navigator.clipboard.writeText(referralZaloMessage).catch(() => {});
                          showToast('Đã chép lời mời kèm link giới thiệu — dán gửi bạn bè trên Zalo!');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0068FF] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0055d4] transition-colors"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Gửi qua Zalo cho đối tác</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>
              )}
          </section>
        )}
      </main>

      {/* Mobile Sticky Bottom Bar (Compact <= 68px, single clear CTA) */}
      <div
        data-testid="deal-mobile-sticky-bar"
        className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md px-4 py-2.5 shadow-[0_-4px_18px_rgba(11,25,44,0.08)]"
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <div className="min-w-0 tabular-nums">
            <p className="text-[11px] font-medium text-slate-500 truncate">
              Tổng: {VND_FMT.format(pricing.effectiveTotalVnd)} đ
            </p>
            <p className="font-display text-sm font-extrabold text-[#C8102E] truncate">
              Cọc {room.depositPct}%: {VND_FMT.format(pricing.effectiveDepositVnd)} đ
            </p>
          </div>
          <button
            type="button"
            data-testid="deal-mobile-sticky-cta"
            onClick={scrollToActionSection}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#C8102E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#A50D26] whitespace-nowrap"
          >
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isApprovedOrBeyond ? 'Mở mã VietQR Cọc' : 'Duyệt & Mở QR Cọc'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
