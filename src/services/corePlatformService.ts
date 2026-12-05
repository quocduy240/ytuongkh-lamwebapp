/**
 * Cloudflare D1 + Cloudflare KV Core Platform Service
 * All Core CMS, Storefront Products, Orders, Member Workspaces, and Plugin Registry
 * data are stored strictly in Cloudflare D1 (SQLite) and cached via Cloudflare KV —
 * ZERO Firestore database dependency.
 */

import { auth } from '../lib/firebase';
import type {
  CloudflareDbEngineMode,
  CoreCmsPost,
  CoreOrder,
  CoreOrderStatus,
  CorePluginDescriptor,
  CoreProduct,
  EdgeCorePublicFeedPayload,
  MemberWorkspace,
} from '../types/corePlatform';
import type { Language } from '../types/ideaForm';

const LOCAL_CART_KEY = 'duyvo_core_cart_v1';
const LOCAL_WORKSPACE_KEY = 'duyvo_core_guest_workspace_v1';

async function getBearerHeaders(includeJson = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (includeJson) headers['Content-Type'] = 'application/json';
  const currentUser = auth.currentUser;
  if (currentUser) {
    try {
      const token = await currentUser.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Proceed without token for public endpoints
    }
  }
  return headers;
}

export function sanitizeSlug(input: string): string {
  const normalized = input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return normalized.length >= 2 ? normalized : `bai-viet-${Date.now().toString(36)}`;
}

export function sanitizeSku(input: string): string {
  const cleaned = input
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned.length >= 2 ? cleaned : `SKU-${Date.now().toString(36).toUpperCase()}`;
}

export function generateCoreOrderCode(): string {
  const now = new Date();
  const ym = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${ym}-${rnd}`;
}

export function loadLocalCart<T>(): T[] {
  try {
    const raw = localStorage.getItem(LOCAL_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalCart<T>(items: T[]): void {
  try {
    localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(items.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadGuestWorkspace(): Omit<
  MemberWorkspace,
  'uid' | 'displayName' | 'email' | 'updatedAt'
> {
  try {
    const raw = localStorage.getItem(LOCAL_WORKSPACE_KEY);
    if (!raw) {
      return {
        preferredTheme: 'light',
        wishlistProductIds: [],
        recentlyViewedIds: [],
        savedDemoTemplates: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<MemberWorkspace>;
    return {
      preferredTheme:
        parsed.preferredTheme === 'dark' || parsed.preferredTheme === 'brand'
          ? parsed.preferredTheme
          : 'light',
      wishlistProductIds: Array.isArray(parsed.wishlistProductIds)
        ? parsed.wishlistProductIds.filter((s): s is string => typeof s === 'string').slice(0, 50)
        : [],
      recentlyViewedIds: Array.isArray(parsed.recentlyViewedIds)
        ? parsed.recentlyViewedIds.filter((s): s is string => typeof s === 'string').slice(0, 30)
        : [],
      savedDemoTemplates: Array.isArray(parsed.savedDemoTemplates)
        ? parsed.savedDemoTemplates.filter((s): s is string => typeof s === 'string').slice(0, 20)
        : [],
    };
  } catch {
    return {
      preferredTheme: 'light',
      wishlistProductIds: [],
      recentlyViewedIds: [],
      savedDemoTemplates: [],
    };
  }
}

export function saveGuestWorkspace(
  ws: Omit<MemberWorkspace, 'uid' | 'displayName' | 'email' | 'updatedAt'>
): void {
  try {
    localStorage.setItem(LOCAL_WORKSPACE_KEY, JSON.stringify(ws));
  } catch {
    // Ignore
  }
}

// ============================================================================
// CLOUDFLARE D1 + KV PUBLIC FEED & EDGE CACHE SYNC
// ============================================================================

export async function fetchEdgeCorePublicFeed(): Promise<{
  feed: EdgeCorePublicFeedPayload | null;
  latencyMs: number;
}> {
  const started = performance.now();
  try {
    const res = await fetch('/api/core/public-feed', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    if (!res.ok) return { feed: null, latencyMs };
    const data = (await res.json()) as EdgeCorePublicFeedPayload;
    return { feed: data, latencyMs };
  } catch {
    return { feed: null, latencyMs: Math.max(1, Math.round(performance.now() - started)) };
  }
}

export async function pushCoreFeedToEdgeCache(
  idToken: string,
  payload: {
    posts: CoreCmsPost[];
    products: CoreProduct[];
    plugins: CorePluginDescriptor[];
  }
): Promise<{
  ok: boolean;
  kvPersisted?: boolean;
  dbMode?: CloudflareDbEngineMode;
  version?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/core/public-feed/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        posts: payload.posts.filter((p) => p.status === 'published'),
        products: payload.products.filter((p) => p.status === 'active'),
        plugins: payload.plugins,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      kvPersisted?: boolean;
      dbMode?: CloudflareDbEngineMode;
      version?: string;
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.error || `HTTP ${res.status}` };
    }
    return {
      ok: true,
      kvPersisted: data.kvPersisted,
      dbMode: data.dbMode,
      version: data.version,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error syncing Cloudflare Edge Cache',
    };
  }
}

// ============================================================================
// CLOUDFLARE D1 REST API REPOSITORY CALLS
// ============================================================================

export async function fetchCoreCmsPostsD1(
  includeAdminDrafts: boolean
): Promise<{ posts: CoreCmsPost[]; dbMode?: CloudflareDbEngineMode }> {
  const headers = includeAdminDrafts ? await getBearerHeaders(false) : { Accept: 'application/json' };
  const res = await fetch('/api/core/cms', { method: 'GET', headers });
  if (!res.ok) return { posts: [] };
  const data = (await res.json().catch(() => ({}))) as {
    posts?: CoreCmsPost[];
    dbMode?: CloudflareDbEngineMode;
  };
  return {
    posts: Array.isArray(data.posts) ? data.posts : [],
    dbMode: data.dbMode,
  };
}

export async function saveCoreCmsPostToD1(post: CoreCmsPost): Promise<CoreCmsPost> {
  const headers = await getBearerHeaders(true);
  const res = await fetch('/api/core/cms', {
    method: 'POST',
    headers,
    body: JSON.stringify(post),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    post?: CoreCmsPost;
    error?: string;
  };
  if (!res.ok || !data.post) {
    throw new Error(data.error || `Cloudflare D1 error (HTTP ${res.status})`);
  }
  return data.post;
}

export async function deleteCoreCmsPostFromD1(postId: string): Promise<void> {
  const headers = await getBearerHeaders(false);
  const res = await fetch(`/api/core/cms/${encodeURIComponent(postId)}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || `Cloudflare D1 delete failed (HTTP ${res.status})`);
  }
}

export async function fetchCoreProductsD1(
  includeAdminArchived: boolean
): Promise<{ products: CoreProduct[]; dbMode?: CloudflareDbEngineMode }> {
  const headers = includeAdminArchived
    ? await getBearerHeaders(false)
    : { Accept: 'application/json' };
  const res = await fetch('/api/core/products', { method: 'GET', headers });
  if (!res.ok) return { products: [] };
  const data = (await res.json().catch(() => ({}))) as {
    products?: CoreProduct[];
    dbMode?: CloudflareDbEngineMode;
  };
  return {
    products: Array.isArray(data.products) ? data.products : [],
    dbMode: data.dbMode,
  };
}

export async function saveCoreProductToD1(product: CoreProduct): Promise<CoreProduct> {
  const headers = await getBearerHeaders(true);
  const res = await fetch('/api/core/products', {
    method: 'POST',
    headers,
    body: JSON.stringify(product),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    product?: CoreProduct;
    error?: string;
  };
  if (!res.ok || !data.product) {
    throw new Error(data.error || `Cloudflare D1 error (HTTP ${res.status})`);
  }
  return data.product;
}

export async function deleteCoreProductFromD1(productId: string): Promise<void> {
  const headers = await getBearerHeaders(false);
  const res = await fetch(`/api/core/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || `Cloudflare D1 delete failed (HTTP ${res.status})`);
  }
}

export async function fetchCoreOrdersD1(): Promise<{
  orders: CoreOrder[];
  dbMode?: CloudflareDbEngineMode;
}> {
  const headers = await getBearerHeaders(false);
  if (!headers.Authorization) return { orders: [] };
  const res = await fetch('/api/core/orders', { method: 'GET', headers });
  if (!res.ok) return { orders: [] };
  const data = (await res.json().catch(() => ({}))) as {
    orders?: CoreOrder[];
    dbMode?: CloudflareDbEngineMode;
  };
  return {
    orders: Array.isArray(data.orders) ? data.orders : [],
    dbMode: data.dbMode,
  };
}

export async function createCoreOrderInD1(order: CoreOrder): Promise<CoreOrder> {
  const headers = await getBearerHeaders(true);
  const res = await fetch('/api/core/orders', {
    method: 'POST',
    headers,
    body: JSON.stringify(order),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    order?: CoreOrder;
    error?: string;
  };
  if (!res.ok || !data.order) {
    throw new Error(data.error || `Cloudflare D1 order error (HTTP ${res.status})`);
  }
  return data.order;
}

export async function updateCoreOrderStatusInD1(
  orderId: string,
  nextStatus: CoreOrderStatus,
  note: string
): Promise<CoreOrder> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(`/api/core/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ status: nextStatus, note }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    order?: CoreOrder;
    error?: string;
  };
  if (!res.ok || !data.order) {
    throw new Error(data.error || `Cloudflare D1 status update failed (HTTP ${res.status})`);
  }
  return data.order;
}

export async function fetchMemberWorkspaceD1(): Promise<MemberWorkspace | null> {
  const headers = await getBearerHeaders(false);
  if (!headers.Authorization) return null;
  const res = await fetch('/api/core/workspace', { method: 'GET', headers });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => ({}))) as { workspace?: MemberWorkspace | null };
  return data.workspace ?? null;
}

export async function saveMemberWorkspaceToD1(
  workspace: MemberWorkspace
): Promise<MemberWorkspace | null> {
  const headers = await getBearerHeaders(true);
  if (!headers.Authorization) return null;
  const res = await fetch('/api/core/workspace', {
    method: 'PUT',
    headers,
    body: JSON.stringify(workspace),
  });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => ({}))) as { workspace?: MemberWorkspace | null };
  return data.workspace ?? workspace;
}

export async function fetchCorePluginsD1(): Promise<CorePluginDescriptor[] | null> {
  const res = await fetch('/api/core/plugins', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => ({}))) as { plugins?: CorePluginDescriptor[] };
  return Array.isArray(data.plugins) && data.plugins.length > 0 ? data.plugins : null;
}

export async function saveCorePluginsToD1(
  plugins: CorePluginDescriptor[]
): Promise<CorePluginDescriptor[]> {
  const headers = await getBearerHeaders(true);
  const res = await fetch('/api/core/plugins', {
    method: 'PUT',
    headers,
    body: JSON.stringify({ plugins }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    plugins?: CorePluginDescriptor[];
    error?: string;
  };
  if (!res.ok || !data.plugins) {
    throw new Error(data.error || `Cloudflare D1 plugin save failed (HTTP ${res.status})`);
  }
  return data.plugins;
}

export async function seedCoreSamplePackToD1(payload: {
  posts: CoreCmsPost[];
  products: CoreProduct[];
  orders: CoreOrder[];
  plugins: CorePluginDescriptor[];
}): Promise<{ ok: boolean; dbMode?: CloudflareDbEngineMode; kvPersisted?: boolean; error?: string }> {
  const headers = await getBearerHeaders(true);
  const res = await fetch('/api/core/seed', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    dbMode?: CloudflareDbEngineMode;
    kvPersisted?: boolean;
    error?: string;
  };
  if (!res.ok) {
    return { ok: false, error: data.error || `HTTP ${res.status}` };
  }
  return { ok: true, dbMode: data.dbMode, kvPersisted: data.kvPersisted };
}

// ============================================================================
// SERVER-SIDE GEMINI 4 HYDROGEN CONTEXTUAL QUICK-ASSIST
// ============================================================================

export interface QuickAiAssistResponse {
  ok: boolean;
  reply?: string;
  modelUsed?: string;
  suggestedActions?: Array<{ label: string; actionTarget: string }>;
  error?: string;
}

export async function requestQuickAiAssist(payload: {
  question: string;
  lang: Language;
  activePage: string;
  userRole: string;
  contextSummary: string;
}): Promise<QuickAiAssistResponse> {
  try {
    const res = await fetch('/api/ai/quick-assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as QuickAiAssistResponse;
    if (!res.ok) {
      return { ok: false, error: data.error || `HTTP ${res.status}` };
    }
    return data;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach AI Quick-Assist endpoint',
    };
  }
}
