import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Copy,
  FileCode2,
  Globe,
  HelpCircle,
  Loader2,
  Lock,
  Monitor,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  SearchCheck,
  Share2,
  ShieldCheck,
  Smartphone,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import {
  buildRobotsTxt,
  buildSitemapXml,
  DEFAULT_SEO_CONFIG,
  resolveSeoForUrl,
  runDeterministicSeoAudit,
  sanitizeSeoConfig,
} from '../../edge/seoEngine';
import { fetchEdgeSeoConfig, syncSeoConfigToEdge } from '../../services/edgeApiService';
import { savePublicConfigDoc } from '../../services/firestoreService';
import type {
  Language,
  PublicSeoConfig,
  SeoChangeFreq,
  SeoFaqItem,
  SeoRouteRule,
} from '../../types/ideaForm';

interface AdminSeoStudioTabProps {
  onNotify: (msg: string) => void;
}

type SeoSubTab = 'meta' | 'routes' | 'schema' | 'technical';

function getLengthTone(len: number, min: number, max: number): string {
  if (len >= min && len <= max) return 'text-emerald-700 bg-emerald-50 border-emerald-200';
  if (len > 0 && len <= max + 20) return 'text-amber-700 bg-amber-50 border-amber-200';
  return 'text-rose-700 bg-rose-50 border-rose-200';
}

export function AdminSeoStudioTab({ onNotify }: AdminSeoStudioTabProps) {
  const { lang, siteSettings, user } = useAppContext();
  const isEn = lang === 'en';

  const [draft, setDraft] = useState<PublicSeoConfig>(() => sanitizeSeoConfig(siteSettings.seo));
  const [subTab, setSubTab] = useState<SeoSubTab>('meta');
  const [previewLang, setPreviewLang] = useState<Language>(lang);
  const [serpDevice, setSerpDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [techPreview, setTechPreview] = useState<'robots' | 'sitemap'>('sitemap');
  const [saving, setSaving] = useState(false);
  const [edgeInfo, setEdgeInfo] = useState<{ kvBacked?: boolean; runtime?: string } | null>(null);
  const [liveEndpointOutput, setLiveEndpointOutput] = useState<string | null>(null);
  const [testingEndpoint, setTestingEndpoint] = useState<'robots' | 'sitemap' | null>(null);
  const [newDisallowPath, setNewDisallowPath] = useState('');
  const [newSameAsUrl, setNewSameAsUrl] = useState('');

  useEffect(() => {
    setDraft(sanitizeSeoConfig(siteSettings.seo));
  }, [siteSettings.seo]);

  useEffect(() => {
    let active = true;
    void fetchEdgeSeoConfig().then((res) => {
      if (active && res) {
        setEdgeInfo({ kvBacked: res.kvBacked, runtime: res.runtime });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const audit = useMemo(() => runDeterministicSeoAudit(draft), [draft]);

  const resolvedHomePreview = useMemo(() => {
    const url = new URL(
      previewLang === 'en' ? '/?lang=en' : '/',
      draft.canonicalOrigin || 'https://ytuongkh.duyvo.win'
    );
    return resolveSeoForUrl(url, draft, previewLang);
  }, [draft, previewLang]);

  const generatedRobotsTxt = useMemo(
    () => buildRobotsTxt(draft, draft.canonicalOrigin),
    [draft]
  );

  const generatedSitemapXml = useMemo(
    () => buildSitemapXml(draft, draft.canonicalOrigin),
    [draft]
  );

  const formattedJsonLd = useMemo(
    () =>
      resolvedHomePreview.jsonLdGraph
        ? JSON.stringify(resolvedHomePreview.jsonLdGraph, null, 2)
        : '// JSON-LD disabled',
    [resolvedHomePreview.jsonLdGraph]
  );

  const handleSaveAndSync = async () => {
    setSaving(true);
    try {
      const cleaned = sanitizeSeoConfig(draft);
      const nextSiteSettings = {
        ...siteSettings,
        seo: {
          ...cleaned,
          updatedAt: new Date().toISOString(),
        },
      };
      if (!user) {
        throw new Error(isEn ? 'Admin sign-in is required.' : 'Vui lòng đăng nhập tài khoản Quản trị.');
      }
      await savePublicConfigDoc('site_settings', nextSiteSettings, user.uid);
      const edgeRes = await syncSeoConfigToEdge(nextSiteSettings.seo);
      if (edgeRes.ok) {
        setEdgeInfo({ kvBacked: edgeRes.kvBacked, runtime: edgeRes.runtime });
        onNotify(
          isEn
            ? `SEO saved to Firestore & synced to Edge (${edgeRes.kvBacked ? 'Cloudflare KV' : 'Edge Cache'}).`
            : `Đã lưu SEO lên Firestore & đồng bộ Cloudflare Edge (${edgeRes.kvBacked ? 'KV Global' : 'Edge Runtime'}).`
        );
      } else {
        onNotify(
          isEn
            ? 'SEO saved to Firestore (Edge sync offline in local preview).'
            : 'Đã lưu SEO lên Firestore (Edge KV đồng bộ sẽ kích hoạt khi chạy Cloudflare Worker).'
        );
      }
      setDraft(nextSiteSettings.seo);
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to save SEO settings.'
            : 'Không thể lưu cấu hình SEO.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = () => {
    setDraft(DEFAULT_SEO_CONFIG);
    onNotify(
      isEn
        ? 'Loaded recommended SEO defaults — click Save & Sync Edge to apply.'
        : 'Đã khôi phục cấu hình SEO chuẩn mặc định — bấm "Lưu & Đồng bộ Edge" để áp dụng.'
    );
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(isEn ? `Copied ${label}.` : `Đã sao chép ${label}.`);
    } catch {
      onNotify(isEn ? 'Clipboard unavailable.' : 'Trình duyệt không hỗ trợ sao chép tự động.');
    }
  };

  const handleTestLiveEndpoint = async (kind: 'robots' | 'sitemap') => {
    setTestingEndpoint(kind);
    setLiveEndpointOutput(null);
    try {
      const endpoint = kind === 'robots' ? '/robots.txt' : '/sitemap.xml';
      const resp = await fetch(endpoint, { method: 'GET', cache: 'no-store' });
      const text = await resp.text();
      setLiveEndpointOutput(`# HTTP ${resp.status} ${endpoint}\n${text}`);
      onNotify(
        isEn
          ? `Fetched live ${endpoint} (${resp.status}).`
          : `Đã kiểm tra trực tiếp ${endpoint} (HTTP ${resp.status}).`
      );
    } catch {
      setLiveEndpointOutput(
        isEn ? 'Failed to fetch live endpoint.' : 'Không thể kết nối endpoint trực tiếp.'
      );
    } finally {
      setTestingEndpoint(null);
    }
  };

  const handleAddRouteRule = () => {
    const nextRule: SeoRouteRule = {
      id: `route-${Date.now()}`,
      pathPattern: '/landing-moi',
      labelVi: 'Trang đích mới',
      labelEn: 'New Landing Route',
      title: {
        vi: `Giải pháp Website & Webapp | ${draft.siteName}`,
        en: `Web & Webapp Solutions | ${draft.siteName}`,
      },
      description: {
        vi: draft.defaultDescription.vi,
        en: draft.defaultDescription.en,
      },
      keywords: { vi: '', en: '' },
      indexable: true,
      changefreq: 'weekly',
      priority: 0.8,
      includeInSitemap: true,
    };
    setDraft((prev) => ({ ...prev, routeRules: [...prev.routeRules, nextRule] }));
  };

  const handleUpdateRouteRule = (id: string, patch: Partial<SeoRouteRule>) => {
    setDraft((prev) => ({
      ...prev,
      routeRules: prev.routeRules.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const handleDeleteRouteRule = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      routeRules: prev.routeRules.filter((r) => r.id !== id),
    }));
  };

  const handleAddFaq = () => {
    const nextFaq: SeoFaqItem = {
      id: `faq-${Date.now()}`,
      question: {
        vi: 'Thời gian hoàn thiện một website/webapp hoàn chỉnh mất bao lâu?',
        en: 'How long does it take to launch a full production website or webapp?',
      },
      answer: {
        vi: 'Bản Demo chạy thật có sau 24–48 giờ. Bản chính thức thường bàn giao trong 5–14 ngày tùy quy mô tính năng.',
        en: 'Your live interactive Demo is ready in 24–48 hours; full production delivery typically takes 5–14 days.',
      },
      enabled: true,
    };
    setDraft((prev) => ({ ...prev, faqItems: [...prev.faqItems, nextFaq] }));
  };

  const handleUpdateFaq = (id: string, patch: Partial<SeoFaqItem>) => {
    setDraft((prev) => ({
      ...prev,
      faqItems: prev.faqItems.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
  };

  const handleDeleteFaq = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      faqItems: prev.faqItems.filter((f) => f.id !== id),
    }));
  };

  const gradeColor =
    audit.score >= 90
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : audit.score >= 75
        ? 'text-amber-700 bg-amber-50 border-amber-200'
        : 'text-rose-700 bg-rose-50 border-rose-200';

  return (
    <div className="space-y-6">
      {/* Header & Primary Action Bar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <SearchCheck className="h-5 w-5 text-[#C8102E]" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B192C]">
                {isEn
                  ? 'Full-Stack SEO & Cloudflare Edge Console'
                  : 'Quản trị SEO Toàn diện (Frontend & Cloudflare Edge)'}
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              {isEn
                ? 'Control bilingual meta tags, OpenGraph cards, Schema.org JSON-LD, dynamic /sitemap.xml, /robots.txt, and Cloudflare Edge HTMLRewriter.'
                : 'Điều khiển tập trung thẻ Meta song ngữ VI–EN, OpenGraph Zalo/Facebook, Schema.org JSON-LD, /sitemap.xml, /robots.txt động và Cloudflare Edge HTMLRewriter.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold tabular-nums ${gradeColor}`}
            >
              <span>SEO Score: {audit.score}/100</span>
              <span className="font-mono">({audit.grade})</span>
            </div>

            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C] transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isEn ? 'Reset Defaults' : 'Khôi phục chuẩn'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSaveAndSync()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162944] disabled:opacity-60 transition-colors"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>
                {saving
                  ? isEn
                    ? 'Syncing...'
                    : 'Đang đồng bộ...'
                  : isEn
                    ? 'Save & Sync Edge'
                    : 'Lưu & Đồng bộ Edge'}
              </span>
            </button>
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {(
            [
              { id: 'meta', icon: Globe, vi: 'Meta, SERP & Social Card', en: 'Meta, SERP & Social' },
              { id: 'routes', icon: ShieldCheck, vi: 'Tuyến trang & Khóa Private', en: 'Routes & Private Guard' },
              { id: 'schema', icon: Code2, vi: 'Schema.org JSON-LD & FAQ', en: 'JSON-LD & FAQ' },
              { id: 'technical', icon: FileCode2, vi: 'Edge Rewriter, Robots & Sitemap', en: 'Edge, Robots & Sitemap' },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#0B192C] bg-[#0B192C] text-white'
                    : 'border-slate-200 bg-[#FAFBFD] text-slate-700 hover:border-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{isEn ? tab.en : tab.vi}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-TAB 1: META, SERP PREVIEW & AUDIT */}
      {subTab === 'meta' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left: Bilingual Meta & Social Editor */}
          <div className="space-y-5 xl:col-span-7">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn ? 'Global Title, Description & Canonical' : 'Tiêu đề, Mô tả Google & Tên miền chuẩn (Canonical)'}
                </h3>
                <span className="text-[11px] font-mono text-slate-400">
                  {edgeInfo?.kvBacked ? 'KV Global Synced' : edgeInfo?.runtime || 'Firestore + Edge'}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isEn ? 'Site Name' : 'Tên thương hiệu (og:site_name)'}
                  </label>
                  <input
                    type="text"
                    value={draft.siteName}
                    onChange={(e) => setDraft((p) => ({ ...p, siteName: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isEn ? 'Canonical HTTPS Origin' : 'Tên miền Canonical chuẩn HTTPS'}
                  </label>
                  <input
                    type="url"
                    value={draft.canonicalOrigin}
                    onChange={(e) => setDraft((p) => ({ ...p, canonicalOrigin: e.target.value }))}
                    placeholder="https://ytuongkh.duyvo.win"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                  />
                </div>
              </div>

              {/* Vietnamese Meta */}
              <div className="rounded-xl border border-slate-200/70 bg-[#FAFBFD] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0B192C]">
                    Tiếng Việt (Mặc định · vi_VN)
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${getLengthTone(
                      draft.defaultTitle.vi.length,
                      28,
                      65
                    )}`}
                  >
                    Title: {draft.defaultTitle.vi.length}/60
                  </span>
                </div>
                <input
                  type="text"
                  value={draft.defaultTitle.vi}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      defaultTitle: { ...p.defaultTitle, vi: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-600">
                    Meta Description (VI)
                  </label>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${getLengthTone(
                      draft.defaultDescription.vi.length,
                      110,
                      165
                    )}`}
                  >
                    Desc: {draft.defaultDescription.vi.length}/160
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={draft.defaultDescription.vi}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      defaultDescription: { ...p.defaultDescription, vi: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
                <input
                  type="text"
                  value={draft.defaultKeywords.vi}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      defaultKeywords: { ...p.defaultKeywords, vi: e.target.value },
                    }))
                  }
                  placeholder="Từ khóa chính cách nhau bởi dấu phẩy..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[#0B192C] focus:outline-none"
                />
              </div>

              {/* English Meta */}
              <div className="rounded-xl border border-slate-200/70 bg-[#FAFBFD] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0B192C]">
                    English (?lang=en · en_US)
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${getLengthTone(
                      draft.defaultTitle.en.length,
                      28,
                      65
                    )}`}
                  >
                    Title: {draft.defaultTitle.en.length}/60
                  </span>
                </div>
                <input
                  type="text"
                  value={draft.defaultTitle.en}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      defaultTitle: { ...p.defaultTitle, en: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-600">
                    Meta Description (EN)
                  </label>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${getLengthTone(
                      draft.defaultDescription.en.length,
                      110,
                      165
                    )}`}
                  >
                    Desc: {draft.defaultDescription.en.length}/160
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={draft.defaultDescription.en}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      defaultDescription: { ...p.defaultDescription, en: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
                <input
                  type="text"
                  value={draft.defaultKeywords.en}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      defaultKeywords: { ...p.defaultKeywords, en: e.target.value },
                    }))
                  }
                  placeholder="Comma-separated English keywords..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[#0B192C] focus:outline-none"
                />
              </div>

              {/* OpenGraph & Verification Codes */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isEn ? 'OpenGraph Cover Image URL' : 'Ảnh chia sẻ OpenGraph (Zalo / FB / X)'}
                  </label>
                  <input
                    type="text"
                    value={draft.ogImageUrl}
                    onChange={(e) => setDraft((p) => ({ ...p, ogImageUrl: e.target.value }))}
                    placeholder="/og-cover.jpg"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isEn ? 'Twitter / X Card & Handle' : 'Kiểu thẻ Twitter / X'}
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={draft.twitterCard}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          twitterCard:
                            e.target.value === 'summary' ? 'summary' : 'summary_large_image',
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-[#0B192C]"
                    >
                      <option value="summary_large_image">Large Image</option>
                      <option value="summary">Summary</option>
                    </select>
                    <input
                      type="text"
                      value={draft.twitterHandle}
                      onChange={(e) => setDraft((p) => ({ ...p, twitterHandle: e.target.value }))}
                      placeholder="@duyvostudio"
                      className="flex-1 rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-[#0B192C]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Google Search Console Verification
                  </label>
                  <input
                    type="text"
                    value={draft.googleSiteVerification}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, googleSiteVerification: e.target.value }))
                    }
                    placeholder="google-site-verification content token"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-[#0B192C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bing Webmaster Verification (msvalidate.01)
                  </label>
                  <input
                    type="text"
                    value={draft.bingSiteVerification}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, bingSiteVerification: e.target.value }))
                    }
                    placeholder="Bing verification token"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-[#0B192C]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Google SERP Preview + Social Card + Deterministic SEO Audit */}
          <div className="space-y-5 xl:col-span-5">
            {/* Live SERP & Social Card Preview */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0B192C]">
                  {isEn ? 'Live Google SERP & Social Card' : 'Xem trước Google SERP & Thẻ chia sẻ'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewLang('vi')}
                    className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                      previewLang === 'vi'
                        ? 'border-[#0B192C] bg-[#0B192C] text-white'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    VI
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewLang('en')}
                    className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                      previewLang === 'en'
                        ? 'border-[#0B192C] bg-[#0B192C] text-white'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSerpDevice((d) => (d === 'desktop' ? 'mobile' : 'desktop'))
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#0B192C]"
                  >
                    {serpDevice === 'desktop' ? (
                      <Monitor className="h-3 w-3" />
                    ) : (
                      <Smartphone className="h-3 w-3" />
                    )}
                    <span>{serpDevice === 'desktop' ? 'Desktop' : 'Mobile'}</span>
                  </button>
                </div>
              </div>

              {/* Google SERP Card */}
              <div
                className={`rounded-xl border border-slate-200 bg-white p-4 ${
                  serpDevice === 'mobile' ? 'max-w-[340px] mx-auto' : ''
                }`}
              >
                <p className="text-[11px] text-slate-500 truncate">
                  {resolvedHomePreview.canonicalUrl}
                </p>
                <p className="mt-1 text-[17px] leading-snug font-medium text-[#1a0dab] line-clamp-2">
                  {resolvedHomePreview.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#4d5156] line-clamp-3">
                  {resolvedHomePreview.description}
                </p>
              </div>

              {/* OpenGraph / Zalo / Facebook Card */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <Share2 className="h-3.5 w-3.5 text-[#C8102E]" />
                  <span>Zalo / Facebook / LinkedIn Preview</span>
                </div>
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#FAFBFD]">
                  <div className="aspect-[16/9] w-full bg-slate-100 overflow-hidden">
                    <img
                      src={draft.ogImageUrl || '/og-cover.jpg'}
                      alt={resolvedHomePreview.ogImageAlt}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-3.5 bg-white border-t border-slate-200/80">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                      {draft.siteName}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#0B192C] line-clamp-2">
                      {resolvedHomePreview.ogTitle}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-600 line-clamp-2">
                      {resolvedHomePreview.ogDescription}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Deterministic 9-Point SEO Health Audit */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn ? 'Real-Time Technical SEO Audit' : 'Kiểm định Chuẩn SEO Thời gian thực'}
                </h3>
                <span className={`rounded border px-2 py-0.5 font-mono text-xs font-bold ${gradeColor}`}>
                  {audit.score}/100 · {audit.grade}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {audit.checks.map((item) => (
                  <div key={item.id} className="flex items-start gap-2.5 py-2.5">
                    {item.status === 'pass' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : item.status === 'warn' ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0B192C]">
                        {isEn ? item.labelEn : item.labelVi}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isEn ? item.detailEn : item.detailVi}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PER-ROUTE SEO RULES & PRIVATE SAFEGUARDS */}
      {subTab === 'routes' && (
        <div className="space-y-5">
          {/* Permanent Private Route Guard */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div className="text-xs text-emerald-900 space-y-1">
              <p className="font-bold">
                {isEn
                  ? 'Automatic Noindex Guard Active for Private & Admin Portals'
                  : 'Lá chắn Khóa Lập chỉ mục Tự động cho Cổng Quản trị & Trang Riêng tư'}
              </p>
              <p>
                {isEn
                  ? 'Routes /admin, ?admin=true, /client/*, /deal/*, and /preview/* are permanently protected at both Cloudflare Edge (X-Robots-Tag + HTMLRewriter) and Frontend (noindex, nofollow, noarchive) so client workspaces never leak into Google.'
                  : 'Các tuyến /admin, ?admin=true, /client/*, /deal/* và /preview/* luôn được cưỡng chế noindex, nofollow, noarchive ở cả Cloudflare Edge (X-Robots-Tag + HTMLRewriter), robots.txt lẫn Frontend để dữ liệu riêng tư không bao giờ lọt lên Google.'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  {isEn ? 'Public Route SEO Overrides' : 'Quy tắc SEO Riêng cho Từng Tuyến trang Công khai'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isEn
                    ? 'Customize Title, Meta Description, Sitemap Priority & Frequency per route.'
                    : 'Tuỳ biến riêng Title, Mô tả, Độ ưu tiên Sitemap (0.1–1.0) và Tần suất quét cho từng đường dẫn.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddRouteRule}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? 'Add Route Rule' : 'Thêm tuyến trang'}</span>
              </button>
            </div>

            <div className="space-y-4">
              {draft.routeRules.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={rule.pathPattern}
                        onChange={(e) =>
                          handleUpdateRouteRule(rule.id, { pathPattern: e.target.value })
                        }
                        className="w-40 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#0B192C]"
                      />
                      <input
                        type="text"
                        value={isEn ? rule.labelEn : rule.labelVi}
                        onChange={(e) =>
                          handleUpdateRouteRule(
                            rule.id,
                            isEn ? { labelEn: e.target.value } : { labelVi: e.target.value }
                          )
                        }
                        className="w-64 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={rule.indexable}
                          onChange={(e) =>
                            handleUpdateRouteRule(rule.id, { indexable: e.target.checked })
                          }
                        />
                        <span>Index</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={rule.includeInSitemap}
                          onChange={(e) =>
                            handleUpdateRouteRule(rule.id, { includeInSitemap: e.target.checked })
                          }
                        />
                        <span>Sitemap</span>
                      </label>
                      <select
                        value={rule.changefreq}
                        onChange={(e) =>
                          handleUpdateRouteRule(rule.id, {
                            changefreq: e.target.value as SeoChangeFreq,
                          })
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="daily">daily</option>
                        <option value="weekly">weekly</option>
                        <option value="monthly">monthly</option>
                      </select>
                      <input
                        type="number"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={rule.priority}
                        onChange={(e) =>
                          handleUpdateRouteRule(rule.id, {
                            priority: Number(e.target.value) || 0.7,
                          })
                        }
                        className="w-16 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs"
                      />
                      {rule.pathPattern !== '/' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRouteRule(rule.id)}
                          className="text-slate-400 hover:text-rose-600"
                          aria-label="Delete route rule"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={rule.title.vi}
                        onChange={(e) =>
                          handleUpdateRouteRule(rule.id, {
                            title: { ...rule.title, vi: e.target.value },
                          })
                        }
                        placeholder="Title (VI)"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-[#0B192C]"
                      />
                      <textarea
                        rows={2}
                        value={rule.description.vi}
                        onChange={(e) =>
                          handleUpdateRouteRule(rule.id, {
                            description: { ...rule.description, vi: e.target.value },
                          })
                        }
                        placeholder="Meta Description (VI)"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
                      />
                    </div>
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={rule.title.en}
                        onChange={(e) =>
                          handleUpdateRouteRule(rule.id, {
                            title: { ...rule.title, en: e.target.value },
                          })
                        }
                        placeholder="Title (EN)"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-[#0B192C]"
                      />
                      <textarea
                        rows={2}
                        value={rule.description.en}
                        onChange={(e) =>
                          handleUpdateRouteRule(rule.id, {
                            description: { ...rule.description, en: e.target.value },
                          })
                        }
                        placeholder="Meta Description (EN)"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: SCHEMA.ORG JSON-LD & FAQ */}
      {subTab === 'schema' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-5 xl:col-span-7">
            {/* Organization & Service Details */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-4">
              <h3 className="font-display text-sm font-bold text-[#0B192C]">
                {isEn
                  ? 'Organization & ProfessionalService Schema'
                  : 'Thông tin Tổ chức & Dịch vụ (Schema.org)'}
              </h3>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Organization / Studio Name
                  </label>
                  <input
                    type="text"
                    value={draft.organizationName}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, organizationName: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Logo URL
                  </label>
                  <input
                    type="text"
                    value={draft.organizationLogoUrl}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, organizationLogoUrl: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hotline / Zalo
                  </label>
                  <input
                    type="text"
                    value={draft.organizationPhone}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, organizationPhone: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={draft.organizationEmail}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, organizationEmail: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Area Served (ISO)
                  </label>
                  <input
                    type="text"
                    value={draft.serviceArea}
                    onChange={(e) => setDraft((p) => ({ ...p, serviceArea: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Price Range
                  </label>
                  <input
                    type="text"
                    value={draft.priceRange}
                    onChange={(e) => setDraft((p) => ({ ...p, priceRange: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Social SameAs URLs */}
              <div className="pt-2 space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  {isEn ? 'Verified Social Profiles (sameAs)' : 'Liên kết Mạng xã hội chính thức (sameAs)'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newSameAsUrl}
                    onChange={(e) => setNewSameAsUrl(e.target.value)}
                    placeholder="https://facebook.com/..."
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = newSameAsUrl.trim();
                      if (!val.startsWith('https://')) {
                        onNotify(isEn ? 'Enter a valid https:// URL.' : 'Vui lòng nhập URL bắt đầu bằng https://');
                        return;
                      }
                      setDraft((p) => ({
                        ...p,
                        sameAsUrls: Array.from(new Set([...p.sameAsUrls, val])),
                      }));
                      setNewSameAsUrl('');
                    }}
                    className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    {isEn ? 'Add' : 'Thêm'}
                  </button>
                </div>
                {draft.sameAsUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {draft.sameAsUrls.map((u) => (
                      <span
                        key={u}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-1 font-mono text-[11px] text-slate-700"
                      >
                        <span className="max-w-[220px] truncate">{u}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              sameAsUrls: p.sameAsUrls.filter((x) => x !== u),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-600"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* FAQPage Rich Results Editor */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <HelpCircle className="h-4 w-4 text-[#C8102E]" />
                  <h3 className="font-display text-sm font-bold text-[#0B192C]">
                    {isEn ? 'FAQPage Rich Snippets (VI / EN)' : 'Câu hỏi Thường gặp FAQPage Rich Results'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleAddFaq}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Add FAQ' : 'Thêm FAQ'}</span>
                </button>
              </div>

              <div className="space-y-3">
                {draft.faqItems.map((faq) => (
                  <div
                    key={faq.id}
                    className="rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={faq.enabled}
                          onChange={(e) =>
                            handleUpdateFaq(faq.id, { enabled: e.target.checked })
                          }
                        />
                        <span>{isEn ? 'Active in Schema' : 'Kích hoạt trong JSON-LD'}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => handleDeleteFaq(faq.id)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          value={faq.question.vi}
                          onChange={(e) =>
                            handleUpdateFaq(faq.id, {
                              question: { ...faq.question, vi: e.target.value },
                            })
                          }
                          placeholder="Câu hỏi (VI)"
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium"
                        />
                        <textarea
                          rows={2}
                          value={faq.answer.vi}
                          onChange={(e) =>
                            handleUpdateFaq(faq.id, {
                              answer: { ...faq.answer, vi: e.target.value },
                            })
                          }
                          placeholder="Câu trả lời (VI)"
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          value={faq.question.en}
                          onChange={(e) =>
                            handleUpdateFaq(faq.id, {
                              question: { ...faq.question, en: e.target.value },
                            })
                          }
                          placeholder="Question (EN)"
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium"
                        />
                        <textarea
                          rows={2}
                          value={faq.answer.en}
                          onChange={(e) =>
                            handleUpdateFaq(faq.id, {
                              answer: { ...faq.answer, en: e.target.value },
                            })
                          }
                          placeholder="Answer (EN)"
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live JSON-LD Preview */}
          <div className="xl:col-span-5">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3 sticky top-20">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#0B192C]">
                  JSON-LD @graph Preview ({previewLang.toUpperCase()})
                </h3>
                <button
                  type="button"
                  onClick={() => void handleCopyText(formattedJsonLd, 'JSON-LD')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </button>
              </div>
              <pre className="max-h-[540px] overflow-auto rounded-xl bg-[#0B192C] p-4 font-mono text-[11px] leading-relaxed text-slate-100">
                {formattedJsonLd}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: EDGE HTMLREWRITER, ROBOTS.TXT & SITEMAP.XML */}
      {subTab === 'technical' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="space-y-5 xl:col-span-6">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3.5">
              <h3 className="font-display text-sm font-bold text-[#0B192C]">
                {isEn ? 'Edge & Technical SEO Switches' : 'Công tắc Kỹ thuật SEO & Hạ tầng Cloudflare Edge'}
              </h3>

              {(
                [
                  {
                    key: 'allowIndexing',
                    vi: 'Cho phép Google & công cụ tìm kiếm lập chỉ mục (index, follow)',
                    en: 'Allow search engine indexing globally (index, follow)',
                  },
                  {
                    key: 'enableEdgeHtmlRewriter',
                    vi: 'Bật Cloudflare Edge HTMLRewriter (bơm Meta/OG/JSON-LD ngay byte đầu tiên)',
                    en: 'Enable Cloudflare Edge HTMLRewriter (first-byte SSR SEO tags)',
                  },
                  {
                    key: 'enableDynamicSitemap',
                    vi: 'Phát /sitemap.xml động từ Edge Worker',
                    en: 'Serve dynamic /sitemap.xml from Edge Worker',
                  },
                  {
                    key: 'includeDemoTemplatesInSitemap',
                    vi: 'Tự động đưa 12 trang Demo tương tác vào Sitemap XML',
                    en: 'Auto-include 12 interactive Demo pages in XML Sitemap',
                  },
                  {
                    key: 'includeCoreCmsInSitemap',
                    vi: 'Tự động đưa bài viết Core CMS (D1 published) vào Sitemap XML',
                    en: 'Auto-include published D1 Core CMS posts in XML Sitemap',
                  },
                  {
                    key: 'enableHreflang',
                    vi: 'Gắn thẻ đa ngôn ngữ hreflang (vi, en, x-default)',
                    en: 'Emit multilingual hreflang links (vi, en, x-default)',
                  },
                  {
                    key: 'enableJsonLd',
                    vi: 'Phát dữ liệu có cấu trúc Schema.org JSON-LD',
                    en: 'Emit Schema.org JSON-LD structured data',
                  },
                  {
                    key: 'blockAiScrapersInRobots',
                    vi: 'Chặn bot cào dữ liệu AI (GPTBot, ClaudeBot, CCBot...) trong robots.txt',
                    en: 'Block AI scraper bots (GPTBot, ClaudeBot, CCBot) in robots.txt',
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-start gap-3 rounded-xl border border-slate-200/70 bg-[#FAFBFD] px-3.5 py-2.5 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(draft[item.key])}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, [item.key]: e.target.checked }))
                    }
                    className="mt-0.5 h-4 w-4 accent-[#0B192C]"
                  />
                  <span className="text-xs font-medium text-[#0B192C]">
                    {isEn ? item.en : item.vi}
                  </span>
                </label>
              ))}

              {/* Custom Robots Disallow */}
              <div className="pt-2 space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  {isEn ? 'Extra Disallow Paths in robots.txt' : 'Đường dẫn chặn thêm trong robots.txt'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newDisallowPath}
                    onChange={(e) => setNewDisallowPath(e.target.value)}
                    placeholder="/internal-draft/"
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newDisallowPath.trim();
                      if (!clean.startsWith('/')) {
                        onNotify(isEn ? 'Path must start with /' : 'Đường dẫn phải bắt đầu bằng /');
                        return;
                      }
                      setDraft((p) => ({
                        ...p,
                        customRobotsDisallow: Array.from(
                          new Set([...p.customRobotsDisallow, clean])
                        ),
                      }));
                      setNewDisallowPath('');
                    }}
                    className="rounded-lg border border-slate-200 bg-[#FAFBFD] px-3 py-1.5 text-xs font-semibold text-[#0B192C]"
                  >
                    {isEn ? 'Add' : 'Thêm'}
                  </button>
                </div>
                {draft.customRobotsDisallow.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {draft.customRobotsDisallow.map((pathItem) => (
                      <span
                        key={pathItem}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#FAFBFD] px-2.5 py-1 font-mono text-xs"
                      >
                        <span>{pathItem}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              customRobotsDisallow: p.customRobotsDisallow.filter(
                                (x) => x !== pathItem
                              ),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-600"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Live Sitemap & Robots Preview + Live Endpoint Fetch */}
          <div className="space-y-4 xl:col-span-6">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTechPreview('sitemap')}
                    className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold ${
                      techPreview === 'sitemap'
                        ? 'border-[#0B192C] bg-[#0B192C] text-white'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    /sitemap.xml
                  </button>
                  <button
                    type="button"
                    onClick={() => setTechPreview('robots')}
                    className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold ${
                      techPreview === 'robots'
                        ? 'border-[#0B192C] bg-[#0B192C] text-white'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    /robots.txt
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(
                        techPreview === 'sitemap' ? generatedSitemapXml : generatedRobotsTxt,
                        techPreview === 'sitemap' ? 'sitemap.xml' : 'robots.txt'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTestLiveEndpoint(techPreview)}
                    disabled={testingEndpoint !== null}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C8102E]/30 bg-[#C8102E]/5 px-2.5 py-1.5 text-xs font-semibold text-[#C8102E] hover:bg-[#C8102E]/10"
                  >
                    {testingEndpoint ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    <span>{isEn ? 'Test Live URL' : 'Kiểm tra URL thật'}</span>
                  </button>
                </div>
              </div>

              <pre className="max-h-[420px] overflow-auto rounded-xl bg-[#0B192C] p-4 font-mono text-[11px] leading-relaxed text-slate-100">
                {liveEndpointOutput ||
                  (techPreview === 'sitemap' ? generatedSitemapXml : generatedRobotsTxt)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
