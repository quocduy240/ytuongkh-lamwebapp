import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  pickLocalizedText,
  validateIndustryPack,
  type DemoIndustryPack,
  type DemoIndustryPackSummary,
  type DemoThemeId,
  type DemoViewportMode,
} from '../../types/demoEngine';
import { DEMO_THEME_LIST } from '../../demoEngine/themes';
import { resolveBlueprint } from '../../demoEngine/resolveBlueprint';
import { DemoRenderer } from '../../demoEngine/DemoRenderer';
import { loadAllSeedDemoPacks, loadSeedDemoPack } from '../../data/demoPacks';

interface AdminDemoPackEditorProps {
  onNotify: (msg: string) => void;
}

function buildStarterPack(slug: string): DemoIndustryPack {
  return {
    slug,
    industry: { vi: 'Ngành dịch vụ mới', en: 'New Service Industry' },
    brandName: 'Thương Hiệu Minh Họa Mới',
    tagline: {
      vi: 'Mô tả ngắn gọn giá trị cốt lõi cho khách hàng',
      en: 'Concise value proposition for your customers',
    },
    recommendedThemes: ['minimal_modern', 'corporate_pro'],
    suggestedWebsiteType: 'company_profile',
    features: ['Giới thiệu dịch vụ rõ ràng', 'Đặt lịch / liên hệ nhanh'],
    status: 'draft',
    version: 1,
    seo: {
      title: {
        vi: 'Thương Hiệu Minh Họa Mới — Mẫu Website',
        en: 'New Sample Brand — Website Demo',
      },
      description: {
        vi: 'Mẫu website minh họa được tạo từ Engine dữ liệu.',
        en: 'Sample website generated from the data-driven demo engine.',
      },
      ogImage: '/assets/demo/studio-craft.webp',
    },
    blocks: [
      {
        id: 'hero-1',
        type: 'hero',
        variant: 'split',
        data: {
          eyebrow: { vi: 'Thương hiệu hư cấu', en: 'Fictional preview' },
          headline: {
            vi: 'Giải pháp dịch vụ rõ ràng, minh bạch và dễ đặt lịch',
            en: 'Clear, transparent service offerings built for fast inquiries',
          },
          subheadline: {
            vi: 'Chỉnh sửa trực tiếp nội dung JSON bên trái để cập nhật bố cục, bảng giá và hình ảnh theo ngành hàng của bạn.',
            en: 'Edit the JSON on the left to customize blocks, pricing, and visuals for your industry.',
          },
          primaryCta: { vi: 'Nhận tư vấn ngay', en: 'Request consultation' },
          imageUrl: '/assets/demo/studio-craft.webp',
          imageAlt: { vi: 'Ảnh minh họa không gian làm việc', en: 'Workspace illustration' },
        },
      },
      {
        id: 'services-1',
        type: 'services',
        variant: 'grid',
        data: {
          heading: { vi: 'Dịch vụ tiêu biểu', en: 'Featured Services' },
          items: [
            {
              title: { vi: 'Gói Cơ Bản', en: 'Starter Service' },
              description: {
                vi: 'Mô tả ngắn gọn kết quả khách hàng nhận được.',
                en: 'Brief description of what the client receives.',
              },
              priceLabel: '500.000₫',
              duration: '45 phút',
            },
          ],
        },
      },
      {
        id: 'contact-1',
        type: 'contact',
        variant: 'split',
        data: {
          heading: { vi: 'Liên hệ đặt lịch', en: 'Get in touch' },
          address: {
            vi: '123 Đường Mẫu, Quận 1, TP.HCM (Địa chỉ minh họa)',
            en: '123 Sample Street, District 1, HCMC (Sample address)',
          },
          hours: { vi: 'Thứ 2 – Thứ 7: 08:30 – 19:00', en: 'Mon – Sat: 08:30 – 19:00' },
          phoneDisplay: '0900 000 111',
          zaloDisplay: 'Zalo: 0900 000 111',
        },
      },
    ],
  };
}

function findLineNumberForPath(jsonText: string, errorMessage: string): number | null {
  const tokenMatch = errorMessage.match(/^([a-zA-Z0-9_]+)(?:\[\d+\])?(?:\.([a-zA-Z0-9_]+))?/);
  if (!tokenMatch) return null;
  const key = tokenMatch[2] || tokenMatch[1];
  const lines = jsonText.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].includes(`"${key}"`)) {
      return i + 1;
    }
  }
  return null;
}

function parseJsonSyntaxErrorLine(jsonText: string, err: unknown): string {
  const msg = err instanceof Error ? err.message : 'JSON không hợp lệ';
  const posMatch = msg.match(/position\s+(\d+)/i);
  if (posMatch) {
    const pos = Number(posMatch[1]);
    const line = jsonText.slice(0, pos).split('\n').length;
    return `Dòng ${line}: Lỗi cú pháp JSON (${msg})`;
  }
  return `Lỗi cú pháp JSON: ${msg}`;
}

export function AdminDemoPackEditor({ onNotify }: AdminDemoPackEditorProps) {
  const { lang, user } = useAppContext();
  const isEn = lang === 'en';

  const [packs, setPacks] = useState<DemoIndustryPackSummary[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [jsonText, setJsonText] = useState<string>('');
  const [loadingList, setLoadingList] = useState(false);
  const [loadingPack, setLoadingPack] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [lastUploadedUrl, setLastUploadedUrl] = useState<string | null>(null);
  const [previewThemeId, setPreviewThemeId] = useState<DemoThemeId>('nail_spa_beauty');
  const [previewViewport, setPreviewViewport] = useState<DemoViewportMode>('desktop');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    if (!user) return {};
    try {
      const token = await user.getIdToken();
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch {
      return {};
    }
  }, [user]);

  const loadPackDetail = useCallback(
    async (slug: string) => {
      setLoadingPack(true);
      setSelectedSlug(slug);
      try {
        const headers = await getAuthHeaders();
        const res = await fetch(`/api/demo-packs/${encodeURIComponent(slug)}`, {
          headers: { Accept: 'application/json', ...headers },
        });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = (await res.json()) as { pack?: DemoIndustryPack };
          if (data?.pack) {
            setJsonText(JSON.stringify(data.pack, null, 2));
            setPreviewThemeId(data.pack.recommendedThemes?.[0] || 'minimal_modern');
            setLoadingPack(false);
            return;
          }
        }
      } catch {
        // Fall back to local seed pack
      }
      const seed = await loadSeedDemoPack(slug);
      if (seed) {
        setJsonText(JSON.stringify(seed, null, 2));
        setPreviewThemeId(seed.recommendedThemes[0] || 'minimal_modern');
      }
      setLoadingPack(false);
    },
    [getAuthHeaders]
  );

  const loadPackList = useCallback(async () => {
    setLoadingList(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/demo-packs?includeDrafts=true', {
        headers: { Accept: 'application/json', ...headers },
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = (await res.json()) as { items?: DemoIndustryPackSummary[] };
        if (Array.isArray(data?.items) && data.items.length > 0) {
          setPacks(data.items);
          if (!selectedSlug) {
            void loadPackDetail(data.items[0].slug);
          }
          setLoadingList(false);
          return;
        }
      }
    } catch {
      // Fall back to seed packs
    }

    const seeds = await loadAllSeedDemoPacks();
    const summaries: DemoIndustryPackSummary[] = seeds.map((p) => ({
      slug: p.slug,
      industry: p.industry,
      brandName: p.brandName,
      tagline: p.tagline,
      recommendedThemes: p.recommendedThemes,
      suggestedWebsiteType: p.suggestedWebsiteType,
      status: p.status,
      version: p.version,
      blockCount: p.blocks.length,
      previewImageUrl: p.seo.ogImage,
    }));
    setPacks(summaries);
    if (!selectedSlug && summaries[0]) {
      void loadPackDetail(summaries[0].slug);
    }
    setLoadingList(false);
  }, [getAuthHeaders, loadPackDetail, selectedSlug]);

  useEffect(() => {
    void loadPackList();
  }, [loadPackList]);

  const parsedValidation = useMemo(() => {
    if (!jsonText.trim()) {
      return { ok: false as const, errors: ['Chưa có dữ liệu JSON.'], pack: null };
    }
    try {
      const parsed: unknown = JSON.parse(jsonText);
      const checked = validateIndustryPack(parsed);
      if (!checked.ok) {
        return {
          ok: false as const,
          errors: checked.errors.map((err) => {
            const line = findLineNumberForPath(jsonText, err);
            return line ? `Dòng ${line}: ${err}` : err;
          }),
          pack: null,
        };
      }
      return { ok: true as const, errors: [] as string[], pack: checked.pack };
    } catch (err) {
      return {
        ok: false as const,
        errors: [parseJsonSyntaxErrorLine(jsonText, err)],
        pack: null,
      };
    }
  }, [jsonText]);

  const resolvedPreview = useMemo(() => {
    if (!parsedValidation.ok || !parsedValidation.pack) return null;
    return resolveBlueprint(parsedValidation.pack, previewThemeId);
  }, [parsedValidation, previewThemeId]);

  const handleCreateNew = () => {
    const newSlug = `mau-nganh-${Date.now().toString().slice(-4)}`;
    const starter = buildStarterPack(newSlug);
    setSelectedSlug(newSlug);
    setJsonText(JSON.stringify(starter, null, 2));
    setPreviewThemeId('minimal_modern');
    onNotify(isEn ? `Created draft "${newSlug}"` : `Đã khởi tạo bản nháp "${newSlug}"`);
  };

  const handleDuplicateCurrent = () => {
    if (!parsedValidation.ok || !parsedValidation.pack) {
      onNotify(
        isEn
          ? 'Fix JSON validation errors before duplicating.'
          : 'Hãy sửa lỗi JSON trước khi nhân bản.'
      );
      return;
    }
    const base = parsedValidation.pack;
    const copySlug = `${base.slug}-copy-${Date.now().toString().slice(-3)}`;
    const duplicated: DemoIndustryPack = {
      ...base,
      slug: copySlug,
      brandName: `${base.brandName} (Bản sao)`,
      status: 'draft',
      version: 1,
    };
    setSelectedSlug(copySlug);
    setJsonText(JSON.stringify(duplicated, null, 2));
    onNotify(isEn ? `Duplicated as "${copySlug}"` : `Đã nhân bản thành "${copySlug}"`);
  };

  const handleSavePack = async (overrideStatus?: 'draft' | 'published') => {
    if (!parsedValidation.ok || !parsedValidation.pack) {
      onNotify(
        isEn
          ? 'Cannot save: fix JSON validation errors first.'
          : 'Không thể lưu: vui lòng sửa các lỗi kiểm định JSON.'
      );
      return;
    }
    setSaving(true);
    const packToSave: DemoIndustryPack = {
      ...parsedValidation.pack,
      status: overrideStatus ?? parsedValidation.pack.status,
      version: parsedValidation.pack.version + (overrideStatus ? 0 : 1),
    };

    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/demo-packs/${encodeURIComponent(packToSave.slug)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify(packToSave),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        pack?: DemoIndustryPack;
        error?: string;
        errors?: string[];
      } | null;

      if (!res.ok || !data?.ok) {
        const msg =
          data?.errors?.join(' | ') || data?.error || `HTTP ${res.status}: Lưu gói demo thất bại.`;
        onNotify(msg);
        setSaving(false);
        return;
      }

      if (data.pack) {
        setSelectedSlug(data.pack.slug);
        setJsonText(JSON.stringify(data.pack, null, 2));
      }
      await loadPackList();
      onNotify(
        overrideStatus === 'published'
          ? isEn
            ? `Published "${packToSave.slug}"!`
            : `Đã xuất bản gói "${packToSave.slug}"!`
          : overrideStatus === 'draft'
            ? isEn
              ? `Unpublished "${packToSave.slug}" to draft.`
              : `Đã chuyển "${packToSave.slug}" về bản nháp.`
            : isEn
              ? `Saved "${packToSave.slug}" to D1 & purged KV cache.`
              : `Đã lưu "${packToSave.slug}" lên D1 và làm mới cache KV.`
      );
    } catch {
      onNotify(isEn ? 'Network error while saving pack.' : 'Lỗi kết nối khi lưu gói demo.');
    }
    setSaving(false);
  };

  const handleDeletePack = async () => {
    if (!selectedSlug) return;
    setSaving(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/demo-packs/${encodeURIComponent(selectedSlug)}`, {
        method: 'DELETE',
        headers,
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        onNotify(data?.error || `HTTP ${res.status}: Xóa thất bại.`);
        setSaving(false);
        return;
      }
      onNotify(isEn ? `Deleted "${selectedSlug}".` : `Đã xóa gói "${selectedSlug}" khỏi D1.`);
      setSelectedSlug('');
      await loadPackList();
    } catch {
      onNotify(isEn ? 'Network error while deleting pack.' : 'Lỗi kết nối khi xóa gói demo.');
    }
    setSaving(false);
  };

  const handleUploadImageFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify(isEn ? 'Please select an image file.' : 'Vui lòng chọn tệp hình ảnh (JPG/PNG/WebP).');
      return;
    }

    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read_failed'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, fileName: file.name }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        url?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.url) {
        onNotify(data?.error || 'Tải ảnh lên R2 thất bại.');
        setUploadingImage(false);
        return;
      }

      const uploadedUrl = data.url;
      setLastUploadedUrl(uploadedUrl);

      // Automatically inject uploaded R2 URL into hero image & seo.ogImage if JSON is valid
      if (parsedValidation.ok && parsedValidation.pack) {
        const updated: DemoIndustryPack = {
          ...parsedValidation.pack,
          seo: {
            ...parsedValidation.pack.seo,
            ogImage: uploadedUrl,
          },
          blocks: parsedValidation.pack.blocks.map((blk) =>
            blk.type === 'hero'
              ? {
                  ...blk,
                  data: {
                    ...blk.data,
                    imageUrl: uploadedUrl,
                  },
                }
              : blk
          ),
        };
        setJsonText(JSON.stringify(updated, null, 2));
      }

      onNotify(
        isEn
          ? `Uploaded to R2 and inserted: ${uploadedUrl}`
          : `Đã tải ảnh lên R2 và chèn vào gói: ${uploadedUrl}`
      );
    } catch {
      onNotify(isEn ? 'Image upload failed.' : 'Không thể tải ảnh lên R2.');
    }
    setUploadingImage(false);
  };

  return (
    <section
      data-testid="admin-demo-packs-section"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#0B192C]">
            {isEn ? 'Demo Packs (Data-Driven Engine)' : 'Gói demo (Engine)'}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {isEn
              ? 'Add or edit industry demos purely via JSON data with live theme preview, R2 image upload, and instant /mau/:slug publishing.'
              : 'Thêm hoặc sửa mẫu ngành 100% bằng dữ liệu JSON, xem trước trực tiếp 6 phong cách, tải ảnh R2 và xuất bản ngay ra /mau/:slug.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCreateNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#162a47]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'New Pack' : 'Tạo mới'}</span>
          </button>
          <button
            type="button"
            onClick={handleDuplicateCurrent}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? 'Duplicate' : 'Nhân bản'}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadPackList()}
            disabled={loadingList}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isEn ? 'Refresh' : 'Làm mới'}</span>
          </button>
        </div>
      </div>

      {/* Pack Selector Strip */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-[#F8FAFC] px-5 py-3 sm:px-6">
        {packs.map((p) => {
          const active = p.slug === selectedSlug;
          return (
            <button
              key={p.slug}
              type="button"
              onClick={() => void loadPackDetail(p.slug)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#0B192C] bg-[#0B192C] text-white'
                  : 'border-slate-200 bg-white text-[#0B192C] hover:border-slate-400'
              }`}
            >
              <span>{p.brandName}</span>
              <span
                className={`font-mono text-[10px] ${
                  active
                    ? 'text-slate-300'
                    : p.status === 'published'
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                }`}
              >
                {p.status === 'published' ? 'LIVE' : 'DRAFT'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Split Editor + Live Preview */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 xl:grid-cols-12 xl:divide-x xl:divide-y-0">
        {/* Left: JSON Editor & Actions */}
        <div className="xl:col-span-5 flex flex-col p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#0B192C]">
                /mau/{parsedValidation.pack?.slug || selectedSlug || '...'}
              </span>
              {parsedValidation.ok ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Valid JSON' : 'Hợp lệ'}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C8102E]">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{parsedValidation.errors.length} lỗi</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadImageFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
              >
                {uploadingImage ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="h-3 w-3" aria-hidden="true" />
                )}
                <span>{isEn ? 'Upload R2 image' : 'Tải ảnh R2'}</span>
              </button>
              {parsedValidation.pack?.slug && (
                <a
                  href={`/mau/${encodeURIComponent(parsedValidation.pack.slug)}?theme=${previewThemeId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  <span>/mau/</span>
                </a>
              )}
            </div>
          </div>

          {lastUploadedUrl && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-900">
              <span className="truncate font-mono">{lastUploadedUrl}</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(lastUploadedUrl);
                  onNotify(isEn ? 'Copied R2 image URL!' : 'Đã sao chép URL ảnh R2!');
                }}
                className="shrink-0 font-semibold underline"
              >
                {isEn ? 'Copy' : 'Chép'}
              </button>
            </div>
          )}

          {loadingPack ? (
            <div className="flex h-80 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
              <Loader2 className="h-5 w-5 animate-spin text-[#0B192C]" />
            </div>
          ) : (
            <textarea
              aria-label={isEn ? 'Demo pack JSON editor' : 'Trình soạn thảo JSON gói demo'}
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              spellCheck={false}
              rows={22}
              className="w-full rounded-lg border border-slate-300 bg-[#0F172A] p-3 font-mono text-[11px] leading-relaxed text-slate-100 focus:border-[#C8102E] focus:outline-none"
            />
          )}

          {!parsedValidation.ok && parsedValidation.errors.length > 0 && (
            <div
              role="alert"
              className="max-h-40 overflow-y-auto rounded-lg border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-800 space-y-1"
            >
              <p className="font-bold">
                {isEn ? 'Validation errors:' : 'Chi tiết lỗi kiểm định:'}
              </p>
              <ul className="list-disc pl-4 space-y-0.5 font-mono">
                {parsedValidation.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving || !parsedValidation.ok}
                onClick={() => void handleSavePack()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#172c4b] disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isEn ? 'Save' : 'Lưu D1'}</span>
              </button>

              {parsedValidation.pack && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void handleSavePack(
                      parsedValidation.pack?.status === 'published' ? 'draft' : 'published'
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                    parsedValidation.pack.status === 'published'
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-emerald-700 hover:bg-emerald-800'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {parsedValidation.pack.status === 'published'
                      ? isEn
                        ? 'Unpublish'
                        : 'Ẩn (Nháp)'
                      : isEn
                        ? 'Publish'
                        : 'Xuất bản'}
                  </span>
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={saving || !selectedSlug}
              onClick={() => void handleDeletePack()}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? 'Delete' : 'Xóa'}</span>
            </button>
          </div>
        </div>

        {/* Right: Live DemoRenderer Preview */}
        <div className="xl:col-span-7 flex flex-col bg-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B192C]">
              <Eye className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
              <span>{isEn ? 'Live Preview' : 'Xem trước trực tiếp'}</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                {DEMO_THEME_LIST.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    title={pickLocalizedText(theme.name, lang)}
                    aria-label={pickLocalizedText(theme.name, lang)}
                    onClick={() => setPreviewThemeId(theme.id)}
                    className={`h-5 w-5 rounded-full border transition-transform ${
                      previewThemeId === theme.id
                        ? 'scale-110 border-[#0B192C] ring-2 ring-[#0B192C]/30'
                        : 'border-slate-300 opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: theme.dotColor }}
                  />
                ))}
              </div>

              <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  aria-label="Desktop preview"
                  onClick={() => setPreviewViewport('desktop')}
                  className={`rounded p-1 ${
                    previewViewport === 'desktop' ? 'bg-[#0B192C] text-white' : 'text-slate-500'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Mobile preview"
                  onClick={() => setPreviewViewport('mobile')}
                  className={`rounded p-1 ${
                    previewViewport === 'mobile' ? 'bg-[#0B192C] text-white' : 'text-slate-500'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="max-h-[680px] overflow-y-auto p-3">
            {resolvedPreview ? (
              <DemoRenderer
                resolved={resolvedPreview}
                viewport={previewViewport}
                interactive={true}
                lang={lang}
              />
            ) : (
              <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-xs text-slate-500">
                {isEn
                  ? 'Fix JSON errors to render live preview.'
                  : 'Sửa lỗi JSON bên trái để hiển thị bản xem trước trực tiếp.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
