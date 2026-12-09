import { ChangeEvent, FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Cloud,
  Database,
  Eye,
  FileJson,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useCorePlatform } from '../../context/CorePlatformContext';
import {
  batchImportCmsPosts,
  fetchResolvedCmsPostBySlug,
  runCmsIntegrityAuditApi,
  seedCms60MatrixApi,
} from '../../services/cmsDynamicService';
import { CMS_TOPIC_CLUSTERS, type CmsTopicClusterId } from '../../data/cms60ArticlesMatrix';
import { PHASE1_BATCH_PACK } from '../../data/phase1ArticlesPack';
import { PHASE2_BATCH_PACK } from '../../data/phase2ArticlesPack';
import { PHASE3_BATCH_PACK } from '../../data/phase3ArticlesPack';
import { sanitizeSku, sanitizeSlug } from '../../services/corePlatformService';
import type {
  CmsIntegrityAuditReport,
  CmsResolvedPostResponse,
  CoreCmsFaqItem,
  CoreCmsPost,
  CoreCmsStatus,
  CoreOrderStatus,
  CoreProduct,
} from '../../types/corePlatform';
import { AdminCmsMediaLibraryPanel } from './AdminCmsMediaLibraryPanel';
import { AdminGlobalVariablesPanel } from './AdminGlobalVariablesPanel';

interface AdminCoreHubTabProps {
  onOpenCoreWorkspace?: (tab?: 'commerce' | 'cms' | 'orders' | 'modules') => void;
  onNotify: (msg: string) => void;
}

const ORDER_STATUS_META: Record<CoreOrderStatus, { vi: string; en: string; tone: string }> = {
  pending: { vi: 'Chờ xác nhận', en: 'Pending', tone: 'text-amber-700 bg-amber-50 border-amber-200' },
  confirmed: { vi: 'Đã xác nhận', en: 'Confirmed', tone: 'text-blue-700 bg-blue-50 border-blue-200' },
  shipping: { vi: 'Đang triển khai / Giao', en: 'In Fulfillment', tone: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
  completed: { vi: 'Hoàn tất', en: 'Completed', tone: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  cancelled: { vi: 'Đã hủy', en: 'Cancelled', tone: 'text-slate-600 bg-slate-100 border-slate-200' },
};

export function AdminCoreHubTab({ onOpenCoreWorkspace, onNotify }: AdminCoreHubTabProps) {
  const { lang } = useAppContext();
  const isEn = lang === 'en';
  const {
    cmsPosts,
    products,
    orders,
    plugins,
    edgeCacheTelemetry,
    saveCmsPost,
    deleteCmsPost,
    saveProduct,
    deleteProduct,
    updateOrderStatus,
    togglePluginEnabled,
    syncEdgeCacheNow,
    loadSampleCorePack,
    refreshFromCloudflareD1,
  } = useCorePlatform();

  const [subTab, setSubTab] = useState<
    'cms' | 'variables' | 'media' | 'products' | 'orders' | 'plugins'
  >('orders');
  const [syncingCache, setSyncingCache] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  // CMS 60-post series filters & tools
  const [cmsPhaseFilter, setCmsPhaseFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [cmsClusterFilter, setCmsClusterFilter] = useState<'all' | CmsTopicClusterId>('all');
  const [cmsStatusFilter, setCmsStatusFilter] = useState<'all' | CoreCmsStatus>('all');
  const [cmsSearch, setCmsSearch] = useState('');
  const [seeding60, setSeeding60] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchJsonText, setBatchJsonText] = useState('');
  const [batchImporting, setBatchImporting] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditReport, setAuditReport] = useState<CmsIntegrityAuditReport | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [resolvedPreview, setResolvedPreview] = useState<CmsResolvedPostResponse | null>(null);

  // CMS composer / editor state
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postSlug, setPostSlug] = useState('');
  const [postCategory, setPostCategory] = useState('Kiến trúc & Hiệu năng');
  const [postAuthor, setPostAuthor] = useState('Duy Võ Studio');
  const [batchFileSummary, setBatchFileSummary] = useState<{
    fileName: string;
    postsCount: number;
    mediaCount: number;
    phase?: number;
  } | null>(null);
  const [postTagsText, setPostTagsText] = useState('Core CMS, Cloudflare Edge');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postStatus, setPostStatus] = useState<CoreCmsStatus>('published');
  const [postPhase, setPostPhase] = useState<1 | 2 | 3>(1);
  const [postSeriesOrder, setPostSeriesOrder] = useState('1');
  const [postTopicCluster, setPostTopicCluster] = useState('');
  const [postPrevSlug, setPostPrevSlug] = useState('');
  const [postNextSlug, setPostNextSlug] = useState('');
  const [postRelatedSlugsText, setPostRelatedSlugsText] = useState('');
  const [postCtaPreset, setPostCtaPreset] = useState('');
  const [postCoverMediaKey, setPostCoverMediaKey] = useState('');
  const [postScheduledAt, setPostScheduledAt] = useState('');
  const [postFaqItems, setPostFaqItems] = useState<CoreCmsFaqItem[]>([]);

  // Product composer / editor state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodCategory, setProdCategory] = useState('Nền tảng Web Core');
  const [prodPrice, setProdPrice] = useState('9500000');
  const [prodComparePrice, setProdComparePrice] = useState('');
  const [prodStock, setProdStock] = useState('20');
  const [prodVariantsText, setProdVariantsText] = useState('Tiêu chuẩn, Nâng cao (+ Hỗ trợ triển khai)');
  const [prodFeatured, setProdFeatured] = useState(true);
  const [prodDesc, setProdDesc] = useState('');

  // Order filter
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | CoreOrderStatus>('all');

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return orders;
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  const totalRevenueVnd = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((acc, o) => acc + o.totalVnd, 0),
    [orders]
  );

  const handleSyncEdgeCache = async () => {
    setSyncingCache(true);
    const res = await syncEdgeCacheNow();
    setSyncingCache(false);
    if (res.ok) {
      onNotify(
        isEn
          ? `Cloudflare Edge Cache refreshed (${res.kvPersisted ? 'KV + Memory' : 'Edge Memory'}).`
          : `Đã đồng bộ Cloudflare Edge Cache (${res.kvPersisted ? 'KV + Bộ nhớ đệm' : 'Bộ nhớ đệm Edge'}).`
      );
    } else {
      onNotify(res.error || (isEn ? 'Cache sync failed.' : 'Đồng bộ cache thất bại.'));
    }
  };

  const filteredCmsPosts = useMemo(() => {
    const q = cmsSearch.trim().toLowerCase();
    return [...cmsPosts]
      .filter((p) => {
        if (cmsPhaseFilter !== 'all' && String(p.phase || 1) !== cmsPhaseFilter) return false;
        if (cmsClusterFilter !== 'all' && (p.topicCluster || '') !== cmsClusterFilter) return false;
        if (cmsStatusFilter !== 'all' && p.status !== cmsStatusFilter) return false;
        if (q) {
          const hay = `${p.title} ${p.slug} ${p.category} ${p.topicCluster || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pa = a.phase || 1;
        const pb = b.phase || 1;
        if (pa !== pb) return pa - pb;
        return (a.seriesOrder || 999) - (b.seriesOrder || 999);
      });
  }, [cmsPosts, cmsPhaseFilter, cmsClusterFilter, cmsStatusFilter, cmsSearch]);

  const seriesStats = useMemo(() => {
    const series = cmsPosts.filter((p) => (p.seriesOrder || 0) > 0);
    return {
      totalSeries: series.length,
      published: series.filter((p) => p.status === 'published').length,
      scheduled: series.filter((p) => p.status === 'scheduled').length,
      draft: series.filter((p) => p.status === 'draft').length,
    };
  }, [cmsPosts]);

  const handleSeed60Matrix = async (
    mode: 'drip_25_days' | 'publish_all_now',
    overwriteExisting: boolean,
  ) => {
    setSeeding60(true);
    try {
      const res = await seedCms60MatrixApi({ mode, overwriteExisting });
      await refreshFromCloudflareD1();
      onNotify(
        `Ma trận 60 bài viết đã đồng bộ lên Cloudflare D1: Thêm mới ${res.imported}, Cập nhật ${res.updated}, Giữ nguyên ${res.skipped} (${res.publishedCount} Xuất bản ngay · ${res.scheduledCount} Hẹn lịch Cron 25 ngày).`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể nạp Ma trận 60 bài viết.');
    } finally {
      setSeeding60(false);
    }
  };

  const resetPostForm = () => {
    setEditingPostId(null);
    setPostTitle('');
    setPostSlug('');
    setPostCategory('Kiến trúc & Hiệu năng');
    setPostAuthor('Duy Võ Studio');
    setPostTagsText('Core CMS, Cloudflare Edge');
    setPostExcerpt('');
    setPostContent('');
    setPostStatus('published');
    setPostPhase(1);
    setPostSeriesOrder(String(cmsPosts.length + 1));
    setPostTopicCluster('');
    setPostPrevSlug('');
    setPostNextSlug('');
    setPostRelatedSlugsText('');
    setPostCtaPreset('');
    setPostCoverMediaKey('');
    setPostScheduledAt('');
    setPostFaqItems([]);
    setResolvedPreview(null);
  };

  const startEditPost = (post: CoreCmsPost) => {
    setEditingPostId(post.id);
    setPostTitle(post.title);
    setPostSlug(post.slug);
    setPostCategory(post.category);
    setPostAuthor(post.authorName || 'Duy Võ Studio');
    setPostTagsText((post.seoTags || []).join(', '));
    setPostExcerpt(post.excerpt);
    setPostContent(post.content);
    setPostStatus(post.status);
    setPostPhase(post.phase === 2 || post.phase === 3 ? post.phase : 1);
    setPostSeriesOrder(String(post.seriesOrder || 0));
    setPostTopicCluster(post.topicCluster || '');
    setPostPrevSlug(post.prevSlug || '');
    setPostNextSlug(post.nextSlug || '');
    setPostRelatedSlugsText((post.relatedSlugs || []).join(', '));
    setPostCtaPreset(post.ctaPreset || '');
    setPostCoverMediaKey(post.coverMediaKey || '');
    setPostScheduledAt(post.scheduledAt ? post.scheduledAt.slice(0, 16) : '');
    setPostFaqItems(Array.isArray(post.faqItems) ? post.faqItems : []);
    setResolvedPreview(null);
  };

  const appendToPostContent = (snippet: string) => {
    setPostContent((prev) => (prev ? `${prev}\n\n${snippet}` : snippet));
  };

  const handleLoadLivePreview = async (slugToPreview?: string) => {
    const targetSlug = (slugToPreview || postSlug).trim();
    if (!targetSlug) {
      onNotify('Vui lòng lưu bài viết hoặc chọn một bài đã có slug để xem trước dữ liệu động.');
      return;
    }
    setPreviewLoading(true);
    try {
      const resolved = await fetchResolvedCmsPostBySlug(targetSlug, { lang, preview: true });
      setResolvedPreview(resolved);
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Không thể xem trước bài viết. Hãy lưu bài viết lên D1 trước.',
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleRunIntegrityAudit = async () => {
    setAuditLoading(true);
    try {
      const report = await runCmsIntegrityAuditApi();
      setAuditReport(report);
      const errCount = report.issues.filter((i) => i.severity === 'error').length;
      const warnCount = report.issues.filter((i) => i.severity === 'warning').length;
      onNotify(
        `Đã kiểm định ${report.totalPosts} bài viết: ${errCount} lỗi, ${warnCount} cảnh báo.`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Kiểm định thất bại.');
    } finally {
      setAuditLoading(false);
    }
  };

  const handleBatchJsonFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setBatchJsonText(text);
      const parsed = JSON.parse(text) as {
        phase?: number;
        posts?: unknown[];
        media_manifest?: unknown[];
      };
      const postsCount = Array.isArray(parsed)
        ? parsed.length
        : Array.isArray(parsed?.posts)
          ? parsed.posts.length
          : 0;
      const mediaCount = Array.isArray(parsed?.media_manifest) ? parsed.media_manifest.length : 0;
      setBatchFileSummary({
        fileName: file.name,
        postsCount,
        mediaCount,
        phase: typeof parsed?.phase === 'number' ? parsed.phase : undefined,
      });
      onNotify(
        `Đã đọc tệp "${file.name}" (${postsCount} bài viết${mediaCount > 0 ? `, ${mediaCount} ảnh R2` : ''}). Bấm "Xác nhận Import lên D1" để nạp ngay.`,
      );
    } catch {
      setBatchFileSummary(null);
      onNotify(`Tệp "${file.name}" không phải định dạng JSON hợp lệ.`);
    } finally {
      e.target.value = '';
    }
  };

  const handleImportVerifiedPhasePack = async (phase: 1 | 2 | 3) => {
    const pack =
      phase === 1 ? PHASE1_BATCH_PACK : phase === 2 ? PHASE2_BATCH_PACK : PHASE3_BATCH_PACK;
    const rangeLabel = phase === 1 ? 'Bài 01–20' : phase === 2 ? 'Bài 21–40' : 'Bài 41–60';
    const mediaCount = pack.media_manifest?.length || 0;
    setBatchImporting(true);
    try {
      const report = await batchImportCmsPosts(
        pack.posts as unknown as Array<Record<string, unknown>>,
        pack.media_manifest as unknown as Array<Record<string, unknown>>,
      );
      await refreshFromCloudflareD1();
      setShowBatchModal(false);
      setBatchJsonText('');
      setBatchFileSummary(null);
      onNotify(
        `Đã nạp trọn bộ Giai đoạn ${phase} (${rangeLabel}): Thêm mới ${report.imported}, Cập nhật ${report.updated}, Bỏ qua ${report.skipped} (${mediaCount} ảnh R2 đã đồng bộ metadata).`,
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : `Lỗi nạp gói Giai đoạn ${phase} lên Cloudflare D1.`,
      );
    } finally {
      setBatchImporting(false);
    }
  };

  const handleBatchImportSubmit = async () => {
    setBatchImporting(true);
    try {
      const parsed = JSON.parse(batchJsonText);
      const postsArray = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.posts)
          ? parsed.posts
          : null;
      if (!postsArray || postsArray.length === 0) {
        onNotify('JSON phải là mảng bài viết [...] hoặc { "posts": [...] }.');
        return;
      }
      const mediaManifest = Array.isArray(parsed?.media_manifest)
        ? (parsed.media_manifest as Array<Record<string, unknown>>)
        : undefined;
      const report = await batchImportCmsPosts(postsArray, mediaManifest);
      await refreshFromCloudflareD1();
      setShowBatchModal(false);
      setBatchJsonText('');
      setBatchFileSummary(null);
      onNotify(
        `Import hoàn tất: Thêm mới ${report.imported}, Cập nhật ${report.updated}, Bỏ qua ${report.skipped}${report.mediaManifestCount ? ` · ${report.mediaManifestCount} mục media_manifest` : ''}.`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'JSON không hợp lệ hoặc lỗi Import.');
    } finally {
      setBatchImporting(false);
    }
  };

  const handleSavePostForm = async (e: FormEvent) => {
    e.preventDefault();
    if (postTitle.trim().length < 3) return;
    setSavingItem(true);
    const nowIso = new Date().toISOString();
    const existing = editingPostId ? cmsPosts.find((p) => p.id === editingPostId) : undefined;
    const parsedTags = postTagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedRelated = postRelatedSlugsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanFaq = postFaqItems
      .map((f) => ({ q: f.q.trim(), a: f.a.trim() }))
      .filter((f) => f.q && f.a);
    const readMins = Math.max(2, Math.ceil((postContent.length || 400) / 800));
    const scheduledIso =
      postStatus === 'scheduled' && postScheduledAt.trim()
        ? new Date(postScheduledAt).toISOString()
        : null;
    const payload: CoreCmsPost = {
      id: existing?.id || `post-${Date.now().toString(36)}`,
      slug: sanitizeSlug(postSlug.trim() || postTitle),
      title: postTitle.trim(),
      excerpt: postExcerpt.trim() || postContent.trim().slice(0, 140),
      content: postContent.trim() || postExcerpt.trim(),
      category: postCategory.trim() || 'Chung',
      coverTone: existing?.coverTone || 'from-[#0B192C] to-[#1E3A5F]',
      readMinutes: readMins,
      readingMinutes: readMins,
      status: postStatus,
      seoTags: parsedTags.length > 0 ? parsedTags : [postCategory.trim() || 'Core CMS'],
      authorName: postAuthor.trim() || 'Duy Võ Studio',
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
      phase: postPhase,
      seriesOrder: Math.max(0, Math.round(Number(postSeriesOrder) || 0)),
      topicCluster: postTopicCluster.trim(),
      prevSlug: postPrevSlug.trim(),
      nextSlug: postNextSlug.trim(),
      relatedSlugs: parsedRelated,
      ctaPreset: postCtaPreset.trim(),
      coverMediaKey: postCoverMediaKey.trim(),
      faqItems: cleanFaq,
      scheduledAt: scheduledIso,
      publishedAt:
        postStatus === 'published' ? existing?.publishedAt || nowIso : existing?.publishedAt || null,
      lang: existing?.lang || 'vi',
    };
    try {
      await saveCmsPost(payload);
      resetPostForm();
      onNotify(
        existing
          ? isEn
            ? 'Updated CMS article in Cloudflare D1.'
            : 'Đã cập nhật bài viết CMS lên Cloudflare D1 & đồng bộ KV.'
          : isEn
            ? 'CMS post saved & Edge Cache updated.'
            : 'Đã lưu bài viết CMS mới lên Cloudflare D1 & đồng bộ KV.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save CMS post.');
    } finally {
      setSavingItem(false);
    }
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdName('');
    setProdSku('');
    setProdCategory('Nền tảng Web Core');
    setProdPrice('9500000');
    setProdComparePrice('');
    setProdStock('20');
    setProdVariantsText('Tiêu chuẩn, Nâng cao (+ Hỗ trợ triển khai)');
    setProdFeatured(true);
    setProdDesc('');
  };

  const startEditProduct = (prod: CoreProduct) => {
    setEditingProductId(prod.id);
    setProdName(prod.name);
    setProdSku(prod.sku);
    setProdCategory(prod.category);
    setProdPrice(String(prod.priceVnd));
    setProdComparePrice(prod.compareAtVnd ? String(prod.compareAtVnd) : '');
    setProdStock(String(prod.stock));
    setProdVariantsText((prod.variants || []).join(', '));
    setProdFeatured(Boolean(prod.featured));
    setProdDesc(prod.shortDesc);
  };

  const handleSaveProductForm = async (e: FormEvent) => {
    e.preventDefault();
    if (prodName.trim().length < 2) return;
    setSavingItem(true);
    const nowIso = new Date().toISOString();
    const existing = editingProductId ? products.find((p) => p.id === editingProductId) : undefined;
    const priceNum = Math.max(0, Math.round(Number(prodPrice) || 0));
    const compareNum = prodComparePrice.trim()
      ? Math.max(priceNum, Math.round(Number(prodComparePrice) || 0))
      : Math.round(priceNum * 1.18);
    const parsedVariants = prodVariantsText
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
    const payload: CoreProduct = {
      id: existing?.id || `prod-${Date.now().toString(36)}`,
      sku: sanitizeSku(prodSku || existing?.sku || `CORE-${Date.now().toString(36)}`),
      name: prodName.trim(),
      category: prodCategory.trim() || 'Dịch vụ',
      priceVnd: priceNum,
      compareAtVnd: compareNum,
      stock: Math.max(0, Math.round(Number(prodStock) || 10)),
      variants: parsedVariants.length > 0 ? parsedVariants : ['Tiêu chuẩn'],
      accentTone: existing?.accentTone || '#0B192C',
      shortDesc: prodDesc.trim() || 'Sản phẩm thuộc hệ sinh thái Lõi Core đa tầng.',
      status: existing?.status || 'active',
      featured: prodFeatured,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    try {
      await saveProduct(payload);
      resetProductForm();
      onNotify(
        existing
          ? isEn
            ? 'Updated product in Cloudflare D1.'
            : 'Đã cập nhật sản phẩm lên Cloudflare D1.'
          : isEn
            ? 'Product saved & synced to Storefront.'
            : 'Đã thêm sản phẩm mới và đồng bộ Cloudflare D1.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSavingItem(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Edge Cache Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#C8102E]">
            {isEn ? 'Multi-Purpose Modular Core · Cloudflare D1' : 'Lõi Core Đa Nhu Cầu (Cloudflare D1 + KV)'}
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-[#0B192C]">
            {isEn ? 'CMS, Storefront, Orders & Plugin Registry' : 'Quản trị CMS, Bán hàng, Đơn hàng & Kho Mô-đun'}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {isEn
              ? `Database: ${edgeCacheTelemetry.dbMode} · Edge Cache: ${edgeCacheTelemetry.source} (${edgeCacheTelemetry.latencyMs}ms)`
              : `CSDL Cloudflare: ${edgeCacheTelemetry.dbMode} · Lớp đệm Edge: ${edgeCacheTelemetry.source} (${edgeCacheTelemetry.latencyMs}ms)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncEdgeCache}
            disabled={syncingCache}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C] disabled:opacity-50"
          >
            {syncingCache ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Cloud className="h-3.5 w-3.5 text-[#C8102E]" />
            )}
            <span>{isEn ? 'Refresh Cloudflare KV' : 'Làm mới Cloudflare KV'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void loadSampleCorePack().then(() => {
                onNotify(
                  isEn
                    ? 'Seeded sample Core CMS/Commerce/Order pack into Cloudflare D1.'
                    : 'Đã nạp bộ dữ liệu mẫu CMS, Sản phẩm & Đơn hàng vào Cloudflare D1.'
                );
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0B192C]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{isEn ? 'Seed D1 Sample Pack' : 'Nạp mẫu vào Cloudflare D1'}</span>
          </button>
          {onOpenCoreWorkspace && (
            <button
              type="button"
              onClick={() => onOpenCoreWorkspace('commerce')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162a47]"
            >
              <span>{isEn ? 'Open Live Storefront' : 'Mở Giao diện Lõi Core'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Compact KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{isEn ? 'CMS Articles' : 'Bài viết CMS'}</p>
          <p className="mt-1 text-2xl font-bold text-[#0B192C] tabular-nums">{cmsPosts.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{isEn ? 'Active Products' : 'Sản phẩm / Gói'}</p>
          <p className="mt-1 text-2xl font-bold text-[#0B192C] tabular-nums">{products.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{isEn ? 'Total Orders' : 'Tổng Đơn hàng'}</p>
          <p className="mt-1 text-2xl font-bold text-[#0B192C] tabular-nums">{orders.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{isEn ? 'Gross Order Value' : 'Giá trị Đơn hàng'}</p>
          <p className="mt-1 text-2xl font-bold text-[#C8102E] tabular-nums">
            {totalRevenueVnd.toLocaleString('vi-VN')}đ
          </p>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: 'orders', label: isEn ? 'Orders' : 'Đơn hàng Core', icon: ShoppingCart, count: orders.length },
            { id: 'cms', label: isEn ? '60-Article CMS' : 'Chuỗi 60 Bài viết', icon: FileText, count: cmsPosts.length },
            { id: 'variables', label: isEn ? 'Global Variables' : 'Biến Toàn cục (SSOT)', icon: Sliders, count: null },
            { id: 'media', label: isEn ? 'R2 Media (DemoWeb0đ)' : 'Thư viện Media R2', icon: ImageIcon, count: null },
            { id: 'products', label: isEn ? 'Products' : 'Sản phẩm & Kho', icon: Package, count: products.length },
            { id: 'plugins', label: isEn ? 'Plugin Registry' : 'Mô-đun & Mở rộng', icon: Layers, count: plugins.length },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#0B192C] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
              {item.count !== null && (
                <span className="font-mono text-[11px] opacity-80 tabular-nums">({item.count})</span>
              )}
            </button>
          );
        })}
      </div>

      {/* SUBTAB 1: ORDER MANAGEMENT */}
      {subTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'pending', 'confirmed', 'shipping', 'completed', 'cancelled'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderStatusFilter(st)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    orderStatusFilter === st
                      ? 'border-[#0B192C] bg-[#0B192C] text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                  }`}
                >
                  {st === 'all'
                    ? isEn
                      ? 'All'
                      : 'Tất cả'
                    : isEn
                      ? ORDER_STATUS_META[st].en
                      : ORDER_STATUS_META[st].vi}
                </button>
              )
            )}
          </div>

          <div className="space-y-3">
            {filteredOrders.map((ord) => {
              const meta = ORDER_STATUS_META[ord.status];
              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-sm font-bold text-[#0B192C]">
                          {ord.orderCode}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.tone}`}
                        >
                          {isEn ? meta.en : meta.vi}
                        </span>
                        {ord.memberUid && (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            · Google Member
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        <strong className="text-[#0B192C]">{ord.customerName}</strong> ·{' '}
                        {ord.customerPhone} {ord.customerEmail ? `· ${ord.customerEmail}` : ''}
                      </p>
                      {ord.shippingAddress && (
                        <p className="text-[11px] text-slate-500">{ord.shippingAddress}</p>
                      )}
                    </div>

                    <div className="text-right">
                      <p className="text-base font-bold text-[#C8102E] tabular-nums">
                        {ord.totalVnd.toLocaleString('vi-VN')}đ
                      </p>
                      <p className="text-[11px] uppercase text-slate-500">{ord.paymentMethod}</p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFC] p-3 space-y-1.5 text-xs">
                    {ord.items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2">
                        <span className="text-slate-700">
                          {item.name} <span className="text-slate-400">({item.variant})</span> ×{' '}
                          <strong className="tabular-nums">{item.quantity}</strong>
                        </span>
                        <span className="font-semibold text-[#0B192C] tabular-nums">
                          {(item.priceVnd * item.quantity).toLocaleString('vi-VN')}đ
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-500">
                      {ord.note || (isEn ? 'No customer note' : 'Không có ghi chú thêm')}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(['confirmed', 'shipping', 'completed', 'cancelled'] as CoreOrderStatus[]).map(
                        (nextSt) =>
                          ord.status !== nextSt && (
                            <button
                              key={nextSt}
                              type="button"
                              onClick={() => {
                                void updateOrderStatus(ord.id, nextSt);
                                onNotify(
                                  `${ord.orderCode} → ${isEn ? ORDER_STATUS_META[nextSt].en : ORDER_STATUS_META[nextSt].vi}`
                                );
                              }}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B192C] hover:border-[#0B192C]"
                            >
                              {isEn ? ORDER_STATUS_META[nextSt].en : ORDER_STATUS_META[nextSt].vi}
                            </button>
                          )
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {filteredOrders.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                {isEn ? 'No orders match this status.' : 'Chưa có đơn hàng nào ở trạng thái này.'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: PRODUCTS CRUD */}
      {subTab === 'products' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveProductForm}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0B192C] flex items-center gap-2">
                {editingProductId ? (
                  <Pencil className="h-4 w-4 text-[#C8102E]" />
                ) : (
                  <Plus className="h-4 w-4 text-[#C8102E]" />
                )}
                <span>
                  {editingProductId
                    ? isEn
                      ? 'Edit Product / Package'
                      : 'Chỉnh sửa Sản phẩm / Gói'
                    : isEn
                      ? 'Add Product / Service Package'
                      : 'Thêm Sản phẩm / Gói dịch vụ'}
                </span>
              </h3>
              {editingProductId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#0B192C]"
                >
                  <X className="h-3 w-3" />
                  <span>{isEn ? 'Cancel' : 'Hủy sửa'}</span>
                </button>
              )}
            </div>
            <input
              type="text"
              required
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              placeholder={isEn ? 'Product name' : 'Tên sản phẩm / gói dịch vụ'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={prodSku}
                onChange={(e) => setProdSku(e.target.value)}
                placeholder="SKU (vd: CORE-09)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
              />
              <input
                type="text"
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
                placeholder={isEn ? 'Category' : 'Danh mục'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min={0}
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
                placeholder="Giá bán (VND)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C] tabular-nums"
              />
              <input
                type="number"
                min={0}
                value={prodComparePrice}
                onChange={(e) => setProdComparePrice(e.target.value)}
                placeholder="Giá gốc (tuỳ chọn)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C] tabular-nums"
              />
              <input
                type="number"
                min={0}
                value={prodStock}
                onChange={(e) => setProdStock(e.target.value)}
                placeholder="Tồn kho"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C] tabular-nums"
              />
            </div>
            <input
              type="text"
              value={prodVariantsText}
              onChange={(e) => setProdVariantsText(e.target.value)}
              placeholder="Phiên bản ngăn cách bởi dấu phẩy (vd: Tiêu chuẩn, Nâng cao)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
            <textarea
              rows={3}
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              placeholder={isEn ? 'Short description' : 'Mô tả ngắn gọn giá trị sản phẩm...'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={prodFeatured}
                onChange={(e) => setProdFeatured(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#C8102E]"
              />
              <span>{isEn ? 'Featured product' : 'Đánh dấu sản phẩm nổi bật'}</span>
            </label>
            <button
              type="submit"
              disabled={savingItem}
              className="w-full rounded-xl bg-[#0B192C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#162a47] disabled:opacity-50"
            >
              {savingItem
                ? isEn
                  ? 'Saving...'
                  : 'Đang lưu...'
                : editingProductId
                  ? isEn
                    ? 'Update Product in Cloudflare D1'
                    : 'Cập nhật Sản phẩm vào Cloudflare D1'
                  : isEn
                    ? 'Save & Sync to Edge'
                    : 'Lưu sản phẩm & Đồng bộ Edge'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {products.map((prod) => (
              <div
                key={prod.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 ${
                  editingProductId === prod.id ? 'border-[#C8102E] ring-1 ring-[#C8102E]/20' : 'border-slate-200'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-slate-500">
                      {prod.sku}
                    </span>
                    <span className="text-[11px] text-slate-400">· {prod.category}</span>
                  </div>
                  <p className="mt-0.5 text-sm font-bold text-[#0B192C] truncate">{prod.name}</p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    <strong className="text-[#C8102E]">
                      {prod.priceVnd.toLocaleString('vi-VN')}đ
                    </strong>{' '}
                    · {isEn ? 'Stock' : 'Kho'}: {prod.stock} · {prod.status}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditProduct(prod)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>{isEn ? 'Edit' : 'Sửa'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void saveProduct({
                        ...prod,
                        status: prod.status === 'active' ? 'archived' : 'active',
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    {prod.status === 'active'
                      ? isEn
                        ? 'Archive'
                        : 'Ẩn tạm'
                      : isEn
                        ? 'Activate'
                        : 'Mở bán'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingProductId === prod.id) resetProductForm();
                      void deleteProduct(prod.id);
                      onNotify(isEn ? 'Product removed from Cloudflare D1.' : 'Đã xóa sản phẩm khỏi Cloudflare D1.');
                    }}
                    className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                    aria-label="Delete product"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB: GLOBAL SSOT VARIABLES */}
      {subTab === 'variables' && <AdminGlobalVariablesPanel onNotify={onNotify} />}

      {/* SUBTAB: CLOUDFLARE R2 MEDIA LIBRARY (DemoWeb0đ) */}
      {subTab === 'media' && (
        <AdminCmsMediaLibraryPanel
          posts={cmsPosts}
          onNotify={onNotify}
          onSelectShortcodeForEditor={(shortcode, media) => {
            if (editingPostId) {
              if (media.role === 'cover') {
                setPostCoverMediaKey(media.r2Key);
                onNotify(`Đã sao chép & gán Cover R2 "${media.r2Key}" cho bài đang sửa.`);
              } else {
                appendToPostContent(shortcode);
                onNotify(`Đã sao chép & chèn ảnh "${media.r2Key}" vào bài đang sửa.`);
              }
            } else {
              onNotify(`Đã sao chép shortcode: ${shortcode}`);
            }
          }}
        />
      )}

      {/* SUBTAB 3: DYNAMIC 60-ARTICLE CMS SERIES */}
      {subTab === 'cms' && (
        <div className="space-y-5">
          {/* Drip Publishing 60-Article Matrix Status & Seeder Banner */}
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-[#0B192C] via-[#13294B] to-[#1D3557] p-4 text-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <span>Ma trận 60 Bài viết (3 Giai đoạn × 20 Bài) & Lịch Nhỏ giọt 25 Ngày</span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[11px]">
                    {seriesStats.totalSeries}/60 bài trên D1
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-200">
                  Hiện có <strong className="text-emerald-300">{seriesStats.published} đã xuất bản</strong>,{' '}
                  <strong className="text-amber-300">{seriesStats.scheduled} hẹn lịch tự mở (2 bài/ngày qua Cron 01:00 UTC)</strong>,{' '}
                  <strong className="text-slate-300">{seriesStats.draft} bản nháp</strong>.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={seeding60}
                  onClick={() => void handleSeed60Matrix('drip_25_days', false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8102E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#a60c24] disabled:opacity-60"
                >
                  {seeding60 ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CalendarClock className="h-3.5 w-3.5" />
                  )}
                  Nạp Ma trận 60 Bài (12 Mở ngay + 48 Hẹn 25 ngày)
                </button>
                <button
                  type="button"
                  disabled={seeding60}
                  onClick={() => void handleSeed60Matrix('publish_all_now', true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-60"
                >
                  Xuất bản ngay 60/60 bài
                </button>
              </div>
            </div>
          </div>

          {/* Top Series Toolbar: Phase Filter + Cluster Filter + Status Filter + Batch Import + Integrity Audit */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={cmsSearch}
                  onChange={(e) => setCmsSearch(e.target.value)}
                  placeholder="Tìm bài viết theo tiêu đề, slug, cụm chủ đề..."
                  className="w-52 rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-900"
                />
                <select
                  value={cmsPhaseFilter}
                  onChange={(e) => setCmsPhaseFilter(e.target.value as 'all' | '1' | '2' | '3')}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <option value="all">Tất cả 3 Giai đoạn</option>
                  <option value="1">Giai đoạn 1 (Nhận thức 1–20)</option>
                  <option value="2">Giai đoạn 2 (Thực chiến 21–40)</option>
                  <option value="3">Giai đoạn 3 (Chuyển đổi 41–60)</option>
                </select>
                <select
                  value={cmsClusterFilter}
                  onChange={(e) =>
                    setCmsClusterFilter(e.target.value as 'all' | CmsTopicClusterId)
                  }
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <option value="all">Tất cả 6 Cụm chủ đề</option>
                  {(Object.keys(CMS_TOPIC_CLUSTERS) as CmsTopicClusterId[]).map((cid) => (
                    <option key={cid} value={cid}>
                      {CMS_TOPIC_CLUSTERS[cid].labelVi}
                    </option>
                  ))}
                </select>
                <select
                  value={cmsStatusFilter}
                  onChange={(e) => setCmsStatusFilter(e.target.value as 'all' | CoreCmsStatus)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <option value="all">Mọi trạng thái</option>
                  <option value="published">Đã xuất bản</option>
                  <option value="scheduled">Hẹn lịch (Drip)</option>
                  <option value="draft">Bản nháp</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBatchModal((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <FileJson className="h-3.5 w-3.5 text-red-600" />
                  Import JSON
                </button>
                <button
                  type="button"
                  disabled={auditLoading}
                  onClick={() => void handleRunIntegrityAudit()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {auditLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                  Kiểm định toàn bộ bài viết
                </button>
              </div>
            </div>

            {/* Batch JSON Import Drawer */}
            {showBatchModal && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Import Hàng loạt Bài viết JSON (Chuẩn cms-batch-import-v1 &amp; camelCase — Tối đa 60 bài / đợt)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowBatchModal(false)}
                    className="rounded p-1 text-slate-500 hover:bg-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Quick 1-Click Upload .json or Load Verified Phase 1 Pack */}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#0B192C] hover:bg-slate-50">
                    <Upload className="h-3.5 w-3.5 text-[#0B192C]" />
                    <span>Chọn file .json từ máy (GĐ1 / GĐ2 / GĐ3)</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => void handleBatchJsonFileChange(e)}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={batchImporting}
                    onClick={() => void handleImportVerifiedPhasePack(1)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#162a47] disabled:opacity-50"
                  >
                    {batchImporting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    )}
                    <span>Nạp 1-Click GĐ1 (Bài 01–20)</span>
                  </button>
                  <button
                    type="button"
                    disabled={batchImporting}
                    onClick={() => void handleImportVerifiedPhasePack(2)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-800 disabled:opacity-50"
                  >
                    {batchImporting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-sky-300" />
                    )}
                    <span>Nạp 1-Click GĐ2 (Bài 21–40)</span>
                  </button>
                  <button
                    type="button"
                    disabled={batchImporting}
                    onClick={() => void handleImportVerifiedPhasePack(3)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#a60c24] disabled:opacity-50"
                  >
                    {batchImporting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                    )}
                    <span>Nạp 1-Click GĐ3 (Bài 41–60)</span>
                  </button>
                </div>

                {batchFileSummary && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-900">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <span>
                      Đã nạp file <strong>{batchFileSummary.fileName}</strong>
                      {batchFileSummary.phase ? ` (Giai đoạn ${batchFileSummary.phase})` : ''}:{' '}
                      <strong>{batchFileSummary.postsCount} bài viết</strong>
                      {batchFileSummary.mediaCount > 0
                        ? ` · ${batchFileSummary.mediaCount} ảnh R2 manifest`
                        : ''}
                      .
                    </span>
                  </div>
                )}

                <textarea
                  rows={6}
                  value={batchJsonText}
                  onChange={(e) => {
                    setBatchJsonText(e.target.value);
                    if (!e.target.value.trim()) setBatchFileSummary(null);
                  }}
                  placeholder='Chọn file .json ở trên hoặc dán JSON dạng { "schema_version": "cms-batch-import-v1", "posts": [{ "slug": "tai-sao-web-tai-cham-mat-khach", "title": "...", "content_md": "...", "faq_json": [...] }] }'
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-[11px] text-slate-900"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBatchModal(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={batchImporting || !batchJsonText.trim()}
                    onClick={() => void handleBatchImportSubmit()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {batchImporting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Xác nhận Import lên D1
                  </button>
                </div>
              </div>
            )}

            {/* Integrity Audit Report Panel */}
            {auditReport && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-slate-900">
                      Kết quả Kiểm định ({auditReport.totalPosts} bài):
                    </span>
                    <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-bold text-red-700">
                      {auditReport.issues.filter((i) => i.severity === 'error').length} Lỗi
                    </span>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-800">
                      {auditReport.issues.filter((i) => i.severity === 'warning').length} Cảnh báo
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-700">
                      {Math.max(
                        0,
                        auditReport.totalPosts -
                          new Set(auditReport.issues.map((i) => i.postSlug)).size,
                      )}{' '}
                      Bài đạt chuẩn
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuditReport(null)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                  >
                    Đóng báo cáo
                  </button>
                </div>
                {auditReport.issues.length > 0 && (
                  <div className="mt-3 max-h-52 space-y-1.5 overflow-y-auto pr-1">
                    {auditReport.issues.map((issue, idx) => (
                      <div
                        key={`${issue.postSlug}-${issue.code}-${idx}`}
                        className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px] ${
                          issue.severity === 'error'
                            ? 'border-red-200 bg-red-50 text-red-800'
                            : 'border-amber-200 bg-amber-50 text-amber-900'
                        }`}
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <div>
                          <span className="font-mono font-bold">[{issue.postSlug}]</span>{' '}
                          <span>{issue.message}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Dynamic Article Composer */}
            <form
              onSubmit={handleSavePostForm}
              className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 h-fit"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0B192C] flex items-center gap-2">
                  {editingPostId ? (
                    <Pencil className="h-4 w-4 text-[#C8102E]" />
                  ) : (
                    <Plus className="h-4 w-4 text-[#C8102E]" />
                  )}
                  <span>
                    {editingPostId
                      ? isEn
                        ? 'Edit Dynamic CMS Article'
                        : 'Chỉnh sửa Bài viết Động'
                      : isEn
                        ? 'Create Dynamic CMS Article'
                        : 'Soạn thảo Bài viết Động (Hỗ trợ Token & Block)'}
                  </span>
                </h3>
                <div className="flex items-center gap-1.5">
                  {postSlug && (
                    <button
                      type="button"
                      disabled={previewLoading}
                      onClick={() => void handleLoadLivePreview()}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                    >
                      {previewLoading ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Eye className="h-3 w-3" />
                      )}
                      Xem trước động
                    </button>
                  )}
                  {editingPostId && (
                    <button
                      type="button"
                      onClick={resetPostForm}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-[#0B192C]"
                    >
                      <X className="h-3 w-3" />
                      <span>{isEn ? 'Cancel' : 'Hủy sửa'}</span>
                    </button>
                  )}
                </div>
              </div>

              <input
                type="text"
                required
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder={isEn ? 'Article title' : 'Tiêu đề bài viết (hỗ trợ {{var.*}})'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0B192C]"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={postSlug}
                  onChange={(e) => setPostSlug(e.target.value)}
                  placeholder="Slug URL (vd: tai-sao-nen-xem-demo-0d)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
                />
                <input
                  type="text"
                  value={postTopicCluster}
                  onChange={(e) => setPostTopicCluster(e.target.value)}
                  placeholder="Cụm chủ đề (vd: demo-0d, kien-truc)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <select
                  value={postPhase}
                  onChange={(e) => setPostPhase(Number(e.target.value) as 1 | 2 | 3)}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-semibold text-[#0B192C]"
                >
                  <option value={1}>Giai đoạn 1</option>
                  <option value={2}>Giai đoạn 2</option>
                  <option value={3}>Giai đoạn 3</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={postSeriesOrder}
                  onChange={(e) => setPostSeriesOrder(e.target.value)}
                  placeholder="STT (1..60)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs tabular-nums text-[#0B192C]"
                />
                <select
                  value={postStatus}
                  onChange={(e) => setPostStatus(e.target.value as CoreCmsStatus)}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-semibold text-[#0B192C]"
                >
                  <option value="published">Xuất bản ngay</option>
                  <option value="scheduled">Hẹn lịch (Drip)</option>
                  <option value="draft">Lưu nháp</option>
                </select>
              </div>

              {postStatus === 'scheduled' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5">
                  <label className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-amber-900">
                    <CalendarClock className="h-3.5 w-3.5" />
                    Thời điểm tự động xuất bản (Cloudflare Cron Drip Publishing):
                  </label>
                  <input
                    type="datetime-local"
                    value={postScheduledAt}
                    onChange={(e) => setPostScheduledAt(e.target.value)}
                    className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={postCategory}
                  onChange={(e) => setPostCategory(e.target.value)}
                  placeholder="Chuyên mục"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
                />
                <select
                  value={postCtaPreset}
                  onChange={(e) => setPostCtaPreset(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs text-[#0B192C]"
                >
                  <option value="">CTA Preset mặc định (Form chung)</option>
                  <option value="spa">spa — Spa / Làm đẹp</option>
                  <option value="ecommerce">ecommerce — Bán hàng</option>
                  <option value="edtech">edtech — Giáo dục / LMS</option>
                  <option value="travel">travel — Du lịch / Đặt lịch</option>
                  <option value="corporate">corporate — Doanh nghiệp</option>
                  <option value="upgrade">upgrade — Nâng cấp Web cũ</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={postCoverMediaKey}
                  onChange={(e) => setPostCoverMediaKey(e.target.value)}
                  placeholder="Khóa R2 ảnh bìa (vd: cms/p1/bai-01-cover.webp)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-[11px] text-[#0B192C]"
                />
                <input
                  type="text"
                  value={postAuthor}
                  onChange={(e) => setPostAuthor(e.target.value)}
                  placeholder="Tác giả"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={postPrevSlug}
                  onChange={(e) => setPostPrevSlug(e.target.value)}
                  placeholder="Prev Slug (bài trước)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-[11px] text-[#0B192C]"
                />
                <input
                  type="text"
                  value={postNextSlug}
                  onChange={(e) => setPostNextSlug(e.target.value)}
                  placeholder="Next Slug (bài tiếp theo)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-[11px] text-[#0B192C]"
                />
              </div>

              <input
                type="text"
                value={postRelatedSlugsText}
                onChange={(e) => setPostRelatedSlugsText(e.target.value)}
                placeholder="Bài liên quan (slug cách nhau bằng dấu phẩy, tối đa 3 bài)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-[11px] text-[#0B192C]"
              />

              <input
                type="text"
                value={postTagsText}
                onChange={(e) => setPostTagsText(e.target.value)}
                placeholder="Thẻ SEO cách nhau bằng dấu phẩy"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
              />

              <input
                type="text"
                value={postExcerpt}
                onChange={(e) => setPostExcerpt(e.target.value)}
                placeholder="Mô tả tóm tắt SEO (hỗ trợ {{var.*}})"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
              />

              {/* Quick Insert Bar: Tokens & Dynamic Embed Blocks */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-[11px] font-bold text-slate-700">
                    <Sparkles className="h-3 w-3 text-red-600" />
                    Chèn nhanh Biến SSOT & Khối Nhúng Động:
                  </span>
                  <button
                    type="button"
                    onClick={() => setSubTab('media')}
                    className="text-[11px] font-bold text-red-600 hover:underline"
                  >
                    + Mở Thư viện Ảnh R2
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    '{{var.demo_cost}}',
                    '{{var.demo_time}}',
                    '{{var.starter_price}}',
                    '{{var.pro_price}}',
                    '{{project.count}}',
                  ].map((tok) => (
                    <button
                      key={tok}
                      type="button"
                      onClick={() => appendToPostContent(tok)}
                      className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-slate-800 hover:border-red-400 hover:text-red-700"
                    >
                      {tok}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    '[block:pricing-cards]',
                    '[block:portfolio-showcase limit="3"]',
                    '[block:live-preview project="toankhaisang"]',
                    '[block:before-after]',
                    '[block:iceberg-3-7]',
                    '[block:roadmap-6-steps]',
                    `[block:cta-form preset="${postCtaPreset || 'corporate'}"]`,
                  ].map((blk) => (
                    <button
                      key={blk}
                      type="button"
                      onClick={() => appendToPostContent(blk)}
                      className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-800 hover:bg-indigo-100"
                    >
                      {blk}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={8}
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                placeholder="Nội dung Markdown (dùng ## H2, ### H3 để tự sinh Mục lục, chèn {{var.*}}, [block:*], [img:r2 ...])..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
              />

              {/* FAQ JSON-LD Editor */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700">
                    FAQ Hỏi & Đáp (Tự sinh Schema FAQPage JSON-LD): {postFaqItems.length} câu
                  </span>
                  <button
                    type="button"
                    onClick={() => setPostFaqItems((prev) => [...prev, { q: '', a: '' }])}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-800 hover:bg-slate-100"
                  >
                    + Thêm câu FAQ
                  </button>
                </div>
                {postFaqItems.map((faq, idx) => (
                  <div key={idx} className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={faq.q}
                        onChange={(e) =>
                          setPostFaqItems((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, q: e.target.value } : item)),
                          )
                        }
                        placeholder={`Câu hỏi #${idx + 1}`}
                        className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPostFaqItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded p-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.a}
                      onChange={(e) =>
                        setPostFaqItems((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, a: e.target.value } : item)),
                        )
                      }
                      placeholder="Câu trả lời ngắn gọn (hỗ trợ {{var.*}})"
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={savingItem}
                className="w-full rounded-xl bg-[#0B192C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#162a47] disabled:opacity-50"
              >
                {savingItem
                  ? isEn
                    ? 'Saving...'
                    : 'Đang lưu...'
                  : editingPostId
                    ? isEn
                      ? 'Update Article in Cloudflare D1'
                      : 'Cập nhật Bài viết vào Cloudflare D1'
                    : isEn
                      ? 'Save CMS Article'
                      : 'Lưu bài viết & Đẩy Edge Cache'}
              </button>

              {/* Live Resolved Preview Output */}
              {resolvedPreview && (
                <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-900">
                      Xem trước Dữ liệu Động (Đã thay Token & Block):
                    </span>
                    <button
                      type="button"
                      onClick={() => setResolvedPreview(null)}
                      className="text-[11px] font-semibold text-indigo-700 hover:underline"
                    >
                      Đóng
                    </button>
                  </div>
                  {resolvedPreview.missingTokens.length > 0 && (
                    <div className="rounded-lg border border-amber-300 bg-amber-100 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
                      Cảnh báo Token chưa có giá trị:{' '}
                      {resolvedPreview.missingTokens.join(', ')}
                    </div>
                  )}
                  <div className="text-xs font-bold text-slate-900">
                    {resolvedPreview.resolvedTitle}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {resolvedPreview.resolvedExcerpt}
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-700">
                    Khối nhúng hợp lệ: {resolvedPreview.resolvedBlocks.length} khối (
                    {resolvedPreview.resolvedBlocks.map((b) => b.type).join(', ') || 'không có'})
                  </div>
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-2.5 font-sans text-[11px] text-slate-800">
                    {resolvedPreview.resolvedContent}
                  </pre>
                </div>
              )}
            </form>

            {/* Right Column: Article Series List */}
            <div className="lg:col-span-6 space-y-2.5">
              {filteredCmsPosts.map((post) => (
                <div
                  key={post.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 ${
                    editingPostId === post.id
                      ? 'border-[#C8102E] ring-1 ring-[#C8102E]/20'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        GĐ{post.phase || 1} #{post.seriesOrder || 0}
                      </span>
                      <span
                        className={`font-semibold ${
                          post.status === 'published'
                            ? 'text-emerald-700'
                            : post.status === 'scheduled'
                              ? 'text-indigo-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {post.status === 'published'
                          ? 'Đã xuất bản'
                          : post.status === 'scheduled'
                            ? `Hẹn lịch (${post.scheduledAt ? post.scheduledAt.slice(0, 10) : 'Drip'})`
                            : 'Bản nháp'}
                      </span>
                      <span className="text-slate-400">· {post.category}</span>
                      {post.coverMediaKey && (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Có Cover R2
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-bold text-[#0B192C] truncate">{post.title}</p>
                    <p className="font-mono text-[11px] text-slate-400 truncate">
                      /bai-viet/{post.slug}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={`/bai-viet/${post.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-slate-400"
                      title="Mở trang bài viết công khai"
                    >
                      <Eye className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => startEditPost(post)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>{isEn ? 'Edit' : 'Sửa'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void saveCmsPost({
                          ...post,
                          status: post.status === 'published' ? 'draft' : 'published',
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                    >
                      {post.status === 'published'
                        ? isEn
                          ? 'Unpublish'
                          : 'Về nháp'
                        : isEn
                          ? 'Publish'
                          : 'Xuất bản'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (editingPostId === post.id) resetPostForm();
                        void deleteCmsPost(post.id);
                        onNotify(
                          isEn
                            ? 'Post deleted from Cloudflare D1.'
                            : 'Đã xóa bài viết khỏi Cloudflare D1.',
                        );
                      }}
                      className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      aria-label="Delete post"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {filteredCmsPosts.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                  Không có bài viết nào khớp bộ lọc Giai đoạn / Trạng thái hiện tại.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: MODULAR PLUGIN REGISTRY */}
      {subTab === 'plugins' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {plugins.map((plugin) => {
            const isLive = plugin.status === 'live';
            return (
              <div
                key={plugin.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      #{plugin.priorityOrder} · {plugin.category}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        isLive ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {isLive
                        ? isEn
                          ? 'Live Core Module'
                          : 'Đang vận hành thật'
                        : isEn
                          ? 'Extension Slot Ready'
                          : 'Sẵn sàng cắm mở rộng'}
                    </span>
                  </div>
                  <h4 className="mt-1.5 text-base font-bold text-[#0B192C]">
                    {plugin.name[lang]}
                  </h4>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {plugin.shortDesc[lang]}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Database className="h-3 w-3" />
                      {plugin.collections.join(', ')}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-[11px] text-slate-500">
                    {isEn ? 'Roles:' : 'Quyền:'} {plugin.allowedRoles.join(' / ')}
                  </span>
                  {isLive ? (
                    <button
                      type="button"
                      onClick={() => void togglePluginEnabled(plugin.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        plugin.enabled
                          ? 'bg-[#0B192C] text-white'
                          : 'border border-slate-300 bg-white text-slate-600'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        {plugin.enabled
                          ? isEn
                            ? 'Enabled'
                            : 'Đang bật'
                          : isEn
                            ? 'Paused'
                            : 'Đang tắt'}
                      </span>
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-slate-400">
                      {isEn ? 'Contract Ready' : 'Chuẩn Plugin Ready'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
