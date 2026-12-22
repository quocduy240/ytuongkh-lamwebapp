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
  CoreCmsFaqItem,
  CoreCmsMediaItem,
  CoreCmsMediaRole,
  CoreCmsPost,
  CoreCmsStatus,
  CoreGlobalVariable,
  CoreGlobalVariableCategory,
  CoreOrder,
  CoreOrderStatus,
  CorePaymentMethod,
  CorePluginDescriptor,
  CoreProduct,
  MemberWorkspace,
} from '../types/corePlatform.ts';
import {
  buildAll60CmsArticles,
  VERIFIED_190_MEDIA_MANIFEST,
} from '../data/cms60ArticlesMatrix.ts';
import {
  FIRST10_34_MEDIA_MANIFEST,
  FIRST10_34_MEDIA_VERSION_TS,
} from '../utils/resolveCmsMedia.ts';
import { evaluateCmsGeoScore } from './cmsGeoGate.ts';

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
  `CREATE TABLE IF NOT EXISTS core_cms_media (
    id TEXT PRIMARY KEY NOT NULL,
    r2_key TEXT NOT NULL UNIQUE,
    post_slug TEXT NOT NULL DEFAULT '',
    phase INTEGER DEFAULT 0,
    role TEXT NOT NULL DEFAULT 'inline_1',
    sha256_hash TEXT NOT NULL UNIQUE,
    mime_type TEXT NOT NULL DEFAULT 'image/webp',
    width INTEGER DEFAULT 0,
    height INTEGER DEFAULT 0,
    size_bytes INTEGER DEFAULT 0,
    alt_text TEXT NOT NULL DEFAULT '',
    caption TEXT NOT NULL DEFAULT '',
    watermarked INTEGER NOT NULL DEFAULT 1,
    watermark_label TEXT NOT NULL DEFAULT 'DemoWeb0đ',
    version_ts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_cms_media_post ON core_cms_media (post_slug, role)`,
  `CREATE INDEX IF NOT EXISTS idx_cms_media_phase ON core_cms_media (phase)`,
  `CREATE TABLE IF NOT EXISTS core_global_variables (
    var_key TEXT PRIMARY KEY NOT NULL,
    label TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    value_vi TEXT NOT NULL DEFAULT '',
    value_en TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by TEXT NOT NULL DEFAULT 'system'
  )`,
];

const CMS_POST_EXTRA_COLUMNS: Array<{ name: string; ddl: string }> = [
  { name: 'phase', ddl: 'ALTER TABLE core_cms_posts ADD COLUMN phase INTEGER DEFAULT 1' },
  { name: 'series_order', ddl: 'ALTER TABLE core_cms_posts ADD COLUMN series_order INTEGER DEFAULT 0' },
  { name: 'topic_cluster', ddl: `ALTER TABLE core_cms_posts ADD COLUMN topic_cluster TEXT DEFAULT ''` },
  { name: 'prev_slug', ddl: `ALTER TABLE core_cms_posts ADD COLUMN prev_slug TEXT DEFAULT ''` },
  { name: 'next_slug', ddl: `ALTER TABLE core_cms_posts ADD COLUMN next_slug TEXT DEFAULT ''` },
  { name: 'related_slugs_json', ddl: `ALTER TABLE core_cms_posts ADD COLUMN related_slugs_json TEXT DEFAULT '[]'` },
  { name: 'cta_preset', ddl: `ALTER TABLE core_cms_posts ADD COLUMN cta_preset TEXT DEFAULT ''` },
  { name: 'cover_media_key', ddl: `ALTER TABLE core_cms_posts ADD COLUMN cover_media_key TEXT DEFAULT ''` },
  { name: 'faq_json', ddl: `ALTER TABLE core_cms_posts ADD COLUMN faq_json TEXT DEFAULT '[]'` },
  { name: 'tokens_used_json', ddl: `ALTER TABLE core_cms_posts ADD COLUMN tokens_used_json TEXT DEFAULT '[]'` },
  { name: 'scheduled_at', ddl: 'ALTER TABLE core_cms_posts ADD COLUMN scheduled_at TEXT DEFAULT NULL' },
  { name: 'published_at', ddl: 'ALTER TABLE core_cms_posts ADD COLUMN published_at TEXT DEFAULT NULL' },
  { name: 'reading_minutes', ddl: 'ALTER TABLE core_cms_posts ADD COLUMN reading_minutes INTEGER DEFAULT 5' },
  { name: 'lang', ddl: `ALTER TABLE core_cms_posts ADD COLUMN lang TEXT DEFAULT 'vi'` },
  { name: 'industry_slug', ddl: `ALTER TABLE core_cms_posts ADD COLUMN industry_slug TEXT DEFAULT ''` },
  { name: 'funnel_stage', ddl: `ALTER TABLE core_cms_posts ADD COLUMN funnel_stage TEXT DEFAULT 'tofu'` },
  { name: 'answer_first_vi', ddl: `ALTER TABLE core_cms_posts ADD COLUMN answer_first_vi TEXT DEFAULT ''` },
  { name: 'geo_score', ddl: 'ALTER TABLE core_cms_posts ADD COLUMN geo_score INTEGER DEFAULT 0' },
];

const CMS_POST_EXTRA_INDEXES: string[] = [
  `CREATE INDEX IF NOT EXISTS idx_cms_posts_phase_order ON core_cms_posts (phase, series_order)`,
  `CREATE INDEX IF NOT EXISTS idx_cms_posts_scheduled ON core_cms_posts (status, scheduled_at)`,
  `CREATE INDEX IF NOT EXISTS idx_cms_posts_slug ON core_cms_posts (slug)`,
];

export const DEFAULT_GLOBAL_VARIABLES: Array<Omit<CoreGlobalVariable, 'updatedAt' | 'updatedBy'>> = [
  {
    varKey: 'brand_name',
    category: 'brand',
    label: 'Tên thương hiệu Watermark',
    valueVi: 'DemoWeb0đ',
    valueEn: 'DemoWeb0đ',
    description: 'Thương hiệu hiển thị trên dấu ảnh R2 và nội dung chuỗi bài viết.',
  },
  {
    varKey: 'site_domain',
    category: 'brand',
    label: 'Tên miền chính',
    valueVi: 'ytuongkh.duyvo.win',
    valueEn: 'ytuongkh.duyvo.win',
    description: 'Tên miền gốc dùng cho canonical và watermark.',
  },
  {
    varKey: 'demo_cost',
    category: 'pricing',
    label: 'Chi phí làm Demo ban đầu',
    valueVi: '0đ',
    valueEn: '$0',
    description: 'Chi phí dựng bản Demo tương tác ban đầu cho khách xem trước.',
  },
  {
    varKey: 'demo_time',
    category: 'stats',
    label: 'Thời gian nhận bản Demo',
    valueVi: '24–48 giờ',
    valueEn: '24–48 hours',
    description: 'Thời gian cam kết gửi bản Demo chạy thật qua Zalo.',
  },
  {
    varKey: 'process_stages',
    category: 'stats',
    label: 'Số giai đoạn quy trình',
    valueVi: '6 giai đoạn',
    valueEn: '6 stages',
    description: 'Quy trình chuẩn hóa từ tiếp nhận ý tưởng đến bảo trì dài lâu.',
  },
  {
    varKey: 'uptime_sla',
    category: 'stats',
    label: 'Cam kết ổn định hạ tầng',
    valueVi: '99.9%',
    valueEn: '99.9%',
    description: 'Tỷ lệ hoạt động ổn định trên mạng biên Cloudflare Edge.',
  },
  {
    varKey: 'lcp_new',
    category: 'stats',
    label: 'Tốc độ tải bản Fullstack mới',
    valueVi: '0.7s LCP',
    valueEn: '0.7s LCP',
    description: 'Thời gian hiển thị nội dung chính trên di động bản nâng cấp.',
  },
  {
    varKey: 'lcp_old',
    category: 'stats',
    label: 'Tốc độ trung bình web cũ',
    valueVi: '5.4s',
    valueEn: '5.4s',
    description: 'Thời gian tải trung bình của website cũ trước khi tối ưu.',
  },
  {
    varKey: 'mobile_score',
    category: 'stats',
    label: 'Điểm tối ưu Mobile',
    valueVi: '98/100 Mobile',
    valueEn: '98/100 Mobile',
    description: 'Điểm hiệu năng PageSpeed trung bình trên điện thoại.',
  },
  {
    varKey: 'starter_price',
    category: 'pricing',
    label: 'Khung giá gói phổ biến',
    valueVi: '7.5 – 13.5 triệu VNĐ',
    valueEn: '$300 – $550',
    description: 'Khung đầu tư phổ biến cho giải pháp website Fullstack hoàn chỉnh.',
  },
  {
    varKey: 'promo_current',
    category: 'promo',
    label: 'Ưu đãi đang áp dụng',
    valueVi: 'Miễn phí 100% bản Demo chạy thật 24–48h',
    valueEn: '100% Free Live Demo in 24–48h',
    description: 'Thông điệp ưu đãi đồng bộ toàn bộ bài viết và banner CTA.',
  },
];

export async function ensureCoreD1Schema(db: D1DatabaseLike): Promise<void> {
  if (INITIALIZED_DBS.has(db)) return;
  for (const sql of SCHEMA_STATEMENTS) {
    await db.prepare(sql).run();
  }

  // Idempotently add new columns to core_cms_posts if migrating from schema 0001
  try {
    const info = await db.prepare(`PRAGMA table_info(core_cms_posts)`).all<{ name?: string }>();
    const existingCols = new Set((info.results || []).map((r) => String(r.name || '')));
    for (const col of CMS_POST_EXTRA_COLUMNS) {
      if (!existingCols.has(col.name)) {
        try {
          await db.prepare(col.ddl).run();
        } catch {
          // Ignore if another concurrent worker already added the column
        }
      }
    }
    for (const idxSql of CMS_POST_EXTRA_INDEXES) {
      await db.prepare(idxSql).run();
    }
  } catch {
    // Keep non-fatal on restricted drivers
  }

  // Idempotent seed for core_global_variables
  const nowIso = new Date().toISOString();
  for (const v of DEFAULT_GLOBAL_VARIABLES) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO core_global_variables
          (var_key, category, label, value_vi, value_en, description, updated_at, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(v.varKey, v.category, v.label, v.valueVi, v.valueEn, v.description, nowIso, 'system')
      .run();
  }

  // Idempotent seed & sync for all 60 verified articles (Phase 1–3) + 190 unique R2 media records
  try {
    const SYNC_TAG = 'system-60-synced-v2';
    const seedPosts = buildAll60CmsArticles({ baseDateIso: nowIso, mode: 'publish_all_now' });
    const countRow = await db
      .prepare(`SELECT COUNT(*) AS cnt FROM core_cms_posts WHERE series_order > 0`)
      .first<{ cnt?: number }>();
    if (Number(countRow?.cnt || 0) === 0) {
      for (const p of seedPosts) {
        await db
          .prepare(
            `INSERT OR IGNORE INTO core_cms_posts
              (id, slug, title, excerpt, content, category, cover_tone, read_minutes, status, seo_tags_json, author_name, updated_by, created_at, updated_at,
               phase, series_order, topic_cluster, prev_slug, next_slug, related_slugs_json, cta_preset, cover_media_key, faq_json, tokens_used_json, scheduled_at, published_at, reading_minutes, lang)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            p.id,
            p.slug,
            p.title,
            p.excerpt,
            p.content,
            p.category,
            p.coverTone,
            p.readMinutes,
            p.status,
            JSON.stringify(p.seoTags || []),
            p.authorName,
            SYNC_TAG,
            p.createdAt,
            p.updatedAt,
            p.phase || 1,
            p.seriesOrder || 0,
            p.topicCluster || '',
            p.prevSlug || '',
            p.nextSlug || '',
            JSON.stringify(p.relatedSlugs || []),
            p.ctaPreset || '',
            p.coverMediaKey || '',
            JSON.stringify(p.faqItems || []),
            JSON.stringify(p.tokensUsed || []),
            p.scheduledAt ?? null,
            p.publishedAt ?? null,
            p.readingMinutes || p.readMinutes,
            p.lang || 'vi'
          )
          .run();
      }
    } else {
      // Idempotent non-destructive upgrade: sync system-seeded Phase 1–3 rows to full verified content & published visibility
      // while NEVER touching any row manually edited by Admin.
      const staleVerified = await db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM core_cms_posts
           WHERE series_order BETWEEN 1 AND 60
             AND updated_by IN ('system-matrix-60', 'system-phase1-v1', 'system-phase2-v1', 'system-phase3-v1')`
        )
        .first<{ cnt?: number }>();
      if (Number(staleVerified?.cnt || 0) > 0) {
        for (const p of seedPosts) {
          await db
            .prepare(
              `UPDATE core_cms_posts
               SET title = ?, excerpt = ?, content = ?, category = ?, read_minutes = ?, reading_minutes = ?,
                   status = ?, prev_slug = ?, next_slug = ?, related_slugs_json = ?,
                   cta_preset = ?, cover_media_key = ?, faq_json = ?, tokens_used_json = ?,
                   scheduled_at = ?, published_at = ?, updated_at = ?, updated_by = ?
               WHERE slug = ? AND updated_by IN ('system-matrix-60', 'system-phase1-v1', 'system-phase2-v1', 'system-phase3-v1')`
            )
            .bind(
              p.title,
              p.excerpt,
              p.content,
              p.category,
              p.readMinutes,
              p.readingMinutes || p.readMinutes,
              p.status,
              p.prevSlug || '',
              p.nextSlug || '',
              JSON.stringify(p.relatedSlugs || []),
              p.ctaPreset || '',
              p.coverMediaKey || '',
              JSON.stringify(p.faqItems || []),
              JSON.stringify(p.tokensUsed || []),
              p.scheduledAt ?? null,
              p.publishedAt ?? null,
              nowIso,
              SYNC_TAG,
              p.slug
            )
            .run();
        }
      }
    }

    // Idempotent seed for all 190 verified CMS media slots (linked to the 60 articles; upgraded cleanly when real WebP is uploaded to R2)
    const mediaCountRow = await db
      .prepare(`SELECT COUNT(*) AS cnt FROM core_cms_media`)
      .first<{ cnt?: number }>();
    if (Number(mediaCountRow?.cnt || 0) < VERIFIED_190_MEDIA_MANIFEST.length) {
      for (const m of VERIFIED_190_MEDIA_MANIFEST) {
        const postSlug = m.post_slug || '';
        const altText = m.alt_text || '';
        const captionText = m.caption || '';
        const mediaId = `media-p${m.phase}-${postSlug || 'item'}-${m.role}`.slice(0, 96);
        const bpHash = `svg-bp-${m.r2_key}`.slice(0, 80);
        await db
          .prepare(
            `INSERT OR IGNORE INTO core_cms_media (
              id, r2_key, post_slug, phase, role, sha256_hash, mime_type,
              width, height, size_bytes, alt_text, caption, watermarked,
              watermark_label, version_ts, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            mediaId,
            m.r2_key.slice(0, 240),
            postSlug.slice(0, 140),
            m.phase,
            m.role,
            bpHash,
            'image/svg+xml',
            m.width || (m.role === 'cover' ? 1200 : 1280),
            m.height || (m.role === 'cover' ? 630 : 720),
            0,
            altText.slice(0, 300),
            captionText.slice(0, 500),
            1,
            'DemoWeb0đ',
            1,
            nowIso,
            nowIso
          )
          .run();
      }
    }

    // Idempotent sync for the 34 verified WebP metadata records of Articles 01-10 (?v=1796820360).
    // Strictly upgrades rows whose version_ts < FIRST10_34_MEDIA_VERSION_TS so newer Admin uploads are never overwritten.
    const syncedFirst10Row = await db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM core_cms_media WHERE phase = 1 AND version_ts >= ?`
      )
      .bind(FIRST10_34_MEDIA_VERSION_TS)
      .first<{ cnt?: number }>();
    if (Number(syncedFirst10Row?.cnt || 0) < FIRST10_34_MEDIA_MANIFEST.length) {
      for (const item of FIRST10_34_MEDIA_MANIFEST) {
        await db
          .prepare(
            `INSERT INTO core_cms_media (
              id, r2_key, post_slug, phase, role, sha256_hash, mime_type,
              width, height, size_bytes, alt_text, caption, watermarked,
              watermark_label, version_ts, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'DemoWeb0đ', ?, ?, ?)
            ON CONFLICT(r2_key) DO UPDATE SET
              sha256_hash = excluded.sha256_hash,
              mime_type = excluded.mime_type,
              width = excluded.width,
              height = excluded.height,
              size_bytes = excluded.size_bytes,
              alt_text = excluded.alt_text,
              caption = excluded.caption,
              watermarked = 1,
              watermark_label = 'DemoWeb0đ',
              version_ts = excluded.version_ts,
              updated_at = excluded.updated_at
            WHERE core_cms_media.version_ts < excluded.version_ts`
          )
          .bind(
            item.id,
            item.r2_key,
            item.post_slug,
            item.phase,
            item.role,
            item.sha256_hash,
            item.mime_type,
            item.width,
            item.height,
            item.size_bytes,
            item.alt_text,
            item.caption,
            item.version_ts,
            nowIso,
            nowIso
          )
          .run();

        if (item.role === 'cover') {
          await db
            .prepare(
              `UPDATE core_cms_posts SET cover_media_key = ?, updated_at = ? WHERE slug = ? AND (cover_media_key = '' OR cover_media_key != ?)`
            )
            .bind(item.r2_key, nowIso, item.post_slug, item.r2_key)
            .run();
        }
      }
    }
  } catch {
    // Non-fatal: Admin can still trigger POST /api/core/cms/seed-60-matrix explicitly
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

function normalizeCmsStatus(raw: unknown): CoreCmsStatus {
  if (raw === 'published') return 'published';
  if (raw === 'scheduled') return 'scheduled';
  return 'draft';
}

function normalizePhase(raw: unknown): 1 | 2 | 3 {
  const n = Number(raw);
  if (n === 2) return 2;
  if (n === 3) return 3;
  return 1;
}

function mapRowToCmsPost(row: Record<string, unknown>): CoreCmsPost {
  const readMins = Math.max(1, Number(row.reading_minutes || row.read_minutes) || 3);
  return {
    id: String(row.id || ''),
    slug: String(row.slug || row.id || ''),
    title: String(row.title || ''),
    excerpt: String(row.excerpt || ''),
    content: String(row.content || ''),
    category: String(row.category || 'Chung'),
    coverTone: String(row.cover_tone || 'from-[#0B192C] to-[#1E3A5F]'),
    readMinutes: readMins,
    readingMinutes: readMins,
    status: normalizeCmsStatus(row.status),
    seoTags: safeJsonParse<string[]>(row.seo_tags_json, []),
    authorName: String(row.author_name || 'Duy Võ Studio'),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
    phase: normalizePhase(row.phase),
    seriesOrder: Math.max(0, Math.round(Number(row.series_order) || 0)),
    topicCluster: String(row.topic_cluster || ''),
    prevSlug: String(row.prev_slug || ''),
    nextSlug: String(row.next_slug || ''),
    relatedSlugs: safeJsonParse<string[]>(row.related_slugs_json, []),
    ctaPreset: String(row.cta_preset || ''),
    coverMediaKey: String(row.cover_media_key || ''),
    faqItems: safeJsonParse<CoreCmsFaqItem[]>(row.faq_json, []),
    tokensUsed: safeJsonParse<string[]>(row.tokens_used_json, []),
    scheduledAt: row.scheduled_at ? String(row.scheduled_at) : null,
    publishedAt: row.published_at ? String(row.published_at) : null,
    lang: row.lang === 'en' ? 'en' : 'vi',
    industrySlug: String(row.industry_slug || ''),
    funnelStage:
      row.funnel_stage === 'bofu' || row.funnel_stage === 'mofu' ? row.funnel_stage : 'tofu',
    answerFirstVi: String(row.answer_first_vi || ''),
    geoScore: Math.max(0, Math.min(100, Math.round(Number(row.geo_score) || 0))),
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
        .prepare(
          `SELECT * FROM core_cms_posts
           ORDER BY CASE WHEN series_order > 0 THEN 0 ELSE 1 END ASC, phase ASC, series_order ASC, updated_at DESC
           LIMIT 200`
        )
        .all<Record<string, unknown>>()
    : await db
        .prepare(
          `SELECT * FROM core_cms_posts
           WHERE status = ?
           ORDER BY CASE WHEN series_order > 0 THEN 0 ELSE 1 END ASC, phase ASC, series_order ASC, updated_at DESC
           LIMIT 120`
        )
        .bind('published')
        .all<Record<string, unknown>>();
  return res.results.map(mapRowToCmsPost);
}

export async function getCoreCmsPostBySlugD1(
  db: D1DatabaseLike,
  slug: string,
  includeDrafts: boolean
): Promise<CoreCmsPost | null> {
  await ensureCoreD1Schema(db);
  const cleanSlug = slug.trim().toLowerCase().slice(0, 140);
  if (!cleanSlug) return null;
  const row = includeDrafts
    ? await db
        .prepare(`SELECT * FROM core_cms_posts WHERE slug = ? LIMIT 1`)
        .bind(cleanSlug)
        .first<Record<string, unknown>>()
    : await db
        .prepare(`SELECT * FROM core_cms_posts WHERE slug = ? AND status = ? LIMIT 1`)
        .bind(cleanSlug, 'published')
        .first<Record<string, unknown>>();
  return row ? mapRowToCmsPost(row) : null;
}

export async function upsertCoreCmsPostD1(
  db: D1DatabaseLike,
  post: CoreCmsPost,
  updatedBy: string
): Promise<CoreCmsPost> {
  await ensureCoreD1Schema(db);
  const now = new Date().toISOString();
  const cleanId = post.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 96);
  const status = normalizeCmsStatus(post.status);
  const readMins = Math.max(
    1,
    Math.min(120, Math.round(Number(post.readingMinutes || post.readMinutes) || 5))
  );
  const cleanFaq: CoreCmsFaqItem[] = Array.isArray(post.faqItems)
    ? post.faqItems
        .filter((f) => f && typeof f.q === 'string' && typeof f.a === 'string')
        .map((f) => ({ q: f.q.trim().slice(0, 300), a: f.a.trim().slice(0, 1200) }))
        .filter((f) => f.q.length > 0 && f.a.length > 0)
        .slice(0, 12)
    : [];
  const cleanRelated = Array.isArray(post.relatedSlugs)
    ? post.relatedSlugs
        .map((s) => String(s).trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 120))
        .filter(Boolean)
        .slice(0, 8)
    : [];
  const cleanTokens = Array.isArray(post.tokensUsed)
    ? Array.from(new Set(post.tokensUsed.map((t) => String(t).trim().slice(0, 140)).filter(Boolean))).slice(0, 60)
    : [];

  const cleanPost: CoreCmsPost = {
    id: cleanId || `post-${Date.now().toString(36)}`,
    slug: (post.slug || cleanId).replace(/[^a-z0-9-]/gi, '-').toLowerCase().slice(0, 120),
    title: post.title.trim().slice(0, 220),
    excerpt: post.excerpt.trim().slice(0, 700),
    content: post.content.trim().slice(0, 48000),
    category: (post.category.trim() || 'Chung').slice(0, 80),
    coverTone: (post.coverTone || 'from-[#0B192C] to-[#1E3A5F]').slice(0, 80),
    readMinutes: readMins,
    readingMinutes: readMins,
    status,
    seoTags: Array.isArray(post.seoTags)
      ? post.seoTags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
      : [],
    authorName: (post.authorName?.trim() || 'Duy Võ Studio').slice(0, 100),
    createdAt: post.createdAt || now,
    updatedAt: now,
    phase: normalizePhase(post.phase),
    seriesOrder: Math.max(0, Math.min(999, Math.round(Number(post.seriesOrder) || 0))),
    topicCluster: String(post.topicCluster || '').trim().slice(0, 80),
    prevSlug: String(post.prevSlug || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 120),
    nextSlug: String(post.nextSlug || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 120),
    relatedSlugs: cleanRelated,
    ctaPreset: String(post.ctaPreset || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40),
    coverMediaKey: String(post.coverMediaKey || '').trim().slice(0, 240),
    faqItems: cleanFaq,
    tokensUsed: cleanTokens,
    scheduledAt: post.scheduledAt ? String(post.scheduledAt).trim().slice(0, 40) : null,
    publishedAt: status === 'published' ? (post.publishedAt || now) : (post.publishedAt || null),
    lang: post.lang === 'en' ? 'en' : 'vi',
    industrySlug: String(post.industrySlug || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 80),
    funnelStage:
      post.funnelStage === 'bofu' || post.funnelStage === 'mofu' ? post.funnelStage : 'tofu',
    answerFirstVi: String(post.answerFirstVi || '').trim().slice(0, 800),
    geoScore: 0,
  };

  cleanPost.geoScore = evaluateCmsGeoScore({
    title: cleanPost.title,
    content: cleanPost.content,
    answerFirstVi: cleanPost.answerFirstVi,
    faqItems: cleanPost.faqItems,
    industrySlug: cleanPost.industrySlug,
  }).score;

  await db
    .prepare(
      `INSERT INTO core_cms_posts (
        id, slug, title, excerpt, content, category, cover_tone, read_minutes, reading_minutes,
        status, seo_tags_json, author_name, updated_by, created_at, updated_at,
        phase, series_order, topic_cluster, prev_slug, next_slug, related_slugs_json,
        cta_preset, cover_media_key, faq_json, tokens_used_json, scheduled_at, published_at, lang,
        industry_slug, funnel_stage, answer_first_vi, geo_score
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        slug = excluded.slug,
        title = excluded.title,
        excerpt = excluded.excerpt,
        content = excluded.content,
        category = excluded.category,
        cover_tone = excluded.cover_tone,
        read_minutes = excluded.read_minutes,
        reading_minutes = excluded.reading_minutes,
        status = excluded.status,
        seo_tags_json = excluded.seo_tags_json,
        author_name = excluded.author_name,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at,
        phase = excluded.phase,
        series_order = excluded.series_order,
        topic_cluster = excluded.topic_cluster,
        prev_slug = excluded.prev_slug,
        next_slug = excluded.next_slug,
        related_slugs_json = excluded.related_slugs_json,
        cta_preset = excluded.cta_preset,
        cover_media_key = excluded.cover_media_key,
        faq_json = excluded.faq_json,
        tokens_used_json = excluded.tokens_used_json,
        scheduled_at = excluded.scheduled_at,
        published_at = COALESCE(core_cms_posts.published_at, excluded.published_at),
        lang = excluded.lang,
        industry_slug = excluded.industry_slug,
        funnel_stage = excluded.funnel_stage,
        answer_first_vi = excluded.answer_first_vi,
        geo_score = excluded.geo_score`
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
      cleanPost.readingMinutes,
      cleanPost.status,
      JSON.stringify(cleanPost.seoTags),
      cleanPost.authorName,
      updatedBy.slice(0, 128),
      cleanPost.createdAt,
      cleanPost.updatedAt,
      cleanPost.phase ?? 1,
      cleanPost.seriesOrder ?? 0,
      cleanPost.topicCluster ?? '',
      cleanPost.prevSlug ?? '',
      cleanPost.nextSlug ?? '',
      JSON.stringify(cleanPost.relatedSlugs ?? []),
      cleanPost.ctaPreset ?? '',
      cleanPost.coverMediaKey ?? '',
      JSON.stringify(cleanPost.faqItems ?? []),
      JSON.stringify(cleanPost.tokensUsed ?? []),
      cleanPost.scheduledAt ?? null,
      cleanPost.publishedAt ?? null,
      cleanPost.lang ?? 'vi',
      cleanPost.industrySlug ?? '',
      cleanPost.funnelStage ?? 'tofu',
      cleanPost.answerFirstVi ?? '',
      cleanPost.geoScore ?? 0
    )
    .run();

  return cleanPost;
}

export async function publishDueScheduledPostsD1(
  db: D1DatabaseLike,
  nowIso = new Date().toISOString()
): Promise<{ publishedCount: number; publishedSlugs: string[] }> {
  await ensureCoreD1Schema(db);
  const due = await db
    .prepare(
      `SELECT id, slug FROM core_cms_posts
       WHERE status = ? AND scheduled_at IS NOT NULL AND scheduled_at != '' AND scheduled_at <= ?
       LIMIT 60`
    )
    .bind('scheduled', nowIso)
    .all<{ id?: string; slug?: string }>();

  const rows = due.results || [];
  if (rows.length === 0) {
    return { publishedCount: 0, publishedSlugs: [] };
  }

  const publishedSlugs: string[] = [];
  for (const row of rows) {
    const id = String(row.id || '');
    if (!id) continue;
    await db
      .prepare(
        `UPDATE core_cms_posts
         SET status = ?, published_at = COALESCE(published_at, ?), updated_at = ?, updated_by = ?
         WHERE id = ?`
      )
      .bind('published', nowIso, nowIso, 'cron:drip-publisher', id)
      .run();
    if (row.slug) publishedSlugs.push(String(row.slug));
  }
  return { publishedCount: publishedSlugs.length, publishedSlugs };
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

// ============================================================================
// GLOBAL VARIABLES (SSOT)
// ============================================================================

const VALID_VAR_CATEGORIES = new Set<CoreGlobalVariableCategory>([
  'pricing',
  'stats',
  'promo',
  'brand',
  'contact',
  'general',
]);

function mapRowToGlobalVariable(row: Record<string, unknown>): CoreGlobalVariable {
  const cat = String(row.category || 'general') as CoreGlobalVariableCategory;
  return {
    varKey: String(row.var_key || ''),
    label: String(row.label || ''),
    category: VALID_VAR_CATEGORIES.has(cat) ? cat : 'general',
    valueVi: String(row.value_vi || ''),
    valueEn: String(row.value_en || ''),
    description: String(row.description || ''),
    updatedAt: String(row.updated_at || new Date().toISOString()),
    updatedBy: String(row.updated_by || 'system'),
  };
}

export async function listGlobalVariablesD1(db: D1DatabaseLike): Promise<CoreGlobalVariable[]> {
  await ensureCoreD1Schema(db);
  const res = await db
    .prepare(`SELECT * FROM core_global_variables ORDER BY category ASC, var_key ASC LIMIT 200`)
    .all<Record<string, unknown>>();
  return (res.results || []).map(mapRowToGlobalVariable);
}

export async function upsertGlobalVariablesD1(
  db: D1DatabaseLike,
  items: Array<Partial<CoreGlobalVariable> & { varKey: string }>,
  updatedBy: string
): Promise<CoreGlobalVariable[]> {
  await ensureCoreD1Schema(db);
  const now = new Date().toISOString();
  for (const raw of items.slice(0, 100)) {
    const cleanKey = String(raw.varKey || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .slice(0, 64);
    if (!cleanKey) continue;
    const cat = String(raw.category || 'general') as CoreGlobalVariableCategory;
    const safeCat: CoreGlobalVariableCategory = VALID_VAR_CATEGORIES.has(cat) ? cat : 'general';
    const label = String(raw.label || cleanKey).trim().slice(0, 120);
    const valueVi = String(raw.valueVi ?? '').trim().slice(0, 600);
    const valueEn = String(raw.valueEn ?? valueVi).trim().slice(0, 600);
    const description = String(raw.description ?? '').trim().slice(0, 400);

    await db
      .prepare(
        `INSERT INTO core_global_variables
          (var_key, label, category, value_vi, value_en, description, updated_at, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(var_key) DO UPDATE SET
           label = excluded.label,
           category = excluded.category,
           value_vi = excluded.value_vi,
           value_en = excluded.value_en,
           description = excluded.description,
           updated_at = excluded.updated_at,
           updated_by = excluded.updated_by`
      )
      .bind(cleanKey, label, safeCat, valueVi, valueEn, description, now, updatedBy.slice(0, 128))
      .run();
  }
  return listGlobalVariablesD1(db);
}

// ============================================================================
// CMS R2 MEDIA LIBRARY (DEDUPLICATED VIA SHA-256)
// ============================================================================

const VALID_MEDIA_ROLES = new Set<CoreCmsMediaRole>([
  'cover',
  'inline_1',
  'inline_2',
  'inline_3',
  'shared',
]);

function mapRowToCmsMedia(row: Record<string, unknown>): CoreCmsMediaItem {
  const roleStr = String(row.role || 'inline_1') as CoreCmsMediaRole;
  const p = Number(row.phase);
  const phase: 0 | 1 | 2 | 3 = p === 1 || p === 2 || p === 3 ? p : 0;
  return {
    id: String(row.id || ''),
    r2Key: String(row.r2_key || ''),
    postSlug: String(row.post_slug || ''),
    phase,
    role: VALID_MEDIA_ROLES.has(roleStr) ? roleStr : 'inline_1',
    sha256Hash: String(row.sha256_hash || ''),
    mimeType: String(row.mime_type || 'image/webp'),
    width: Math.max(0, Math.round(Number(row.width) || 0)),
    height: Math.max(0, Math.round(Number(row.height) || 0)),
    sizeBytes: Math.max(0, Math.round(Number(row.size_bytes) || 0)),
    altText: String(row.alt_text || ''),
    caption: String(row.caption || ''),
    watermarked: Number(row.watermarked) === 1 || row.watermarked === true,
    watermarkLabel: String(row.watermark_label || 'DemoWeb0đ'),
    versionTs: Math.max(0, Math.round(Number(row.version_ts) || 0)),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export async function listCmsMediaD1(
  db: D1DatabaseLike,
  filters?: { phase?: number; postSlug?: string; role?: string; search?: string }
): Promise<CoreCmsMediaItem[]> {
  await ensureCoreD1Schema(db);
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (filters?.phase && [0, 1, 2, 3].includes(filters.phase)) {
    clauses.push('phase = ?');
    params.push(filters.phase);
  }
  if (filters?.postSlug?.trim()) {
    clauses.push('post_slug = ?');
    params.push(filters.postSlug.trim().toLowerCase().slice(0, 140));
  }
  if (filters?.role?.trim() && VALID_MEDIA_ROLES.has(filters.role as CoreCmsMediaRole)) {
    clauses.push('role = ?');
    params.push(filters.role.trim());
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim().slice(0, 100)}%`;
    clauses.push('(alt_text LIKE ? OR caption LIKE ? OR r2_key LIKE ? OR post_slug LIKE ?)');
    params.push(q, q, q, q);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const sql = `SELECT * FROM core_cms_media ${where} ORDER BY created_at DESC LIMIT 400`;
  const stmt = db.prepare(sql);
  const res =
    params.length > 0
      ? await stmt.bind(...params).all<Record<string, unknown>>()
      : await stmt.all<Record<string, unknown>>();
  return (res.results || []).map(mapRowToCmsMedia);
}

export async function getCmsMediaByIdD1(
  db: D1DatabaseLike,
  id: string
): Promise<CoreCmsMediaItem | null> {
  await ensureCoreD1Schema(db);
  const row = await db
    .prepare(`SELECT * FROM core_cms_media WHERE id = ? LIMIT 1`)
    .bind(id.slice(0, 96))
    .first<Record<string, unknown>>();
  return row ? mapRowToCmsMedia(row) : null;
}

export async function getCmsMediaByKeyD1(
  db: D1DatabaseLike,
  r2Key: string
): Promise<CoreCmsMediaItem | null> {
  await ensureCoreD1Schema(db);
  const row = await db
    .prepare(`SELECT * FROM core_cms_media WHERE r2_key = ? LIMIT 1`)
    .bind(r2Key.slice(0, 240))
    .first<Record<string, unknown>>();
  return row ? mapRowToCmsMedia(row) : null;
}

export async function getCmsMediaBySha256D1(
  db: D1DatabaseLike,
  sha256Hash: string
): Promise<CoreCmsMediaItem | null> {
  await ensureCoreD1Schema(db);
  const row = await db
    .prepare(`SELECT * FROM core_cms_media WHERE sha256_hash = ? LIMIT 1`)
    .bind(sha256Hash.trim().toLowerCase().slice(0, 80))
    .first<Record<string, unknown>>();
  return row ? mapRowToCmsMedia(row) : null;
}

export async function upsertCmsMediaD1(
  db: D1DatabaseLike,
  item: CoreCmsMediaItem
): Promise<CoreCmsMediaItem> {
  await ensureCoreD1Schema(db);
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO core_cms_media (
        id, r2_key, post_slug, phase, role, sha256_hash, mime_type,
        width, height, size_bytes, alt_text, caption, watermarked,
        watermark_label, version_ts, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(r2_key) DO UPDATE SET
        post_slug = excluded.post_slug,
        phase = excluded.phase,
        role = excluded.role,
        sha256_hash = excluded.sha256_hash,
        mime_type = excluded.mime_type,
        width = excluded.width,
        height = excluded.height,
        size_bytes = excluded.size_bytes,
        alt_text = excluded.alt_text,
        caption = excluded.caption,
        watermarked = excluded.watermarked,
        watermark_label = excluded.watermark_label,
        version_ts = excluded.version_ts,
        updated_at = excluded.updated_at`
    )
    .bind(
      item.id.slice(0, 96),
      item.r2Key.slice(0, 240),
      item.postSlug.slice(0, 140),
      item.phase,
      item.role,
      item.sha256Hash.toLowerCase().slice(0, 80),
      item.mimeType.slice(0, 48),
      item.width,
      item.height,
      item.sizeBytes,
      item.altText.slice(0, 300),
      item.caption.slice(0, 500),
      item.watermarked ? 1 : 0,
      item.watermarkLabel.slice(0, 64),
      item.versionTs,
      item.createdAt || now,
      now
    )
    .run();
  return { ...item, updatedAt: now };
}

export async function updateCoreCmsPostCoverKeyD1(
  db: D1DatabaseLike,
  postSlug: string,
  coverMediaKey: string
): Promise<boolean> {
  await ensureCoreD1Schema(db);
  const now = new Date().toISOString();
  const res = await db
    .prepare(`UPDATE core_cms_posts SET cover_media_key = ?, updated_at = ? WHERE slug = ?`)
    .bind(coverMediaKey.slice(0, 240), now, postSlug.trim().toLowerCase().slice(0, 140))
    .run();
  return Number((res.meta as { changes?: number } | undefined)?.changes ?? 0) > 0;
}

export async function deleteCmsMediaD1(db: D1DatabaseLike, id: string): Promise<void> {
  await ensureCoreD1Schema(db);
  await db.prepare(`DELETE FROM core_cms_media WHERE id = ?`).bind(id.slice(0, 96)).run();
}

