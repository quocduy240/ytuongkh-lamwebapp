import { FormEvent, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Database,
  FileText,
  Layers,
  Loader2,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useCorePlatform } from '../../context/CorePlatformContext';
import { sanitizeSku, sanitizeSlug } from '../../services/corePlatformService';
import type {
  CoreCmsPost,
  CoreOrderStatus,
  CoreProduct,
} from '../../types/corePlatform';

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
  } = useCorePlatform();

  const [subTab, setSubTab] = useState<'cms' | 'products' | 'orders' | 'plugins'>('orders');
  const [syncingCache, setSyncingCache] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  // CMS composer / editor state
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postSlug, setPostSlug] = useState('');
  const [postCategory, setPostCategory] = useState('Kiến trúc & Hiệu năng');
  const [postAuthor, setPostAuthor] = useState('Duy Võ Studio');
  const [postTagsText, setPostTagsText] = useState('Core CMS, Cloudflare Edge');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postStatus, setPostStatus] = useState<'published' | 'draft'>('published');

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
    setPostStatus(post.status === 'draft' ? 'draft' : 'published');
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
    const payload: CoreCmsPost = {
      id: existing?.id || `post-${Date.now().toString(36)}`,
      slug: sanitizeSlug(postSlug.trim() || postTitle),
      title: postTitle.trim(),
      excerpt: postExcerpt.trim() || postContent.trim().slice(0, 140),
      content: postContent.trim() || postExcerpt.trim(),
      category: postCategory.trim() || 'Chung',
      coverTone: existing?.coverTone || 'from-[#0B192C] to-[#1E3A5F]',
      readMinutes: Math.max(2, Math.ceil((postContent.length || 400) / 800)),
      status: postStatus,
      seoTags: parsedTags.length > 0 ? parsedTags : [postCategory.trim() || 'Core CMS'],
      authorName: postAuthor.trim() || 'Duy Võ Studio',
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    try {
      await saveCmsPost(payload);
      resetPostForm();
      onNotify(
        existing
          ? isEn
            ? 'Updated CMS article in Cloudflare D1.'
            : 'Đã cập nhật bài viết CMS lên Cloudflare D1.'
          : isEn
            ? 'CMS post saved & Edge Cache updated.'
            : 'Đã thêm bài viết CMS mới lên Cloudflare D1.'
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
            { id: 'orders', label: isEn ? 'Orders' : 'Quản lý Đơn hàng', icon: ShoppingCart, count: orders.length },
            { id: 'products', label: isEn ? 'Products' : 'Sản phẩm & Kho', icon: Package, count: products.length },
            { id: 'cms', label: isEn ? 'CMS Posts' : 'Bài viết CMS', icon: FileText, count: cmsPosts.length },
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
              <span className="font-mono text-[11px] opacity-80 tabular-nums">({item.count})</span>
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

      {/* SUBTAB 3: CMS POSTS CRUD */}
      {subTab === 'cms' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSavePostForm}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 h-fit"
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
                      ? 'Edit CMS Article'
                      : 'Chỉnh sửa Bài viết CMS'
                    : isEn
                      ? 'Publish CMS Article'
                      : 'Soạn thảo Bài viết CMS'}
                </span>
              </h3>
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
            <input
              type="text"
              required
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder={isEn ? 'Article title' : 'Tiêu đề bài viết'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={postSlug}
                onChange={(e) => setPostSlug(e.target.value)}
                placeholder="Slug URL (tự tạo nếu để trống)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs text-[#0B192C]"
              />
              <input
                type="text"
                value={postAuthor}
                onChange={(e) => setPostAuthor(e.target.value)}
                placeholder={isEn ? 'Author' : 'Tác giả'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={postCategory}
                onChange={(e) => setPostCategory(e.target.value)}
                placeholder={isEn ? 'Category' : 'Chuyên mục'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
              />
              <select
                value={postStatus}
                onChange={(e) => setPostStatus(e.target.value as 'published' | 'draft')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
              >
                <option value="published">{isEn ? 'Published' : 'Xuất bản ngay'}</option>
                <option value="draft">{isEn ? 'Draft' : 'Lưu nháp'}</option>
              </select>
            </div>
            <input
              type="text"
              value={postTagsText}
              onChange={(e) => setPostTagsText(e.target.value)}
              placeholder="Thẻ SEO ngăn cách bởi dấu phẩy (vd: Cloudflare Edge, SEO)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
            <input
              type="text"
              value={postExcerpt}
              onChange={(e) => setPostExcerpt(e.target.value)}
              placeholder={isEn ? 'Short excerpt (SEO description)' : 'Mô tả tóm tắt (SEO)...'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
            <textarea
              rows={5}
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              placeholder={isEn ? 'Full article content...' : 'Nội dung bài viết...'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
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
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {cmsPosts.map((post) => (
              <div
                key={post.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 ${
                  editingPostId === post.id ? 'border-[#C8102E] ring-1 ring-[#C8102E]/20' : 'border-slate-200'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span
                      className={`font-semibold ${
                        post.status === 'published' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {post.status === 'published'
                        ? isEn
                          ? 'Published'
                          : 'Đã xuất bản'
                        : isEn
                          ? 'Draft'
                          : 'Bản nháp'}
                    </span>
                    <span className="text-slate-400">· {post.category}</span>
                    <span className="text-slate-400">· {post.readMinutes}m</span>
                  </div>
                  <p className="mt-0.5 text-sm font-bold text-[#0B192C] truncate">{post.title}</p>
                  <p className="text-xs text-slate-500 truncate">{post.excerpt}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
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
                      onNotify(isEn ? 'Post deleted from Cloudflare D1.' : 'Đã xóa bài viết khỏi Cloudflare D1.');
                    }}
                    className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                    aria-label="Delete post"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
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
