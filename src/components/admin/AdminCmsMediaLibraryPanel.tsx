import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileJson,
  Image as ImageIcon,
  Layers,
  Loader2,
  RefreshCw,
  Replace,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  deleteCmsMediaFromR2,
  fetchCmsMediaList,
  replaceCmsMediaInPlace,
  syncCmsMediaManifestApi,
  uploadCmsMediaToR2,
} from '../../services/cmsDynamicService';
import type { CoreCmsMediaItem, CoreCmsMediaRole, CoreCmsPost } from '../../types/corePlatform';
import {
  FIRST10_34_MEDIA_MANIFEST,
  FIRST10_34_MEDIA_VERSION_TS,
} from '../../utils/resolveCmsMedia';
import {
  processCmsImageWithWatermark,
  type WatermarkedImageResult,
} from '../../utils/watermarkProcessor';
import { AdminCms210MediaFactory } from './AdminCms210MediaFactory';

interface AdminCmsMediaLibraryPanelProps {
  posts: CoreCmsPost[];
  onNotify?: (msg: string) => void;
  onSelectShortcodeForEditor?: (shortcode: string, media: CoreCmsMediaItem) => void;
}

interface PendingUploadItem {
  id: string;
  fileName: string;
  role: CoreCmsMediaRole;
  altText: string;
  caption: string;
  processed: WatermarkedImageResult;
  status: 'ready' | 'uploading' | 'done' | 'duplicate' | 'error';
  message?: string;
}

const ROLE_OPTIONS: Array<{ value: CoreCmsMediaRole; label: string }> = [
  { value: 'cover', label: 'Ảnh bìa (Cover 1200×630)' },
  { value: 'inline_1', label: 'Ảnh minh họa 1 (Inline)' },
  { value: 'inline_2', label: 'Ảnh minh họa 2 (Inline)' },
  { value: 'inline_3', label: 'Ảnh minh họa 3 (Inline)' },
  { value: 'shared', label: 'Ảnh dùng chung (Shared)' },
];

function formatKb(bytes: number): string {
  if (!bytes) return '0 KB';
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function AdminCmsMediaLibraryPanel({
  posts,
  onNotify,
  onSelectShortcodeForEditor,
}: AdminCmsMediaLibraryPanelProps) {
  const [mediaList, setMediaList] = useState<CoreCmsMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sub-view mode: 210 Blueprint Factory vs Uploaded R2 Library
  const [mediaViewMode, setMediaViewMode] = useState<'factory210' | 'library'>('factory210');

  // Filters
  const [phaseFilter, setPhaseFilter] = useState<'all' | '0' | '1' | '2' | '3'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | CoreCmsMediaRole>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showIncompletePostsOnly, setShowIncompletePostsOnly] = useState(false);

  // Upload controls
  const [uploadPhase, setUploadPhase] = useState<0 | 1 | 2 | 3>(1);
  const [uploadPostSlug, setUploadPostSlug] = useState('');
  const [uploadRole, setUploadRole] = useState<CoreCmsMediaRole>('cover');
  const [watermarkLabel, setWatermarkLabel] = useState('DemoWeb0đ');
  const [includeCenterGhost, setIncludeCenterGhost] = useState(false);
  const [processingFiles, setProcessingFiles] = useState(false);
  const [pendingItems, setPendingItems] = useState<PendingUploadItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteWarning, setDeleteWarning] = useState<{
    mediaId: string;
    r2Key: string;
    slugs: string[];
  } | null>(null);
  const [syncingManifest, setSyncingManifest] = useState(false);
  const [manifestSyncStatus, setManifestSyncStatus] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const manifestInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetRef = useRef<CoreCmsMediaItem | null>(null);

  const loadMedia = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchCmsMediaList();
      setMediaList(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải Thư viện Media R2.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMedia();
  }, []);

  // Cleanup preview object URLs on unmount
  useEffect(() => {
    return () => {
      pendingItems.forEach((item) => URL.revokeObjectURL(item.processed.previewUrl));
    };
  }, [pendingItems]);

  // Compute posts missing Cover or < 2 inline images
  const incompletePosts = useMemo(() => {
    return posts
      .map((post) => {
        const postMedia = mediaList.filter((m) => m.postSlug === post.slug);
        const hasCover =
          Boolean(post.coverMediaKey) || postMedia.some((m) => m.role === 'cover');
        const inlineCount = postMedia.filter(
          (m) => m.role === 'inline_1' || m.role === 'inline_2' || m.role === 'inline_3',
        ).length;
        const missingCover = !hasCover;
        const missingInline = inlineCount < 2;
        return {
          post,
          hasCover,
          inlineCount,
          missingCover,
          missingInline,
          isIncomplete: missingCover || missingInline,
        };
      })
      .filter((item) => item.isIncomplete);
  }, [posts, mediaList]);

  const filteredMedia = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mediaList.filter((item) => {
      if (phaseFilter !== 'all' && String(item.phase) !== phaseFilter) return false;
      if (roleFilter !== 'all' && item.role !== roleFilter) return false;
      if (q) {
        const hay = `${item.r2Key} ${item.postSlug} ${item.altText} ${item.caption}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [mediaList, phaseFilter, roleFilter, searchQuery]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setProcessingFiles(true);
    setError(null);
    const nextPending: PendingUploadItem[] = [];
    const roleCycle: CoreCmsMediaRole[] = ['cover', 'inline_1', 'inline_2', 'inline_3'];
    const startIdx = Math.max(0, roleCycle.indexOf(uploadRole));

    try {
      const files = Array.from(fileList).slice(0, 8);
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const autoRole: CoreCmsMediaRole =
          files.length > 1 && uploadRole !== 'shared'
            ? roleCycle[Math.min(roleCycle.length - 1, startIdx + i)]
            : uploadRole;

        const processed = await processCmsImageWithWatermark(file, {
          role: autoRole,
          watermarkLabel: watermarkLabel.trim() || 'DemoWeb0đ',
          domainLabel: 'ytuongkh.duyvo.win',
          includeCenterGhost,
        });

        const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
        nextPending.push({
          id: `pending-${Date.now()}-${i}`,
          fileName: file.name,
          role: autoRole,
          altText: baseName || `${uploadPostSlug || 'DemoWeb0đ'} ${autoRole}`,
          caption: '',
          processed,
          status: 'ready',
        });
      }
      setPendingItems((prev) => [...nextPending, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi xử lý đóng dấu ảnh trên Canvas.');
    } finally {
      setProcessingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleUploadPendingItem = async (pending: PendingUploadItem) => {
    setPendingItems((prev) =>
      prev.map((p) => (p.id === pending.id ? { ...p, status: 'uploading', message: undefined } : p)),
    );
    const res = await uploadCmsMediaToR2({
      dataUrl: pending.processed.dataUrl,
      postSlug: uploadPostSlug || 'shared',
      phase: uploadPhase,
      role: pending.role,
      altText: pending.altText,
      caption: pending.caption,
      width: pending.processed.width,
      height: pending.processed.height,
      watermarked: true,
      watermarkLabel: watermarkLabel.trim() || 'DemoWeb0đ',
      sha256Hash: pending.processed.sha256Hash,
    });

    if (res.ok && res.media) {
      setMediaList((prev) => [res.media!, ...prev]);
      setPendingItems((prev) =>
        prev.map((p) =>
          p.id === pending.id
            ? {
                ...p,
                status: 'done',
                message: `Đã lưu R2 (${res.storage || 'r2'}): ${res.media!.r2Key}`,
              }
            : p,
        ),
      );
      onNotify?.(`Đã tải ảnh đóng dấu DemoWeb0đ lên R2: ${res.media.r2Key}`);
    } else if (res.status === 409 || res.code === 'DUPLICATE_MEDIA_SHA256') {
      setPendingItems((prev) =>
        prev.map((p) =>
          p.id === pending.id
            ? {
                ...p,
                status: 'duplicate',
                message: res.error || 'Ảnh trùng lặp SHA-256! Vui lòng dùng ảnh độc nhất.',
              }
            : p,
        ),
      );
    } else {
      setPendingItems((prev) =>
        prev.map((p) =>
          p.id === pending.id
            ? { ...p, status: 'error', message: res.error || `Upload lỗi (${res.status})` }
            : p,
        ),
      );
    }
  };

  const handleUploadAllReady = async () => {
    const readyList = pendingItems.filter((p) => p.status === 'ready');
    for (const item of readyList) {
      await handleUploadPendingItem(item);
    }
  };

  const handleTriggerReplace = (media: CoreCmsMediaItem) => {
    replaceTargetRef.current = media;
    replaceInputRef.current?.click();
  };

  const handleReplaceFileSelected = async (fileList: FileList | null) => {
    const target = replaceTargetRef.current;
    if (!target || !fileList || fileList.length === 0) return;
    const file = fileList[0];
    setReplacingId(target.id);
    setError(null);
    try {
      const processed = await processCmsImageWithWatermark(file, {
        role: target.role,
        watermarkLabel: watermarkLabel.trim() || 'DemoWeb0đ',
        domainLabel: 'ytuongkh.duyvo.win',
        includeCenterGhost,
      });
      const res = await replaceCmsMediaInPlace(target.id, {
        dataUrl: processed.dataUrl,
        altText: target.altText,
        caption: target.caption,
        width: processed.width,
        height: processed.height,
        sha256Hash: processed.sha256Hash,
      });
      URL.revokeObjectURL(processed.previewUrl);
      if (!res.ok || !res.media) {
        setError(res.error || 'Thay ảnh tại chỗ thất bại.');
      } else {
        setMediaList((prev) => prev.map((m) => (m.id === target.id ? res.media! : m)));
        onNotify?.(
          `Đã thay ảnh tại chỗ giữ nguyên khóa "${res.media.r2Key}" (v=${res.media.versionTs}) — bài viết tự cập nhật ngay!`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi xử lý ảnh thay thế.');
    } finally {
      setReplacingId(null);
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const handleDeleteMedia = async (media: CoreCmsMediaItem, force = false) => {
    setDeletingId(media.id);
    setError(null);
    try {
      const res = await deleteCmsMediaFromR2(media.id, force);
      if (res.ok) {
        setMediaList((prev) => prev.filter((m) => m.id !== media.id));
        setDeleteWarning(null);
        onNotify?.(`Đã xóa ảnh khỏi Cloudflare R2: ${media.r2Key}`);
      } else if (res.code === 'MEDIA_IN_USE' && !force) {
        setDeleteWarning({
          mediaId: media.id,
          r2Key: media.r2Key,
          slugs: res.referencingSlugs || [],
        });
      } else {
        setError(res.error || 'Không thể xóa ảnh.');
      }
    } finally {
      setDeletingId(null);
    }
  };

  const buildShortcode = (item: CoreCmsMediaItem) =>
    `[img:r2 key="${item.r2Key}" alt="${item.altText.replace(/"/g, "'")}" caption="${item.caption.replace(/"/g, "'")}"]`;

  const handleCopyShortcode = (item: CoreCmsMediaItem) => {
    const code = buildShortcode(item);
    void navigator.clipboard?.writeText(code);
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId(null), 1600);
    onSelectShortcodeForEditor?.(code, item);
  };

  const first10SyncedCount = useMemo(
    () =>
      mediaList.filter(
        (m) => m.phase === 1 && m.versionTs >= FIRST10_34_MEDIA_VERSION_TS,
      ).length,
    [mediaList],
  );

  const runManifestSyncEntries = async (
    entries: ReadonlyArray<Record<string, unknown>>,
    sourceLabel: string,
  ) => {
    setSyncingManifest(true);
    setError(null);
    setManifestSyncStatus(null);
    try {
      const res = await syncCmsMediaManifestApi(entries);
      await loadMedia();
      const summary = `Đã đồng bộ ${res.synced} ảnh & ${res.coversUpdated} ảnh bìa từ ${sourceLabel} (cache KV đã tự làm mới).`;
      setManifestSyncStatus(summary);
      onNotify?.(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đồng bộ Manifest Media thất bại.');
    } finally {
      setSyncingManifest(false);
    }
  };

  const handleManifestFileSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];
    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText) as
        | { media?: Record<string, unknown>[] }
        | Record<string, unknown>[];
      const entries = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.media)
          ? parsed.media
          : null;
      if (!entries || entries.length === 0) {
        setError('File JSON không chứa mảng "media" hợp lệ.');
        return;
      }
      await runManifestSyncEntries(entries, file.name);
    } catch (err) {
      setError(err instanceof Error ? `Lỗi đọc file JSON: ${err.message}` : 'File JSON không hợp lệ.');
    } finally {
      if (manifestInputRef.current) manifestInputRef.current.value = '';
    }
  };

  const handleSyncFirst10BuiltIn = async () => {
    await runManifestSyncEntries(
      FIRST10_34_MEDIA_MANIFEST as unknown as Record<string, unknown>[],
      `gói chuẩn 34 ảnh Bài 01–10 (?v=${FIRST10_34_MEDIA_VERSION_TS})`,
    );
  };

  return (
    <div className="space-y-5">
      {/* Hidden input for In-Place Replace */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/webp,image/png,image/jpeg"
        className="hidden"
        onChange={(e) => void handleReplaceFileSelected(e.target.files)}
      />
      {/* Hidden input for JSON Media Manifest Sync */}
      <input
        ref={manifestInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => void handleManifestFileSelected(e.target.files)}
      />

      {/* Upload & Auto-Watermark Station */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white">
                <UploadCloud className="h-4 w-4" />
              </span>
              <h3 className="text-base font-bold text-slate-900">
                Thư viện Media Cloudflare R2 — Tự động Đóng dấu{' '}
                <span className="text-red-600">DemoWeb0đ</span>
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Chuẩn hóa tự động Cover <strong className="text-slate-900">1200×630</strong> & Inline
              tối đa <strong className="text-slate-900">1280px</strong>, nén WebP ≤ 500KB, nhận diện
              độ sáng nền thông minh và chống trùng lặp SHA-256 (0 ảnh lặp trên 60 bài).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMediaViewMode('factory210')}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  mediaViewMode === 'factory210'
                    ? 'bg-[#C8102E] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kịch bản 210 Ảnh ({mediaList.length}/210)
              </button>
              <button
                type="button"
                onClick={() => setMediaViewMode('library')}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  mediaViewMode === 'library'
                    ? 'bg-[#0B192C] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tải thủ công & Thư viện R2 ({mediaList.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => void loadMedia()}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          </div>
        </div>

        {/* 1-Click Manifest Sync Bar (POST /api/admin/cms/media/sync-manifest) */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#0B192C]">
              <FileJson className="h-4 w-4 text-indigo-600" />
              <span>Đồng bộ Manifest Ảnh R2 → Cloudflare D1 (Chống cache cũ theo ?v=version_ts)</span>
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                Bài 01–10: {Math.min(first10SyncedCount, 34)}/34 (?v={FIRST10_34_MEDIA_VERSION_TS})
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Nạp trực tiếp file <code className="font-mono text-indigo-800">manifest_34_media_first10.json</code> hoặc đồng bộ 1-Click metadata SHA-256, kích thước, alt/caption &amp; tự xóa cache KV.
            </p>
            {manifestSyncStatus && (
              <p className="mt-1 text-[11px] font-semibold text-emerald-700">{manifestSyncStatus}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncingManifest}
              onClick={() => manifestInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-white px-3 py-1.5 text-xs font-bold text-indigo-900 hover:bg-indigo-50 disabled:opacity-60"
            >
              {syncingManifest ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileJson className="h-3.5 w-3.5" />
              )}
              Nhập Manifest JSON
            </button>
            <button
              type="button"
              disabled={syncingManifest}
              onClick={() => void handleSyncFirst10BuiltIn()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B192C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#162a47] disabled:opacity-60"
            >
              {syncingManifest ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              )}
              Đồng bộ 34 ảnh Bài 01–10
            </button>
          </div>
        </div>

        {mediaViewMode === 'factory210' && (
          <div className="mt-4">
            <AdminCms210MediaFactory
              uploadedMedia={mediaList}
              watermarkLabel={watermarkLabel}
              includeCenterGhost={includeCenterGhost}
              onMediaUploaded={(item) => {
                setMediaList((prev) => {
                  const exists = prev.some((m) => m.r2Key === item.r2Key);
                  return exists
                    ? prev.map((m) => (m.r2Key === item.r2Key ? item : m))
                    : [item, ...prev];
                });
              }}
              onNotify={onNotify}
              onSelectShortcodeForEditor={onSelectShortcodeForEditor}
            />
          </div>
        )}

        {mediaViewMode === 'library' && (
          <>

        {/* Upload Config Row */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">Giai đoạn</label>
            <select
              value={uploadPhase}
              onChange={(e) => setUploadPhase(Number(e.target.value) as 0 | 1 | 2 | 3)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
            >
              <option value={1}>Giai đoạn 1 (Nhận thức)</option>
              <option value={2}>Giai đoạn 2 (Đánh giá)</option>
              <option value={3}>Giai đoạn 3 (Chuyển đổi)</option>
              <option value={0}>Dùng chung (Shared)</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              Gắn vào Bài viết (Slug)
            </label>
            <select
              value={uploadPostSlug}
              onChange={(e) => {
                const slug = e.target.value;
                setUploadPostSlug(slug);
                const found = posts.find((p) => p.slug === slug);
                if (found?.phase) setUploadPhase(found.phase);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
            >
              <option value="">-- Ảnh dùng chung (shared) --</option>
              {posts.map((p) => (
                <option key={p.id} value={p.slug}>
                  [GĐ{p.phase || 1} #{p.seriesOrder || 0}] {p.title} ({p.slug})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">Vai trò ảnh</label>
            <select
              value={uploadRole}
              onChange={(e) => setUploadRole(e.target.value as CoreCmsMediaRole)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              Nhãn Watermark
            </label>
            <input
              type="text"
              value={watermarkLabel}
              onChange={(e) => setWatermarkLabel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-red-700"
            />
          </div>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void handleFilesSelected(e.dataTransfer.files);
          }}
          className="mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-6 text-center transition hover:border-red-400 hover:bg-red-50/20"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/webp,image/png,image/jpeg"
            className="hidden"
            onChange={(e) => void handleFilesSelected(e.target.files)}
          />
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={processingFiles}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-red-700 disabled:opacity-60"
            >
              {processingFiles ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Chọn / Kéo thả nhiều ảnh để đóng dấu DemoWeb0đ
            </button>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={includeCenterGhost}
                onChange={(e) => setIncludeCenterGhost(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-red-600"
              />
              Thêm dấu chìm giữa ảnh (6% mờ)
            </label>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Hỗ trợ chọn cùng lúc 3–4 ảnh (tự gán lần lượt Cover → Inline 1 → Inline 2 → Inline 3).
            Xem trước ảnh đã đóng dấu & dung lượng WebP trước khi đẩy lên R2.
          </p>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {/* Pending Preview Queue */}
        {pendingItems.length > 0 && (
          <div className="mt-5 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900">
                Xem trước Watermark ({pendingItems.length} ảnh sẵn sàng tải lên R2)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingItems([])}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Xóa hàng đợi
                </button>
                <button
                  type="button"
                  onClick={() => void handleUploadAllReady()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  Tải tất cả lên Cloudflare R2
                </button>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {pendingItems.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border bg-white p-3 shadow-xs ${
                    item.status === 'duplicate'
                      ? 'border-amber-300 bg-amber-50/40'
                      : item.status === 'error'
                        ? 'border-red-300 bg-red-50/30'
                        : item.status === 'done'
                          ? 'border-emerald-300 bg-emerald-50/30'
                          : 'border-slate-200'
                  }`}
                >
                  <div className="flex gap-3">
                    <img
                      src={item.processed.previewUrl}
                      alt={item.altText}
                      className="h-24 w-36 shrink-0 rounded-lg border border-slate-200 object-cover"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono font-bold text-white">
                          {item.role}
                        </span>
                        <span className="font-semibold text-slate-700">
                          {item.processed.width}×{item.processed.height}
                        </span>
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                          {formatKb(item.processed.sizeBytes)} WebP
                        </span>
                        <span className="text-slate-400">
                          {item.processed.themeUsed === 'dark_pill' ? 'Pill tối' : 'Pill sáng'}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={item.altText}
                        onChange={(e) =>
                          setPendingItems((prev) =>
                            prev.map((p) =>
                              p.id === item.id ? { ...p, altText: e.target.value } : p,
                            ),
                          )
                        }
                        placeholder="Mô tả SEO (alt text)"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        value={item.caption}
                        onChange={(e) =>
                          setPendingItems((prev) =>
                            prev.map((p) =>
                              p.id === item.id ? { ...p, caption: e.target.value } : p,
                            ),
                          )
                        }
                        placeholder="Chú thích dưới ảnh (caption — tùy chọn)"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-700"
                      />
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="text-[11px]">
                      {item.status === 'duplicate' && (
                        <span className="font-semibold text-amber-800">{item.message}</span>
                      )}
                      {item.status === 'error' && (
                        <span className="font-semibold text-red-700">{item.message}</span>
                      )}
                      {item.status === 'done' && (
                        <span className="font-semibold text-emerald-700">{item.message}</span>
                      )}
                      {item.status === 'ready' && (
                        <span className="font-mono text-slate-400">
                          SHA-256: {item.processed.sha256Hash.slice(0, 12)}…
                        </span>
                      )}
                    </div>
                    {item.status === 'ready' && (
                      <button
                        type="button"
                        onClick={() => void handleUploadPendingItem(item)}
                        className="rounded-lg bg-red-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                      >
                        Đẩy lên R2
                      </button>
                    )}
                    {item.status === 'uploading' && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang tải...
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
          </>
        )}
      </div>

      {mediaViewMode === 'library' && (
        <>
      {/* Delete In-Use Warning Banner */}
      {deleteWarning && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div className="text-xs text-amber-900">
                <p className="font-bold">
                  Cảnh báo: Ảnh "{deleteWarning.r2Key}" đang hiển thị trong bài viết đã xuất bản!
                </p>
                <p className="mt-0.5">
                  Slug đang tham chiếu: <strong>{deleteWarning.slugs.join(', ')}</strong>. Bạn có
                  chắc chắn muốn xóa vĩnh viễn không?
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDeleteWarning(null)}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = mediaList.find((m) => m.id === deleteWarning.mediaId);
                  if (target) void handleDeleteMedia(target, true);
                }}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar + Incomplete Posts Checklist Toggle */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo slug, khóa R2, alt..."
                className="w-56 rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-xs text-slate-900"
              />
            </div>
            <select
              value={phaseFilter}
              onChange={(e) => setPhaseFilter(e.target.value as 'all' | '0' | '1' | '2' | '3')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="all">Tất cả Giai đoạn</option>
              <option value="1">Giai đoạn 1</option>
              <option value="2">Giai đoạn 2</option>
              <option value="3">Giai đoạn 3</option>
              <option value="0">Dùng chung</option>
            </select>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | CoreCmsMediaRole)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="all">Tất cả Vai trò</option>
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowIncompletePostsOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
              showIncompletePostsOnly
                ? 'border-amber-400 bg-amber-50 text-amber-900'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Bài chưa đủ 1 Cover + 2–3 ảnh ({incompletePosts.length})
          </button>
        </div>

        {/* Incomplete Posts Panel */}
        {showIncompletePostsOnly && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
            <div className="mb-2 text-xs font-bold text-amber-900">
              Danh sách bài viết cần bổ sung ảnh (Mục tiêu mỗi bài: 1 Cover + 2–3 ảnh minh họa):
            </div>
            {incompletePosts.length === 0 ? (
              <p className="text-xs text-emerald-700">
                Tuyệt vời! Tất cả bài viết đã có đủ 1 Cover và tối thiểu 2 ảnh minh họa.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {incompletePosts.map(({ post, hasCover, inlineCount }) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => {
                      setUploadPostSlug(post.slug);
                      setUploadPhase(post.phase || 1);
                      setUploadRole(hasCover ? 'inline_1' : 'cover');
                      onNotify?.(
                        `Đã chọn bài "${post.title}" vào trạm tải ảnh (${
                          hasCover ? 'thiếu ảnh Inline' : 'thiếu ảnh Cover'
                        }).`,
                      );
                    }}
                    className="flex flex-col items-start rounded-xl border border-amber-200 bg-white p-2.5 text-left hover:border-red-400"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      GĐ{post.phase || 1} · {post.slug}
                    </span>
                    <span className="mt-0.5 line-clamp-1 text-xs font-bold text-slate-900">
                      {post.title}
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] font-bold">
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          hasCover
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {hasCover ? 'Đủ Cover' : 'Thiếu Cover'}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          inlineCount >= 2
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        Inline: {inlineCount}/2+
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Media Grid */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-red-600" />
          Đang tải thư viện Media Cloudflare R2...
        </div>
      ) : filteredMedia.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <ImageIcon className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            Chưa có ảnh nào khớp bộ lọc trong Thư viện R2
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Kéo thả ảnh vào trạm bên trên để tự động đóng dấu DemoWeb0đ và lưu vào Cloudflare R2.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMedia.map((item) => {
            const imgUrl = `/api/files/${item.r2Key}?v=${item.versionTs}`;
            return (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="relative aspect-[16/10] bg-slate-100">
                  <img
                    src={imgUrl}
                    alt={item.altText}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                    <span className="rounded-md bg-slate-900/85 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                      {item.role}
                    </span>
                    <span className="rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-bold text-slate-800">
                      GĐ{item.phase}
                    </span>
                  </div>
                  <div
                    className={`absolute right-2 top-2 rounded-md px-2 py-0.5 text-[10px] font-bold text-white ${
                      item.mimeType === 'image/svg+xml' ? 'bg-indigo-600/90' : 'bg-emerald-600/90'
                    }`}
                  >
                    {item.mimeType === 'image/svg+xml' && item.sizeBytes === 0
                      ? 'Edge SVG'
                      : formatKb(item.sizeBytes)}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-3.5">
                  <div className="truncate font-mono text-[11px] font-semibold text-slate-600" title={item.r2Key}>
                    {item.r2Key}
                  </div>
                  <div className="mt-1 line-clamp-1 text-xs font-bold text-slate-900">
                    {item.altText || 'Chưa có mô tả Alt'}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span>
                      {item.width}×{item.height}
                    </span>
                    <span>·</span>
                    <span>Bài: {item.postSlug || 'shared'}</span>
                    <span>·</span>
                    <span className="text-red-600 font-semibold">{item.watermarkLabel}</span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleCopyShortcode(item)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                    >
                      {copiedId === item.id ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          Đã sao chép
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy [img:r2]
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={replacingId === item.id}
                      onClick={() => handleTriggerReplace(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      title="Thay ảnh tại chỗ giữ nguyên URL R2 & tự làm mới cache"
                    >
                      {replacingId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Replace className="h-3.5 w-3.5" />
                      )}
                      Thay ảnh
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => void handleDeleteMedia(item, false)}
                      className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                      title="Xóa ảnh khỏi R2"
                    >
                      {deletingId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
}
