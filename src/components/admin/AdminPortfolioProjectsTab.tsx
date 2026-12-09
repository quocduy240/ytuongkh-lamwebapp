import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Code2,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Layers,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  DEFAULT_COMPLETED_PROJECTS,
  sanitizeCompletedProjectsList,
} from '../../edge/portfolioScraperEngine';
import {
  PortfolioScrapeDiagnostics,
  scrapeCompletedProjectByUrl,
} from '../../services/edgeApiService';
import { savePublicConfigDoc } from '../../services/firestoreService';
import { syncPortfolioSnapshotToEdge } from '../../services/cmsDynamicService';
import type {
  CompletedWebProject,
  Language,
  PortfolioFeatureHighlight,
} from '../../types/ideaForm';
import { CompletedProjectPreviewModal } from '../CompletedProjectPreviewModal';

interface AdminPortfolioProjectsTabProps {
  onNotify: (msg: string) => void;
}

function normalizeDisplayOrders(list: CompletedWebProject[]): CompletedWebProject[] {
  return list.map((item, index) => ({
    ...item,
    displayOrder: index + 1,
  }));
}

export function AdminPortfolioProjectsTab({ onNotify }: AdminPortfolioProjectsTabProps) {
  const { lang, siteSettings, catalog, user } = useAppContext();
  const isEn = lang === 'en';

  const initialList = useMemo(
    () => sanitizeCompletedProjectsList(siteSettings.completedProjects),
    [siteSettings.completedProjects]
  );

  const [draftList, setDraftList] = useState<CompletedWebProject[]>(initialList);
  const [selectedId, setSelectedId] = useState<string>(initialList[0]?.id || '');
  const [editLang, setEditLang] = useState<Language>(lang);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // Pure-code URL scraper plugin state
  const [scrapeUrl, setScrapeUrl] = useState('');
  const [scraping, setScraping] = useState(false);
  const [resyncingId, setResyncingId] = useState<string | null>(null);
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  const [lastDiagnostics, setLastDiagnostics] = useState<{
    domain: string;
    diagnostics: PortfolioScrapeDiagnostics;
  } | null>(null);

  // Tech badge input & live preview modal state
  const [newTechBadge, setNewTechBadge] = useState('');
  const [previewProject, setPreviewProject] = useState<CompletedWebProject | null>(null);

  useEffect(() => {
    if (!dirty) {
      setDraftList(initialList);
      setSelectedId((prev) =>
        initialList.some((item) => item.id === prev) ? prev : initialList[0]?.id || ''
      );
    }
  }, [initialList, dirty]);

  const selectedProject = useMemo(
    () => draftList.find((item) => item.id === selectedId) || draftList[0] || null,
    [draftList, selectedId]
  );

  const updateProject = (
    id: string,
    updater: (project: CompletedWebProject) => CompletedWebProject
  ) => {
    setDraftList((prev) => prev.map((item) => (item.id === id ? updater(item) : item)));
    setDirty(true);
  };

  const handleScrapeNewUrl = async () => {
    const trimmed = scrapeUrl.trim();
    if (!trimmed) {
      setScrapeError(
        isEn
          ? 'Please enter a public website URL (e.g., https://example.com).'
          : 'Vui lòng nhập đường dẫn website công khai (VD: https://example.com).'
      );
      return;
    }

    setScraping(true);
    setScrapeError(null);

    try {
      const result = await scrapeCompletedProjectByUrl(trimmed);
      if (!result.ok) {
        setScrapeError(result.error);
        return;
      }

      const incoming = result.project;
      setLastDiagnostics({
        domain: incoming.domain,
        diagnostics: result.diagnostics,
      });

      const existing = draftList.find(
        (item) => item.domain.toLowerCase() === incoming.domain.toLowerCase()
      );

      if (existing) {
        const merged: CompletedWebProject = {
          ...incoming,
          id: existing.id,
          displayOrder: existing.displayOrder,
          status: existing.status,
        };
        setDraftList((prev) => prev.map((item) => (item.id === existing.id ? merged : item)));
        setSelectedId(existing.id);
        setDirty(true);
        setScrapeUrl('');
        onNotify(
          isEn
            ? `Updated "${incoming.domain}" via 100% pure-code plugin. Click Save to publish.`
            : `Đã cập nhật dữ liệu "${incoming.domain}" bằng plugin Code thuần 100%. Nhấn Lưu để đồng bộ Frontend.`
        );
      } else {
        const nextProject: CompletedWebProject = {
          ...incoming,
          displayOrder: draftList.length + 1,
        };
        setDraftList((prev) => normalizeDisplayOrders([...prev, nextProject]));
        setSelectedId(nextProject.id);
        setDirty(true);
        setScrapeUrl('');
        onNotify(
          isEn
            ? `Imported "${incoming.domain}" via 100% pure-code plugin. Click Save to publish.`
            : `Đã trích xuất và thêm "${incoming.domain}" vào danh sách bằng Code thuần 100%. Nhấn Lưu để xuất bản.`
        );
      }
    } finally {
      setScraping(false);
    }
  };

  const handleResyncProject = async (project: CompletedWebProject) => {
    setResyncingId(project.id);
    setScrapeError(null);
    try {
      const result = await scrapeCompletedProjectByUrl(project.url);
      if (!result.ok) {
        setScrapeError(`${project.domain}: ${result.error}`);
        return;
      }
      setLastDiagnostics({
        domain: result.project.domain,
        diagnostics: result.diagnostics,
      });
      const updated: CompletedWebProject = {
        ...result.project,
        id: project.id,
        displayOrder: project.displayOrder,
        status: project.status,
      };
      setDraftList((prev) => prev.map((item) => (item.id === project.id ? updated : item)));
      setSelectedId(project.id);
      setDirty(true);
      onNotify(
        isEn
          ? `Re-synced "${project.domain}" with live metadata & iframe headers.`
          : `Đã quét lại thông tin thực tế & trạng thái nhúng iframe cho "${project.domain}".`
      );
    } finally {
      setResyncingId(null);
    }
  };

  const handleAddManualProject = () => {
    const uid = `proj-${Date.now().toString(36)}`;
    const blank: CompletedWebProject = {
      id: uid,
      url: 'https://',
      domain: 'du-an-moi.vn',
      title: { vi: 'Dự án Website mới', en: 'New Web Project' },
      tagline: {
        vi: 'Giải pháp Webapp hiện đại, tối ưu trải nghiệm người dùng',
        en: 'Modern Webapp built for conversion and speed',
      },
      summary: {
        vi: 'Mô tả tổng quan về mục tiêu kinh doanh và kiến trúc kỹ thuật của sản phẩm web đã hoàn thiện.',
        en: 'Overview of business goals and technical architecture of this completed web product.',
      },
      category: { vi: 'Website Doanh nghiệp', en: 'Business Website' },
      suggestedWebsiteType: catalog.websiteTypes[0]?.id || 'company_profile',
      thumbnailUrl: '',
      faviconUrl: '',
      themeColor: '#0B192C',
      techBadges: ['Responsive Mobile-First', 'Cloudflare Edge', 'SEO Architecture'],
      features: [
        {
          id: `${uid}-f1`,
          areaTag: 'UX Core',
          highlightMetric: 'Fast Load',
          title: { vi: 'Giao diện tối ưu chuyển đổi', en: 'Conversion-Focused Interface' },
          description: {
            vi: 'Thiết kế luồng người dùng mạch lạc trên cả máy tính và điện thoại.',
            en: 'Clean userflow engineered for both desktop and mobile visitors.',
          },
        },
      ],
      embedAllowed: true,
      status: 'published',
      displayOrder: draftList.length + 1,
      extractorVersion: 'manual',
    };

    setDraftList((prev) => normalizeDisplayOrders([...prev, blank]));
    setSelectedId(uid);
    setDirty(true);
  };

  const handleMoveProject = (id: string, direction: -1 | 1) => {
    setDraftList((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      const nextIdx = idx + direction;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return normalizeDisplayOrders(copy);
    });
    setDirty(true);
  };

  const handleDeleteProject = (id: string) => {
    setDraftList((prev) => {
      const filtered = normalizeDisplayOrders(prev.filter((p) => p.id !== id));
      if (selectedId === id) {
        setSelectedId(filtered[0]?.id || '');
      }
      return filtered;
    });
    setDirty(true);
  };

  const handleRestoreDefaults = () => {
    const cloned = DEFAULT_COMPLETED_PROJECTS.map((item) => ({
      ...item,
      title: { ...item.title },
      tagline: { ...item.tagline },
      summary: { ...item.summary },
      category: { ...item.category },
      techBadges: [...item.techBadges],
      features: item.features.map((f) => ({
        ...f,
        title: { ...f.title },
        description: { ...f.description },
      })),
    }));
    setDraftList(normalizeDisplayOrders(cloned));
    setSelectedId(cloned[0]?.id || '');
    setDirty(true);
    onNotify(
      isEn
        ? 'Restored 3 default live projects. Click Save to sync.'
        : 'Đã khôi phục 3 dự án mẫu chuẩn (Nhân Trí, Lang Thang Boston, Toán Khai Sáng). Nhấn Lưu để cập nhật.'
    );
  };

  const handleSaveToFirestore = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const cleaned = sanitizeCompletedProjectsList(normalizeDisplayOrders(draftList));
      await savePublicConfigDoc(
        'site_settings',
        {
          ...siteSettings,
          completedProjects: cleaned,
        },
        user.uid
      );
      setDraftList(cleaned);
      setDirty(false);
      // Sync published portfolio snapshot to Cloudflare KV for <5ms dynamic CMS token/block resolution
      void syncPortfolioSnapshotToEdge(cleaned).catch(() => {});
      onNotify(
        isEn
          ? `Saved ${cleaned.length} completed web project(s) to live Frontend.`
          : `Đã lưu & đồng bộ ${cleaned.length} dự án web ra chuyên mục "Các dự án web đã làm" trên Frontend.`
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Failed to save portfolio projects.'
            : 'Không thể lưu danh sách dự án lên Firestore.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddFeature = (projectId: string) => {
    const newFeature: PortfolioFeatureHighlight = {
      id: `feat-${Date.now().toString(36)}`,
      areaTag: 'Feature',
      highlightMetric: '',
      title: { vi: 'Tính năng nổi bật mới', en: 'New Feature Highlight' },
      description: {
        vi: 'Giải thích trực quan giá trị mà tính năng này mang lại cho người dùng cuối.',
        en: 'Clear explanation of how this capability improves the end-user journey.',
      },
    };
    updateProject(projectId, (p) => ({
      ...p,
      features: [...p.features, newFeature],
    }));
  };

  const handleUpdateFeature = (
    projectId: string,
    featureId: string,
    updater: (feat: PortfolioFeatureHighlight) => PortfolioFeatureHighlight
  ) => {
    updateProject(projectId, (p) => ({
      ...p,
      features: p.features.map((f) => (f.id === featureId ? updater(f) : f)),
    }));
  };

  const handleMoveFeature = (projectId: string, featureId: string, direction: -1 | 1) => {
    updateProject(projectId, (p) => {
      const idx = p.features.findIndex((f) => f.id === featureId);
      const nextIdx = idx + direction;
      if (idx < 0 || nextIdx < 0 || nextIdx >= p.features.length) return p;
      const copy = [...p.features];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return { ...p, features: copy };
    });
  };

  const handleRemoveFeature = (projectId: string, featureId: string) => {
    updateProject(projectId, (p) => ({
      ...p,
      features: p.features.filter((f) => f.id !== featureId),
    }));
  };

  const handleAddTechBadge = (projectId: string) => {
    const value = newTechBadge.trim();
    if (!value) return;
    updateProject(projectId, (p) => ({
      ...p,
      techBadges: p.techBadges.includes(value) ? p.techBadges : [...p.techBadges, value],
    }));
    setNewTechBadge('');
  };

  const publishedCount = draftList.filter((p) => p.status === 'published').length;

  return (
    <div className="space-y-6">
      {/* Header & Primary Save Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#0B192C] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-white">
              <Code2 className="h-3.5 w-3.5 text-emerald-400" />
              100% Pure Code Plugin · Zero AI
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#FAFBFD] px-2.5 py-1 text-xs font-semibold text-slate-600 tabular-nums">
              {publishedCount}/{draftList.length}{' '}
              {isEn ? 'Published on Frontend' : 'Đang hiển thị trên Frontend'}
            </span>
            {dirty && (
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                {isEn ? 'Unsaved changes' : 'Có thay đổi chưa lưu'}
              </span>
            )}
          </div>
          <h2 className="font-display text-xl font-extrabold text-[#0B192C]">
            {isEn
              ? 'Completed Web Projects & Pure-Code URL Importer'
              : 'Quản trị Dự án Web Đã Làm & Plugin Quét URL Code Thuần'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isEn
              ? 'Paste any live website URL to extract metadata, navigation highlights, theme color, and iframe embedding headers using 100% deterministic Edge code. All entries follow a unified showcase frame on the storefront.'
              : 'Dán bất kỳ đường dẫn web nào đã hoàn thiện để Plugin chạy bằng 100% Code thuần tại Cloudflare Edge tự động phân tích HTML, OpenGraph, menu chức năng, màu chủ đạo và kiểm tra chính sách nhúng Iframe đồng bộ với khuôn mẫu hiện tại.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C] hover:text-[#0B192C] transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{isEn ? 'Restore 3 Defaults' : 'Khôi phục 3 mẫu chuẩn'}</span>
          </button>

          <button
            type="button"
            onClick={handleAddManualProject}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{isEn ? 'Add Manually' : 'Thêm thủ công'}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveToFirestore()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-bold text-white hover:bg-[#A50D26] disabled:opacity-60 transition-colors shadow-xs"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>{isEn ? 'Save & Sync Frontend' : 'Lưu & Đồng bộ Frontend'}</span>
          </button>
        </div>
      </div>

      {/* 1-Click Pure-Code URL Extractor Plugin Panel */}
      <section className="rounded-2xl border border-[#0B192C]/15 bg-gradient-to-br from-white via-[#FAFBFD] to-slate-50 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B192C] text-white">
              <Globe className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-extrabold text-[#0B192C]">
                {isEn
                  ? 'Import New Website via URL (100% Deterministic Pure-Code Engine)'
                  : 'Tích hợp Website mới qua đường dẫn (Plugin Code Thuần 100%)'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Endpoint: POST /api/edge/portfolio-scrape · SSRF-guarded · Zero LLM · Auto-checks X-Frame-Options & CSP'
                  : 'Cơ chế: Edge Fetch + Trình phân tích HTML/Header thuần · Chống SSRF · Tự kiểm tra X-Frame-Options & CSP'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-400">{isEn ? 'Quick test:' : 'Thử nhanh:'}</span>
            {['https://daythemnhantri.com/', 'https://langthangboston.com/', 'https://toankhaisang.app/'].map(
              (sampleUrl) => (
                <button
                  key={sampleUrl}
                  type="button"
                  onClick={() => setScrapeUrl(sampleUrl)}
                  className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]"
                >
                  {sampleUrl.replace('https://', '').replace('/', '')}
                </button>
              )
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="url"
              value={scrapeUrl}
              onChange={(e) => {
                setScrapeUrl(e.target.value);
                if (scrapeError) setScrapeError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleScrapeNewUrl();
                }
              }}
              placeholder={
                isEn
                  ? 'Paste completed website URL (e.g., https://yourdomain.com/)'
                  : 'Dán đường link trang web đã làm (VD: https://tenmienkhachhang.com/)'
              }
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={scraping}
            onClick={() => void handleScrapeNewUrl()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B192C] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#162C4B] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {scraping ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 text-emerald-400" />
            )}
            <span>
              {scraping
                ? isEn
                  ? 'Extracting HTML & Headers...'
                  : 'Đang quét bằng Code thuần...'
                : isEn
                  ? 'Extract & Import Project'
                  : 'Quét & Nhập bằng Code thuần'}
            </span>
          </button>
        </div>

        {scrapeError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{scrapeError}</span>
          </div>
        )}

        {lastDiagnostics && (
          <div className="mt-3 rounded-xl border border-emerald-200/90 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>
                  {isEn ? 'Pure-Code Extraction Diagnostics:' : 'Kết quả phân tích Code thuần:'}{' '}
                  <span className="font-mono text-[#0B192C]">{lastDiagnostics.domain}</span>
                </span>
              </div>
              <span className="font-mono text-[11px] text-emerald-800">
                HTTP {lastDiagnostics.diagnostics.httpStatus} ·{' '}
                {lastDiagnostics.diagnostics.responseTimeMs}ms
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
              <span
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                  lastDiagnostics.diagnostics.embedAllowed
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                <Monitor className="h-3 w-3" />
                {lastDiagnostics.diagnostics.embedAllowed
                  ? isEn
                    ? 'Iframe Embed: Allowed'
                    : 'Nhúng Iframe trực tiếp: Cho phép'
                  : isEn
                    ? 'Iframe Blocked (Fallback Card Active)'
                    : 'Web chặn Iframe (Tự bật chế độ Thẻ Trình Diễn)'}
              </span>
              <span className="rounded bg-white/80 px-2 py-0.5 font-medium text-slate-700 border border-emerald-200">
                Headings: {lastDiagnostics.diagnostics.extractedHeadingsCount}
              </span>
              <span className="rounded bg-white/80 px-2 py-0.5 font-medium text-slate-700 border border-emerald-200">
                Nav Links: {lastDiagnostics.diagnostics.navLinksCount}
              </span>
              <span className="rounded bg-white/80 px-2 py-0.5 font-medium text-slate-700 border border-emerald-200">
                OpenGraph: {lastDiagnostics.diagnostics.hasOpenGraph ? 'Yes' : 'No'}
              </span>
              <span className="rounded bg-white/80 px-2 py-0.5 font-medium text-slate-700 border border-emerald-200">
                JSON-LD: {lastDiagnostics.diagnostics.hasJsonLd ? 'Yes' : 'No'}
              </span>
              {lastDiagnostics.diagnostics.serverHeader && (
                <span className="rounded bg-white/80 px-2 py-0.5 font-mono text-slate-700 border border-emerald-200">
                  Server: {lastDiagnostics.diagnostics.serverHeader}
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Main Split Workspace: Ordered List (Left) + Detailed Editor (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Project Cards List */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {isEn ? `Showcase Order (${draftList.length})` : `Thứ tự hiển thị (${draftList.length})`}
            </h3>
            <span className="text-[11px] text-slate-400">
              {isEn ? 'Click to edit' : 'Chọn để chỉnh sửa'}
            </span>
          </div>

          {draftList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
              {isEn
                ? 'No projects yet. Paste a URL above or restore the 3 defaults.'
                : 'Chưa có dự án nào. Hãy dán URL ở trên hoặc khôi phục 3 mẫu chuẩn.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {draftList.map((project, index) => {
                const isSelected = selectedProject?.id === project.id;
                const isResyncing = resyncingId === project.id;
                return (
                  <div
                    key={project.id}
                    className={`rounded-2xl border p-3.5 transition-all ${
                      isSelected
                        ? 'border-[#0B192C] bg-white shadow-sm ring-1 ring-[#0B192C]/10'
                        : 'border-slate-200 bg-white/80 hover:border-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(project.id)}
                      className="w-full text-left"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#FAFBFD] overflow-hidden"
                          style={{ borderTopWidth: 3, borderTopColor: project.themeColor || '#0B192C' }}
                        >
                          {project.faviconUrl ? (
                            <img
                              src={project.faviconUrl}
                              alt=""
                              className="h-5 w-5 object-contain"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <Globe className="h-4 w-4 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate font-display text-sm font-extrabold text-[#0B192C]">
                              {project.title[lang] || project.domain}
                            </p>
                            <span className="font-mono text-[10px] font-bold text-slate-400">
                              #{index + 1}
                            </span>
                          </div>
                          <p className="truncate font-mono text-[11px] text-slate-500">
                            {project.domain}
                          </p>
                          {(project.isDemoProject || project.clientRequestCode) && (
                            <p className="mt-0.5 truncate text-[11px] text-slate-600">
                              <span className="font-semibold text-[#C8102E]">
                                {project.isDemoProject ? 'DEMO' : 'KH'}
                              </span>
                              {project.clientName && <span> · {project.clientName}</span>}
                              {project.clientRequestCode && (
                                <span className="font-mono text-slate-500">
                                  {' '}
                                  ({project.clientRequestCode})
                                </span>
                              )}
                              {project.productionUrl && (
                                <span className="font-mono text-emerald-700">
                                  {' '}
                                  → {project.productionUrl.replace(/^https?:\/\//, '')}
                                </span>
                              )}
                            </p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                project.status === 'published'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border border-slate-200'
                              }`}
                            >
                              {project.status === 'published'
                                ? isEn
                                  ? 'Published'
                                  : 'Đang hiện'
                                : isEn
                                  ? 'Hidden'
                                  : 'Đang ẩn'}
                            </span>
                            <span
                              className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                project.embedAllowed
                                  ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {project.embedAllowed ? 'Iframe OK' : 'Smart Card'}
                            </span>
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              {project.features.length} {isEn ? 'features' : 'tính năng'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>

                    {/* Quick Action Bar */}
                    <div className="mt-3 flex items-center justify-between gap-1 border-t border-slate-100 pt-2.5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => handleMoveProject(project.id, -1)}
                          title={isEn ? 'Move up' : 'Đưa lên'}
                          className="rounded-md border border-slate-200 p-1 text-slate-500 hover:border-[#0B192C] hover:text-[#0B192C] disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === draftList.length - 1}
                          onClick={() => handleMoveProject(project.id, 1)}
                          title={isEn ? 'Move down' : 'Đưa xuống'}
                          className="rounded-md border border-slate-200 p-1 text-slate-500 hover:border-[#0B192C] hover:text-[#0B192C] disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateProject(project.id, (p) => ({
                              ...p,
                              status: p.status === 'published' ? 'hidden' : 'published',
                            }))
                          }
                          title={project.status === 'published' ? 'Ẩn dự án' : 'Hiển thị dự án'}
                          className="rounded-md border border-slate-200 p-1 text-slate-500 hover:border-[#0B192C] hover:text-[#0B192C]"
                        >
                          {project.status === 'published' ? (
                            <Eye className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isResyncing || !project.url.startsWith('http')}
                          onClick={() => void handleResyncProject(project)}
                          title={
                            isEn
                              ? 'Re-scan live URL with pure-code plugin'
                              : 'Quét lại dữ liệu từ URL bằng Code thuần'
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#FAFBFD] px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C] disabled:opacity-40"
                        >
                          <RefreshCw className={`h-3 w-3 ${isResyncing ? 'animate-spin' : ''}`} />
                          <span>Sync</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPreviewProject(project)}
                          title={isEn ? 'Open Product Preview Frame' : 'Xem thử khung trình diễn'}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#FAFBFD] px-2 py-1 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
                        >
                          <Monitor className="h-3 w-3" />
                          <span>Frame</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteProject(project.id)}
                          title={isEn ? 'Remove project' : 'Xóa dự án'}
                          className="rounded-md border border-slate-200 p-1 text-slate-400 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Selected Project Editor */}
        <div className="lg:col-span-8">
          {!selectedProject ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {isEn
                ? 'Select a project on the left to inspect or customize its product showcase.'
                : 'Chọn một dự án ở cột trái để chỉnh sửa chi tiết hiển thị và các thẻ tính năng.'}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              {/* Editor Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#FAFBFD] px-5 py-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-3.5 w-3.5 rounded-full shrink-0 border border-black/10"
                    style={{ backgroundColor: selectedProject.themeColor || '#0B192C' }}
                  />
                  <h3 className="truncate font-display text-sm font-extrabold text-[#0B192C]">
                    {selectedProject.title[editLang] || selectedProject.domain}
                  </h3>
                  {selectedProject.extractorVersion && (
                    <span className="hidden sm:inline-flex rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                      {selectedProject.extractorVersion}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* VI / EN content toggle */}
                  <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setEditLang('vi')}
                      className={`rounded px-2.5 py-1 font-semibold ${
                        editLang === 'vi' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                      }`}
                    >
                      Nội dung VI
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditLang('en')}
                      className={`rounded px-2.5 py-1 font-semibold ${
                        editLang === 'en' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                      }`}
                    >
                      Content EN
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPreviewProject(selectedProject)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#162C4B]"
                  >
                    <Monitor className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Live Product Frame' : 'Xem Khung Sản Phẩm'}</span>
                  </button>

                  {selectedProject.url.startsWith('http') && (
                    <a
                      href={selectedProject.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Web</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Editor Form Body */}
              <div className="p-5 sm:p-6 space-y-6">
                {/* Core URL & Identity */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
                      URL Website thực tế *
                    </label>
                    <input
                      type="url"
                      value={selectedProject.url}
                      onChange={(e) => {
                        const nextUrl = e.target.value;
                        let derivedDomain = selectedProject.domain;
                        try {
                          derivedDomain = new URL(nextUrl).hostname.replace(/^www\./, '');
                        } catch {
                          // Keep current domain while typing
                        }
                        updateProject(selectedProject.id, (p) => ({
                          ...p,
                          url: nextUrl,
                          domain: derivedDomain,
                        }));
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
                      Domain hiển thị
                    </label>
                    <input
                      type="text"
                      value={selectedProject.domain}
                      onChange={(e) =>
                        updateProject(selectedProject.id, (p) => ({
                          ...p,
                          domain: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
                      Tên dự án ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={selectedProject.title[editLang]}
                      onChange={(e) =>
                        updateProject(selectedProject.id, (p) => ({
                          ...p,
                          title: { ...p.title, [editLang]: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
                      Nhóm ngành / Danh mục ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={selectedProject.category[editLang]}
                      onChange={(e) =>
                        updateProject(selectedProject.id, (p) => ({
                          ...p,
                          category: { ...p.category, [editLang]: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Tagline & Summary */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
                      Khẩu hiệu ngắn / Tagline ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={selectedProject.tagline[editLang]}
                      onChange={(e) =>
                        updateProject(selectedProject.id, (p) => ({
                          ...p,
                          tagline: { ...p.tagline, [editLang]: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
                      Mô tả sản phẩm & bài toán giải quyết ({editLang.toUpperCase()})
                    </label>
                    <textarea
                      rows={3}
                      value={selectedProject.summary[editLang]}
                      onChange={(e) =>
                        updateProject(selectedProject.id, (p) => ({
                          ...p,
                          summary: { ...p.summary, [editLang]: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#0B192C] leading-relaxed focus:border-[#0B192C] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Visual, Type Mapping & Embed Settings */}
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
                      Ánh xạ loại hình Form (Khi khách chọn mẫu này)
                    </label>
                    <select
                      value={selectedProject.suggestedWebsiteType}
                      onChange={(e) =>
                        updateProject(selectedProject.id, (p) => ({
                          ...p,
                          suggestedWebsiteType: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                    >
                      {catalog.websiteTypes.map((wt) => (
                        <option key={wt.id} value={wt.id}>
                          {wt.label[lang]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
                      Màu nhận diện chủ đạo (Theme Color)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={
                          /^#[0-9a-fA-F]{6}$/.test(selectedProject.themeColor)
                            ? selectedProject.themeColor
                            : '#0B192C'
                        }
                        onChange={(e) =>
                          updateProject(selectedProject.id, (p) => ({
                            ...p,
                            themeColor: e.target.value,
                          }))
                        }
                        className="h-9 w-11 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                      />
                      <input
                        type="text"
                        value={selectedProject.themeColor}
                        onChange={(e) =>
                          updateProject(selectedProject.id, (p) => ({
                            ...p,
                            themeColor: e.target.value,
                          }))
                        }
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#0B192C]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
                      Ảnh bìa / OG Image URL (Tùy chọn)
                    </label>
                    <input
                      type="url"
                      value={selectedProject.thumbnailUrl}
                      onChange={(e) =>
                        updateProject(selectedProject.id, (p) => ({
                          ...p,
                          thumbnailUrl: e.target.value,
                        }))
                      }
                      placeholder="https://..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#0B192C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
                      Favicon URL (Tùy chọn)
                    </label>
                    <input
                      type="url"
                      value={selectedProject.faviconUrl || ''}
                      onChange={(e) =>
                        updateProject(selectedProject.id, (p) => ({
                          ...p,
                          faviconUrl: e.target.value,
                        }))
                      }
                      placeholder="https://.../favicon.ico"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#0B192C]"
                    />
                  </div>

                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B192C] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedProject.embedAllowed}
                        onChange={(e) =>
                          updateProject(selectedProject.id, (p) => ({
                            ...p,
                            embedAllowed: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-slate-300 accent-[#0B192C]"
                      />
                      <span>
                        {isEn
                          ? 'Allow live Iframe embed in Product Preview Frame (auto-detected by Edge plugin)'
                          : 'Cho phép nhúng live Iframe trong Khung Sản Phẩm (Tự nhận diện qua X-Frame-Options/CSP)'}
                      </span>
                    </label>

                    <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Sandboxed Iframe Protection</span>
                    </div>
                  </div>
                </div>

                {/* Tech Badges */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#0B192C]">
                    Nhãn công nghệ & Điểm mạnh hiển thị ({selectedProject.techBadges.length})
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedProject.techBadges.map((badge) => (
                      <span
                        key={badge}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-[#FAFBFD] px-2.5 py-1 text-xs font-semibold text-[#0B192C]"
                      >
                        <span>{badge}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateProject(selectedProject.id, (p) => ({
                              ...p,
                              techBadges: p.techBadges.filter((b) => b !== badge),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-600"
                          aria-label={`Remove ${badge}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2 max-w-md">
                    <input
                      type="text"
                      value={newTechBadge}
                      onChange={(e) => setNewTechBadge(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTechBadge(selectedProject.id);
                        }
                      }}
                      placeholder={
                        isEn ? 'Add badge (e.g., Cloudflare D1, ZPD Engine)' : 'Thêm nhãn (VD: Cloudflare Edge, CMS 2018...)'
                      }
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-[#0B192C]"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddTechBadge(selectedProject.id)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                    >
                      + {isEn ? 'Add' : 'Thêm'}
                    </button>
                  </div>
                </div>

                {/* Annotated Feature Highlights Editor */}
                <div className="space-y-3 border-t border-slate-200 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-[#C8102E]" />
                      <h4 className="font-display text-sm font-extrabold text-[#0B192C]">
                        {isEn
                          ? `Annotated Feature Breakdown (${selectedProject.features.length})`
                          : `Thẻ Giải Thích Tính Năng Trực Quan (${selectedProject.features.length})`}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddFeature(selectedProject.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#0B192C] bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#162C4B]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{isEn ? 'Add Feature Card' : 'Thêm thẻ tính năng'}</span>
                    </button>
                  </div>

                  <p className="text-xs text-slate-500">
                    {isEn
                      ? 'Displayed side-by-side inside the Live Product Preview Frame so visitors understand every engineered workflow.'
                      : 'Hiển thị trực quan ngay bên cạnh khung trình diễn website để khách hàng hiểu sâu từng phân hệ, luồng dữ liệu và giá trị thực tế.'}
                  </p>

                  <div className="space-y-3">
                    {selectedProject.features.map((feat, fIdx) => (
                      <div
                        key={feat.id}
                        className="rounded-xl border border-slate-200 bg-[#FAFBFD] p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#C8102E]">
                            0{fIdx + 1} · {feat.areaTag || 'Module'}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={fIdx === 0}
                              onClick={() => handleMoveFeature(selectedProject.id, feat.id, -1)}
                              className="rounded border border-slate-200 bg-white p-1 text-slate-500 hover:text-[#0B192C] disabled:opacity-30"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={fIdx === selectedProject.features.length - 1}
                              onClick={() => handleMoveFeature(selectedProject.id, feat.id, 1)}
                              className="rounded border border-slate-200 bg-white p-1 text-slate-500 hover:text-[#0B192C] disabled:opacity-30"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveFeature(selectedProject.id, feat.id)}
                              className="rounded border border-slate-200 bg-white p-1 text-slate-400 hover:border-rose-300 hover:text-rose-600"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Nhãn phân hệ (Area Tag)
                            </label>
                            <input
                              type="text"
                              value={feat.areaTag}
                              onChange={(e) =>
                                handleUpdateFeature(selectedProject.id, feat.id, (f) => ({
                                  ...f,
                                  areaTag: e.target.value,
                                }))
                              }
                              placeholder="VD: Cổng học vụ, Thanh toán, ZPD..."
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B192C]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Chỉ số / Điểm nhấn ngắn (Metric Badge)
                            </label>
                            <input
                              type="text"
                              value={feat.highlightMetric || ''}
                              onChange={(e) =>
                                handleUpdateFeature(selectedProject.id, feat.id, (f) => ({
                                  ...f,
                                  highlightMetric: e.target.value,
                                }))
                              }
                              placeholder="VD: Cấp 1–2–3, 3 nấc Trợ lực, 100% Real-time"
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0B192C]"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Tiêu đề tính năng ({editLang.toUpperCase()})
                          </label>
                          <input
                            type="text"
                            value={feat.title[editLang]}
                            onChange={(e) =>
                              handleUpdateFeature(selectedProject.id, feat.id, (f) => ({
                                ...f,
                                title: { ...f.title, [editLang]: e.target.value },
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B192C]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Mô tả trực quan ({editLang.toUpperCase()})
                          </label>
                          <textarea
                            rows={2}
                            value={feat.description[editLang]}
                            onChange={(e) =>
                              handleUpdateFeature(selectedProject.id, feat.id, (f) => ({
                                ...f,
                                description: { ...f.description, [editLang]: e.target.value },
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 leading-relaxed"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Exact Frontend Product Preview Modal for Instant Admin QA */}
      <CompletedProjectPreviewModal
        project={previewProject}
        onClose={() => setPreviewProject(null)}
        onAdoptForBrief={(project) => {
          setPreviewProject(null);
          onNotify(
            isEn
              ? `Preview CTA verified for "${project.domain}" — on storefront this prefills the client brief form.`
              : `Đã kiểm thử nút "Làm Web tương tự" cho "${project.domain}" — ngoài Frontend sẽ tự điền sẵn vào biểu mẫu yêu cầu.`
          );
        }}
      />
    </div>
  );
}
