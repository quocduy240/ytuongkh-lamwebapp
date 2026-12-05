import { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Link2,
  Loader2,
  Monitor,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  X,
  Zap,
} from 'lucide-react';
import type { Language } from '../types/ideaForm';
import type { AiIntakeAutofillFields, AiIntakeAutofillResponse } from '../types/refinement';
import { runAiIntakeAutofill } from '../services/refinementService';

interface AiIntakeAutoFillBarProps {
  lang: Language;
  onApplyFields: (fields: AiIntakeAutofillFields, summary: string) => void;
  onUndoApply?: () => void;
  canUndo?: boolean;
}

async function resizeImageToDataUrl(
  file: File,
  maxDim = 1024
): Promise<{ base64: string; mimeType: string; previewUrl: string; name: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            base64: dataUrl,
            mimeType: file.type || 'image/jpeg',
            previewUrl: dataUrl,
            name: file.name,
          });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        resolve({
          base64: compressed,
          mimeType: 'image/jpeg',
          previewUrl: compressed,
          name: file.name,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

const FIELD_LABELS: Record<keyof AiIntakeAutofillFields, { vi: string; en: string }> = {
  brandName: { vi: 'Tên thương hiệu', en: 'Brand name' },
  websiteType: { vi: 'Loại website', en: 'Website type' },
  industry: { vi: 'Ngành nghề', en: 'Industry' },
  primaryGoal: { vi: 'Mục tiêu chính', en: 'Primary goal' },
  businessSummary: { vi: 'Mô tả dự án', en: 'Project summary' },
  targetAudience: { vi: 'Khách hàng mục tiêu', en: 'Target audience' },
  visualStyle: { vi: 'Phong cách giao diện', en: 'Visual style' },
  brandColors: { vi: 'Bảng màu chủ đạo', en: 'Brand palette' },
  desiredFeatures: { vi: 'Tính năng ưu tiên', en: 'Priority features' },
  requiredPages: { vi: 'Danh sách trang', en: 'Core pages' },
  existingDomain: { vi: 'Website hiện tại', en: 'Existing domain' },
  templateReferenceUrl: { vi: 'URL tham khảo', en: 'Reference URL' },
  freeformNotes: { vi: 'Ghi chú thiết kế', en: 'Design notes' },
};

export function AiIntakeAutoFillBar({
  lang,
  onApplyFields,
  onUndoApply,
  canUndo = false,
}: AiIntakeAutoFillBarProps) {
  const isEn = lang === 'en';
  const [expanded, setExpanded] = useState(false);
  const [description, setDescription] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [sampleImage, setSampleImage] = useState<{
    base64: string;
    mimeType: string;
    previewUrl: string;
    name: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<AiIntakeAutofillResponse | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (file: File | null | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    if (!/^image\/(png|jpeg|jpg|webp)$/.test(file.type)) {
      setErrorMsg(
        isEn
          ? 'Please select a PNG, JPG, or WebP screenshot.'
          : 'Vui lòng chọn ảnh định dạng PNG, JPG hoặc WebP.'
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg(
        isEn ? 'Image must be smaller than 10MB.' : 'Dung lượng ảnh mẫu tối đa 10MB.'
      );
      return;
    }
    try {
      const processed = await resizeImageToDataUrl(file);
      setSampleImage(processed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xử lý ảnh mẫu.');
    }
  };

  const handleRunAutofill = async () => {
    const trimmedDesc = description.trim();
    const trimmedUrl = referenceUrl.trim();
    if (!trimmedDesc && !trimmedUrl && !sampleImage) {
      setErrorMsg(
        isEn
          ? 'Enter a quick idea, paste a reference URL, or upload a sample design screenshot.'
          : 'Hãy nhập vài dòng ý tưởng, dán đường link web mẫu/web cũ hoặc tải lên ảnh thiết kế ưng ý.'
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await runAiIntakeAutofill({
        description: trimmedDesc || undefined,
        referenceUrl: trimmedUrl || undefined,
        sampleImageBase64: sampleImage?.base64,
        sampleImageMimeType: sampleImage?.mimeType,
        lang,
      });
      setLastResult(res);
      onApplyFields(res.fields, res.confidenceSummary);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to analyze right now. Please fill the form manually.'
            : 'Chưa thể phân tích tự động lúc này. Bạn có thể điền trực tiếp biểu mẫu bên dưới.'
      );
    } finally {
      setLoading(false);
    }
  };

  const filledKeys = lastResult
    ? (Object.keys(lastResult.fields) as Array<keyof AiIntakeAutofillFields>)
    : [];

  return (
    <section
      aria-label={isEn ? '30-Second Smart Brief Helper' : 'Công cụ Gợi ý & Điền Nhanh Biểu Mẫu'}
      className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#C8102E] shrink-0" aria-hidden="true" />
            <span className="font-semibold text-[#C8102E]">
              {isEn ? 'Smart Quick-Fill' : 'Điền Nhanh 30 Giây'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isEn ? 'Notes · Reference URL · Layout Image' : 'Mô tả ngắn · Link mẫu · Ảnh giao diện'}
            </span>
          </div>
          <h3 className="mt-1 font-display text-sm font-bold text-[#0B192C] sm:text-base">
            {isEn
              ? 'Save 80% typing time — auto-structure all 3 brief steps from your notes'
              : 'Tiết kiệm 80% thời gian nhập liệu — Hệ thống tự đọc mô tả & điền sẵn cả 3 bước'}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex min-h-[44px] sm:min-h-[40px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
        >
          <span>{expanded ? (isEn ? 'Hide' : 'Thu gọn') : isEn ? 'Open Quick Fill' : 'Mở Điền nhanh'}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 space-y-3.5 border-t border-slate-200/80 pt-4">
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            {/* Quick Idea Text */}
            <div className="lg:col-span-6">
              <label
                htmlFor="aiQuickDesc"
                className="block text-xs font-semibold text-[#0B192C]"
              >
                {isEn ? '1. Quick idea (2–3 sentences)' : '1. Mô tả ngắn ý tưởng (2–3 câu)'}
              </label>
              <textarea
                id="aiQuickDesc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g. Boutique beachfront resort in Phu Quoc named Coral Bay, minimalist warm beige & navy style, direct room booking + Zalo chat...'
                    : 'VD: Chuỗi spa dưỡng sinh cao cấp tại TP.HCM tên An Nhiên, phong cách tối giản sang trọng, cần đặt lịch online, bảng giá dịch vụ và chat Zalo nhanh...'
                }
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base sm:text-xs leading-relaxed text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
              />
            </div>

            {/* Reference / Existing URL + Sample Design Image */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-3.5">
              <div>
                <label
                  htmlFor="aiQuickUrl"
                  className="block text-xs font-semibold text-[#0B192C]"
                >
                  {isEn ? '2. Existing website or sample URL' : '2. Link web hiện tại hoặc web mẫu ưng ý'}
                </label>
                <div className="relative mt-1.5">
                  <Link2
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 sm:h-3.5 sm:w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="aiQuickUrl"
                    type="url"
                    inputMode="url"
                    value={referenceUrl}
                    onChange={(e) => setReferenceUrl(e.target.value)}
                    placeholder={
                      isEn ? 'https://example.com (optional)' : 'https://webcu.vn hoặc link mẫu tham khảo'
                    }
                    className="block min-h-[44px] sm:min-h-[38px] w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 sm:pl-8 pr-3 text-base sm:text-xs text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#0B192C]">
                  {isEn ? '3. Upload sample UI screenshot' : '3. Tải ảnh mẫu giao diện / bảng màu'}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => void handleFileChange(e.target.files?.[0])}
                />
                {sampleImage ? (
                  <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={sampleImage.previewUrl}
                        alt={sampleImage.name}
                        className="h-9 w-11 rounded object-cover border border-slate-200 shrink-0"
                      />
                      <span className="truncate text-xs font-medium text-[#0B192C]">
                        {sampleImage.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSampleImage(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      aria-label={isEn ? 'Remove image' : 'Xóa ảnh mẫu'}
                      className="inline-flex h-10 w-10 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-[#C8102E]"
                    >
                      <X className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-1.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-center text-xs font-medium text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
                  >
                    <ImagePlus className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-[#C8102E]" aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'Choose PNG / JPG / WebP screenshot'
                        : 'Chọn ảnh chụp web mẫu (Tự rút bảng màu)'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              {isEn
                ? 'You can review, edit, or undo every auto-filled field before submitting.'
                : 'Mọi thông tin điền sẵn đều có thể chỉnh sửa tự do hoặc hoàn tác chỉ với 1 bấm.'}
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
              {canUndo && onUndoApply && (
                <button
                  type="button"
                  onClick={() => {
                    onUndoApply();
                    setLastResult(null);
                  }}
                  className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Undo Quick Fill' : 'Hoàn tác điền nhanh'}</span>
                </button>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleRunAutofill()}
                className="inline-flex min-h-[46px] sm:min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#C8102E] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#A50D26] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5" />
                )}
                <span>
                  {loading
                    ? isEn
                      ? 'Structuring your brief...'
                      : 'Đang phân tích ý tưởng...'
                    : isEn
                      ? 'Analyze & Auto-Fill Form'
                      : 'Phân tích & Điền nhanh'}
                </span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs font-medium text-[#C8102E]">
              {errorMsg}
            </p>
          )}

          {lastResult && (
            <div className="space-y-3">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-[#0B192C]">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-emerald-800">
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span>{lastResult.confidenceSummary}</span>
                </div>
                {filledKeys.length > 0 && (
                  <p className="mt-1 text-[11px] text-slate-600">
                    {isEn ? 'Populated:' : 'Đã tự điền:'}{' '}
                    {filledKeys.map((k) => FIELD_LABELS[k]?.[lang] || k).join(' · ')}
                  </p>
                )}
              </div>

              {/* Phase 2.1: Live 30-Second Mini-Preview Sandbox Card */}
              {lastResult.previewBlueprint && (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C8102E]">
                        {isEn ? '30-SECOND LIVE MINI-PREVIEW' : 'BẢN NHÁP GIAO DIỆN 30 GIÂY'}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#0B192C]">
                        {lastResult.previewBlueprint.brandName || lastResult.fields.brandName || (isEn ? 'Your Brand' : 'Thương hiệu của bạn')}
                      </p>
                    </div>

                    <div
                      role="group"
                      aria-label={isEn ? 'Preview viewport' : 'Khung xem thử'}
                      className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewViewport('desktop')}
                        aria-pressed={previewViewport === 'desktop'}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          previewViewport === 'desktop'
                            ? 'bg-[#0B192C] text-white'
                            : 'text-slate-600 hover:text-[#0B192C]'
                        }`}
                      >
                        <Monitor className="h-3 w-3" aria-hidden="true" />
                        <span>Desktop</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewViewport('mobile')}
                        aria-pressed={previewViewport === 'mobile'}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          previewViewport === 'mobile'
                            ? 'bg-[#0B192C] text-white'
                            : 'text-slate-600 hover:text-[#0B192C]'
                        }`}
                      >
                        <Smartphone className="h-3 w-3" aria-hidden="true" />
                        <span>Mobile</span>
                      </button>
                    </div>
                  </div>

                  {/* Interactive Viewport Frame */}
                  <div className="mt-3 flex justify-center">
                    <div
                      className={`w-full overflow-hidden rounded-xl border border-slate-200 bg-[#FAFBFD] transition-all duration-200 ${
                        previewViewport === 'mobile' ? 'max-w-[300px]' : 'max-w-full'
                      }`}
                    >
                      {/* Mini Browser Chrome */}
                      <div
                        className="flex items-center justify-between px-3 py-2 text-white"
                        style={{
                          backgroundColor:
                            lastResult.fields.brandColors?.[0] || '#0B192C',
                        }}
                      >
                        <span className="truncate font-display text-[11px] font-bold">
                          {lastResult.previewBlueprint.brandName ||
                            lastResult.fields.brandName ||
                            'Brand Studio'}
                        </span>
                        <div className="flex items-center gap-1.5 text-[10px] opacity-85">
                          <span className="hidden sm:inline">
                            {lastResult.fields.visualStyle || 'Modern'}
                          </span>
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-full border border-white/40"
                            style={{
                              backgroundColor:
                                lastResult.previewBlueprint.accentHex ||
                                lastResult.fields.brandColors?.[1] ||
                                '#C8102E',
                            }}
                          />
                        </div>
                      </div>

                      {/* Mini Hero Preview */}
                      <div className="p-4 sm:p-5 bg-white">
                        <h4 className="font-display text-sm sm:text-base font-extrabold leading-snug text-[#0B192C]">
                          {lastResult.previewBlueprint.heroHeadline}
                        </h4>
                        <p className="mt-1.5 text-[11px] sm:text-xs leading-relaxed text-slate-600">
                          {lastResult.previewBlueprint.heroSubheadline}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span
                            className="inline-flex items-center rounded-lg px-3 py-1.5 text-[11px] font-bold text-white"
                            style={{
                              backgroundColor:
                                lastResult.previewBlueprint.accentHex ||
                                lastResult.fields.brandColors?.[1] ||
                                '#C8102E',
                            }}
                          >
                            {lastResult.previewBlueprint.primaryCta}
                          </span>
                          <span className="text-[10px] font-medium text-slate-400">
                            {isEn ? 'Concept Preview · 0đ Demo in 24–48h' : 'Khung phác thảo nhanh · Bản Demo chạy thật trong 24–48h'}
                          </span>
                        </div>
                      </div>

                      {/* Suggested Sections Strip */}
                      {lastResult.previewBlueprint.sections &&
                        lastResult.previewBlueprint.sections.length > 0 && (
                          <div className="border-t border-slate-100 bg-slate-50/80 px-3.5 py-2.5">
                            <p className="font-mono text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                              {isEn ? 'Proposed Page Architecture' : 'Cấu trúc bố cục đề xuất'}
                            </p>
                            <div
                              className={`mt-1.5 grid gap-1.5 ${
                                previewViewport === 'mobile'
                                  ? 'grid-cols-2'
                                  : 'grid-cols-2 sm:grid-cols-4'
                              }`}
                            >
                              {lastResult.previewBlueprint.sections.slice(0, 6).map((sec, idx) => (
                                <div
                                  key={`${sec}-${idx}`}
                                  className="rounded-md border border-slate-200/80 bg-white px-2 py-1.5 text-[10px] font-semibold text-slate-700 truncate"
                                  title={sec}
                                >
                                  <span className="mr-1 font-mono text-[9px] text-slate-400">
                                    0{idx + 1}
                                  </span>
                                  {sec}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
