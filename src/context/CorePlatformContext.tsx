import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { resolveUserRole, signInWithGooglePopup, signOutAdmin } from '../lib/firebase';
import {
  createCoreOrderInD1,
  deleteCoreCmsPostFromD1,
  deleteCoreProductFromD1,
  fetchCoreCmsPostsD1,
  fetchCoreOrdersD1,
  fetchCorePluginsD1,
  fetchCoreProductsD1,
  fetchEdgeCorePublicFeed,
  fetchMemberWorkspaceD1,
  generateCoreOrderCode,
  loadGuestWorkspace,
  loadLocalCart,
  pushCoreFeedToEdgeCache,
  saveCoreCmsPostToD1,
  saveCorePluginsToD1,
  saveCoreProductToD1,
  saveGuestWorkspace,
  saveLocalCart,
  saveMemberWorkspaceToD1,
  seedCoreSamplePackToD1,
  updateCoreOrderStatusInD1,
} from '../services/corePlatformService';
import { ensureCoreD1Bootstrapped } from '../services/cloudflareDataService';
import type {
  CloudflareDbEngineMode,
  CoreCartItem,
  CoreCmsPost,
  CoreOrder,
  CoreOrderStatus,
  CorePaymentMethod,
  CorePluginDescriptor,
  CoreProduct,
  MemberWorkspace,
  UserRole,
} from '../types/corePlatform';
import type { DemoThemeMode } from '../types/demoSandbox';
import { useAppContext } from './AppContext';

export interface EdgeCacheTelemetry {
  source: 'HIT-KV' | 'HIT-MEM' | 'D1-LIVE' | 'LOCAL-SEED';
  dbMode: CloudflareDbEngineMode;
  kvBound: boolean;
  latencyMs: number;
  lastSyncedAt: string;
}

interface CorePlatformContextValue {
  userRole: UserRole;
  signInGoogleMember: () => Promise<void>;
  signOutGoogle: () => Promise<void>;
  cmsPosts: CoreCmsPost[];
  products: CoreProduct[];
  orders: CoreOrder[];
  plugins: CorePluginDescriptor[];
  liveCmsIds: Set<string>;
  liveProductIds: Set<string>;
  liveOrderIds: Set<string>;
  cart: CoreCartItem[];
  cartCount: number;
  cartSubtotalVnd: number;
  addToCart: (product: CoreProduct, variant?: string, qty?: number) => void;
  updateCartQty: (productId: string, variant: string, delta: number) => void;
  removeFromCart: (productId: string, variant: string) => void;
  clearCart: () => void;
  wishlistIds: string[];
  toggleWishlist: (productId: string) => void;
  recentlyViewedIds: string[];
  markRecentlyViewed: (itemId: string) => void;
  preferredTheme: DemoThemeMode;
  setPreferredTheme: (theme: DemoThemeMode) => void;
  memberWorkspace: MemberWorkspace | null;
  edgeCacheTelemetry: EdgeCacheTelemetry;
  refreshFromCloudflareD1: () => Promise<void>;
  placeOrder: (input: {
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    shippingAddress: string;
    note: string;
    paymentMethod: CorePaymentMethod;
  }) => Promise<CoreOrder>;
  saveCmsPost: (post: CoreCmsPost) => Promise<void>;
  deleteCmsPost: (postId: string) => Promise<void>;
  saveProduct: (product: CoreProduct) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  updateOrderStatus: (orderId: string, status: CoreOrderStatus, note?: string) => Promise<void>;
  togglePluginEnabled: (pluginId: CorePluginDescriptor['id']) => Promise<void>;
  syncEdgeCacheNow: () => Promise<{ ok: boolean; kvPersisted?: boolean; error?: string }>;
  loadSampleCorePack: () => Promise<void>;
  ensureCoreHydrated: () => void;
  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: (open: boolean) => void;
  isCartDrawerOpen: boolean;
  setIsCartDrawerOpen: (open: boolean) => void;
}

function shouldHydrateCoreOnInitialLoad(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const pathname = window.location.pathname.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    return (
      pathname.startsWith('/core') ||
      pathname.startsWith('/bai-viet') ||
      pathname.startsWith('/admin') ||
      Boolean(params.get('core')) ||
      params.get('admin') === 'true'
    );
  } catch {
    return false;
  }
}

const CorePlatformContext = createContext<CorePlatformContextValue | null>(null);

export function CorePlatformProvider({ children }: { children: ReactNode }) {
  const { user, isAdmin, isMockModeActive } = useAppContext();
  const userRole: UserRole = useMemo(() => resolveUserRole(user), [user]);

  const [d1Posts, setD1Posts] = useState<CoreCmsPost[]>([]);
  const [d1Products, setD1Products] = useState<CoreProduct[]>([]);
  const [d1Orders, setD1Orders] = useState<CoreOrder[]>([]);
  const [d1Plugins, setD1Plugins] = useState<CorePluginDescriptor[] | null>(null);
  const [d1Loaded, setD1Loaded] = useState(false);

  const [coreHydrated, setCoreHydrated] = useState<boolean>(() => shouldHydrateCoreOnInitialLoad());
  const [localSamplePosts, setLocalSamplePosts] = useState<CoreCmsPost[]>([]);
  const [localSampleProducts, setLocalSampleProducts] = useState<CoreProduct[]>([]);
  const [localOrders, setLocalOrders] = useState<CoreOrder[]>([]);
  const [localPlugins, setLocalPlugins] = useState<CorePluginDescriptor[]>([]);

  const [edgeTelemetry, setEdgeTelemetry] = useState<EdgeCacheTelemetry>({
    source: 'LOCAL-SEED',
    dbMode: 'local-d1-sqlite',
    kvBound: false,
    latencyMs: 12,
    lastSyncedAt: new Date().toISOString(),
  });

  const [cart, setCart] = useState<CoreCartItem[]>(() => loadLocalCart<CoreCartItem>());
  const [guestWs, setGuestWs] = useState(() => loadGuestWorkspace());
  const [memberWorkspace, setMemberWorkspace] = useState<MemberWorkspace | null>(null);

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);

  const mergedOnSignInRef = useRef<string | null>(null);
  const defaultsLoadedRef = useRef(false);

  const ensureCoreHydrated = useCallback(() => {
    setCoreHydrated(true);
  }, []);

  const loadDefaultsModule = useCallback(async () => {
    const mod = await import('../data/corePlatformDefaults');
    if (!defaultsLoadedRef.current) {
      defaultsLoadedRef.current = true;
      setLocalSamplePosts((prev) => (prev.length > 0 ? prev : mod.DEFAULT_CORE_CMS_POSTS));
      setLocalSampleProducts((prev) => (prev.length > 0 ? prev : mod.DEFAULT_CORE_PRODUCTS));
      setLocalOrders((prev) => (prev.length > 0 ? prev : mod.DEFAULT_CORE_ORDERS));
      setLocalPlugins((prev) => (prev.length > 0 ? prev : mod.CORE_PLUGIN_REGISTRY_DEFAULTS));
    }
    return mod;
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K for Global Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Load Cloudflare D1 + Cloudflare KV state (RBAC-aware)
  const refreshFromCloudflareD1 = useCallback(async () => {
    const { feed, latencyMs } = await fetchEdgeCorePublicFeed();
    if (feed) {
      if (Array.isArray(feed.posts) && feed.posts.length > 0) {
        setD1Posts(feed.posts);
      }
      if (Array.isArray(feed.products) && feed.products.length > 0) {
        setD1Products(feed.products);
      }
      if (Array.isArray(feed.plugins) && feed.plugins.length > 0) {
        setD1Plugins(feed.plugins);
      }
      setEdgeTelemetry({
        source:
          feed.cacheStatus === 'HIT-KV' ||
          feed.cacheStatus === 'HIT-MEM' ||
          feed.cacheStatus === 'D1-LIVE'
            ? feed.cacheStatus
            : 'LOCAL-SEED',
        dbMode: feed.dbMode || 'local-d1-sqlite',
        kvBound: Boolean(feed.kvBound),
        latencyMs,
        lastSyncedAt: feed.syncedAt || new Date().toISOString(),
      });
    }

    // Fetch live D1 CMS & Products (Admin gets drafts/archived too)
    try {
      let [cmsRes, prodRes, pluginsRes] = await Promise.all([
        fetchCoreCmsPostsD1(isAdmin),
        fetchCoreProductsD1(isAdmin),
        fetchCorePluginsD1(),
      ]);

      // One-time Admin-authenticated idempotent bootstrap: if Cloudflare D1 has never been initialized yet,
      // materialize the initial articles/products/plugins as real editable/deletable D1 rows once.
      if (isAdmin && cmsRes.posts.length === 0 && prodRes.products.length === 0) {
        const defaults = await loadDefaultsModule();
        const seeded = await ensureCoreD1Bootstrapped({
          posts: defaults.DEFAULT_CORE_CMS_POSTS,
          products: defaults.DEFAULT_CORE_PRODUCTS,
          plugins: defaults.CORE_PLUGIN_REGISTRY_DEFAULTS,
        });
        if (seeded.seededNow) {
          [cmsRes, prodRes, pluginsRes] = await Promise.all([
            fetchCoreCmsPostsD1(isAdmin),
            fetchCoreProductsD1(isAdmin),
            fetchCorePluginsD1(),
          ]);
        }
      }

      setD1Posts(cmsRes.posts);
      setD1Products(prodRes.products);
      setD1Loaded(cmsRes.posts.length > 0 || prodRes.products.length > 0 || isAdmin);
      if (pluginsRes && pluginsRes.length > 0) {
        setD1Plugins(pluginsRes);
      }
      if (cmsRes.dbMode || prodRes.dbMode) {
        setEdgeTelemetry((prev) => ({
          ...prev,
          source: prev.kvBound ? 'HIT-KV' : 'D1-LIVE',
          dbMode: cmsRes.dbMode || prodRes.dbMode || prev.dbMode,
        }));
      }
    } catch {
      // Keep cached feed/samples smoothly if network/edge temporarily unavailable
    }

    // Authenticated orders & workspace strictly scoped by Google JWT on Cloudflare D1
    if (userRole === 'admin' || userRole === 'member') {
      try {
        const [ordRes, wsRes] = await Promise.all([
          fetchCoreOrdersD1(),
          fetchMemberWorkspaceD1(),
        ]);
        setD1Orders(ordRes.orders);
        setMemberWorkspace(wsRes);
      } catch {
        setD1Orders([]);
      }
    } else {
      setD1Orders([]);
      setMemberWorkspace(null);
    }
  }, [isAdmin, userRole, loadDefaultsModule]);

  // Activate Core hydration automatically when Admin, Member, or Command Palette opens
  useEffect(() => {
    if (isAdmin || Boolean(user?.uid) || isCommandPaletteOpen) {
      setCoreHydrated(true);
    }
  }, [isAdmin, user?.uid, isCommandPaletteOpen]);

  // Only load the 60-article defaults pack & D1 feed once Core/Articles/Admin/CommandPalette is active
  useEffect(() => {
    if (!coreHydrated) return;
    void loadDefaultsModule();
    void refreshFromCloudflareD1();
  }, [coreHydrated, loadDefaultsModule, refreshFromCloudflareD1, user?.uid]);

  // Auto-merge local guest wishlist/history into Google Member Cloudflare D1 workspace on sign-in
  useEffect(() => {
    if (!user || !user.emailVerified) {
      mergedOnSignInRef.current = null;
      return;
    }
    if (mergedOnSignInRef.current === user.uid) return;
    mergedOnSignInRef.current = user.uid;

    const mergedWishlist = Array.from(
      new Set([...(memberWorkspace?.wishlistProductIds || []), ...guestWs.wishlistProductIds])
    ).slice(0, 50);
    const mergedRecent = Array.from(
      new Set([...(memberWorkspace?.recentlyViewedIds || []), ...guestWs.recentlyViewedIds])
    ).slice(0, 30);
    const mergedDemos = Array.from(
      new Set([...(memberWorkspace?.savedDemoTemplates || []), ...guestWs.savedDemoTemplates])
    ).slice(0, 20);

    const nextWs: MemberWorkspace = {
      uid: user.uid,
      displayName: user.displayName || user.email?.split('@')[0] || 'Thành viên',
      email: user.email || '',
      preferredTheme: memberWorkspace?.preferredTheme || guestWs.preferredTheme,
      wishlistProductIds: mergedWishlist,
      recentlyViewedIds: mergedRecent,
      savedDemoTemplates: mergedDemos,
      updatedAt: new Date().toISOString(),
    };
    void saveMemberWorkspaceToD1(nextWs)
      .then((saved) => {
        if (saved) setMemberWorkspace(saved);
      })
      .catch(() => {
        // Non-blocking D1 merge
      });
  }, [user, memberWorkspace, guestWs]);

  // Persist cart locally
  useEffect(() => {
    saveLocalCart(cart);
  }, [cart]);

  const liveCmsIds = useMemo(() => new Set(d1Posts.map((p) => p.id)), [d1Posts]);
  const liveProductIds = useMemo(() => new Set(d1Products.map((p) => p.id)), [d1Products]);
  const liveOrderIds = useMemo(() => new Set(d1Orders.map((o) => o.id)), [d1Orders]);

  const cmsPosts = useMemo(() => {
    if (!d1Loaded || isMockModeActive) {
      const seen = new Set(d1Posts.map((b) => b.id));
      const extras = localSamplePosts.filter((s) => !seen.has(s.id));
      const combined = [...d1Posts, ...extras];
      return isAdmin ? combined : combined.filter((p) => p.status === 'published');
    }
    return isAdmin ? d1Posts : d1Posts.filter((p) => p.status === 'published');
  }, [d1Loaded, d1Posts, localSamplePosts, isMockModeActive, isAdmin]);

  const products = useMemo(() => {
    if (!d1Loaded || isMockModeActive) {
      const seen = new Set(d1Products.map((b) => b.id));
      const extras = localSampleProducts.filter((s) => !seen.has(s.id));
      const combined = [...d1Products, ...extras];
      return isAdmin ? combined : combined.filter((p) => p.status === 'active');
    }
    return isAdmin ? d1Products : d1Products.filter((p) => p.status === 'active');
  }, [d1Loaded, d1Products, localSampleProducts, isMockModeActive, isAdmin]);

  const orders = useMemo(() => {
    const seen = new Set(d1Orders.map((o) => o.id));
    const filteredLocal = localOrders.filter((o) => {
      if (seen.has(o.id)) return false;
      if (userRole === 'admin') return isMockModeActive || !o.isSample;
      if (userRole === 'member' && user?.uid) {
        return o.memberUid === user.uid || (isMockModeActive && o.isSample);
      }
      return !o.isSample;
    });
    return [...d1Orders, ...filteredLocal].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }, [d1Orders, localOrders, userRole, user?.uid, isMockModeActive]);

  const plugins = useMemo(() => {
    return d1Plugins && d1Plugins.length > 0 ? d1Plugins : localPlugins;
  }, [d1Plugins, localPlugins]);

  const persistWorkspacePatch = useCallback(
    (patch: Partial<Omit<MemberWorkspace, 'uid' | 'displayName' | 'email' | 'updatedAt'>>) => {
      const nextLocal = {
        ...guestWs,
        ...patch,
      };
      setGuestWs(nextLocal);
      saveGuestWorkspace(nextLocal);

      if (user && user.emailVerified) {
        const nextCloud: MemberWorkspace = {
          uid: user.uid,
          displayName: user.displayName || user.email?.split('@')[0] || 'Thành viên',
          email: user.email || '',
          preferredTheme:
            patch.preferredTheme ?? memberWorkspace?.preferredTheme ?? nextLocal.preferredTheme,
          wishlistProductIds:
            patch.wishlistProductIds ??
            memberWorkspace?.wishlistProductIds ??
            nextLocal.wishlistProductIds,
          recentlyViewedIds:
            patch.recentlyViewedIds ??
            memberWorkspace?.recentlyViewedIds ??
            nextLocal.recentlyViewedIds,
          savedDemoTemplates:
            patch.savedDemoTemplates ??
            memberWorkspace?.savedDemoTemplates ??
            nextLocal.savedDemoTemplates,
          updatedAt: new Date().toISOString(),
        };
        setMemberWorkspace(nextCloud);
        void saveMemberWorkspaceToD1(nextCloud).catch(() => {});
      }
    },
    [guestWs, user, memberWorkspace]
  );

  const wishlistIds = memberWorkspace?.wishlistProductIds ?? guestWs.wishlistProductIds;
  const recentlyViewedIds = memberWorkspace?.recentlyViewedIds ?? guestWs.recentlyViewedIds;
  const preferredTheme = memberWorkspace?.preferredTheme ?? guestWs.preferredTheme;

  const toggleWishlist = useCallback(
    (productId: string) => {
      const exists = wishlistIds.includes(productId);
      const next = exists
        ? wishlistIds.filter((id) => id !== productId)
        : [productId, ...wishlistIds].slice(0, 50);
      persistWorkspacePatch({ wishlistProductIds: next });
    },
    [wishlistIds, persistWorkspacePatch]
  );

  const markRecentlyViewed = useCallback(
    (itemId: string) => {
      const next = [itemId, ...recentlyViewedIds.filter((id) => id !== itemId)].slice(0, 30);
      persistWorkspacePatch({ recentlyViewedIds: next });
    },
    [recentlyViewedIds, persistWorkspacePatch]
  );

  const setPreferredTheme = useCallback(
    (theme: DemoThemeMode) => {
      persistWorkspacePatch({ preferredTheme: theme });
    },
    [persistWorkspacePatch]
  );

  const addToCart = useCallback((product: CoreProduct, variant?: string, qty = 1) => {
    const chosenVariant = variant || product.variants[0] || 'Tiêu chuẩn';
    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.variant === chosenVariant
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(99, next[idx].quantity + qty),
        };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          variant: chosenVariant,
          priceVnd: product.priceVnd,
          quantity: Math.max(1, qty),
        },
      ];
    });
  }, []);

  const updateCartQty = useCallback((productId: string, variant: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.variant === variant
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((productId: string, variant: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variant === variant))
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);
  const cartSubtotalVnd = useMemo(
    () => cart.reduce((acc, item) => acc + item.priceVnd * item.quantity, 0),
    [cart]
  );

  const syncEdgeCacheNow = useCallback(async () => {
    if (!user || !isAdmin) {
      return { ok: false, error: 'Cần quyền Admin để làm mới Cloudflare KV Edge Cache.' };
    }
    const token = await user.getIdToken();
    const res = await pushCoreFeedToEdgeCache(token, {
      posts: cmsPosts,
      products,
      plugins,
    });
    if (res.ok) {
      setEdgeTelemetry((prev) => ({
        ...prev,
        source: res.kvPersisted ? 'HIT-KV' : 'HIT-MEM',
        dbMode: res.dbMode || prev.dbMode,
        kvBound: Boolean(res.kvPersisted || prev.kvBound),
        latencyMs: 14,
        lastSyncedAt: new Date().toISOString(),
      }));
    }
    return res;
  }, [user, isAdmin, cmsPosts, products, plugins]);

  const placeOrder = useCallback(
    async (input: {
      customerName: string;
      customerPhone: string;
      customerEmail: string;
      shippingAddress: string;
      note: string;
      paymentMethod: CorePaymentMethod;
    }): Promise<CoreOrder> => {
      const nowIso = new Date().toISOString();
      const orderCode = generateCoreOrderCode();
      const subtotal = cart.reduce((acc, item) => acc + item.priceVnd * item.quantity, 0);
      const shippingFee = subtotal >= 5000000 ? 0 : 35000;
      const draftOrder: CoreOrder = {
        id: `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        orderCode,
        memberUid: user && user.emailVerified ? user.uid : '',
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        customerEmail: input.customerEmail.trim(),
        shippingAddress: input.shippingAddress.trim(),
        note: input.note.trim(),
        items: cart,
        subtotalVnd: subtotal,
        shippingFeeVnd: shippingFee,
        totalVnd: subtotal + shippingFee,
        paymentMethod: input.paymentMethod,
        status: 'pending',
        statusHistory: [
          {
            status: 'pending',
            at: nowIso,
            note:
              user && user.emailVerified
                ? 'Đặt hàng bởi Thành viên Google (Cloudflare D1)'
                : 'Đặt hàng nhanh từ Storefront (Cloudflare D1)',
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const savedOrder = await createCoreOrderInD1(draftOrder);
      setD1Orders((prev) => [savedOrder, ...prev.filter((o) => o.id !== savedOrder.id)]);
      setLocalOrders((prev) => [savedOrder, ...prev.filter((o) => o.id !== savedOrder.id)]);
      setCart([]);
      return savedOrder;
    },
    [cart, user]
  );

  const saveCmsPost = useCallback(
    async (post: CoreCmsPost) => {
      const saved = isAdmin ? await saveCoreCmsPostToD1(post) : post;
      setD1Posts((prev) => {
        const idx = prev.findIndex((p) => p.id === saved.id);
        return idx >= 0 ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
      });
      setLocalSamplePosts((prev) => prev.filter((p) => p.id !== saved.id));
      setEdgeTelemetry((prev) => ({
        ...prev,
        source: prev.kvBound ? 'HIT-KV' : 'D1-LIVE',
        lastSyncedAt: new Date().toISOString(),
      }));
    },
    [isAdmin]
  );

  const deleteCmsPost = useCallback(
    async (postId: string) => {
      if (isAdmin) {
        await deleteCoreCmsPostFromD1(postId);
      }
      setD1Posts((prev) => prev.filter((p) => p.id !== postId));
      setLocalSamplePosts((prev) => prev.filter((p) => p.id !== postId));
    },
    [isAdmin]
  );

  const saveProduct = useCallback(
    async (product: CoreProduct) => {
      const saved = isAdmin ? await saveCoreProductToD1(product) : product;
      setD1Products((prev) => {
        const idx = prev.findIndex((p) => p.id === saved.id);
        return idx >= 0 ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
      });
      setLocalSampleProducts((prev) => prev.filter((p) => p.id !== saved.id));
      setEdgeTelemetry((prev) => ({
        ...prev,
        source: prev.kvBound ? 'HIT-KV' : 'D1-LIVE',
        lastSyncedAt: new Date().toISOString(),
      }));
    },
    [isAdmin]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      if (isAdmin) {
        await deleteCoreProductFromD1(productId);
      }
      setD1Products((prev) => prev.filter((p) => p.id !== productId));
      setLocalSampleProducts((prev) => prev.filter((p) => p.id !== productId));
    },
    [isAdmin]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: CoreOrderStatus, note?: string) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;
      if (isAdmin && liveOrderIds.has(orderId)) {
        const updated = await updateCoreOrderStatusInD1(orderId, status, note || '');
        setD1Orders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
        setLocalOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
        return;
      }
      const nextHistory = [
        ...target.statusHistory,
        {
          status,
          at: new Date().toISOString(),
          note: note?.trim() || `Chuyển trạng thái sang ${status}`,
        },
      ];
      setLocalOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, status, statusHistory: nextHistory, updatedAt: new Date().toISOString() }
            : o
        )
      );
    },
    [orders, isAdmin, liveOrderIds]
  );

  const togglePluginEnabled = useCallback(
    async (pluginId: CorePluginDescriptor['id']) => {
      const next = plugins.map((p) =>
        p.id === pluginId && p.status === 'live' ? { ...p, enabled: !p.enabled } : p
      );
      setLocalPlugins(next);
      if (isAdmin) {
        const saved = await saveCorePluginsToD1(next);
        setD1Plugins(saved);
      }
    },
    [plugins, isAdmin]
  );

  const loadSampleCorePack = useCallback(async () => {
    setCoreHydrated(true);
    const defaults = await loadDefaultsModule();
    setLocalSamplePosts(defaults.DEFAULT_CORE_CMS_POSTS);
    setLocalSampleProducts(defaults.DEFAULT_CORE_PRODUCTS);
    setLocalOrders(defaults.DEFAULT_CORE_ORDERS);
    setLocalPlugins(defaults.CORE_PLUGIN_REGISTRY_DEFAULTS);

    if (isAdmin) {
      const res = await seedCoreSamplePackToD1({
        posts: defaults.DEFAULT_CORE_CMS_POSTS,
        products: defaults.DEFAULT_CORE_PRODUCTS,
        orders: defaults.DEFAULT_CORE_ORDERS,
        plugins: defaults.CORE_PLUGIN_REGISTRY_DEFAULTS,
      });
      if (res.ok) {
        await refreshFromCloudflareD1();
      }
    }
  }, [isAdmin, loadDefaultsModule, refreshFromCloudflareD1]);

  const signInGoogleMember = useCallback(async () => {
    await signInWithGooglePopup();
  }, []);

  const signOutGoogle = useCallback(async () => {
    await signOutAdmin();
  }, []);

  const value = useMemo<CorePlatformContextValue>(
    () => ({
      userRole,
      signInGoogleMember,
      signOutGoogle,
      cmsPosts,
      products,
      orders,
      plugins,
      liveCmsIds,
      liveProductIds,
      liveOrderIds,
      cart,
      cartCount,
      cartSubtotalVnd,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      wishlistIds,
      toggleWishlist,
      recentlyViewedIds,
      markRecentlyViewed,
      preferredTheme,
      setPreferredTheme,
      memberWorkspace,
      edgeCacheTelemetry: edgeTelemetry,
      refreshFromCloudflareD1,
      placeOrder,
      saveCmsPost,
      deleteCmsPost,
      saveProduct,
      deleteProduct,
      updateOrderStatus,
      togglePluginEnabled,
      syncEdgeCacheNow,
      loadSampleCorePack,
      ensureCoreHydrated,
      isCommandPaletteOpen,
      setIsCommandPaletteOpen,
      isCartDrawerOpen,
      setIsCartDrawerOpen,
    }),
    [
      userRole,
      signInGoogleMember,
      signOutGoogle,
      cmsPosts,
      products,
      orders,
      plugins,
      liveCmsIds,
      liveProductIds,
      liveOrderIds,
      cart,
      cartCount,
      cartSubtotalVnd,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      wishlistIds,
      toggleWishlist,
      recentlyViewedIds,
      markRecentlyViewed,
      preferredTheme,
      setPreferredTheme,
      memberWorkspace,
      edgeTelemetry,
      refreshFromCloudflareD1,
      placeOrder,
      saveCmsPost,
      deleteCmsPost,
      saveProduct,
      deleteProduct,
      updateOrderStatus,
      togglePluginEnabled,
      syncEdgeCacheNow,
      loadSampleCorePack,
      ensureCoreHydrated,
      isCommandPaletteOpen,
      isCartDrawerOpen,
    ]
  );

  return <CorePlatformContext.Provider value={value}>{children}</CorePlatformContext.Provider>;
}

export function useCorePlatform() {
  const ctx = useContext(CorePlatformContext);
  if (!ctx) throw new Error('useCorePlatform must be used within CorePlatformProvider');
  return ctx;
}
