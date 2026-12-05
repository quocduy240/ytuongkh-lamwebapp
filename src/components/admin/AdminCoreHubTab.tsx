import { FormEvent, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Database,
  FileText,
  Layers,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  ShoppingCart,
  Trash2,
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

  // CMS quick composer state
  const [postTitle, setPostTitle] = useState('');
  const [postCategory, setPostCategory] = useState('Kiến trúc & Hiệu năng');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postStatus, setPostStatus] = useState<'published' | 'draft'>('published');

  // Product quick composer state
  const [prodName, setProdName] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodCategory, setProdCategory] = useState('Nền tảng Web Core');
  const [prodPrice, setProdPrice] = useState('9500000');
  const [prodStock, setProdStock] = useState('20');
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

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    if (postTitle.trim().length < 3) return;
    setSavingItem(true);
    const nowIso = new Date().toISOString();
    const newPost: CoreCmsPost = {
      id: `post-${Date.now().toString(36)}`,
      slug: sanitizeSlug(postTitle),
      title: postTitle.trim(),
      excerpt: postExcerpt.trim() || postContent.trim().slice(0, 140),
      content: postContent.trim() || postExcerpt.trim(),
      category: postCategory.trim() || 'Chung',
      coverTone: 'from-[#0B192C] to-[#1E3A5F]',
      readMinutes: Math.max(2, Math.ceil((postContent.length || 400) / 800)),
      status: postStatus,
      seoTags: [postCategory.trim() || 'Core CMS', 'Cloudflare Edge'],
      authorName: 'Duy Võ Studio',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    try {
      await saveCmsPost(newPost);
      setPostTitle('');
      setPostExcerpt('');
      setPostContent('');
      onNotify(isEn ? 'CMS post saved & Edge Cache updated.' : 'Đã lưu bài viết CMS và làm mới Edge Cache.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save CMS post.');
    } finally {
      setSavingItem(false);
    }
  };

  const handleCreateProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (prodName.trim().length < 2) return;
    setSavingItem(true);
    const nowIso = new Date().toISOString();
    const priceNum = Math.max(0, Math.round(Number(prodPrice) || 0));
    const newProd: CoreProduct = {
      id: `prod-${Date.now().toString(36)}`,
      sku: sanitizeSku(prodSku || `CORE-${Date.now().toString(36)}`),
      name: prodName.trim(),
      category: prodCategory.trim() || 'Dịch vụ',
      priceVnd: priceNum,
      compareAtVnd: Math.round(priceNum * 1.18),
      stock: Math.max(0, Math.round(Number(prodStock) || 10)),
      variants: ['Tiêu chuẩn', 'Nâng cao (+ Hỗ trợ triển khai)'],
      accentTone: '#0B192C',
      shortDesc: prodDesc.trim() || 'Sản phẩm thuộc hệ sinh thái Lõi Core đa tầng.',
      status: 'active',
      featured: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    try {
      await saveProduct(newProd);
      setProdName('');
      setProdSku('');
      setProdDesc('');
      onNotify(isEn ? 'Product saved & synced to Storefront.' : 'Đã lưu sản phẩm và đẩy lên Cửa hàng.');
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
            onSubmit={handleCreateProduct}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 h-fit"
          >
            <h3 className="text-sm font-bold text-[#0B192C] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#C8102E]" />
              <span>{isEn ? 'Add Product / Service Package' : 'Thêm Sản phẩm / Gói dịch vụ'}</span>
            </h3>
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
            <div className="grid grid-cols-2 gap-2.5">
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
                value={prodStock}
                onChange={(e) => setProdStock(e.target.value)}
                placeholder="Tồn kho"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C] tabular-nums"
              />
            </div>
            <textarea
              rows={3}
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              placeholder={isEn ? 'Short description' : 'Mô tả ngắn gọn giá trị sản phẩm...'}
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
                : isEn
                  ? 'Save & Sync to Edge'
                  : 'Lưu sản phẩm & Đồng bộ Edge'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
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
                      void deleteProduct(prod.id);
                      onNotify(isEn ? 'Product removed.' : 'Đã xóa sản phẩm.');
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
            onSubmit={handleCreatePost}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 h-fit"
          >
            <h3 className="text-sm font-bold text-[#0B192C] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#C8102E]" />
              <span>{isEn ? 'Publish CMS Article' : 'Soạn thảo Bài viết CMS'}</span>
            </h3>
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
              value={postExcerpt}
              onChange={(e) => setPostExcerpt(e.target.value)}
              placeholder={isEn ? 'Short excerpt (SEO description)' : 'Mô tả tóm tắt (SEO)...'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
            />
            <textarea
              rows={4}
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
                : isEn
                  ? 'Save CMS Article'
                  : 'Lưu bài viết & Đẩy Edge Cache'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {cmsPosts.map((post) => (
              <div
                key={post.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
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
                      void deleteCmsPost(post.id);
                      onNotify(isEn ? 'Post deleted.' : 'Đã xóa bài viết.');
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
