/**
 * Cloudflare D1 & KV Persistence Layer for Commercial Instant Starter Kit ($10 USD)
 * 100% Web Standards, parameterized queries only, instant KV config reads (< 1ms).
 */

import type { D1DatabaseLike } from './cloudflareDb.ts';
import type { EdgeEnv } from './routes/routeContext.ts';
import { resolveCoreKv } from './routes/routeContext.ts';
import { getSiteConfigD1, upsertSiteConfigD1 } from './siteDataDb.ts';
import {
  DEFAULT_STARTER_KIT_CONFIG,
  STARTER_KIT_CONFIG_KV_KEY,
  normalizeStarterKitConfig,
  type StarterKitAdminConfig,
  type StarterKitKpiSummary,
  type StarterKitOrderRecord,
  type StarterKitOrderStatus,
  type StarterKitPaymentProvider,
  type StarterKitSnapshot,
} from '../types/starterKit.ts';

const INITIALIZED_STARTER_KIT_DBS = new WeakSet<D1DatabaseLike>();
const D1_SITE_CONFIG_KEY = 'starter_kit_config';

// In-memory fallback when neither KV nor D1 is bound (e.g., unit tests or local preview)
let memStarterKitConfig: StarterKitAdminConfig | null = null;
const memFallbackOrders = new Map<string, StarterKitOrderRecord>();

const STARTER_KIT_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS starter_kit_orders (
    id TEXT PRIMARY KEY NOT NULL,
    order_code TEXT NOT NULL UNIQUE,
    download_token TEXT NOT NULL UNIQUE,
    brand_name TEXT NOT NULL,
    industry_slug TEXT NOT NULL,
    theme_id TEXT NOT NULL DEFAULT 'minimal_modern',
    customer_email TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL DEFAULT '',
    payment_provider TEXT NOT NULL DEFAULT 'stripe',
    provider_session_id TEXT NOT NULL DEFAULT '',
    amount_cents INTEGER NOT NULL DEFAULT 1000,
    currency TEXT NOT NULL DEFAULT 'USD',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'refunded', 'expired')),
    snapshot_json TEXT NOT NULL,
    packaging_config_json TEXT NOT NULL DEFAULT '{}',
    download_count INTEGER NOT NULL DEFAULT 0,
    max_downloads INTEGER NOT NULL DEFAULT 5,
    expires_at TEXT NOT NULL,
    paid_at TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_starter_kit_token ON starter_kit_orders (download_token)`,
  `CREATE INDEX IF NOT EXISTS idx_starter_kit_session ON starter_kit_orders (provider_session_id)`,
  `CREATE INDEX IF NOT EXISTS idx_starter_kit_status ON starter_kit_orders (status, created_at DESC)`,
];

export async function ensureStarterKitSchemaD1(db: D1DatabaseLike): Promise<void> {
  if (INITIALIZED_STARTER_KIT_DBS.has(db)) return;
  for (const sql of STARTER_KIT_SCHEMA_STATEMENTS) {
    await db.prepare(sql).run();
  }
  INITIALIZED_STARTER_KIT_DBS.add(db);
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeProvider(raw: unknown): StarterKitPaymentProvider {
  if (raw === 'lemonsqueezy' || raw === 'paypal' || raw === 'vietqr') return raw;
  return 'stripe';
}

function normalizeStatus(raw: unknown): StarterKitOrderStatus {
  if (raw === 'paid' || raw === 'refunded' || raw === 'expired') return raw;
  return 'pending';
}

function mapRowToOrder(row: Record<string, unknown>): StarterKitOrderRecord {
  const snapshotRaw = safeJsonParse<Partial<StarterKitSnapshot>>(row.snapshot_json, {});
  const packagingRaw = safeJsonParse<Partial<StarterKitAdminConfig>>(row.packaging_config_json, {});
  const brandName = String(row.brand_name || snapshotRaw.brandName || 'Demo Brand');
  const industrySlug = String(row.industry_slug || snapshotRaw.industrySlug || 'nha-khoa');
  const themeId = String(row.theme_id || snapshotRaw.themeId || 'minimal_modern');

  return {
    id: String(row.id || ''),
    orderCode: String(row.order_code || ''),
    downloadToken: String(row.download_token || ''),
    brandName,
    industrySlug,
    themeId,
    customerEmail: String(row.customer_email || ''),
    customerPhone: String(row.customer_phone || ''),
    paymentProvider: normalizeProvider(row.payment_provider),
    providerSessionId: String(row.provider_session_id || ''),
    amountCents: Math.max(0, Math.round(Number(row.amount_cents) || 0)),
    currency: String(row.currency || 'USD').toUpperCase(),
    status: normalizeStatus(row.status),
    snapshot: {
      brandName,
      industrySlug,
      industryLabel: snapshotRaw.industryLabel,
      themeId,
      accentHex: snapshotRaw.accentHex,
      tagline: snapshotRaw.tagline,
      heroHeadline: snapshotRaw.heroHeadline,
      heroSubheadline: snapshotRaw.heroSubheadline,
      city: snapshotRaw.city,
      phone: snapshotRaw.phone,
      lang: snapshotRaw.lang === 'en' ? 'en' : 'vi',
      sourceRoute: snapshotRaw.sourceRoute || 'demo',
      sketchToken: snapshotRaw.sketchToken,
      selectedFeatureIds: Array.isArray(snapshotRaw.selectedFeatureIds)
        ? snapshotRaw.selectedFeatureIds.map(String)
        : [],
      selectedFeatureTitles: Array.isArray(snapshotRaw.selectedFeatureTitles)
        ? snapshotRaw.selectedFeatureTitles.map(String)
        : [],
    },
    packagingConfig: normalizeStarterKitConfig(packagingRaw),
    downloadCount: Math.max(0, Math.round(Number(row.download_count) || 0)),
    maxDownloads: Math.max(1, Math.round(Number(row.max_downloads) || 5)),
    expiresAt: String(row.expires_at || ''),
    paidAt: String(row.paid_at || ''),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

// ============================================================================
// ADMIN CONFIG STORAGE (KV primary `site:starter_kit_config:v1` + D1 backup)
// ============================================================================

export async function loadStarterKitConfig(
  env: EdgeEnv,
  db: D1DatabaseLike | null
): Promise<StarterKitAdminConfig> {
  const kv = resolveCoreKv(env);
  if (kv) {
    try {
      const raw = await kv.get(STARTER_KIT_CONFIG_KV_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StarterKitAdminConfig>;
        const normalized = normalizeStarterKitConfig(parsed);
        memStarterKitConfig = normalized;
        return normalized;
      }
    } catch {
      // Fall through to D1
    }
  }

  if (db) {
    try {
      const d1Cfg = await getSiteConfigD1<Partial<StarterKitAdminConfig>>(db, D1_SITE_CONFIG_KEY);
      if (d1Cfg?.payload) {
        const normalized = normalizeStarterKitConfig(d1Cfg.payload);
        memStarterKitConfig = normalized;
        if (kv) {
          await kv.put(STARTER_KIT_CONFIG_KV_KEY, JSON.stringify(normalized)).catch(() => undefined);
        }
        return normalized;
      }
    } catch {
      // Fall through to memory/default
    }
  }

  return memStarterKitConfig
    ? normalizeStarterKitConfig(memStarterKitConfig)
    : normalizeStarterKitConfig(DEFAULT_STARTER_KIT_CONFIG);
}

export async function saveStarterKitConfig(
  env: EdgeEnv,
  db: D1DatabaseLike | null,
  rawConfig: Partial<StarterKitAdminConfig>,
  updatedBy = 'admin'
): Promise<{ config: StarterKitAdminConfig; kvSaved: boolean; d1Saved: boolean }> {
  const normalized = normalizeStarterKitConfig(rawConfig);
  memStarterKitConfig = normalized;

  let kvSaved = false;
  let d1Saved = false;

  const kv = resolveCoreKv(env);
  if (kv) {
    try {
      await kv.put(STARTER_KIT_CONFIG_KV_KEY, JSON.stringify(normalized));
      kvSaved = true;
    } catch {
      kvSaved = false;
    }
  }

  if (db) {
    try {
      await upsertSiteConfigD1(db, D1_SITE_CONFIG_KEY, normalized, updatedBy);
      d1Saved = true;
    } catch {
      d1Saved = false;
    }
  }

  return { config: normalized, kvSaved, d1Saved };
}

export function resetStarterKitMemoryStateForTests(): void {
  memStarterKitConfig = null;
  memFallbackOrders.clear();
}

// ============================================================================
// ORDER CRUD (D1 primary + in-memory fallback for zero-DB unit tests)
// ============================================================================

export function generateStarterKitDownloadToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return `skt_${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function generateStarterKitOrderCode(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
    .slice(0, 6);
  return `KIT-${hex}`;
}

export interface CreateStarterKitOrderInput {
  brandName: string;
  industrySlug: string;
  themeId: string;
  customerEmail: string;
  customerPhone: string;
  paymentProvider: StarterKitPaymentProvider;
  providerSessionId?: string;
  amountCents: number;
  currency: string;
  snapshot: StarterKitSnapshot;
  packagingConfig: StarterKitAdminConfig;
}

export async function createStarterKitOrderD1(
  db: D1DatabaseLike | null,
  input: CreateStarterKitOrderInput
): Promise<StarterKitOrderRecord> {
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(
    now.getTime() + Math.max(1, input.packagingConfig.linkExpiryDays) * 24 * 60 * 60 * 1000
  ).toISOString();

  const id = `sko_${Date.now().toString(36)}_${generateStarterKitDownloadToken().slice(4, 14)}`;
  const orderCode = generateStarterKitOrderCode();
  const downloadToken = generateStarterKitDownloadToken();

  const record: StarterKitOrderRecord = {
    id,
    orderCode,
    downloadToken,
    brandName: input.brandName.trim().slice(0, 120) || 'My Brand',
    industrySlug: input.industrySlug.trim().toLowerCase().slice(0, 64) || 'nha-khoa',
    themeId: input.themeId.trim().slice(0, 48) || 'minimal_modern',
    customerEmail: input.customerEmail.trim().slice(0, 160),
    customerPhone: input.customerPhone.trim().slice(0, 40),
    paymentProvider: input.paymentProvider,
    providerSessionId: (input.providerSessionId || '').trim().slice(0, 160),
    amountCents: Math.max(0, Math.round(input.amountCents)),
    currency: (input.currency || 'USD').toUpperCase().slice(0, 8),
    status: 'pending',
    snapshot: input.snapshot,
    packagingConfig: input.packagingConfig,
    downloadCount: 0,
    maxDownloads: Math.max(1, input.packagingConfig.maxDownloads),
    expiresAt,
    paidAt: '',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (!db) {
    memFallbackOrders.set(record.id, record);
    return record;
  }

  await ensureStarterKitSchemaD1(db);
  await db
    .prepare(
      `INSERT INTO starter_kit_orders (
        id, order_code, download_token, brand_name, industry_slug, theme_id,
        customer_email, customer_phone, payment_provider, provider_session_id,
        amount_cents, currency, status, snapshot_json, packaging_config_json,
        download_count, max_downloads, expires_at, paid_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      record.id,
      record.orderCode,
      record.downloadToken,
      record.brandName,
      record.industrySlug,
      record.themeId,
      record.customerEmail,
      record.customerPhone,
      record.paymentProvider,
      record.providerSessionId,
      record.amountCents,
      record.currency,
      record.status,
      JSON.stringify(record.snapshot),
      JSON.stringify(record.packagingConfig),
      record.downloadCount,
      record.maxDownloads,
      record.expiresAt,
      record.paidAt,
      record.createdAt,
      record.updatedAt
    )
    .run();

  return record;
}

export async function updateStarterKitProviderSessionD1(
  db: D1DatabaseLike | null,
  orderId: string,
  providerSessionId: string
): Promise<void> {
  const nowIso = new Date().toISOString();
  const cleanSession = providerSessionId.trim().slice(0, 160);
  if (!db) {
    const existing = memFallbackOrders.get(orderId);
    if (existing) {
      memFallbackOrders.set(orderId, {
        ...existing,
        providerSessionId: cleanSession,
        updatedAt: nowIso,
      });
    }
    return;
  }
  await ensureStarterKitSchemaD1(db);
  await db
    .prepare(`UPDATE starter_kit_orders SET provider_session_id = ?, updated_at = ? WHERE id = ?`)
    .bind(cleanSession, nowIso, orderId)
    .run();
}

export async function getStarterKitOrderByIdD1(
  db: D1DatabaseLike | null,
  id: string
): Promise<StarterKitOrderRecord | null> {
  const clean = id.trim().slice(0, 96);
  if (!clean) return null;
  if (!db) return memFallbackOrders.get(clean) || null;
  await ensureStarterKitSchemaD1(db);
  const row = await db
    .prepare(`SELECT * FROM starter_kit_orders WHERE id = ? LIMIT 1`)
    .bind(clean)
    .first<Record<string, unknown>>();
  return row ? mapRowToOrder(row) : null;
}

export async function getStarterKitOrderByTokenD1(
  db: D1DatabaseLike | null,
  downloadToken: string
): Promise<StarterKitOrderRecord | null> {
  const clean = downloadToken.trim().slice(0, 128);
  if (!clean) return null;
  if (!db) {
    for (const order of memFallbackOrders.values()) {
      if (order.downloadToken === clean) return order;
    }
    return null;
  }
  await ensureStarterKitSchemaD1(db);
  const row = await db
    .prepare(`SELECT * FROM starter_kit_orders WHERE download_token = ? LIMIT 1`)
    .bind(clean)
    .first<Record<string, unknown>>();
  return row ? mapRowToOrder(row) : null;
}

export async function getStarterKitOrderBySessionIdD1(
  db: D1DatabaseLike | null,
  sessionId: string
): Promise<StarterKitOrderRecord | null> {
  const clean = sessionId.trim().slice(0, 160);
  if (!clean) return null;
  if (!db) {
    for (const order of memFallbackOrders.values()) {
      if (order.providerSessionId === clean) return order;
    }
    return null;
  }
  await ensureStarterKitSchemaD1(db);
  const row = await db
    .prepare(`SELECT * FROM starter_kit_orders WHERE provider_session_id = ? LIMIT 1`)
    .bind(clean)
    .first<Record<string, unknown>>();
  return row ? mapRowToOrder(row) : null;
}

export async function getStarterKitOrderByOrderCodeD1(
  db: D1DatabaseLike | null,
  orderCode: string
): Promise<StarterKitOrderRecord | null> {
  const clean = orderCode.trim().toUpperCase().slice(0, 32);
  if (!clean) return null;
  if (!db) {
    for (const order of memFallbackOrders.values()) {
      if (order.orderCode.toUpperCase() === clean) return order;
    }
    return null;
  }
  await ensureStarterKitSchemaD1(db);
  const row = await db
    .prepare(`SELECT * FROM starter_kit_orders WHERE order_code = ? LIMIT 1`)
    .bind(clean)
    .first<Record<string, unknown>>();
  return row ? mapRowToOrder(row) : null;
}

export async function markStarterKitOrderPaidD1(
  db: D1DatabaseLike | null,
  orderId: string,
  providerSessionId?: string
): Promise<StarterKitOrderRecord | null> {
  const existing = await getStarterKitOrderByIdD1(db, orderId);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const nextPaidAt = existing.paidAt || nowIso;
  const nextSession = (providerSessionId || existing.providerSessionId || '').trim().slice(0, 160);

  if (!db) {
    const updated: StarterKitOrderRecord = {
      ...existing,
      status: 'paid',
      paidAt: nextPaidAt,
      providerSessionId: nextSession,
      updatedAt: nowIso,
    };
    memFallbackOrders.set(orderId, updated);
    return updated;
  }

  await ensureStarterKitSchemaD1(db);
  await db
    .prepare(
      `UPDATE starter_kit_orders
       SET status = 'paid', paid_at = ?, provider_session_id = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(nextPaidAt, nextSession, nowIso, orderId)
    .run();

  return {
    ...existing,
    status: 'paid',
    paidAt: nextPaidAt,
    providerSessionId: nextSession,
    updatedAt: nowIso,
  };
}

export async function updateStarterKitOrderAdminD1(
  db: D1DatabaseLike | null,
  orderId: string,
  patch: {
    action?: 'mark_paid' | 'add_downloads' | 'refund' | 'expire';
    addDownloads?: number;
    extendDays?: number;
  }
): Promise<StarterKitOrderRecord | null> {
  const existing = await getStarterKitOrderByIdD1(db, orderId);
  if (!existing) return null;

  const now = new Date();
  const nowIso = now.toISOString();
  let nextStatus: StarterKitOrderStatus = existing.status;
  let nextPaidAt = existing.paidAt;
  let nextMaxDownloads = existing.maxDownloads;
  let nextExpiresAt = existing.expiresAt;

  if (patch.action === 'mark_paid') {
    nextStatus = 'paid';
    nextPaidAt = existing.paidAt || nowIso;
    // Also ensure expiry is at least 7 days from now if previously expired
    if (Date.parse(nextExpiresAt) < now.getTime()) {
      nextExpiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
    }
  } else if (patch.action === 'add_downloads') {
    const delta = Math.max(1, Math.min(20, Math.round(Number(patch.addDownloads) || 3)));
    nextMaxDownloads = Math.min(100, existing.maxDownloads + delta);
    if (patch.extendDays && patch.extendDays > 0) {
      const baseMs = Math.max(now.getTime(), Date.parse(existing.expiresAt) || now.getTime());
      nextExpiresAt = new Date(baseMs + Math.min(30, patch.extendDays) * 24 * 60 * 60 * 1000).toISOString();
    }
  } else if (patch.action === 'refund') {
    nextStatus = 'refunded';
  } else if (patch.action === 'expire') {
    nextStatus = 'expired';
  }

  if (!db) {
    const updated: StarterKitOrderRecord = {
      ...existing,
      status: nextStatus,
      paidAt: nextPaidAt,
      maxDownloads: nextMaxDownloads,
      expiresAt: nextExpiresAt,
      updatedAt: nowIso,
    };
    memFallbackOrders.set(orderId, updated);
    return updated;
  }

  await ensureStarterKitSchemaD1(db);
  await db
    .prepare(
      `UPDATE starter_kit_orders
       SET status = ?, paid_at = ?, max_downloads = ?, expires_at = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(nextStatus, nextPaidAt, nextMaxDownloads, nextExpiresAt, nowIso, orderId)
    .run();

  return {
    ...existing,
    status: nextStatus,
    paidAt: nextPaidAt,
    maxDownloads: nextMaxDownloads,
    expiresAt: nextExpiresAt,
    updatedAt: nowIso,
  };
}

export async function incrementStarterKitDownloadCountD1(
  db: D1DatabaseLike | null,
  orderId: string
): Promise<StarterKitOrderRecord | null> {
  const existing = await getStarterKitOrderByIdD1(db, orderId);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const nextCount = existing.downloadCount + 1;

  if (!db) {
    const updated: StarterKitOrderRecord = {
      ...existing,
      downloadCount: nextCount,
      updatedAt: nowIso,
    };
    memFallbackOrders.set(orderId, updated);
    return updated;
  }

  await ensureStarterKitSchemaD1(db);
  await db
    .prepare(
      `UPDATE starter_kit_orders
       SET download_count = download_count + 1, updated_at = ?
       WHERE id = ? AND download_count < max_downloads`
    )
    .bind(nowIso, orderId)
    .run();

  return {
    ...existing,
    downloadCount: nextCount,
    updatedAt: nowIso,
  };
}

export async function listStarterKitOrdersD1(
  db: D1DatabaseLike | null,
  options?: { status?: StarterKitOrderStatus | 'all'; query?: string; limit?: number }
): Promise<{ orders: StarterKitOrderRecord[]; kpi: StarterKitKpiSummary }> {
  const limit = Math.max(1, Math.min(200, Math.round(Number(options?.limit) || 100)));
  let allOrders: StarterKitOrderRecord[] = [];

  if (!db) {
    allOrders = Array.from(memFallbackOrders.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  } else {
    await ensureStarterKitSchemaD1(db);
    const res = await db
      .prepare(`SELECT * FROM starter_kit_orders ORDER BY created_at DESC LIMIT ?`)
      .bind(limit)
      .all<Record<string, unknown>>();
    allOrders = (res.results || []).map(mapRowToOrder);
  }

  const kpi: StarterKitKpiSummary = {
    totalOrders: allOrders.length,
    paidOrders: 0,
    pendingOrders: 0,
    refundedOrExpiredOrders: 0,
    totalRevenueUsdCents: 0,
    totalRevenueVnd: 0,
    totalDownloads: 0,
  };

  for (const ord of allOrders) {
    kpi.totalDownloads += ord.downloadCount;
    if (ord.status === 'paid') {
      kpi.paidOrders += 1;
      if (ord.currency === 'VND') {
        kpi.totalRevenueVnd += ord.amountCents;
      } else {
        kpi.totalRevenueUsdCents += ord.amountCents;
      }
    } else if (ord.status === 'pending') {
      kpi.pendingOrders += 1;
    } else {
      kpi.refundedOrExpiredOrders += 1;
    }
  }

  const statusFilter = options?.status && options.status !== 'all' ? options.status : null;
  const q = (options?.query || '').trim().toLowerCase();

  const filtered = allOrders.filter((ord) => {
    if (statusFilter && ord.status !== statusFilter) return false;
    if (q) {
      const hay = `${ord.orderCode} ${ord.brandName} ${ord.customerEmail} ${ord.industrySlug}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return { orders: filtered, kpi };
}
