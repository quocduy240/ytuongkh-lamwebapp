import {
  summarizeIndustryPack,
  validateIndustryPack,
  type DemoIndustryPack,
  type DemoIndustryPackSummary,
} from '../types/demoEngine';
import { loadAllSeedDemoPacks, loadSeedDemoPack, normalizeSeedPackSlug } from '../data/demoPacks';
import type { D1DatabaseLike } from './cloudflareDb.ts';

export interface DemoPacksKvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete?(key: string): Promise<void>;
}

const DEMO_PACKS_PUBLISHED_KV_KEY = 'demo_packs:published:v1';
const DEMO_PACKS_KV_TTL_SEC = 300; // 5 minutes

const DEMO_PACKS_SCHEMA_READY = new WeakSet<object>();

export async function ensureDemoPacksD1Schema(db: D1DatabaseLike): Promise<void> {
  if (DEMO_PACKS_SCHEMA_READY.has(db as unknown as object)) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS demo_packs (
        slug TEXT PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'draft',
        version INTEGER NOT NULL DEFAULT 1,
        pack_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`
    )
    .run();
  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_demo_packs_status_updated
       ON demo_packs (status, updated_at DESC)`
    )
    .run();
  DEMO_PACKS_SCHEMA_READY.add(db as unknown as object);
}

function parseRowToPack(row: {
  slug?: string;
  status?: string;
  version?: number;
  pack_json?: string;
  updated_at?: string;
}): DemoIndustryPack | null {
  if (!row || typeof row.pack_json !== 'string') return null;
  try {
    const parsed = JSON.parse(row.pack_json) as Record<string, unknown>;
    const merged = {
      ...parsed,
      slug: row.slug || parsed.slug,
      status: row.status === 'published' || row.status === 'draft' ? row.status : parsed.status,
      version: typeof row.version === 'number' ? row.version : parsed.version,
    };
    const checked = validateIndustryPack(merged);
    if (!checked.ok) return null;
    return {
      ...checked.pack,
      updatedAt: row.updated_at || checked.pack.updatedAt,
    };
  } catch {
    return null;
  }
}

export async function invalidateDemoPacksCache(kv?: DemoPacksKvLike | null): Promise<void> {
  if (!kv?.delete) return;
  try {
    await kv.delete(DEMO_PACKS_PUBLISHED_KV_KEY);
  } catch {
    // Non-fatal KV purge failure
  }
}

/**
 * Lists demo packs.
 * - When `includeDrafts === false`: returns published summaries, cached in KV for 5 minutes.
 * - Falls back to local seed packs when D1 is unavailable or has 0 rows.
 */
export async function listDemoPacksEdge(options: {
  db: D1DatabaseLike | null;
  kv?: DemoPacksKvLike | null;
  includeDrafts?: boolean;
}): Promise<{ items: DemoIndustryPackSummary[]; source: 'kv' | 'd1' | 'seed' }> {
  const { db, kv, includeDrafts = false } = options;

  if (!includeDrafts && kv) {
    try {
      const cached = await kv.get(DEMO_PACKS_PUBLISHED_KV_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as DemoIndustryPackSummary[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return { items: parsed, source: 'kv' };
        }
      }
    } catch {
      // Fall through to D1 / seed
    }
  }

  let dbPacks: DemoIndustryPack[] = [];
  if (db) {
    try {
      await ensureDemoPacksD1Schema(db);
      const sql = includeDrafts
        ? 'SELECT slug, status, version, pack_json, updated_at FROM demo_packs ORDER BY updated_at DESC'
        : "SELECT slug, status, version, pack_json, updated_at FROM demo_packs WHERE status = 'published' ORDER BY updated_at DESC";
      const res = await db.prepare(sql).all<{
        slug: string;
        status: string;
        version: number;
        pack_json: string;
        updated_at: string;
      }>();
      const rows = Array.isArray(res.results) ? res.results : [];
      for (const row of rows) {
        const pack = parseRowToPack(row);
        if (pack) dbPacks.push(pack);
      }
    } catch {
      dbPacks = [];
    }
  }

  if (dbPacks.length === 0) {
    const seeds = await loadAllSeedDemoPacks();
    const filteredSeeds = includeDrafts ? seeds : seeds.filter((p) => p.status === 'published');
    const summaries = filteredSeeds.map(summarizeIndustryPack);
    if (!includeDrafts && kv && summaries.length > 0) {
      try {
        await kv.put(DEMO_PACKS_PUBLISHED_KV_KEY, JSON.stringify(summaries), {
          expirationTtl: DEMO_PACKS_KV_TTL_SEC,
        });
      } catch {
        // Non-fatal
      }
    }
    return { items: summaries, source: 'seed' };
  }

  const summaries = dbPacks.map(summarizeIndustryPack);
  if (!includeDrafts && kv && summaries.length > 0) {
    try {
      await kv.put(DEMO_PACKS_PUBLISHED_KV_KEY, JSON.stringify(summaries), {
        expirationTtl: DEMO_PACKS_KV_TTL_SEC,
      });
    } catch {
      // Non-fatal
    }
  }
  return { items: summaries, source: 'd1' };
}

/**
 * Fetches a single full DemoIndustryPack by slug (with seed alias fallback when D1 has no record).
 * Non-admin callers only receive `published` packs.
 */
export async function getDemoPackEdge(options: {
  db: D1DatabaseLike | null;
  slug: string;
  includeDrafts?: boolean;
}): Promise<{ pack: DemoIndustryPack | null; source: 'd1' | 'seed' | 'none' }> {
  const { db, slug, includeDrafts = false } = options;
  const canonicalSlug = normalizeSeedPackSlug(slug);

  if (db) {
    try {
      await ensureDemoPacksD1Schema(db);
      const row = await db
        .prepare('SELECT slug, status, version, pack_json, updated_at FROM demo_packs WHERE slug = ? LIMIT 1')
        .bind(canonicalSlug)
        .first<{
          slug: string;
          status: string;
          version: number;
          pack_json: string;
          updated_at: string;
        }>();
      if (row) {
        const pack = parseRowToPack(row);
        if (pack && (includeDrafts || pack.status === 'published')) {
          return { pack, source: 'd1' };
        }
        return { pack: null, source: 'none' };
      }
    } catch {
      // Fall back to seed pack below
    }
  }

  const seedPack = await loadSeedDemoPack(canonicalSlug);
  if (seedPack && (includeDrafts || seedPack.status === 'published')) {
    return { pack: seedPack, source: 'seed' };
  }
  return { pack: null, source: 'none' };
}

export async function upsertDemoPackD1(options: {
  db: D1DatabaseLike;
  kv?: DemoPacksKvLike | null;
  pack: DemoIndustryPack;
}): Promise<{ pack: DemoIndustryPack; updatedAt: string }> {
  const { db, kv, pack } = options;
  await ensureDemoPacksD1Schema(db);
  const updatedAt = new Date().toISOString();
  const storedPack: DemoIndustryPack = {
    ...pack,
    updatedAt,
  };
  await db
    .prepare(
      `INSERT INTO demo_packs (slug, status, version, pack_json, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(slug) DO UPDATE SET
         status = excluded.status,
         version = excluded.version,
         pack_json = excluded.pack_json,
         updated_at = excluded.updated_at`
    )
    .bind(
      storedPack.slug,
      storedPack.status,
      storedPack.version,
      JSON.stringify(storedPack),
      updatedAt
    )
    .run();
  await invalidateDemoPacksCache(kv);
  return { pack: storedPack, updatedAt };
}

export async function deleteDemoPackD1(options: {
  db: D1DatabaseLike;
  kv?: DemoPacksKvLike | null;
  slug: string;
}): Promise<{ deleted: boolean }> {
  const { db, kv, slug } = options;
  await ensureDemoPacksD1Schema(db);
  const result = await db
    .prepare('DELETE FROM demo_packs WHERE slug = ?')
    .bind(slug)
    .run();
  await invalidateDemoPacksCache(kv);
  const changes = Number((result.meta as { changes?: number } | undefined)?.changes ?? 1);
  return { deleted: changes > 0 };
}
