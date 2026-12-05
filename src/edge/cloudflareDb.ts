/**
 * Cloudflare D1 Relational Database Layer (Web-Standards Pure)
 * Works identically on:
 *  1. Cloudflare Workers Native D1 Binding (`env.CORE_DB`)
 *  2. Remote Cloudflare D1 HTTP API (`CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_D1_DATABASE_ID`)
 *  3. Local Node 22 SQLite D1-Compatible Adapter (`src/server/localD1Sqlite.ts`)
 *
 * Every query uses strictly parameterized bindings (`?` placeholders) — zero string interpolation.
 */

import type {
  CoreCmsPost,
  CoreOrder,
  CoreOrderStatus,
  CorePaymentMethod,
  CorePluginDescriptor,
  CoreProduct,
  MemberWorkspace,
} from '../types/corePlatform.ts';

export type CloudflareDbEngineMode =
  | 'cloudflare-d1-binding'
  | 'cloudflare-d1-rest'
  | 'local-d1-sqlite';

export interface D1ExecResult<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta?: Record<string, unknown>;
}

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  all<T = Record<string, unknown>>(): Promise<D1ExecResult<T>>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<D1ExecResult>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

/**
 * Remote Cloudflare D1 HTTP API Adapter.
 * Uses Cloudflare's official `/d1/database/{databaseId}/query` endpoint with parameterized `params`.
 */
export function createCloudflareD1RestAdapter(
  accountId: string,
  apiToken: string,
  databaseId: string
): D1DatabaseLike {
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    accountId.trim()
  )}/d1/database/${encodeURIComponent(databaseId.trim())}/query`;
  const token = apiToken.trim();

  async function executeQuery<T = Record<string, unknown>>(
    sql: string,
    params: unknown[]
  ): Promise<D1ExecResult<T>> {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sql, params }),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
      result?: Array<{
        results?: T[];
        success?: boolean;
        meta?: Record<string, unknown>;
      }>;
    };

    if (!resp.ok || !data.success) {
      const msg =
        data.errors?.map((e) => e.message).filter(Boolean).join('; ') ||
        `Cloudflare D1 HTTP ${resp.status}`;
      throw new Error(msg);
    }

    const firstBatch = Array.isArray(data.result) ? data.result[0] : undefined;
    return {
      results: Array.isArray(firstBatch?.results) ? firstBatch.results : [],
      success: firstBatch?.success !== false,
      meta: firstBatch?.meta,
    };
  }

  return {
    prepare(query: string): D1PreparedStatementLike {
      let boundParams: unknown[] = [];
      const stmt: D1PreparedStatementLike = {
        bind(...values: unknown[]) {
          boundParams = values;
          return stmt;
        },
        async all<T = Record<string, unknown>>() {
          return executeQuery<T>(query, boundParams);
        },
        async first<T = Record<string, unknown>>() {
          const res = await executeQuery<T>(query, boundParams);
          return res.results[0] ?? null;
        },
        async run() {
          return executeQuery(query, boundParams);
        },
      };
      return stmt;
    },
  };
}

const INITIALIZED_DBS = new WeakSet<D1DatabaseLike>();

const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS core_cms_posts (
    id TEXT PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    excerpt TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Chung',
    cover_tone TEXT NOT NULL DEFAULT 'from-[#0B192C] to-[#1E3A5F]',
    read_minutes INTEGER NOT NULL DEFAULT 3,
    status TEXT NOT NULL DEFAULT 'draft',
    seo_tags_json TEXT NOT NULL DEFAULT '[]',
    author_name TEXT NOT NULL DEFAULT 'Duy Võ Studio',
    updated_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_core_cms_posts_status_updated ON core_cms_posts (status, updated_at DESC)`,
  `CREATE TABLE IF NOT EXISTS core_products (
    id TEXT PRIMARY KEY NOT NULL,
    sku TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Dịch vụ',
    price_vnd INTEGER NOT NULL DEFAULT 0,
    compare_at_vnd INTEGER NOT NULL DEFAULT 0,
    stock INTEGER NOT NULL DEFAULT 0,
    variants_json TEXT NOT NULL DEFAULT '["Tiêu chuẩn"]',
    accent_tone TEXT NOT NULL DEFAULT '#0B192C',
    short_desc TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active',
    featured INTEGER NOT NULL DEFAULT 0,
    updated_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_core_products_status_featured ON core_products (status, featured DESC, updated_at DESC)`,
  `CREATE TABLE IF NOT EXISTS core_orders (
    id TEXT PRIMARY KEY NOT NULL,
    order_code TEXT NOT NULL UNIQUE,
    member_uid TEXT NOT NULL DEFAULT '',
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_email TEXT NOT NULL DEFAULT '',
    shipping_address TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    subtotal_vnd INTEGER NOT NULL DEFAULT 0,
    shipping_fee_vnd INTEGER NOT NULL DEFAULT 0,
    total_vnd INTEGER NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT 'vietqr',
    status TEXT NOT NULL DEFAULT 'pending',
    status_history_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_core_orders_member_created ON core_orders (member_uid, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_core_orders_status_created ON core_orders (status, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS member_workspaces (
    uid TEXT PRIMARY KEY NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    preferred_theme TEXT NOT NULL DEFAULT 'light',
    wishlist_product_ids_json TEXT NOT NULL DEFAULT '[]',
    recently_viewed_ids_json TEXT NOT NULL DEFAULT '[]',
    saved_demo_templates_json TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS core_plugin_registry (
    registry_id TEXT PRIMARY KEY NOT NULL,
    schema_version INTEGER NOT NULL DEFAULT 1,
    plugins_json TEXT NOT NULL DEFAULT '[]',
    updated_by TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  )`,
];

export async function ensureCoreD1Schema(db: D1DatabaseLike): Promise<void> {
  if (INITIALIZED_DBS.has(db)) return;
  for (const sql of SCHEMA_STATEMENTS) {
    await db.prepare(sql).run();
  }
  INITIALIZED_DBS.add(db);
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapRowToCmsPost(row: Record<string, unknown>): CoreCmsPost {
  return {
    id: String(row.id || ''),
    slug: String(row.slug || row.id || ''),
    title: String(row.title || ''),
    excerpt: String(row.excerpt || ''),
    content: String(row.content || ''),
    category: String(row.category || 'Chung'),
    coverTone: String(row.cover_tone || 'from-[#0B192C] to-[#1E3A5F]'),
    readMinutes: Math.max(1, Number(row.read_minutes) || 3),
    status: row.status === 'published' ? 'published' : 'draft',
    seoTags: safeJsonParse<string[]>(row.seo_tags_json, []),
    authorName: String(row.author_name || 'Duy Võ Studio'),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapRowToProduct(row: Record<string, unknown>): CoreProduct {
  return {
    id: String(row.id || ''),
    sku: String(row.sku || ''),
    name: String(row.name || ''),
    category: String(row.category || 'Dịch vụ'),
    priceVnd: Math.max(0, Math.round(Number(row.price_vnd) || 0)),
    compareAtVnd: Math.max(0, Math.round(Number(row.compare_at_vnd) || 0)),
    stock: Math.max(0, Math.round(Number(row.stock) || 0)),
    variants: safeJsonParse<string[]>(row.variants_json, ['Tiêu chuẩn']),
    accentTone: String(row.accent_tone || '#0B192C'),
    shortDesc: String(row.short_desc || ''),
    status: row.status === 'archived' ? 'archived' : 'active',
    featured: Number(row.featured) === 1 || row.featured === true,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapRowToOrder(row: Record<string, unknown>): CoreOrder {
  const pm = row.payment_method;
  const paymentMethod: CorePaymentMethod =
    pm === 'cod' || pm === 'bank_transfer' ? pm : 'vietqr';
  const st = row.status;
  const status: CoreOrderStatus =
    st === 'confirmed' || st === 'shipping' || st === 'completed' || st === 'cancelled'
      ? st
      : 'pending';

  return {
    id: String(row.id || ''),
    orderCode: String(row.order_code || ''),
    memberUid: String(row.member_uid || ''),
    customerName: String(row.customer_name || ''),
    customerPhone: String(row.customer_phone || ''),
    customerEmail: String(row.customer_email || ''),
    shippingAddress: String(row.shipping_address || ''),
    note: String(row.note || ''),
    items: safeJsonParse<CoreOrder['items']>(row.items_json, []),
    subtotalVnd: Math.max(0, Math.round(Number(row.subtotal_vnd) || 0)),
    shippingFeeVnd: Math.max(0, Math.round(Number(row.shipping_fee_vnd) || 0)),
    totalVnd: Math.max(0, Math.round(Number(row.total_vnd) || 0)),
    paymentMethod,
    status,
    statusHistory: safeJsonParse<CoreOrder['statusHistory']>(row.status_history_json, []),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

// ============================================================================
// CMS POSTS
// ============================================================================

export async function listCoreCmsPostsD1(
  db: D1DatabaseLike,
  includeDrafts: boolean
): Promise<CoreCmsPost[]> {
  await ensureCoreD1Schema(db);
  const res = includeDrafts
    ? await db
        .prepare(`SELECT * FROM core_cms_posts ORDER BY updated_at DESC LIMIT 100`)
        .all<Record<string, unknown>>()
    : await db
        .prepare(
          `SELECT * FROM core_cms_posts WHERE status = ? ORDER BY updated_at DESC LIMIT 60`
        )
        .bind('published')
        .all<Record<string, unknown>>();
  return res.results.map(mapRowToCmsPost);
}

export async function upsertCoreCmsPostD1(
  db: D1DatabaseLike,
  post: CoreCmsPost,
  updatedBy: string
): Promise<CoreCmsPost> {
  await ensureCoreD1Schema(db);
  const now = new Date().toISOString();
  const cleanId = post.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 96);
  const cleanPost: CoreCmsPost = {
    id: cleanId || `post-${Date.now().toString(36)}`,
    slug: (post.slug || cleanId).replace(/[^a-z0-9-]/gi, '-').toLowerCase().slice(0, 120),
    title: post.title.trim().slice(0, 200),
    excerpt: post.excerpt.trim().slice(0, 600),
    content: post.content.trim().slice(0, 20000),
    category: (post.category.trim() || 'Chung').slice(0, 80),
    coverTone: (post.coverTone || 'from-[#0B192C] to-[#1E3A5F]').slice(0, 80),
    readMinutes: Math.max(1, Math.min(120, Math.round(Number(post.readMinutes) || 3))),
    status: post.status === 'published' ? 'published' : 'draft',
    seoTags: Array.isArray(post.seoTags)
      ? post.seoTags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 10)
      : [],
    authorName: (post.authorName?.trim() || 'Duy Võ Studio').slice(0, 100),
    createdAt: post.createdAt || now,
    updatedAt: now,
  };

  await db
    .prepare(
      `INSERT INTO core_cms_posts (
        id, slug, title, excerpt, content, category, cover_tone, read_minutes,
        status, seo_tags_json, author_name, updated_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        slug = excluded.slug,
        title = excluded.title,
        excerpt = excluded.excerpt,
        content = excluded.content,
        category = excluded.category,
        cover_tone = excluded.cover_tone,
        read_minutes = excluded.read_minutes,
        status = excluded.status,
        seo_tags_json = excluded.seo_tags_json,
        author_name = excluded.author_name,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at`
    )
    .bind(
      cleanPost.id,
      cleanPost.slug,
      cleanPost.title,
      cleanPost.excerpt,
      cleanPost.content,
      cleanPost.category,
      cleanPost.coverTone,
      cleanPost.readMinutes,
      cleanPost.status,
      JSON.stringify(cleanPost.seoTags),
      cleanPost.authorName,
      updatedBy.slice(0, 128),
      cleanPost.createdAt,
      cleanPost.updatedAt
    )
    .run();

  return cleanPost;
}

export async function deleteCoreCmsPostD1(db: D1DatabaseLike, postId: string): Promise<void> {
  await ensureCoreD1Schema(db);
  await db.prepare(`DELETE FROM core_cms_posts WHERE id = ?`).bind(postId.slice(0, 96)).run();
}

// ============================================================================
// PRODUCTS
// ============================================================================

export async function listCoreProductsD1(
  db: D1DatabaseLike,
  includeArchived: boolean
): Promise<CoreProduct[]> {
  await ensureCoreD1Schema(db);
  const res = includeArchived
    ? await db
        .prepare(`SELECT * FROM core_products ORDER BY featured DESC, updated_at DESC LIMIT 120`)
        .all<Record<string, unknown>>()
    : await db
        .prepare(
          `SELECT * FROM core_products WHERE status = ? ORDER BY featured DESC, updated_at DESC LIMIT 80`
        )
        .bind('active')
        .all<Record<string, unknown>>();
  return res.results.map(mapRowToProduct);
}

export async function upsertCoreProductD1(
  db: D1DatabaseLike,
  product: CoreProduct,
  updatedBy: string
): Promise<CoreProduct> {
  await ensureCoreD1Schema(db);
  const now = new Date().toISOString();
  const cleanId = product.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 96);
  const cleanProduct: CoreProduct = {
    id: cleanId || `prod-${Date.now().toString(36)}`,
    sku: (product.sku || cleanId).toUpperCase().replace(/[^A-Z0-9_-]/g, '-').slice(0, 40),
    name: product.name.trim().slice(0, 180),
    category: (product.category.trim() || 'Dịch vụ').slice(0, 80),
    priceVnd: Math.max(0, Math.min(10_000_000_000, Math.round(Number(product.priceVnd) || 0))),
    compareAtVnd: Math.max(
      0,
      Math.min(10_000_000_000, Math.round(Number(product.compareAtVnd) || 0))
    ),
    stock: Math.max(0, Math.min(1_000_000, Math.round(Number(product.stock) || 0))),
    variants: Array.isArray(product.variants)
      ? product.variants.map((v) => String(v).trim().slice(0, 80)).filter(Boolean).slice(0, 12)
      : ['Tiêu chuẩn'],
    accentTone: (product.accentTone || '#0B192C').slice(0, 32),
    shortDesc: product.shortDesc.trim().slice(0, 800),
    status: product.status === 'archived' ? 'archived' : 'active',
    featured: Boolean(product.featured),
    createdAt: product.createdAt || now,
    updatedAt: now,
  };

  await db
    .prepare(
      `INSERT INTO core_products (
        id, sku, name, category, price_vnd, compare_at_vnd, stock,
        variants_json, accent_tone, short_desc, status, featured,
        updated_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        sku = excluded.sku,
        name = excluded.name,
        category = excluded.category,
        price_vnd = excluded.price_vnd,
        compare_at_vnd = excluded.compare_at_vnd,
        stock = excluded.stock,
        variants_json = excluded.variants_json,
        accent_tone = excluded.accent_tone,
        short_desc = excluded.short_desc,
        status = excluded.status,
        featured = excluded.featured,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at`
    )
    .bind(
      cleanProduct.id,
      cleanProduct.sku,
      cleanProduct.name,
      cleanProduct.category,
      cleanProduct.priceVnd,
      cleanProduct.compareAtVnd,
      cleanProduct.stock,
      JSON.stringify(cleanProduct.variants),
      cleanProduct.accentTone,
      cleanProduct.shortDesc,
      cleanProduct.status,
      cleanProduct.featured ? 1 : 0,
      updatedBy.slice(0, 128),
      cleanProduct.createdAt,
      cleanProduct.updatedAt
    )
    .run();

  return cleanProduct;
}

export async function deleteCoreProductD1(db: D1DatabaseLike, productId: string): Promise<void> {
  await ensureCoreD1Schema(db);
  await db.prepare(`DELETE FROM core_products WHERE id = ?`).bind(productId.slice(0, 96)).run();
}

// ============================================================================
// ORDERS
// ============================================================================

export async function listCoreOrdersD1(
  db: D1DatabaseLike,
  scope: { role: 'admin' } | { role: 'member'; memberUid: string }
): Promise<CoreOrder[]> {
  await ensureCoreD1Schema(db);
  const res =
    scope.role === 'admin'
      ? await db
          .prepare(`SELECT * FROM core_orders ORDER BY created_at DESC LIMIT 200`)
          .all<Record<string, unknown>>()
      : await db
          .prepare(
            `SELECT * FROM core_orders WHERE member_uid = ? ORDER BY created_at DESC LIMIT 100`
          )
          .bind(scope.memberUid.slice(0, 128))
          .all<Record<string, unknown>>();
  return res.results.map(mapRowToOrder);
}

export async function insertCoreOrderD1(db: D1DatabaseLike, order: CoreOrder): Promise<CoreOrder> {
  await ensureCoreD1Schema(db);
  const now = new Date().toISOString();
  const cleanItems = order.items.slice(0, 30).map((item) => ({
    productId: String(item.productId || '').slice(0, 96),
    sku: String(item.sku || '').slice(0, 40),
    name: String(item.name || '').slice(0, 180),
    variant: String(item.variant || 'Tiêu chuẩn').slice(0, 80),
    priceVnd: Math.max(0, Math.min(10_000_000_000, Math.round(Number(item.priceVnd) || 0))),
    quantity: Math.max(1, Math.min(99, Math.round(Number(item.quantity) || 1))),
  }));

  const computedSubtotal = cleanItems.reduce(
    (sum, item) => sum + item.priceVnd * item.quantity,
    0
  );
  const computedShipping = computedSubtotal >= 5_000_000 ? 0 : 35_000;
  const computedTotal = computedSubtotal + computedShipping;

  const cleanOrder: CoreOrder = {
    id:
      order.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 96) ||
      `ord-${Date.now().toString(36)}`,
    orderCode:
      order.orderCode.replace(/[^A-Z0-9-]/g, '').slice(0, 32) ||
      `ORD-${Date.now().toString(36).toUpperCase()}`,
    memberUid: order.memberUid.slice(0, 128),
    customerName: order.customerName.trim().slice(0, 120),
    customerPhone: order.customerPhone.trim().slice(0, 40),
    customerEmail: order.customerEmail.trim().slice(0, 160),
    shippingAddress: order.shippingAddress.trim().slice(0, 400),
    note: order.note.trim().slice(0, 1000),
    items: cleanItems,
    subtotalVnd: computedSubtotal,
    shippingFeeVnd: computedShipping,
    totalVnd: computedTotal,
    paymentMethod:
      order.paymentMethod === 'cod' || order.paymentMethod === 'bank_transfer'
        ? order.paymentMethod
        : 'vietqr',
    status: 'pending',
    statusHistory:
      order.statusHistory.length > 0
        ? order.statusHistory.slice(0, 20)
        : [{ status: 'pending', at: now, note: 'Đặt hàng thành công trên Cloudflare D1' }],
    createdAt: order.createdAt || now,
    updatedAt: now,
  };

  await db
    .prepare(
      `INSERT INTO core_orders (
        id, order_code, member_uid, customer_name, customer_phone, customer_email,
        shipping_address, note, items_json, subtotal_vnd, shipping_fee_vnd, total_vnd,
        payment_method, status, status_history_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING`
    )
    .bind(
      cleanOrder.id,
      cleanOrder.orderCode,
      cleanOrder.memberUid,
      cleanOrder.customerName,
      cleanOrder.customerPhone,
      cleanOrder.customerEmail,
      cleanOrder.shippingAddress,
      cleanOrder.note,
      JSON.stringify(cleanOrder.items),
      cleanOrder.subtotalVnd,
      cleanOrder.shippingFeeVnd,
      cleanOrder.totalVnd,
      cleanOrder.paymentMethod,
      cleanOrder.status,
      JSON.stringify(cleanOrder.statusHistory),
      cleanOrder.createdAt,
      cleanOrder.updatedAt
    )
    .run();

  return cleanOrder;
}

export async function updateCoreOrderStatusD1(
  db: D1DatabaseLike,
  orderId: string,
  nextStatus: CoreOrderStatus,
  note?: string
): Promise<CoreOrder | null> {
  await ensureCoreD1Schema(db);
  const existing = await db
    .prepare(`SELECT * FROM core_orders WHERE id = ?`)
    .bind(orderId.slice(0, 96))
    .first<Record<string, unknown>>();
  if (!existing) return null;

  const parsed = mapRowToOrder(existing);
  const now = new Date().toISOString();
  const nextHistory = [
    ...parsed.statusHistory,
    {
      status: nextStatus,
      at: now,
      note: (note || '').trim().slice(0, 240) || `Chuyển trạng thái sang ${nextStatus}`,
    },
  ].slice(-20);

  await db
    .prepare(
      `UPDATE core_orders SET status = ?, status_history_json = ?, updated_at = ? WHERE id = ?`
    )
    .bind(nextStatus, JSON.stringify(nextHistory), now, parsed.id)
    .run();

  return {
    ...parsed,
    status: nextStatus,
    statusHistory: nextHistory,
    updatedAt: now,
  };
}

// ============================================================================
// MEMBER WORKSPACE
// ============================================================================

export async function getMemberWorkspaceD1(
  db: D1DatabaseLike,
  uid: string
): Promise<MemberWorkspace | null> {
  await ensureCoreD1Schema(db);
  const row = await db
    .prepare(`SELECT * FROM member_workspaces WHERE uid = ?`)
    .bind(uid.slice(0, 128))
    .first<Record<string, unknown>>();
  if (!row) return null;

  return {
    uid: String(row.uid || uid),
    displayName: String(row.display_name || ''),
    email: String(row.email || ''),
    preferredTheme:
      row.preferred_theme === 'dark' || row.preferred_theme === 'brand'
        ? row.preferred_theme
        : 'light',
    wishlistProductIds: safeJsonParse<string[]>(row.wishlist_product_ids_json, []),
    recentlyViewedIds: safeJsonParse<string[]>(row.recently_viewed_ids_json, []),
    savedDemoTemplates: safeJsonParse<string[]>(row.saved_demo_templates_json, []),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export async function upsertMemberWorkspaceD1(
  db: D1DatabaseLike,
  ws: MemberWorkspace
): Promise<MemberWorkspace> {
  await ensureCoreD1Schema(db);
  const now = new Date().toISOString();
  const clean: MemberWorkspace = {
    uid: ws.uid.slice(0, 128),
    displayName: (ws.displayName || '').trim().slice(0, 120),
    email: (ws.email || '').trim().slice(0, 160),
    preferredTheme:
      ws.preferredTheme === 'dark' || ws.preferredTheme === 'brand'
        ? ws.preferredTheme
        : 'light',
    wishlistProductIds: Array.isArray(ws.wishlistProductIds)
      ? ws.wishlistProductIds.filter((s): s is string => typeof s === 'string').slice(0, 50)
      : [],
    recentlyViewedIds: Array.isArray(ws.recentlyViewedIds)
      ? ws.recentlyViewedIds.filter((s): s is string => typeof s === 'string').slice(0, 30)
      : [],
    savedDemoTemplates: Array.isArray(ws.savedDemoTemplates)
      ? ws.savedDemoTemplates.filter((s): s is string => typeof s === 'string').slice(0, 20)
      : [],
    updatedAt: now,
  };

  await db
    .prepare(
      `INSERT INTO member_workspaces (
        uid, display_name, email, preferred_theme,
        wishlist_product_ids_json, recently_viewed_ids_json, saved_demo_templates_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(uid) DO UPDATE SET
        display_name = excluded.display_name,
        email = excluded.email,
        preferred_theme = excluded.preferred_theme,
        wishlist_product_ids_json = excluded.wishlist_product_ids_json,
        recently_viewed_ids_json = excluded.recently_viewed_ids_json,
        saved_demo_templates_json = excluded.saved_demo_templates_json,
        updated_at = excluded.updated_at`
    )
    .bind(
      clean.uid,
      clean.displayName,
      clean.email,
      clean.preferredTheme,
      JSON.stringify(clean.wishlistProductIds),
      JSON.stringify(clean.recentlyViewedIds),
      JSON.stringify(clean.savedDemoTemplates),
      clean.updatedAt
    )
    .run();

  return clean;
}

// ============================================================================
// PLUGIN REGISTRY & STATS
// ============================================================================

export async function getCorePluginsD1(
  db: D1DatabaseLike
): Promise<CorePluginDescriptor[] | null> {
  await ensureCoreD1Schema(db);
  const row = await db
    .prepare(`SELECT plugins_json FROM core_plugin_registry WHERE registry_id = ?`)
    .bind('default')
    .first<Record<string, unknown>>();
  if (!row) return null;
  const parsed = safeJsonParse<CorePluginDescriptor[]>(row.plugins_json, []);
  return parsed.length > 0 ? parsed : null;
}

export async function saveCorePluginsD1(
  db: D1DatabaseLike,
  plugins: CorePluginDescriptor[],
  updatedBy: string
): Promise<CorePluginDescriptor[]> {
  await ensureCoreD1Schema(db);
  const now = new Date().toISOString();
  const safePlugins = plugins.slice(0, 20);
  await db
    .prepare(
      `INSERT INTO core_plugin_registry (registry_id, schema_version, plugins_json, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(registry_id) DO UPDATE SET
         schema_version = excluded.schema_version,
         plugins_json = excluded.plugins_json,
         updated_by = excluded.updated_by,
         updated_at = excluded.updated_at`
    )
    .bind('default', 1, JSON.stringify(safePlugins), updatedBy.slice(0, 128), now)
    .run();
  return safePlugins;
}

export async function getCoreDbStatsD1(db: D1DatabaseLike): Promise<{
  cmsCount: number;
  productsCount: number;
  ordersCount: number;
  workspacesCount: number;
}> {
  await ensureCoreD1Schema(db);
  const [cms, prod, ord, ws] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS cnt FROM core_cms_posts`).first<{ cnt?: number }>(),
    db.prepare(`SELECT COUNT(*) AS cnt FROM core_products`).first<{ cnt?: number }>(),
    db.prepare(`SELECT COUNT(*) AS cnt FROM core_orders`).first<{ cnt?: number }>(),
    db.prepare(`SELECT COUNT(*) AS cnt FROM member_workspaces`).first<{ cnt?: number }>(),
  ]);
  return {
    cmsCount: Number(cms?.cnt || 0),
    productsCount: Number(prod?.cnt || 0),
    ordersCount: Number(ord?.cnt || 0),
    workspacesCount: Number(ws?.cnt || 0),
  };
}
