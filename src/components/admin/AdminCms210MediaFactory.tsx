import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ImagePlus,
  Loader2,
  Play,
  Search,
  Sparkles,
  Square,
  UploadCloud,
} from 'lucide-react';
import {
  CMS_210_MEDIA_BLUEPRINTS,
  CMS_TOPIC_CLUSTERS,
  type Cms210MediaBlueprint,
} from '../../data/cms60ArticlesMatrix';
import { uploadCmsMediaToR2 } from '../../services/cmsDynamicService';
import type { CoreCmsMediaItem } from '../../types/corePlatform';
import { renderBlueprintToWatermarkedWebp } from '../../utils/cmsMediaBlueprintRenderer';
import { processCmsImageWithWatermark } from '../../utils/watermarkProcessor';

interface AdminCms210MediaFactoryProps {
  uploadedMedia: CoreCmsMediaItem[];
  watermarkLabel: string;
  includeCenterGhost: boolean;
  onMediaUploaded: (item: CoreCmsMediaItem) => void;
  onNotify?: (msg: string) => void;
  onSelectShortcodeForEditor?: (shortcode: string, media: CoreCmsMediaItem) => void;
}

export function AdminCms210MediaFactory({
  uploadedMedia,
  watermarkLabel,
  includeCenterGhost,
  onMediaUploaded,
  onNotify,
  onSelectShortcodeForEditor,
}: AdminCms210MediaFactoryProps) {
  const [phaseFilter, setPhaseFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'cover' | 'inline'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'uploaded'>('all');
  const [flagshipOnly, setFlagshipOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [pageSize, setPageSize] = useState(24);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    done: number;
    total: number;
    succeeded: number;
    failed: number;
    currentLabel: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const cancelBatchRef = useRef(false);
  const customFileInputRef = useRef<HTMLInputElement | null>(null);
  const customSlotRef = useRef<Cms210MediaBlueprint | null>(null);

  const uploadedByKey = useMemo(() => {
    const map = new Map<string, CoreCmsMediaItem>();
    for (const m of uploadedMedia) {
      if (m.mimeType !== 'image/svg+xml') {
        map.set(m.r2Key, m);
      }
    }
    return map;
  }, [uploadedMedia]);

  const stats = useMemo(() => {
    let totalUploaded = 0;
    let p1Up = 0;
    let p2Up = 0;
    let p3Up = 0;
    let day1Total = 0;
    let day1Up = 0;

    for (const bp of CMS_210_MEDIA_BLUEPRINTS) {
      const isUp = uploadedByKey.has(bp.r2Key);
      if (isUp) {
        totalUploaded += 1;
        if (bp.phase === 1) p1Up += 1;
        else if (bp.phase === 2) p2Up += 1;
        else p3Up += 1;
      }
      if (bp.isDay1Flagship) {
        day1Total += 1;
        if (isUp) day1Up += 1;
      }
    }
    return { totalUploaded, p1Up, p2Up, p3Up, day1Total, day1Up };
  }, [uploadedByKey]);

  const filteredSlots = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return CMS_210_MEDIA_BLUEPRINTS.filter((bp) => {
      if (phaseFilter !== 'all' && bp.phase !== phaseFilter) return false;
      if (roleFilter === 'cover' && bp.role !== 'cover') return false;
      if (roleFilter === 'inline' && bp.role === 'cover') return false;
      if (flagshipOnly && !bp.isDay1Flagship) return false;
      const isUp = uploadedByKey.has(bp.r2Key);
      if (statusFilter === 'uploaded' && !isUp) return false;
      if (statusFilter === 'pending' && isUp) return false;
      if (q) {
        const hay = `${bp.postOrder} ${bp.postSlug} ${bp.postTitle} ${bp.sceneVi} ${bp.r2Key}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [phaseFilter, roleFilter, flagshipOnly, statusFilter, searchTerm, uploadedByKey]);

  const uploadSingleBlueprint = async (bp: Cms210MediaBlueprint): Promise<boolean> => {
    try {
      const processed = await renderBlueprintToWatermarkedWebp(bp, {
        watermarkLabel: watermarkLabel || 'DemoWeb0đ',
        includeCenterGhost,
      });
      URL.revokeObjectURL(processed.previewUrl);

      const res = await uploadCmsMediaToR2({
        dataUrl: processed.dataUrl,
        postSlug: bp.postSlug,
        phase: bp.phase,
        role: bp.role,
        altText: bp.altText,
        caption: bp.caption,
        width: processed.width,
        height: processed.height,
        watermarked: true,
        watermarkLabel: watermarkLabel || 'DemoWeb0đ',
        sha256Hash: processed.sha256Hash,
      });
      if (res.ok && res.media) {
        onMediaUploaded(res.media);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleRenderOne = async (bp: Cms210MediaBlueprint) => {
    setBusyKey(bp.r2Key);
    const ok = await uploadSingleBlueprint(bp);
    setBusyKey(null);
    if (ok) {
      onNotify?.(`Đã tạo & nạp ảnh WebP có dấu ${watermarkLabel} lên R2: ${bp.r2Key}`);
    } else {
      onNotify?.(`Không thể nạp slot ${bp.r2Key}. Kiểm tra kết nối hoặc đăng nhập Admin.`);
    }
  };

  const handleCustomFilePick = (bp: Cms210MediaBlueprint) => {
    customSlotRef.current = bp;
    customFileInputRef.current?.click();
  };

  const handleCustomFileSelected = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    const bp = customSlotRef.current;
    if (!file || !bp) return;

    setBusyKey(bp.r2Key);
    try {
      const processed = await processCmsImageWithWatermark(file, {
        role: bp.role,
        watermarkLabel: watermarkLabel || 'DemoWeb0đ',
        includeCenterGhost,
      });
      URL.revokeObjectURL(processed.previewUrl);
      const res = await uploadCmsMediaToR2({
        dataUrl: processed.dataUrl,
        postSlug: bp.postSlug,
        phase: bp.phase,
        role: bp.role,
        altText: bp.altText,
        caption: bp.caption,
        width: processed.width,
        height: processed.height,
        watermarked: true,
        watermarkLabel: watermarkLabel || 'DemoWeb0đ',
        sha256Hash: processed.sha256Hash,
      });
      if (res.ok && res.media) {
        onMediaUploaded(res.media);
        onNotify?.(`Đã đóng dấu ${watermarkLabel} & nạp ảnh thật vào đúng slot ${bp.r2Key}.`);
      } else {
        onNotify?.(res.error || `Không thể nạp ảnh vào ${bp.r2Key}.`);
      }
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Xử lý ảnh thất bại.');
    } finally {
      setBusyKey(null);
      if (customFileInputRef.current) customFileInputRef.current.value = '';
    }
  };

  const runBatchUpload = async (targetSlots: Cms210MediaBlueprint[], batchName: string) => {
    const pending = targetSlots.filter((bp) => !uploadedByKey.has(bp.r2Key));
    if (pending.length === 0) {
      onNotify?.(`Tất cả slot trong nhóm "${batchName}" đã được nạp lên R2.`);
      return;
    }

    cancelBatchRef.current = false;
    setBatchRunning(true);
    let succeeded = 0;
    let failed = 0;

    for (let i = 0; i < pending.length; i += 1) {
      if (cancelBatchRef.current) break;
      const bp = pending[i];
      setBatchProgress({
        done: i,
        total: pending.length,
        succeeded,
        failed,
        currentLabel: `#${bp.index}/210 · ${bp.r2Key}`,
      });
      const ok = await uploadSingleBlueprint(bp);
      if (ok) succeeded += 1;
      else failed += 1;
    }

    setBatchProgress({
      done: succeeded + failed,
      total: pending.length,
      succeeded,
      failed,
      currentLabel: cancelBatchRef.current ? 'Đã tạm dừng theo yêu cầu' : 'Hoàn tất đợt nạp R2',
    });
    setBatchRunning(false);
    onNotify?.(
      `Đợt "${batchName}": Nạp thành công ${succeeded}/${pending.length} ảnh WebP lên Cloudflare R2${
        failed > 0 ? ` (${failed} lỗi)` : ''
      }.`,
    );
  };

  const handleCopyShortcode = (bp: Cms210MediaBlueprint) => {
    const shortcode = `[img:r2 key="${bp.r2Key}" alt="${bp.altText.replace(/"/g, "'")}" caption="${bp.caption.replace(/"/g, "'")}"]`;
    void navigator.clipboard?.writeText(shortcode);
    setCopiedKey(bp.r2Key);
    window.setTimeout(() => setCopiedKey(null), 1600);
    const existing = uploadedByKey.get(bp.r2Key);
    if (existing && onSelectShortcodeForEditor) {
      onSelectShortcodeForEditor(shortcode, existing);
    } else {
      onNotify?.(`Đã sao chép shortcode: ${shortcode}`);
    }
  };

  const pctTotal = Math.round((stats.totalUploaded / CMS_210_MEDIA_BLUEPRINTS.length) * 100);

  return (
    <div className="space-y-4">
      <input
        ref={customFileInputRef}
        type="file"
        accept="image/webp,image/png,image/jpeg"
        className="hidden"
        onChange={(e) => void handleCustomFileSelected(e.target.files)}
      />

      {/* Top Progress & Batch Factory Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#C8102E] text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <h4 className="text-base font-bold text-[#0B192C]">
                Kịch bản 210 Ảnh Độc nhất R2 (60 Cover 1200×630 + 150 Minh họa)
              </h4>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Mỗi bài viết có 3–4 ảnh độc nhất (0% trùng lặp SHA-256), tự động đóng dấu{' '}
              <strong className="text-[#C8102E]">{watermarkLabel}</strong>. Các slot chưa nạp WebP vẫn
              hiển thị sẵn bản SVG chuẩn từ Edge để không bao giờ vỡ ảnh trên trang khách.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {batchRunning ? (
              <button
                type="button"
                onClick={() => {
                  cancelBatchRef.current = true;
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
              >
                <Square className="h-3.5 w-3.5" />
                Tạm dừng nạp
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    void runBatchUpload(
                      CMS_210_MEDIA_BLUEPRINTS.filter((b) => b.isDay1Flagship),
                      '12 Bài Xương sống Ngày 1',
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8102E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#a60c24]"
                >
                  <Play className="h-3.5 w-3.5" />
                  Tạo & Nạp R2 · 12 bài Ngày 1 ({stats.day1Total - stats.day1Up} còn thiếu)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runBatchUpload(filteredSlots, 'Các slot đang lọc')
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B192C] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#172e4e]"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  Nạp tất cả theo bộ lọc ({filteredSlots.filter((b) => !uploadedByKey.has(b.r2Key)).length})
                </button>
              </>
            )}
          </div>
        </div>

        {/* Progress Bar + Per-Phase Counters */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-800">
              Tiến độ nạp WebP thật lên Cloudflare R2: {stats.totalUploaded}/210 ảnh ({pctTotal}%)
            </span>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">
                GĐ1: {stats.p1Up}/70
              </span>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-blue-700">
                GĐ2: {stats.p2Up}/70
              </span>
              <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-red-700">
                GĐ3: {stats.p3Up}/70
              </span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700">
                Ngày 1 (12 bài): {stats.day1Up}/{stats.day1Total}
              </span>
            </div>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#0B192C] to-[#C8102E] transition-all duration-300"
              style={{ width: `${pctTotal}%` }}
            />
          </div>
        </div>

        {batchProgress && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-950 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {batchRunning ? (
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              )}
              <span className="font-semibold">{batchProgress.currentLabel}</span>
            </div>
            <span className="font-mono text-[11px] font-bold">
              {batchProgress.done}/{batchProgress.total} · Thành công: {batchProgress.succeeded}
              {batchProgress.failed > 0 ? ` · Lỗi: ${batchProgress.failed}` : ''}
            </span>
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo số bài, slug hoặc mô tả ảnh..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900"
            />
          </div>
          <select
            value={String(phaseFilter)}
            onChange={(e) =>
              setPhaseFilter(
                e.target.value === 'all' ? 'all' : (Number(e.target.value) as 1 | 2 | 3),
              )
            }
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="all">Cả 3 Giai đoạn (210)</option>
            <option value="1">Giai đoạn 1 (70 ảnh)</option>
            <option value="2">Giai đoạn 2 (70 ảnh)</option>
            <option value="3">Giai đoạn 3 (70 ảnh)</option>
          </select>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | 'cover' | 'inline')}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="all">Cover + Minh họa</option>
            <option value="cover">Chỉ Ảnh bìa (60)</option>
            <option value="inline">Chỉ Ảnh minh họa (150)</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'pending' | 'uploaded')}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="all">Mọi trạng thái R2</option>
            <option value="pending">Chờ nạp WebP lên R2</option>
            <option value="uploaded">Đã lưu WebP trên R2</option>
          </select>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={flagshipOnly}
              onChange={(e) => setFlagshipOnly(e.target.checked)}
              className="rounded border-slate-300 text-red-600"
            />
            Chỉ 12 bài Ngày 1
          </label>
        </div>
      </div>

      {/* 210 Blueprint Cards Grid */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {filteredSlots.slice(0, pageSize).map((bp) => {
          const uploaded = uploadedByKey.get(bp.r2Key);
          const isBusy = busyKey === bp.r2Key;
          const cluster = CMS_TOPIC_CLUSTERS[bp.topicCluster];
          const previewSrc = uploaded
            ? `/api/files/${uploaded.r2Key}?v=${uploaded.versionTs}`
            : `/api/files/${bp.r2Key}`;

          return (
            <div
              key={bp.r2Key}
              className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition ${
                uploaded ? 'border-emerald-200' : 'border-slate-200'
              }`}
            >
              <div className="relative aspect-[16/9] bg-slate-100 overflow-hidden">
                <img
                  src={previewSrc}
                  alt={bp.altText}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                  <span className="rounded-md bg-[#0B192C]/85 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                    #{String(bp.index).padStart(3, '0')} · B{String(bp.postOrder).padStart(2, '0')}
                  </span>
                  <span className="rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-800">
                    {bp.role === 'cover' ? 'Cover 1200×630' : bp.role.toUpperCase()}
                  </span>
                </div>
                <span
                  className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    uploaded
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-500/95 text-white'
                  }`}
                >
                  {uploaded ? 'WebP trên R2' : 'SVG Dự phòng'}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-3.5 space-y-2.5">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${cluster.badgeClass}`}
                    >
                      GĐ{bp.phase} · {cluster.id}
                    </span>
                    {bp.isDay1Flagship && (
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                        Ngày 1
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs font-bold text-[#0B192C] line-clamp-2">
                    {bp.sceneVi}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-500 truncate" title={bp.r2Key}>
                    {bp.r2Key}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={isBusy || batchRunning}
                    onClick={() => void handleRenderOne(bp)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#0B192C] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#172e4e] disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3 text-amber-300" />
                    )}
                    {uploaded ? 'Tạo lại WebP' : 'Nạp WebP R2'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy || batchRunning}
                    onClick={() => handleCustomFilePick(bp)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    title="Tải ảnh thật của bạn cho đúng slot này (tự cắt & đóng dấu DemoWeb0đ)"
                  >
                    <ImagePlus className="h-3 w-3 text-red-600" />
                    Ảnh riêng
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyShortcode(bp)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    title="Sao chép shortcode [img:r2 ...]"
                  >
                    {copiedKey === bp.r2Key ? (
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredSlots.length > pageSize && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setPageSize((prev) => prev + 30)}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2 text-xs font-bold text-[#0B192C] hover:bg-slate-50"
          >
            Xem thêm kịch bản ảnh ({pageSize}/{filteredSlots.length})
          </button>
        </div>
      )}
    </div>
  );
}
