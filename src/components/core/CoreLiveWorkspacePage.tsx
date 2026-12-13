import { FormEvent, UIEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cloud,
  Command,
  ExternalLink,
  Heart,
  HelpCircle,
  Layers,
  Loader2,
  LogIn,
  LogOut,
  Minus,
  Package,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useCorePlatform } from '../../context/CorePlatformContext';
import { RETENTION_TOOLKIT_CATALOG } from '../../data/corePlatformDefaults';
import { fetchResolvedCmsPostBySlug } from '../../services/cmsDynamicService';
import type {
  CmsResolvedPostResponse,
  CoreCmsPost,
  CoreOrder,
  CoreOrderStatus,
  CorePaymentMethod,
  CoreProduct,
} from '../../types/corePlatform';
import type { DemoTemplateId } from '../../types/demoSandbox';
import {
  cleanCmsPreviewText,
  CmsMarkdownBody,
  CmsR2Figure,
  DynamicEmbedBlockView,
  resolveCmsPostLocallyFallback,
} from './CmsArticleRichContent';
import { RetentionUtilityHub } from './RetentionUtilityHub';
import { buildR2ImageUrl } from '../../utils/resolveCmsMedia';

export type CoreWorkspaceTab = 'commerce' | 'cms' | 'orders' | 'modules';

interface CoreLiveWorkspacePageProps {
  initialTab?: CoreWorkspaceTab;
  onExitToIntake: () => void;
  onOpenDemoTemplate: (templateId: DemoTemplateId) => void;
  onOpenAdminPortal: () => void;
  onOpenArticleSlug?: (slug: string | null) => void;
  onNavigateHomeWithPreset?: (preset?: string, refSlug?: string) => void;
  onNotify: (msg: string) => void;
}

const STATUS_TIMELINE: { id: CoreOrderStatus; vi: string; en: string }[] = [
  { id: 'pending', vi: 'Chờ xác nhận', en: 'Pending' },
  { id: 'confirmed', vi: 'Đã xác nhận', en: 'Confirmed' },
  { id: 'shipping', vi: 'Đang triển khai', en: 'In Progress' },
  { id: 'completed', vi: 'Hoàn tất', en: 'Completed' },
];

export function CoreLiveWorkspacePage({
  initialTab = 'commerce',
  onExitToIntake,
  onOpenDemoTemplate,
  onOpenAdminPortal,
  onOpenArticleSlug,
  onNavigateHomeWithPreset,
  onNotify,
}: CoreLiveWorkspacePageProps) {
  const { lang, setLang, user, siteSettings } = useAppContext();
  const isEn = lang === 'en';

  const {
    userRole,
    signInGoogleMember,
    signOutGoogle,
    cmsPosts,
    products,
    orders,
    plugins,
    cart,
    cartCount,
    cartSubtotalVnd,
    addToCart,
    updateCartQty,
    removeFromCart,
    wishlistIds,
    toggleWishlist,
    recentlyViewedIds,
    markRecentlyViewed,
    preferredTheme,
    edgeCacheTelemetry,
    placeOrder,
    setIsCommandPaletteOpen,
    isCartDrawerOpen,
    setIsCartDrawerOpen,
  } = useCorePlatform();

  const [activeTab, setActiveTab] = useState<CoreWorkspaceTab>(initialTab);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedCmsPhase, setSelectedCmsPhase] = useState<'all' | 1 | 2 | 3>('all');
  const [selectedCmsCategory, setSelectedCmsCategory] = useState<string>('all');
  const [cmsSearchTerm, setCmsSearchTerm] = useState<string>('');
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [readingPost, setReadingPost] = useState<CoreCmsPost | null>(null);
  const [resolvedReadingPost, setResolvedReadingPost] = useState<CmsResolvedPostResponse | null>(null);
  const [loadingReadingPost, setLoadingReadingPost] = useState<boolean>(false);
  const [openDrawerFaqIdx, setOpenDrawerFaqIdx] = useState<number | null>(0);
  const [readingProgress, setReadingProgress] = useState<number>(0);

  // Checkout state inside Slide-Over Cart Drawer
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [shippingAddress, setShippingAddress] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<CorePaymentMethod>('vietqr');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [recentOrderReceipt, setRecentOrderReceipt] = useState<CoreOrder | null>(null);
  const [orderLookupCode, setOrderLookupCode] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const isDark = preferredTheme === 'dark';

  const productCategories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['all', ...Array.from(set)];
  }, [products]);

  const cmsCategories = useMemo(() => {
    const set = new Set(cmsPosts.map((p) => p.category));
    return ['all', ...Array.from(set)];
  }, [cmsPosts]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'all') return products;
    return products.filter((p) => p.category === selectedCategory);
  }, [products, selectedCategory]);

  const filteredPosts = useMemo(() => {
    const q = cmsSearchTerm.trim().toLowerCase();
    return cmsPosts
      .filter((p) => {
        if (selectedCmsPhase !== 'all' && (p.phase || 1) !== selectedCmsPhase) return false;
        if (selectedCmsCategory !== 'all' && p.category !== selectedCmsCategory) return false;
        if (q) {
          const hay = `${p.seriesOrder || ''} ${p.title} ${p.excerpt} ${p.category} ${p.topicCluster || ''}`.toLowerCase();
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
  }, [cmsPosts, selectedCmsPhase, selectedCmsCategory, cmsSearchTerm]);

  // Synchronize full dynamic content, cover & inline R2 images whenever a post is opened in the drawer
  useEffect(() => {
    if (!readingPost) {
      setResolvedReadingPost(null);
      setLoadingReadingPost(false);
      return;
    }

    let cancelled = false;
    setOpenDrawerFaqIdx(0);
    // Instant local rich resolution (cover + inline R2 figures + variables) so zero raw markdown ever flashes
    const instantResolved = resolveCmsPostLocallyFallback(readingPost, {
      lang,
      allPosts: cmsPosts,
      products,
      completedProjects: siteSettings.completedProjects,
    });
    setResolvedReadingPost(instantResolved);
    setLoadingReadingPost(true);

    fetchResolvedCmsPostBySlug(readingPost.slug, { lang })
      .then((res) => {
        if (!cancelled) {
          setResolvedReadingPost(res);
        }
      })
      .catch(() => {
        // Keep instant rich fallback intact
      })
      .finally(() => {
        if (!cancelled) setLoadingReadingPost(false);
      });

    return () => {
      cancelled = true;
    };
  }, [readingPost, lang, cmsPosts, products, siteSettings.completedProjects]);

  const visibleOrders = useMemo(() => {
    const q = orderLookupCode.trim().toUpperCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderCode.toUpperCase().includes(q) ||
        o.customerPhone.includes(q) ||
        o.customerName.toUpperCase().includes(q)
    );
  }, [orders, orderLookupCode]);

  const recentlyViewedProducts = useMemo(() => {
    return recentlyViewedIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is CoreProduct => Boolean(p))
      .slice(0, 4);
  }, [recentlyViewedIds, products]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInGoogleMember();
      onNotify(
        isEn
          ? 'Signed in with Google! Your Member workspace is now synced.'
          : 'Đăng nhập Google thành công! Không gian Thành viên đã đồng bộ đám mây.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Google Sign-In cancelled.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAddProduct = (product: CoreProduct) => {
    const chosenVariant = selectedVariants[product.id] || product.variants[0] || 'Tiêu chuẩn';
    addToCart(product, chosenVariant, 1);
    markRecentlyViewed(product.id);
    onNotify(
      isEn ? `Added "${product.name}" to cart.` : `Đã thêm "${product.name}" vào giỏ hàng.`
    );
  };

  const handleOpenPost = (post: CoreCmsPost) => {
    setReadingPost(post);
    setReadingProgress(8);
    markRecentlyViewed(post.id);
  };

  const handleReaderScroll = (e: UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setReadingProgress(100);
      return;
    }
    setReadingProgress(Math.min(100, Math.max(8, Math.round((el.scrollTop / maxScroll) * 100))));
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    if (cart.length === 0) return;

    const finalName = (customerName || user?.displayName || '').trim();
    const finalEmail = (customerEmail || user?.email || '').trim();
    const cleanPhone = customerPhone.trim();

    if (finalName.length < 2) {
      setCheckoutError(isEn ? 'Please enter your full name.' : 'Vui lòng nhập họ tên người đặt.');
      return;
    }
    if (cleanPhone.length < 6) {
      setCheckoutError(
        isEn ? 'Please enter a valid phone/Zalo number.' : 'Vui lòng nhập số điện thoại / Zalo hợp lệ.'
      );
      return;
    }

    setPlacingOrder(true);
    try {
      const created = await placeOrder({
        customerName: finalName,
        customerPhone: cleanPhone,
        customerEmail: finalEmail,
        shippingAddress: shippingAddress.trim(),
        note: orderNote.trim(),
        paymentMethod,
      });
      setRecentOrderReceipt(created);
      setOrderNote('');
      onNotify(
        isEn
          ? `Order ${created.orderCode} confirmed!`
          : `Đơn hàng ${created.orderCode} đã được tiếp nhận!`
      );
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : isEn ? 'Unable to submit order.' : 'Không thể gửi đơn hàng.'
      );
    } finally {
      setPlacingOrder(false);
    }
  };

  const shippingFee = cartSubtotalVnd >= 5000000 || cartSubtotalVnd === 0 ? 0 : 35000;
  const grandTotal = cartSubtotalVnd + shippingFee;

  const pageSurface = isDark ? 'bg-[#0B1120] text-slate-100' : 'bg-[#F8FAFC] text-[#0B192C]';
  const cardSurface = isDark
    ? 'border-slate-800 bg-slate-900 text-slate-100'
    : 'border-slate-200 bg-white text-[#0B192C]';
  const mutedText = isDark ? 'text-slate-400' : 'text-slate-600';

  return (
    <div className={`min-h-[100dvh] flex flex-col overflow-x-clip ${pageSurface}`}>
      {/* COMPACT STICKY TOP APP BAR (56px, z-30, zero overlap) */}
      <header
        className={`sticky top-0 z-30 h-14 border-b backdrop-blur-md ${
          isDark
            ? 'border-slate-800 bg-[#0B1120]/90'
            : 'border-slate-200 bg-white/95'
        }`}
      >
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
          {/* Left: Back + Core Brand */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onExitToIntake}
              aria-label={isEn ? 'Back to main portal' : 'Quay lại trang chính'}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold shrink-0 ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-slate-100 hover:border-slate-500'
                  : 'border-slate-200 bg-[#F8FAFC] text-[#0B192C] hover:border-[#0B192C]'
              }`}
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{isEn ? 'Portal' : 'Trang chính'}</span>
            </button>
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold tracking-tight truncate">
                Core<span className="text-[#C8102E]">OS</span>
              </p>
            </div>
          </div>

          {/* Center: Priority Desktop Navigation (hidden on mobile -> moved to Bottom Bar!) */}
          <nav
            className="hidden md:flex items-center gap-1"
            aria-label={isEn ? 'Core primary navigation' : 'Điều hướng chính Lõi Core'}
          >
            {(
              [
                { id: 'commerce', label: isEn ? 'Storefront' : 'Cửa hàng', icon: ShoppingBag },
                { id: 'cms', label: isEn ? 'CMS Library' : 'Bài viết CMS', icon: BookOpen },
                { id: 'orders', label: isEn ? 'Orders' : 'Đơn hàng', icon: Package },
                { id: 'modules', label: isEn ? 'Core Modules' : 'Mô-đun Core', icon: Layers },
              ] as const
            ).map((nav) => {
              const Icon = nav.icon;
              const active = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id)}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0B192C] text-white'
                      : isDark
                        ? 'text-slate-300 hover:bg-slate-800'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B192C]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{nav.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Command Palette (Ctrl+K), Cart, Lang & 3-Role Google Auth */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              aria-label="Search (Ctrl+K)"
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-500'
                  : 'border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]'
              }`}
            >
              <Search className="h-4 w-4" />
              <span className="hidden lg:inline">{isEn ? 'Search' : 'Tìm nhanh'}</span>
              <span className="hidden lg:inline-flex items-center gap-0.5 rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                <Command className="h-2.5 w-2.5" />K
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRecentOrderReceipt(null);
                setIsCartDrawerOpen(true);
              }}
              aria-label={isEn ? 'Shopping cart' : 'Giỏ hàng'}
              className="relative hidden md:inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{isEn ? 'Cart' : 'Giỏ'}</span>
              {cartCount > 0 && (
                <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-md bg-[#C8102E] px-1 text-[11px] font-bold text-white tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
              className={`hidden sm:inline-flex h-10 items-center justify-center rounded-xl border px-2.5 text-xs font-bold ${
                isDark
                  ? 'border-slate-700 bg-slate-800 text-slate-200'
                  : 'border-slate-200 bg-white text-[#0B192C]'
              }`}
            >
              {lang.toUpperCase()}
            </button>

            {!user ? (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authBusy}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#C8102E] px-3 text-xs font-semibold text-white hover:bg-[#A50D26] whitespace-nowrap"
              >
                {authBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogIn className="h-3.5 w-3.5" />
                )}
                <span>{isEn ? 'Google Sign-In' : 'Đăng nhập Google'}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                {userRole === 'admin' && (
                  <button
                    type="button"
                    onClick={onOpenAdminPortal}
                    className="inline-flex h-10 items-center gap-1 rounded-xl bg-[#0B192C] px-2.5 text-xs font-semibold text-white hover:bg-[#162a47]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#C8102E]" />
                    <span className="hidden sm:inline">Admin</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void signOutGoogle()}
                  title={user.email || ''}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold ${
                    isDark
                      ? 'border-slate-700 bg-slate-800 text-slate-200'
                      : 'border-slate-200 bg-white text-[#0B192C]'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="hidden lg:inline max-w-[96px] truncate">
                    {user.displayName || user.email?.split('@')[0]}
                  </span>
                  <LogOut className="h-3.5 w-3.5 text-slate-400" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MAIN RESPONSIVE CANVAS (pb-24 clears Mobile Bottom Bar with zero overlap!) */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-12 space-y-6">
        {/* Compact Hybrid Infrastructure & Role Strip */}
        <section
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${cardSurface}`}
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Cloud className="h-4 w-4 text-[#C8102E]" />
              <span>
                {isEn ? 'Hybrid Edge:' : 'Hạ tầng Hybrid:'}{' '}
                <strong className="font-mono">{edgeCacheTelemetry.source}</strong> (
                {edgeCacheTelemetry.latencyMs}ms)
              </span>
            </span>
            <span className={mutedText}>
              {isEn ? 'Role:' : 'Vai trò:'}{' '}
              <strong className={isDark ? 'text-white' : 'text-[#0B192C]'}>
                {userRole === 'admin'
                  ? 'Admin'
                  : userRole === 'member'
                    ? isEn
                      ? 'Google Member'
                      : 'Thành viên Google'
                    : isEn
                      ? 'Guest'
                      : 'Khách'}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenDemoTemplate('minimal_modern')}
              className="inline-flex items-center gap-1 font-semibold text-[#C8102E] hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isEn ? '8 Live Demo Sandboxes' : 'Mở 8 Mẫu Demo Tương tác'}</span>
            </button>
          </div>
        </section>

        {/* VIEW 1: STOREFRONT & COMMERCE */}
        {activeTab === 'commerce' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#C8102E]">
                  {isEn ? 'Core Commerce Module' : 'Phân hệ Bán hàng & Giỏ hàng Trượt'}
                </p>
                <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {isEn
                    ? 'Modular Solutions & Live Storefront'
                    : 'Cửa hàng Gói giải pháp & Sản phẩm Core'}
                </h1>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {productCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selectedCategory === cat
                        ? 'border-[#0B192C] bg-[#0B192C] text-white'
                        : isDark
                          ? 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-[#0B192C]'
                    }`}
                  >
                    {cat === 'all' ? (isEn ? 'All' : 'Tất cả') : cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Uniform 3-col Desktop / 2-col Tablet / 1-col Mobile Product Grid */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map((product) => {
                const isWishlisted = wishlistIds.includes(product.id);
                const chosenVariant =
                  selectedVariants[product.id] || product.variants[0] || 'Tiêu chuẩn';

                return (
                  <article
                    key={product.id}
                    className={`group flex flex-col overflow-hidden rounded-2xl border transition-all hover:-translate-y-0.5 hover:shadow-lg ${cardSurface}`}
                  >
                    {/* Visual Media Header (clean architectural surface, zero badge clutter) */}
                    <div
                      className="relative flex h-44 flex-col justify-between p-5 text-white"
                      style={{
                        background: `linear-gradient(135deg, ${product.accentTone || '#0B192C'} 0%, #0B192C 100%)`,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-white/75">
                          {product.sku}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleWishlist(product.id)}
                          aria-label={isEn ? 'Toggle wishlist' : 'Lưu yêu thích'}
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              isWishlisted ? 'fill-[#C8102E] text-[#C8102E]' : 'text-white'
                            }`}
                          />
                        </button>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                          {product.category}
                        </p>
                        <p className="mt-1 font-display text-lg font-bold leading-snug line-clamp-2">
                          {product.name}
                        </p>
                      </div>
                    </div>

                    {/* Product Body */}
                    <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
                      <div className="space-y-3">
                        <p className={`text-xs leading-relaxed ${mutedText}`}>
                          {product.shortDesc}
                        </p>

                        {/* Variant Selector */}
                        {product.variants.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[11px] font-semibold text-slate-400">
                              {isEn ? 'Select option:' : 'Chọn phiên bản:'}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {product.variants.map((v) => (
                                <button
                                  key={v}
                                  type="button"
                                  onClick={() =>
                                    setSelectedVariants((prev) => ({ ...prev, [product.id]: v }))
                                  }
                                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                    chosenVariant === v
                                      ? 'border-[#C8102E] bg-[#C8102E]/10 text-[#C8102E]'
                                      : isDark
                                        ? 'border-slate-700 text-slate-300'
                                        : 'border-slate-200 text-slate-600 hover:border-slate-400'
                                  }`}
                                >
                                  {v}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Price & CTA Baseline */}
                      <div className="border-t border-slate-100/80 pt-4 space-y-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <span className="text-lg font-extrabold text-[#C8102E] tabular-nums">
                              {product.priceVnd.toLocaleString('vi-VN')}đ
                            </span>
                            {product.compareAtVnd > product.priceVnd && (
                              <span className="text-xs text-slate-400 line-through tabular-nums">
                                {product.compareAtVnd.toLocaleString('vi-VN')}đ
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-medium text-emerald-600 tabular-nums">
                            {isEn ? `${product.stock} in stock` : `Còn ${product.stock}`}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleAddProduct(product)}
                          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B192C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#162a47] active:scale-[0.98] transition-all"
                        >
                          <ShoppingBag className="h-4 w-4" />
                          <span>{isEn ? 'Add to Cart' : 'Thêm vào giỏ hàng'}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Recently Viewed Retention Strip */}
            {recentlyViewedProducts.length > 0 && (
              <section className={`rounded-2xl border p-5 ${cardSurface}`}>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="text-sm font-bold">
                    {isEn ? 'Recently Viewed' : 'Bạn vừa xem gần đây'}
                  </h2>
                  <span className="text-[11px] text-slate-400">
                    {userRole === 'guest'
                      ? isEn
                        ? 'Saved locally'
                        : 'Lưu tự động trên máy'
                      : isEn
                        ? 'Synced to Google account'
                        : 'Đồng bộ tài khoản Google'}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {recentlyViewedProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleAddProduct(p)}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left text-xs hover:border-[#0B192C] ${
                        isDark ? 'border-slate-800 bg-slate-800/60' : 'border-slate-200 bg-[#F8FAFC]'
                      }`}
                    >
                      <span className="font-semibold truncate">{p.name}</span>
                      <span className="shrink-0 font-bold text-[#C8102E] tabular-nums">
                        {p.priceVnd.toLocaleString('vi-VN')}đ
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* VIEW 2: CMS CONTENT LIBRARY */}
        {activeTab === 'cms' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#C8102E]">
                  {isEn
                    ? `Core CMS Module · ${cmsPosts.length} Synced Articles & 190 R2 Images`
                    : `Phân hệ CMS Nội dung · Đồng bộ ${cmsPosts.length}/60 Bài viết & 190 Ảnh R2`}
                </p>
                <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {isEn ? 'Knowledge Base & Technical Guides' : 'Thư viện Bài viết & Kiến thức Chuyên sâu'}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onOpenArticleSlug && (
                  <button
                    type="button"
                    onClick={() => onOpenArticleSlug(null)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C8102E] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#a60c24]"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Full Knowledge Hub' : 'Mở Trang Cẩm nang 60 Bài'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Phase + Search + Category Filters */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={cmsSearchTerm}
                    onChange={(e) => setCmsSearchTerm(e.target.value)}
                    placeholder={isEn ? 'Search 60 articles...' : 'Tìm trong 60 bài viết, chủ đề, số bài...'}
                    className={`w-full rounded-xl border py-2 pl-9 pr-3 text-xs ${
                      isDark
                        ? 'border-slate-700 bg-slate-900 text-white placeholder:text-slate-400'
                        : 'border-slate-200 bg-white text-[#0B192C] placeholder:text-slate-400'
                    }`}
                  />
                </div>
                {(['all', 1, 2, 3] as const).map((ph) => (
                  <button
                    key={String(ph)}
                    type="button"
                    onClick={() => setSelectedCmsPhase(ph)}
                    className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-bold ${
                      selectedCmsPhase === ph
                        ? 'border-[#C8102E] bg-[#C8102E] text-white'
                        : isDark
                          ? 'border-slate-700 bg-slate-900 text-slate-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-[#0B192C]'
                    }`}
                  >
                    {ph === 'all'
                      ? isEn
                        ? `All (${cmsPosts.length})`
                        : `Tất cả (${cmsPosts.length})`
                      : isEn
                        ? `Phase ${ph}`
                        : `Giai đoạn ${ph}`}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {cmsCategories.slice(0, 12).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCmsCategory(cat)}
                    className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      selectedCmsCategory === cat
                        ? 'border-[#0B192C] bg-[#0B192C] text-white'
                        : isDark
                          ? 'border-slate-700 bg-slate-900 text-slate-300'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-[#0B192C]'
                    }`}
                  >
                    {cat === 'all' ? (isEn ? 'All Topics' : 'Tất cả chuyên mục') : cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredPosts.map((post) => {
                const cleanTitle = cleanCmsPreviewText(post.title);
                const cleanExcerpt = cleanCmsPreviewText(post.excerpt);
                return (
                  <article
                    key={post.id}
                    onClick={() => handleOpenPost(post)}
                    className={`group cursor-pointer flex flex-col overflow-hidden rounded-2xl border transition-all hover:-translate-y-0.5 hover:shadow-lg ${cardSurface}`}
                  >
                    {post.coverMediaKey ? (
                      <div className="relative aspect-[1200/630] w-full overflow-hidden bg-slate-100">
                        <img
                          src={buildR2ImageUrl(post.coverMediaKey, undefined, post.coverVersionTs)}
                          alt={cleanTitle}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                        />
                        {post.seriesOrder ? (
                          <span className="absolute left-2.5 top-2.5 rounded-md bg-[#0B192C]/85 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                            Bài {String(post.seriesOrder).padStart(2, '0')}/60 · GĐ{post.phase || 1}
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <div
                        className={`h-36 bg-gradient-to-br ${post.coverTone || 'from-[#0B192C] to-[#1E3A5F]'} p-5 flex flex-col justify-between text-white`}
                      >
                        <div className="flex items-center justify-between text-[11px] text-white/80">
                          <span className="font-semibold">{post.category}</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3 w-3" />
                            {post.readingMinutes || post.readMinutes} {isEn ? 'min read' : 'phút đọc'}
                          </span>
                        </div>
                        <h2 className="font-display text-base font-bold leading-snug line-clamp-2">
                          {cleanTitle}
                        </h2>
                      </div>
                    )}
                    <div className="flex flex-1 flex-col justify-between p-5 space-y-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-semibold text-[#C8102E] truncate">{post.category}</span>
                          <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
                            <Clock className="h-3 w-3" />
                            {post.readingMinutes || post.readMinutes || 5}{' '}
                            {isEn ? 'min' : 'phút'}
                          </span>
                        </div>
                        <h2 className="font-display text-base font-bold leading-snug line-clamp-2 group-hover:text-[#C8102E]">
                          {cleanTitle}
                        </h2>
                        <p className={`text-xs leading-relaxed line-clamp-3 ${mutedText}`}>
                          {cleanExcerpt}
                        </p>
                      </div>
                      <div className="flex items-center justify-between border-t border-slate-100/80 pt-3 text-xs">
                        <span className="text-slate-400">{post.authorName}</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#C8102E]">
                          <span>{isEn ? 'Read article' : 'Đọc chi tiết'}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* VIEW 3: ORDER TRACKING & GOOGLE MEMBER WORKSPACE */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#C8102E]">
                  {isEn ? 'Core Order Management' : 'Phân hệ Quản lý & Theo dõi Đơn hàng'}
                </p>
                <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {isEn ? 'Order Status & Member History' : 'Theo dõi Đơn hàng & Tài khoản Thành viên'}
                </h1>
              </div>

              <div className="flex w-full sm:w-auto items-center gap-2">
                <div className="relative flex-1 sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={orderLookupCode}
                    onChange={(e) => setOrderLookupCode(e.target.value)}
                    placeholder={isEn ? 'Search order code / phone...' : 'Tìm mã đơn hàng / SĐT...'}
                    className={`w-full rounded-xl border py-2.5 pl-9 pr-3 text-xs ${
                      isDark
                        ? 'border-slate-700 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-[#0B192C]'
                    }`}
                  />
                </div>
              </div>
            </div>

            {userRole === 'guest' && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-[#0B192C] p-5 text-white">
                <div className="max-w-xl">
                  <h2 className="text-sm font-bold">
                    {isEn
                      ? 'Sign in with Google to sync your orders across devices'
                      : 'Đăng nhập Google để lưu lịch sử đơn hàng & danh sách yêu thích vĩnh viễn'}
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    {isEn
                      ? 'Guest orders stay visible in this browser session. Google Members unlock automatic cloud sync on Cloudflare D1 verified via Google JWT.'
                      : 'Đơn đặt với tư cách Khách hiển thị trong phiên hiện tại. Thành viên Google được đồng bộ trực tiếp lên Cloudflare D1 bảo mật riêng theo tài khoản.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C8102E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#A50D26]"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{isEn ? 'Sign in with Google' : 'Đăng nhập Google 1 chạm'}</span>
                </button>
              </div>
            )}

            <div className="space-y-4">
              {visibleOrders.map((ord) => {
                const currentIdx = STATUS_TIMELINE.findIndex((s) => s.id === ord.status);
                return (
                  <div key={ord.id} className={`rounded-2xl border p-5 space-y-4 ${cardSurface}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-sm font-extrabold">{ord.orderCode}</p>
                        <p className={`mt-0.5 text-xs ${mutedText}`}>
                          {ord.customerName} · {ord.customerPhone}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-extrabold text-[#C8102E] tabular-nums">
                          {ord.totalVnd.toLocaleString('vi-VN')}đ
                        </p>
                        <p className="text-[11px] uppercase text-slate-400">{ord.paymentMethod}</p>
                      </div>
                    </div>

                    {/* Visual Status Progress */}
                    {ord.status !== 'cancelled' ? (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {STATUS_TIMELINE.map((step, idx) => {
                          const reached = idx <= Math.max(0, currentIdx);
                          return (
                            <div
                              key={step.id}
                              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                                reached
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : isDark
                                    ? 'border-slate-800 bg-slate-800/40 text-slate-500'
                                    : 'border-slate-200 bg-[#F8FAFC] text-slate-400'
                              }`}
                            >
                              <CheckCircle2
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  reached ? 'text-emerald-600' : 'text-slate-300'
                                }`}
                              />
                              <span className="truncate">{isEn ? step.en : step.vi}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs font-semibold text-red-600">
                        {isEn ? 'Order Cancelled' : 'Đơn hàng đã hủy'}
                      </p>
                    )}

                    <div
                      className={`rounded-xl p-3 space-y-1.5 text-xs ${
                        isDark ? 'bg-slate-800/70' : 'bg-[#F8FAFC]'
                      }`}
                    >
                      {ord.items.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2">
                          <span>
                            {item.name} ({item.variant}) ×{' '}
                            <strong className="tabular-nums">{item.quantity}</strong>
                          </span>
                          <span className="font-semibold tabular-nums">
                            {(item.priceVnd * item.quantity).toLocaleString('vi-VN')}đ
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {visibleOrders.length === 0 && (
                <div className={`rounded-2xl border border-dashed p-10 text-center ${cardSurface}`}>
                  <Package className="mx-auto h-8 w-8 text-slate-400" />
                  <p className="mt-3 text-sm font-bold">
                    {isEn ? 'No orders yet' : 'Chưa có đơn hàng nào được ghi nhận'}
                  </p>
                  <p className={`mt-1 text-xs ${mutedText}`}>
                    {isEn
                      ? 'Add any package from the Storefront to experience the slide-over checkout and instant receipt.'
                      : 'Hãy thử thêm 1 gói giải pháp ở Cửa hàng để trải nghiệm luồng đặt hàng trượt và biên nhận tức thì.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('commerce')}
                    className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162a47]"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>{isEn ? 'Browse Storefront' : 'Xem Cửa hàng ngay'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 4: MODULAR CORE ARCHITECTURE & RETENTION TOOLKIT */}
        {activeTab === 'modules' && (
          <div className="space-y-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#C8102E]">
                {isEn ? 'Multi-Layer Plugin Architecture' : 'Kiến trúc Lõi Core Phân tầng Mô-đun'}
              </p>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                {isEn
                  ? 'Reusable Core Modules & User Retention Toolkit'
                  : 'Hệ sinh thái Mô-đun Đa nhu cầu & Bộ Tính năng Giữ chân'}
              </h1>
            </div>

            {/* 6 Core + Extension Plugins */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {plugins.map((plugin) => {
                const isLive = plugin.status === 'live';
                return (
                  <div
                    key={plugin.id}
                    className={`flex flex-col justify-between rounded-2xl border p-5 ${cardSurface}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-bold text-slate-400">
                          MODULE 0{plugin.priorityOrder}
                        </span>
                        <span
                          className={`font-semibold ${
                            isLive ? 'text-emerald-600' : 'text-amber-600'
                          }`}
                        >
                          {isLive
                            ? isEn
                              ? 'Active Live'
                              : 'Đang chạy thật'
                            : isEn
                              ? 'Extension Ready'
                              : 'Khe mở rộng sẵn'}
                        </span>
                      </div>
                      <h2 className="mt-2 font-display text-base font-bold">
                        {plugin.name[lang]}
                      </h2>
                      <p className={`mt-1.5 text-xs leading-relaxed ${mutedText}`}>
                        {plugin.shortDesc[lang]}
                      </p>
                    </div>
                    <div className="mt-4 border-t border-slate-100/80 pt-3 flex items-center justify-between text-[11px]">
                      <span className="font-mono text-slate-400">
                        {plugin.collections.join(', ')}
                      </span>
                      {isLive && (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTab(
                              plugin.id === 'cms'
                                ? 'cms'
                                : plugin.id === 'orders'
                                  ? 'orders'
                                  : 'commerce'
                            )
                          }
                          className="font-semibold text-[#C8102E] hover:underline"
                        >
                          {isEn ? 'Open →' : 'Mở ngay →'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Retention Toolkit Matrix */}
            <section className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${cardSurface}`}>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#C8102E]">
                  {isEn ? 'High-Retention UX Engineering' : 'Bộ Tính năng Giữ chân Người dùng Thực chiến'}
                </p>
                <h2 className="mt-1 font-display text-lg font-bold">
                  {isEn
                    ? '6 Integrated Engagement Capabilities (Zero UI Clutter)'
                    : '6 Tiện ích Giữ chân đã tích hợp sẵn theo mức ưu tiên sử dụng'}
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {RETENTION_TOOLKIT_CATALOG.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-4 space-y-1.5 ${
                      isDark ? 'border-slate-800 bg-slate-800/50' : 'border-slate-200 bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[#C8102E] tabular-nums">
                        #{item.priority} · {item.group[lang]}
                      </span>
                      <span className="font-semibold text-emerald-600">
                        {isEn ? 'Live' : 'Đã tích hợp'}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold">{item.title[lang]}</h3>
                    <p className={`text-xs leading-relaxed ${mutedText}`}>{item.impact[lang]}</p>
                    <p className="text-[11px] text-slate-400">{item.integrationNote[lang]}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* MOBILE BOTTOM NAVIGATION BAR (fixed bottom-0 z-40 h-16, <768px only, 44px+ hitboxes) */}
      <nav
        className={`fixed bottom-0 left-0 right-0 z-40 h-16 md:hidden border-t backdrop-blur-md ${
          isDark
            ? 'border-slate-800 bg-[#0B1120]/95'
            : 'border-slate-200 bg-white/95'
        }`}
        aria-label={isEn ? 'Mobile navigation' : 'Thanh điều hướng di động'}
      >
        <div className="grid h-full grid-cols-4 items-center">
          {(
            [
              { id: 'commerce', label: isEn ? 'Shop' : 'Cửa hàng', icon: ShoppingBag },
              { id: 'cms', label: 'CMS', icon: BookOpen },
              { id: 'orders', label: isEn ? 'Orders' : 'Đơn hàng', icon: Package },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-[#C8102E]'
                    : isDark
                      ? 'text-slate-400'
                      : 'text-slate-500'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setRecentOrderReceipt(null);
              setIsCartDrawerOpen(true);
            }}
            className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 ${
              isCartDrawerOpen
                ? 'text-[#C8102E]'
                : isDark
                  ? 'text-slate-400'
                  : 'text-slate-500'
            }`}
          >
            <div className="relative">
              <ShoppingBag className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C8102E] px-1 text-[10px] font-bold text-white tabular-nums">
                  {cartCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-semibold tracking-tight">
              {isEn ? 'Cart' : 'Giỏ hàng'}
            </span>
          </button>
        </div>
      </nav>

      {/* SLIDE-OVER CART & CHECKOUT DRAWER (z-50) */}
      {isCartDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0B192C]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Cart & Checkout' : 'Giỏ hàng & Thanh toán'}
          onClick={() => setIsCartDrawerOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-white text-[#0B192C] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="font-display text-base font-bold">
                  {recentOrderReceipt
                    ? isEn
                      ? 'Order Confirmed'
                      : 'Xác nhận Đơn hàng'
                    : isEn
                      ? `Shopping Cart (${cartCount})`
                      : `Giỏ hàng (${cartCount})`}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {isEn ? 'Free delivery on orders from 5,000,000đ' : 'Miễn phí triển khai/giao từ 5.000.000đ'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCartDrawerOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Close cart"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {recentOrderReceipt ? (
              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-2">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                  <p className="font-mono text-sm font-extrabold text-[#0B192C]">
                    {recentOrderReceipt.orderCode}
                  </p>
                  <p className="text-xs text-emerald-800">
                    {isEn
                      ? 'Your order has been recorded and synced cleanly.'
                      : 'Đơn hàng của bạn đã được tiếp nhận và đồng bộ vào hệ thống.'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{isEn ? 'Customer' : 'Khách hàng'}</span>
                    <strong>{recentOrderReceipt.customerName}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{isEn ? 'Phone / Zalo' : 'SĐT / Zalo'}</span>
                    <strong>{recentOrderReceipt.customerPhone}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{isEn ? 'Payment' : 'Thanh toán'}</span>
                    <strong className="uppercase">{recentOrderReceipt.paymentMethod}</strong>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-bold">
                    <span>{isEn ? 'Total' : 'Tổng cộng'}</span>
                    <span className="text-[#C8102E] tabular-nums">
                      {recentOrderReceipt.totalVnd.toLocaleString('vi-VN')}đ
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsCartDrawerOpen(false);
                    setActiveTab('orders');
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-[#0B192C] text-xs font-semibold text-white hover:bg-[#162a47]"
                >
                  {isEn ? 'Track My Order →' : 'Theo dõi trạng thái đơn →'}
                </button>
              </div>
            ) : cart.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <ShoppingBag className="h-10 w-10 text-slate-300" />
                <p className="mt-3 text-sm font-bold text-[#0B192C]">
                  {isEn ? 'Your cart is empty' : 'Giỏ hàng đang trống'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {isEn
                    ? 'Pick a package or product from the Storefront to test the full checkout flow.'
                    : 'Chọn sản phẩm hoặc gói giải pháp ở Cửa hàng để kiểm thử trọn vẹn quy trình đặt đơn.'}
                </p>
              </div>
            ) : (
              <form onSubmit={handleCheckoutSubmit} className="flex flex-1 flex-col min-h-0">
                <div className="flex-1 overflow-y-auto p-5 space-y-5">
                  {/* Cart Items */}
                  <div className="space-y-3">
                    {cart.map((item) => (
                      <div
                        key={`${item.productId}-${item.variant}`}
                        className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#0B192C] truncate">{item.name}</p>
                          <p className="text-[11px] text-slate-500">{item.variant}</p>
                          <p className="mt-1 text-xs font-bold text-[#C8102E] tabular-nums">
                            {(item.priceVnd * item.quantity).toLocaleString('vi-VN')}đ
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, item.variant, -1)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:border-[#0B192C]"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, item.variant, 1)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:border-[#0B192C]"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.variant)}
                            className="ml-1 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                            aria-label="Remove item"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Quick Google Auto-fill CTA for Guests */}
                  {!user && (
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2.5 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
                    >
                      <LogIn className="h-3.5 w-3.5 text-[#C8102E]" />
                      <span>
                        {isEn
                          ? 'Sign in with Google to auto-fill & sync order'
                          : 'Đăng nhập Google để tự điền & lưu lịch sử đơn'}
                      </span>
                    </button>
                  )}

                  {/* Customer Info */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-[#0B192C]">
                      {isEn ? 'Recipient Information' : 'Thông tin người đặt'}
                    </p>
                    <input
                      type="text"
                      required
                      value={customerName || user?.displayName || ''}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={isEn ? 'Full name *' : 'Họ và tên *'}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs text-[#0B192C]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder={isEn ? 'Phone / Zalo *' : 'SĐT / Zalo *'}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs text-[#0B192C]"
                      />
                      <input
                        type="email"
                        value={customerEmail || user?.email || ''}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="Email"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs text-[#0B192C]"
                      />
                    </div>
                    <input
                      type="text"
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder={
                        isEn ? 'Address / Company (optional)' : 'Địa chỉ / Doanh nghiệp (nếu có)'
                      }
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs text-[#0B192C]"
                    />
                    <input
                      type="text"
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      placeholder={isEn ? 'Order note...' : 'Ghi chú yêu cầu triển khai...'}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs text-[#0B192C]"
                    />
                  </div>

                  {/* Payment Method */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#0B192C]">
                      {isEn ? 'Payment Method' : 'Phương thức thanh toán'}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'vietqr', label: 'VietQR' },
                          { id: 'bank_transfer', label: isEn ? 'Transfer' : 'Chuyển khoản' },
                          { id: 'cod', label: 'COD' },
                        ] as const
                      ).map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setPaymentMethod(pm.id)}
                          className={`min-h-[40px] rounded-xl border px-2 py-2 text-xs font-semibold ${
                            paymentMethod === pm.id
                              ? 'border-[#C8102E] bg-[#C8102E]/10 text-[#C8102E]'
                              : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          {pm.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {checkoutError && (
                    <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                      {checkoutError}
                    </p>
                  )}
                </div>

                {/* Sticky Checkout Footer */}
                <div className="border-t border-slate-200 bg-[#F8FAFC] p-5 space-y-3">
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>{isEn ? 'Subtotal' : 'Tạm tính'}</span>
                      <span className="tabular-nums">{cartSubtotalVnd.toLocaleString('vi-VN')}đ</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>{isEn ? 'Delivery / Setup' : 'Phí giao / Cài đặt'}</span>
                      <span className="tabular-nums">
                        {shippingFee === 0
                          ? isEn
                            ? 'Free'
                            : 'Miễn phí'
                          : `${shippingFee.toLocaleString('vi-VN')}đ`}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1.5 text-sm font-extrabold text-[#0B192C]">
                      <span>{isEn ? 'Total' : 'Tổng thanh toán'}</span>
                      <span className="text-[#C8102E] tabular-nums">
                        {grandTotal.toLocaleString('vi-VN')}đ
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={placingOrder}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-4 py-3 text-xs font-bold text-white hover:bg-[#A50D26] disabled:opacity-50"
                  >
                    {placingOrder && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {placingOrder
                        ? isEn
                          ? 'Processing Order...'
                          : 'Đang tạo đơn hàng...'
                        : isEn
                          ? 'Confirm & Place Order'
                          : 'Xác nhận Đặt hàng'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* CMS ARTICLE READER DRAWER WITH FULL RICH CONTENT, R2 IMAGES, BLOCKS & FAQ (z-50) */}
      {readingPost && resolvedReadingPost && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0B192C]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setReadingPost(null)}
        >
          <div
            className="flex h-full w-full max-w-3xl flex-col bg-white text-[#0B192C] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Progress Bar */}
            <div className="h-1 w-full bg-slate-100">
              <div
                className="h-full bg-[#C8102E] transition-all duration-150"
                style={{ width: `${readingProgress}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C8102E]">
                  {readingPost.seriesOrder ? `Bài ${String(readingPost.seriesOrder).padStart(2, '0')}/60 · ` : ''}
                  {readingPost.category} · {readingPost.readingMinutes || readingPost.readMinutes}{' '}
                  {isEn ? 'min read' : 'phút đọc'}
                </p>
                <p className="text-xs text-slate-500 truncate flex items-center gap-2">
                  <span>
                    {readingPost.authorName} · {readingProgress}%
                  </span>
                  {loadingReadingPost && <Loader2 className="h-3 w-3 animate-spin text-[#C8102E]" />}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onOpenArticleSlug && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetSlug = readingPost.slug;
                      setReadingPost(null);
                      onOpenArticleSlug(targetSlug);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#0B192C] hover:border-[#0B192C]"
                  >
                    <span>{isEn ? 'Full Page' : 'Mở trang đầy đủ'}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReadingPost(null)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                  aria-label="Close reader"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div
              onScroll={handleReaderScroll}
              className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-5"
            >
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight text-[#0B192C]">
                {resolvedReadingPost.resolvedTitle}
              </h1>
              <p className="rounded-xl bg-[#F8FAFC] p-4 text-sm font-medium text-slate-700 leading-relaxed border border-slate-200/70">
                {resolvedReadingPost.resolvedExcerpt}
              </p>

              {/* Cover Media (1200x630 R2 / DemoWeb0đ Watermark) */}
              {resolvedReadingPost.coverMedia && (
                <CmsR2Figure
                  src={buildR2ImageUrl(
                    resolvedReadingPost.coverMedia.r2Key,
                    resolvedReadingPost.mediaMap,
                    resolvedReadingPost.coverMedia.versionTs,
                  )}
                  alt={resolvedReadingPost.coverMedia.altText || resolvedReadingPost.resolvedTitle}
                  caption={resolvedReadingPost.coverMedia.caption}
                  width={resolvedReadingPost.coverMedia.width}
                  height={resolvedReadingPost.coverMedia.height}
                  isCover
                />
              )}

              {/* Full Rich Markdown + All Inline [img:r2] Figures + Interactive Blocks */}
              <div className="pt-1">
                <CmsMarkdownBody
                  resolvedContent={resolvedReadingPost.resolvedContent}
                  resolvedBlocks={resolvedReadingPost.resolvedBlocks}
                  articleSlug={readingPost.slug}
                  onNavigateHomeWithPreset={(preset, refSlug) => {
                    setReadingPost(null);
                    if (onNavigateHomeWithPreset) {
                      onNavigateHomeWithPreset(preset, refSlug);
                    } else {
                      onExitToIntake();
                    }
                  }}
                />
              </div>

              {!resolvedReadingPost.resolvedBlocks.some((b) => b.type === 'cta-form') && (
                <DynamicEmbedBlockView
                  block={{
                    id: 'drawer-auto-cta',
                    type: 'cta-form',
                    rawTag: '[block:cta-form]',
                    attrs: { preset: readingPost.ctaPreset || 'corporate' },
                    resolvedData: {
                      preset: readingPost.ctaPreset || 'corporate',
                      refSlug: readingPost.slug,
                    },
                  }}
                  articleSlug={readingPost.slug}
                  onNavigateHomeWithPreset={(preset, refSlug) => {
                    setReadingPost(null);
                    if (onNavigateHomeWithPreset) {
                      onNavigateHomeWithPreset(preset, refSlug);
                    } else {
                      onExitToIntake();
                    }
                  }}
                />
              )}

              {/* FAQ Accordion */}
              {resolvedReadingPost.resolvedFaq.length > 0 && (
                <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                  <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#0B192C]">
                    <HelpCircle className="h-4 w-4 text-[#C8102E]" />
                    {isEn ? 'Frequently Asked Questions' : 'Câu hỏi thường gặp'}
                  </h2>
                  <div className="mt-3 divide-y divide-slate-200">
                    {resolvedReadingPost.resolvedFaq.map((faq, idx) => {
                      const isOpen = openDrawerFaqIdx === idx;
                      return (
                        <div key={idx} className="py-2.5">
                          <button
                            type="button"
                            onClick={() => setOpenDrawerFaqIdx(isOpen ? null : idx)}
                            className="flex w-full items-center justify-between gap-3 text-left text-xs sm:text-sm font-bold text-[#0B192C]"
                          >
                            <span>{faq.q}</span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-slate-500 transition ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                              {faq.a}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Prev / Next Navigation inside Drawer */}
              {(resolvedReadingPost.prevPost || resolvedReadingPost.nextPost) && (
                <div className="grid gap-3 pt-4 border-t border-slate-200 sm:grid-cols-2">
                  {resolvedReadingPost.prevPost ? (
                    <button
                      type="button"
                      onClick={() => {
                        const target = cmsPosts.find(
                          (p) => p.slug === resolvedReadingPost.prevPost?.slug,
                        );
                        if (target) handleOpenPost(target);
                        else if (onOpenArticleSlug) {
                          setReadingPost(null);
                          onOpenArticleSlug(resolvedReadingPost.prevPost!.slug);
                        }
                      }}
                      className="flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50 p-3 text-left hover:border-[#0B192C]"
                    >
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
                        <ArrowLeft className="h-3 w-3" /> Bài trước
                      </span>
                      <span className="mt-1 text-xs font-bold text-[#0B192C] line-clamp-2">
                        {cleanCmsPreviewText(resolvedReadingPost.prevPost.title)}
                      </span>
                    </button>
                  ) : (
                    <div />
                  )}
                  {resolvedReadingPost.nextPost && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = cmsPosts.find(
                          (p) => p.slug === resolvedReadingPost.nextPost?.slug,
                        );
                        if (target) handleOpenPost(target);
                        else if (onOpenArticleSlug) {
                          setReadingPost(null);
                          onOpenArticleSlug(resolvedReadingPost.nextPost!.slug);
                        }
                      }}
                      className="flex flex-col items-end rounded-xl border border-slate-200 bg-slate-50 p-3 text-right hover:border-[#C8102E]"
                    >
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#C8102E]">
                        Bài tiếp theo <ArrowRight className="h-3 w-3" />
                      </span>
                      <span className="mt-1 text-xs font-bold text-[#0B192C] line-clamp-2">
                        {cleanCmsPreviewText(resolvedReadingPost.nextPost.title)}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {readingPost.seoTags.length > 0 && (
                <div className="border-t border-slate-200 pt-4 text-xs text-slate-500">
                  <span className="font-semibold text-[#0B192C]">Tags: </span>
                  {readingPost.seoTags.join(' · ')}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* UNIFIED CORNER UTILITY HUB (floats cleanly above Mobile Bottom Bar on mobile!) */}
      <RetentionUtilityHub
        activeScreen={activeTab}
        hasMobileBottomBar={true}
        onNavigateCoreTab={(tab) => setActiveTab(tab)}
        onOpenDemoTemplate={onOpenDemoTemplate}
        onOpenIntakeForm={onExitToIntake}
        onOpenAdminPortal={onOpenAdminPortal}
      />
    </div>
  );
}
