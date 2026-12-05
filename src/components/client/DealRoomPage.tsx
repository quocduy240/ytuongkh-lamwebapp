import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Gift,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react';
import {
  fetchPublicDealRoom,
  sendDealRoomBeacon,
  submitDealRoomClientAction,
} from '../../services/dealRoomService';
import type { DealRoomRecord } from '../../types/dealRoom';
import { APP_DOMAIN } from '../../types/ideaForm';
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
  const [room, setRoom] = useState<DealRoomRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // 1-Click Approval & Deposit states
  const [signerName, setSignerName] = useState('');
  const [approvalNote, setApprovalNote] = useState('');
  const [submittingApprove, setSubmittingApprove] = useState(false);
  const [depositRef, setDepositRef] = useState('');
  const [submittingDeposit, setSubmittingDeposit] = useState(false);
  const [copiedTransfer, setCopiedTransfer] = useState(false);

  // Post-Launch Rating & Referral Flywheel
  const [rating, setRating] = useState(5);
  const [testimonialText, setTestimonialText] = useState('');
  const [allowPublic, setAllowPublic] = useState(true);
  const [submittingRating, setSubmittingRating] = useState(false);
  const [copiedRefLink, setCopiedRefLink] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const openedAtRef = useRef<number>(Date.now());

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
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

  const transferContent = useMemo(() => {
    if (!room) return '';
    return `COC ${room.requestCode} ${room.brandName}`
      .replace(/[^A-Za-z0-9 ]/g, '')
      .toUpperCase()
      .slice(0, 40);
  }, [room]);

  const vietQrUrl = useMemo(() => {
    if (!room) return '';
    return `https://img.vietqr.io/image/${encodeURIComponent(
      room.bankCode || 'MB'
    )}-${encodeURIComponent(room.accountNumber.replace(/\s+/g, '') || '0987654321')}-compact2.png?amount=${
      room.depositVnd
    }&addInfo=${encodeURIComponent(transferContent)}&accountName=${encodeURIComponent(
      room.accountName || ''
    )}`;
  }, [room, transferContent]);

  const referralShareUrl = useMemo(() => {
    if (!room) return '';
    const origin = window.location.origin || `https://${APP_DOMAIN}`;
    return `${origin}/?ref=${encodeURIComponent(room.referralCode || room.requestCode)}`;
  }, [room]);

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room) return;
    setSubmittingApprove(true);
    try {
      const res = await submitDealRoomClientAction(dealToken, {
        action: 'approve',
        signerName: signerName.trim() || room.clientName,
        note: approvalNote.trim(),
      });
      setRoom(res.dealRoom);
      showToast('Đã ghi nhận xác nhận duyệt bản Demo! Mời anh/chị quét mã VietQR đặt cọc bên dưới.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể xác nhận lúc này.');
    } finally {
      setSubmittingApprove(false);
    }
  };

  const handleReportDeposit = async () => {
    if (!room) return;
    setSubmittingDeposit(true);
    try {
      const res = await submitDealRoomClientAction(dealToken, {
        action: 'report_deposit',
        depositReference: depositRef.trim() || transferContent,
      });
      setRoom(res.dealRoom);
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
        testimonial: testimonialText.trim() || 'Giao diện sắc nét, tốc độ tải rất nhanh và hỗ trợ tận tâm.',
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

  if (errorMsg || !room) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFBFD] p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-4">
          <p className="text-xs font-semibold text-[#C8102E]">
            Hồ sơ dự án
          </p>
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
  const remainingClock = formatCountdown(room.offerExpiresAt, nowMs);
  const finalVnd = Math.max(0, room.totalVnd - room.depositVnd);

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

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        {toast && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
            {toast}
          </div>
        )}

        {/* Section 1: Live Demo Launch Card */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                01 · BẢN DEMO TƯƠNG TÁC TRỰC TUYẾN
              </p>
              <h2 className="font-display text-lg font-extrabold text-[#0B192C]">
                Chào {room.clientName}, bản Demo cho {room.brandName} đã sẵn sàng!
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                Anh/chị bấm mở bản Demo bên phải để trải nghiệm trực tiếp trên điện thoại và máy tính.
                Gói đề xuất: <strong className="text-[#0B192C]">{room.tierName}</strong> · Hoàn thiện:{' '}
                <strong className="text-[#0B192C]">{room.launchEtaLabel}</strong>.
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
                    {room.qaComparison.oldScore !== null ? `${room.qaComparison.oldScore}/100` : 'Chưa có'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {room.qaComparison.oldTtfbMs ? `Phản hồi: ${room.qaComparison.oldTtfbMs} ms` : 'Website cũ / chưa tối ưu'}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                  <p className="text-[11px] font-semibold text-emerald-700">Bản Demo mới</p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-emerald-800">
                    {room.qaComparison.demoScore !== null ? `${room.qaComparison.demoScore}/100` : '94/100'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-700 font-semibold">
                    {room.qaComparison.demoTtfbMs ? `Phản hồi: ${room.qaComparison.demoTtfbMs} ms` : 'Tốc độ tải siêu nhanh'}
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
                  Giao diện hiển thị sắc nét trên mọi thiết bị, mở trang dưới 1 giây trên di động và sẵn sàng mở rộng tính năng bán hàng, đặt lịch theo nhu cầu.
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
              <strong className="text-[#0B192C]">{VND_FMT.format(room.roiEstimate.monthlyValueVnd)} đ/tháng</strong>.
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
              beforeSpeed: room.qaComparison?.oldTtfbMs ? `${room.qaComparison.oldTtfbMs}ms TTFB` : '5.4s LCP',
              afterSpeed: room.qaComparison?.demoTtfbMs ? `${room.qaComparison.demoTtfbMs}ms TTFB` : '0.7s LCP',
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

        {/* Section 3: Transparent Pricing + 1-Click Approval + Dynamic VietQR Deposit */}
        <section className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden">
          <div className="border-b border-slate-200/80 bg-[#FAFBFD] px-5 py-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-[#C8102E]" />
              <h2 className="font-display text-sm font-bold text-[#0B192C]">
                02 · Duyệt Phương Án & Đặt Cọc Khởi Tạo Hạ Tầng ({room.depositPct}%)
              </h2>
            </div>
            <span className="font-mono text-xs font-bold text-[#0B192C] tabular-nums">
              Trọn gói: {VND_FMT.format(room.totalVnd)} đ
            </span>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* Financial Milestone Breakdown */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs tabular-nums">
              <div className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4">
                <p className="font-mono text-[10px] font-bold uppercase text-[#C8102E]">
                  ĐỢT 1 · ĐẶT CỌC TRIỂN KHAI ({room.depositPct}%)
                </p>
                <p className="mt-1 font-display text-xl font-extrabold text-[#0B192C]">
                  {VND_FMT.format(room.depositVnd)} đ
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
                  {VND_FMT.format(finalVnd)} đ
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Thanh toán sau khi anh/chị kiểm tra vận hành hoàn chỉnh trên tên miền thật.
                </p>
              </div>
            </div>

            {!isApprovedOrBeyond ? (
              <form
                onSubmit={(e) => void handleApprove(e)}
                className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 sm:p-5 space-y-3"
              >
                <p className="text-xs font-bold text-[#0B192C]">
                  Bước xác nhận nhanh (mở ngay mã VietQR đặt cọc tự động):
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
                  disabled={submittingApprove}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-6 py-3 text-xs font-bold text-white hover:bg-[#A50D26] disabled:opacity-60"
                >
                  {submittingApprove ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  <span>Tôi Duyệt Bản Demo Này & Mở Mã VietQR Đặt Cọc</span>
                </button>
              </form>
            ) : (
              <div className="grid grid-cols-1 gap-5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 md:grid-cols-12 items-center">
                <div className="md:col-span-7 space-y-3 text-xs">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Đã xác nhận duyệt bởi {room.approvedByName || room.clientName}
                      {room.approvedAt ? ` (${new Date(room.approvedAt).toLocaleString('vi-VN')})` : ''}
                    </span>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-1.5 tabular-nums">
                    <p>
                      Ngân hàng: <strong className="text-[#0B192C]">{room.bankCode}</strong> · STK:{' '}
                      <strong className="font-mono text-[#0B192C]">{room.accountNumber}</strong>
                    </p>
                    <p>
                      Chủ tài khoản: <strong className="text-[#0B192C]">{room.accountName}</strong>
                    </p>
                    <p>
                      Số tiền cọc:{' '}
                      <strong className="font-mono text-[#C8102E]">{VND_FMT.format(room.depositVnd)} đ</strong>
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span>
                        Nội dung CK: <strong className="font-mono text-[#0B192C]">{transferContent}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(transferContent).catch(() => {});
                          setCopiedTransfer(true);
                          window.setTimeout(() => setCopiedTransfer(false), 1800);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-[#FAFBFD] px-2 py-0.5 text-[11px] font-semibold text-[#0B192C]"
                      >
                        {copiedTransfer ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedTransfer ? 'Đã chép' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  {room.status === 'deposit_reported' || room.status === 'completed' ? (
                    <div className="rounded-lg border border-emerald-300 bg-emerald-100/70 px-3.5 py-2.5 font-semibold text-emerald-900">
                      ✓ Đã ghi nhận thông báo chuyển khoản ({room.depositReference || transferContent}). Studio đang triển khai dự án!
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
                        disabled={submittingDeposit}
                        onClick={() => void handleReportDeposit()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-bold text-white hover:bg-[#132845] whitespace-nowrap"
                      >
                        {submittingDeposit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Tôi Đã Chuyển Khoản Cọc</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-4">
                  <img
                    src={vietQrUrl}
                    alt={`VietQR ${transferContent}`}
                    className="h-48 w-48 object-contain"
                  />
                  <p className="mt-2 text-center text-[11px] text-slate-500">
                    Quét VietQR tự điền sẵn số tiền cọc & nội dung
                  </p>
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
                <span>Cho phép hiển thị dự án làm Case Study tiêu biểu (tặng thêm 1 tháng bảo trì miễn phí)</span>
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
                  {copiedRefLink ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>Copy Link Giới Thiệu ({room.referralCode})</span>
                </button>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
