import { type MouseEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crosshair,
  FileText,
  ImagePlus,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { Language } from '../../types/ideaForm';
import type {
  RefinementBatch,
  RefinementFeedbackCategory,
  RefinementPriority,
  RefinementViewportType,
} from '../../types/refinement';
import {
  deletePublicFeedbackPin,
  fetchPublicRefinementProject,
  flushPublicRefinementBatch,
  submitPublicFeedbackPin,
} from '../../services/refinementService';

interface DemoFeedbackPinOverlayProps {
  projectKey: string;
  projectTitle: string;
  clientName?: string;
  clientEmail?: string;
  viewport: RefinementViewportType;
  lang: Language;
  children: ReactNode;
}

const CATEGORIES: Array<{ id: RefinementFeedbackCategory; vi: string; en: string }> = [
  { id: 'layout_ui', vi: 'Bố cục & Giao diện', en: 'Layout & UI' },
  { id: 'content_media', vi: 'Nội dung & Ảnh', en: 'Content & Media' },
  { id: 'color_type', vi: 'Màu sắc & Chữ', en: 'Colors & Type' },
  { id: 'feature_flow', vi: 'Tính năng & Luồng', en: 'Feature & Flow' },
  { id: 'bug_responsive', vi: 'Lỗi hiển thị', en: 'Visual Bug' },
];

const PRIORITIES: Array<{ id: RefinementPriority; vi: string; en: string }> = [
  { id: 'normal', vi: 'Tiêu chuẩn', en: 'Normal' },
  { id: 'high', vi: 'Ưu tiên cao', en: 'High' },
  { id: 'urgent', vi: 'Khẩn cấp', en: 'Urgent' },
];

function formatCountdown(targetIso: string): string {
  const diffMs = Date.parse(targetIso) - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) return '00:00';
  const totalSec = Math.floor(diffMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function DemoFeedbackPinOverlay({
  projectKey,
  projectTitle,
  clientName,
  clientEmail,
  viewport,
  lang,
  children,
}: DemoFeedbackPinOverlayProps) {
  const isEn = lang === 'en';
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const screenshotInputRef = useRef<HTMLInputElement | null>(null);

  const [pinMode, setPinMode] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'pins' | 'doc'>('pins');
  const [batch, setBatch] = useState<RefinementBatch | null>(null);
  const [batchWindowMinutes, setBatchWindowMinutes] = useState(15);
  const [focusedPinId, setFocusedPinId] = useState<string | null>(null);
  const [countdownText, setCountdownText] = useState('');

  // Pending new pin state
  const [pendingPin, setPendingPin] = useState<{
    xPct: number;
    yPct: number;
    sectionLabel: string;
    cssSelector: string;
  } | null>(null);
  const [authorName, setAuthorName] = useState(clientName || '');
  const [category, setCategory] = useState<RefinementFeedbackCategory>('layout_ui');
  const [priority, setPriority] = useState<RefinementPriority>('normal');
  const [comment, setComment] = useState('');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [flushing, setFlushing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    try {
      const res = await fetchPublicRefinementProject({
        projectKey,
        title: projectTitle,
        demoUrl: typeof window !== 'undefined' ? window.location.href : '',
      });
      setBatch(res.activeBatch);
      setBatchWindowMinutes(res.batchWindowMinutes || 15);
    } catch {
      // Non-blocking on initial demo load
    }
  }, [projectKey, projectTitle]);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  useEffect(() => {
    if (!batch || batch.status !== 'collecting' || !batch.batchReadyAt) {
      setCountdownText('');
      return;
    }
    const tick = () => setCountdownText(formatCountdown(batch.batchReadyAt));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [batch]);

  const handleCanvasClickCapture = (ev: MouseEvent<HTMLDivElement>) => {
    if (!pinMode || !canvasRef.current) return;
    const target = ev.target as HTMLElement | null;
    if (target?.closest('[data-refinement-ui="true"]')) return;

    ev.preventDefault();
    ev.stopPropagation();

    const rect = canvasRef.current.getBoundingClientRect();
    const relX = ev.clientX - rect.left;
    const relY = ev.clientY - rect.top;
    const xPct = Math.max(2, Math.min(98, Math.round((relX / Math.max(rect.width, 1)) * 1000) / 10));
    const yPct = Math.max(
      1,
      Math.min(99, Math.round((relY / Math.max(rect.height, 1)) * 1000) / 10)
    );

    const sectionEl = target?.closest('section, header, footer, article, form, nav, main');
    const headingEl = sectionEl?.querySelector('h1, h2, h3');
    const sectionLabel =
      headingEl?.textContent?.trim().slice(0, 70) ||
      (sectionEl?.getAttribute('aria-label') || sectionEl?.tagName.toLowerCase() || 'Khu vực Demo');
    const cssSelector = target
      ? `${target.tagName.toLowerCase()}${target.id ? `#${target.id}` : ''}`
      : '';

    setPendingPin({ xPct, yPct, sectionLabel, cssSelector });
    setStatusMessage(null);
  };

  const handleScreenshotPick = (file: File | null | undefined) => {
    if (!file || !/^image\/(png|jpeg|jpg|webp)$/.test(file.type)) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 720 / Math.max(img.width, img.height, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setScreenshotDataUrl(canvas.toDataURL('image/jpeg', 0.72));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSavePin = async () => {
    if (!pendingPin || comment.trim().length < 2 || submitting) return;
    setSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await submitPublicFeedbackPin({
        projectKey,
        projectTitle,
        clientName: authorName.trim() || clientName,
        clientEmail,
        demoUrl: window.location.href,
        authorName: authorName.trim() || clientName || (isEn ? 'Client Reviewer' : 'Khách xem Demo'),
        category,
        priority,
        comment: comment.trim(),
        pagePath: window.location.pathname + window.location.search,
        sectionLabel: pendingPin.sectionLabel,
        cssSelector: pendingPin.cssSelector,
        coordXPct: pendingPin.xPct,
        coordYPct: pendingPin.yPct,
        viewportType: viewport,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        screenshotDataUrl: screenshotDataUrl || undefined,
      });
      setBatch(res.batch);
      setFocusedPinId(res.item.id);
      setPendingPin(null);
      setComment('');
      setScreenshotDataUrl('');
      setPinMode(false);
      setDrawerOpen(true);
      setStatusMessage(
        res.autoPromotedToReady
          ? isEn
            ? 'Feedback saved and automatically batched for Studio review!'
            : 'Đã lưu góp ý & tự động chuyển đợt sang Studio xử lý!'
          : isEn
            ? `Pin #${String(res.item.pinNumber).padStart(2, '0')} saved into the unified refinement doc.`
            : `Đã ghim #${String(res.item.pinNumber).padStart(2, '0')} vào tài liệu tinh chỉnh hợp nhất.`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Không thể lưu điểm góp ý.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePin = async (pinId: string) => {
    try {
      const res = await deletePublicFeedbackPin(pinId, projectKey);
      if (res.batch) setBatch(res.batch);
    } catch {
      // Ignore delete error if already promoted
    }
  };

  const handleFlushNow = async () => {
    if (flushing) return;
    setFlushing(true);
    try {
      const res = await flushPublicRefinementBatch(projectKey);
      setBatch(res.batch);
      setStatusMessage(
        isEn
          ? 'Refinement round sent directly to Admin Launchpad!'
          : 'Đã chốt đợt góp ý & phát tín hiệu ngay đến Admin Launchpad!'
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Chưa thể chốt đợt lúc này.');
    } finally {
      setFlushing(false);
    }
  };

  const pins = batch?.items || [];

  return (
    <div ref={canvasRef} onClickCapture={handleCanvasClickCapture} className="relative">
      {/* Live Demo Content */}
      <div className={pinMode ? 'cursor-crosshair select-none' : ''}>{children}</div>

      {/* Top Pin-Mode Guidance Bar (Only visible when actively pinning) */}
      {pinMode && (
        <div
          data-refinement-ui="true"
          className="fixed top-16 left-1/2 z-40 -translate-x-1/2 flex items-center gap-3 rounded-xl border border-[#0B192C] bg-[#0B192C] px-4 py-2.5 text-xs text-white shadow-xl"
        >
          <Crosshair className="h-4 w-4 text-[#C8102E] shrink-0" />
          <span className="font-medium">
            {isEn
              ? 'Click anywhere on the demo to drop a visual feedback pin'
              : 'Bấm trực tiếp vào vị trí bất kỳ trên bản demo để thả ghim góp ý'}
          </span>
          <button
            type="button"
            onClick={() => {
              setPinMode(false);
              setPendingPin(null);
            }}
            className="rounded-md border border-white/25 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            {isEn ? 'Exit Pin Mode' : 'Thoát ghim'}
          </button>
        </div>
      )}

      {/* Rendered Saved Pins directly anchored on the Demo Canvas */}
      {(pinMode || drawerOpen) &&
        pins.map((pin) => {
          const isFocused = focusedPinId === pin.id;
          return (
            <button
              key={pin.id}
              type="button"
              data-refinement-ui="true"
              onClick={(e) => {
                e.stopPropagation();
                setFocusedPinId(pin.id);
                setDrawerOpen(true);
                setDrawerTab('pins');
              }}
              style={{
                left: `${pin.coordXPct}%`,
                top: `${pin.coordYPct}%`,
              }}
              title={`#${String(pin.pinNumber).padStart(2, '0')}: ${pin.comment}`}
              className={`absolute z-30 -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white font-mono text-[11px] font-bold text-white shadow-lg transition-transform tabular-nums ${
                isFocused
                  ? 'scale-125 bg-[#0B192C] ring-4 ring-[#C8102E]/35'
                  : 'bg-[#C8102E] hover:scale-110'
              }`}
            >
              {String(pin.pinNumber).padStart(2, '0')}
            </button>
          );
        })}

      {/* Pending New Pin Marker + Floating Composer Popover */}
      {pendingPin && (
        <>
          <div
            data-refinement-ui="true"
            style={{ left: `${pendingPin.xPct}%`, top: `${pendingPin.yPct}%` }}
            className="absolute z-40 -translate-x-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#0B192C] text-white shadow-xl"
          >
            <MapPin className="h-4 w-4 text-[#C8102E]" />
          </div>

          <div
            data-refinement-ui="true"
            className="fixed bottom-20 right-4 sm:right-6 z-50 w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-300 bg-white p-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn ? 'Add Visual Feedback Pin' : 'Góp ý tại vị trí vừa chấm'}
                </p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500 tabular-nums">
                  {pendingPin.sectionLabel} · X:{pendingPin.xPct}% Y:{pendingPin.yPct}%
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingPin(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0B192C]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#0B192C] bg-[#0B192C] text-white'
                          : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-400'
                      }`}
                    >
                      {isEn ? cat.en : cat.vi}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder={isEn ? 'Your name (optional)' : 'Tên bạn (tùy chọn)'}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as RefinementPriority)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {isEn ? p.en : p.vi}
                    </option>
                  ))}
                </select>
              </div>

              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  isEn
                    ? 'Describe what you would like adjusted here...'
                    : 'Nhập ý kiến chỉnh sửa tự nhiên (VD: đổi nút này nổi hơn, mở rộng khoảng cách chữ, thêm form đặt lịch...)'
                }
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
              />

              <div className="flex items-center justify-between gap-2">
                <input
                  ref={screenshotInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleScreenshotPick(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => screenshotInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0B192C]"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[#C8102E]" />
                  <span>
                    {screenshotDataUrl
                      ? isEn
                        ? 'Image attached'
                        : 'Đã đính kèm ảnh'
                      : isEn
                        ? 'Attach sample image'
                        : 'Đính ảnh minh họa'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={submitting || comment.trim().length < 2}
                  onClick={() => void handleSavePin()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>{isEn ? 'Save Pin' : 'Lưu điểm góp ý'}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Compact Floating Action Dock (Bottom-Left to avoid overlapping existing Bottom-Right Floating Hub) */}
      <div
        data-refinement-ui="true"
        className="fixed bottom-4 left-4 z-40 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={() => {
            setPinMode((prev) => !prev);
            setPendingPin(null);
          }}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-lg transition-colors whitespace-nowrap shrink-0 ${
            pinMode
              ? 'border-[#0B192C] bg-[#0B192C] text-white'
              : 'border-[#C8102E] bg-[#C8102E] text-white hover:bg-[#A50D26]'
          }`}
        >
          <Crosshair className="h-3.5 w-3.5" />
          <span>
            {pinMode
              ? isEn
                ? 'Pinning Active...'
                : 'Đang chấm góp ý...'
              : isEn
                ? 'Pin Direct Feedback'
                : 'Góp ý trực tiếp'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDrawerOpen((prev) => !prev)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] shadow-lg hover:border-[#0B192C] whitespace-nowrap shrink-0 tabular-nums"
        >
          <MessageSquarePlus className="h-3.5 w-3.5 text-[#C8102E]" />
          <span>
            {isEn ? 'Notes' : 'Góp ý'} ({pins.length})
          </span>
        </button>
      </div>

      {/* Collapsible Side Refinement Feedback Drawer */}
      {drawerOpen && (
        <aside
          data-refinement-ui="true"
          className="fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#C8102E]">
                {isEn ? 'Live Demo Refinement' : 'Khu Vực Góp Ý Tinh Chỉnh Trực Tiếp'}
              </p>
              <h3 className="mt-0.5 truncate font-display text-base font-bold text-[#0B192C]">
                {projectTitle}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                {batch
                  ? `${isEn ? 'Round' : 'Đợt'} #${batch.roundNumber} · ${pins.length} ${
                      isEn ? 'pins' : 'điểm ghim'
                    }`
                  : isEn
                    ? `Auto-batches every ${batchWindowMinutes}m`
                    : `Tự động gom đợt sau ${batchWindowMinutes} phút`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close drawer"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-[#0B192C] hover:text-[#0B192C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Live Batch Status & Countdown */}
          <div className="border-b border-slate-200 bg-[#F8FAFC] px-5 py-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B192C]">
                <Clock className="h-3.5 w-3.5 text-[#C8102E]" />
                {batch?.status === 'ready_for_admin'
                  ? isEn
                    ? 'Sent to Studio Launchpad'
                    : 'Đã gửi sang Studio xử lý'
                  : batch?.status === 'in_progress'
                    ? isEn
                      ? 'Studio is refining this round'
                      : 'Studio đang tinh chỉnh đợt này'
                    : batch?.status === 'deployed_verify'
                      ? isEn
                        ? 'Updated build deployed — ready to review'
                        : 'Đã deploy bản mới — mời bạn nghiệm thu'
                      : countdownText
                        ? `${isEn ? 'Auto-sending batch in' : 'Tự gom & báo Studio sau'} ${countdownText}`
                        : isEn
                          ? 'Drop pins to start a refinement doc'
                          : 'Chấm ghim để bắt đầu gom tài liệu tinh chỉnh'}
              </span>
            </div>

            {statusMessage && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{statusMessage}</span>
              </p>
            )}

            <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDrawerTab('pins')}
                className={`flex-1 rounded-md px-3 py-1.5 font-semibold transition-colors ${
                  drawerTab === 'pins' ? 'bg-white text-[#0B192C] shadow-sm' : 'text-slate-600'
                }`}
              >
                {isEn ? `Pin List (${pins.length})` : `Danh sách ghim (${pins.length})`}
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('doc')}
                className={`flex-1 inline-flex items-center justify-center gap-1 rounded-md px-3 py-1.5 font-semibold transition-colors ${
                  drawerTab === 'doc' ? 'bg-white text-[#0B192C] shadow-sm' : 'text-slate-600'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{isEn ? 'Consolidated Doc' : 'Tài liệu hợp nhất'}</span>
              </button>
            </div>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-5">
            {drawerTab === 'pins' ? (
              pins.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center">
                  <Crosshair className="mx-auto h-7 w-7 text-[#C8102E]" />
                  <p className="mt-3 text-sm font-bold text-[#0B192C]">
                    {isEn ? 'No feedback pins yet' : 'Chưa có điểm góp ý nào'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {isEn
                      ? 'Click "Pin Direct Feedback" and tap any section on the demo to leave structured comments.'
                      : 'Bấm "Chấm thêm ghim" rồi chỉ thẳng vào vị trí bạn muốn chỉnh sửa trên bản demo. Mọi góp ý sẽ tự động gộp thành một tài liệu hoàn chỉnh gửi Studio.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setPinMode(true);
                    }}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132845]"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Start Pinning Now' : 'Bắt đầu chấm ghim ngay'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {pins.map((pin) => {
                    const catLabel =
                      CATEGORIES.find((c) => c.id === pin.category)?.[lang] || pin.category;
                    return (
                      <div
                        key={pin.id}
                        onClick={() => setFocusedPinId(pin.id)}
                        className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                          focusedPinId === pin.id
                            ? 'border-[#0B192C] bg-[#0B192C]/[0.03]'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs text-slate-500 tabular-nums">
                            <span className="font-mono font-bold text-[#C8102E]">
                              #{String(pin.pinNumber).padStart(2, '0')}
                            </span>
                            <span className="mx-1.5">·</span>
                            <span className="font-medium text-[#0B192C]">{catLabel}</span>
                            <span className="mx-1.5">·</span>
                            <span className="font-mono text-[11px]">
                              {pin.viewportType.toUpperCase()}
                            </span>
                          </div>
                          {batch?.status === 'collecting' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDeletePin(pin.id);
                              }}
                              aria-label="Delete pin"
                              className="rounded p-1 text-slate-400 hover:text-[#C8102E]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 truncate">
                          {pin.sectionLabel} · X:{pin.coordXPct.toFixed(1)}% Y:
                          {pin.coordYPct.toFixed(1)}%
                        </p>
                        <p className="mt-2 text-xs leading-relaxed text-[#0B192C] whitespace-pre-wrap">
                          {pin.comment}
                        </p>
                        {pin.screenshotDataUrl && (
                          <img
                            src={pin.screenshotDataUrl}
                            alt={`Pin ${pin.pinNumber}`}
                            className="mt-2 max-h-32 rounded-lg border border-slate-200 object-cover"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 font-mono text-[11px] leading-relaxed text-[#0B192C]">
                {batch?.consolidatedMarkdown ||
                  (isEn
                    ? 'No consolidated document yet. Add at least one pin.'
                    : 'Tài liệu hợp nhất sẽ tự động hình thành ngay khi bạn thả điểm ghim đầu tiên.')}
              </pre>
            )}
          </div>

          {/* Drawer Footer Controls */}
          <div className="border-t border-slate-200 bg-white px-5 py-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setPinMode(true);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0B192C] bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:bg-[#0B192C] hover:text-white transition-colors whitespace-nowrap"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>{isEn ? 'Drop Another Pin' : 'Chấm thêm ghim'}</span>
            </button>

            {batch && batch.status === 'collecting' && pins.length > 0 && (
              <button
                type="button"
                disabled={flushing}
                onClick={() => void handleFlushNow()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 whitespace-nowrap"
              >
                {flushing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>{isEn ? 'Send Round Now' : 'Gửi chốt đợt ngay'}</span>
              </button>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
