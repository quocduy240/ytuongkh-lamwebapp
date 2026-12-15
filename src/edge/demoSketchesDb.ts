/**
 * Cloudflare D1 Data Access Layer for Instant Demo Sketches (`/api/demo-sketch`, `/phac-thao/:token`).
 * - Pure Web Standard (crypto.getRandomValues), runs on Cloudflare Workers & Node/Express edge router.
 * - Strict parameterized SQL queries only.
 * - Zero PII policy: strictly whitelists `{ brandName, tagline, accent }` and strips phone/email patterns.
 */

import type { D1DatabaseLike } from './cloudflareDb.ts';
import {
  isDemoThemeId,
  isValidDemoSlug,
  isValidHexColor,
  type DemoSketchAdminSummary,
  type DemoSketchOverrides,
  type DemoSketchRecord,
  type DemoThemeId,
} from '../types/demoEngine';
import {
  ensureContrast,
  sanitizeSketchBrandName,
  trimTaglineCleanly,
} from '../demoEngine/personalize';

const SKETCH_TOKEN_REGEX = /^[A-Za-z0-9_-]{22,64}$/;
const REQUEST_CODE_REGEX = /^[A-Za-z0-9_-]{4,64}$/;
const ALLOWED_OVERRIDE_KEYS = new Set(['brandName', 'tagline', 'accent']);

interface DemoSketchRow {
  token: string;
  request_code: string;
  slug: string;
  theme_id: string;
  overrides_json: string;
  created_at: string;
  views: number;
}

let sketchSchemaMigrated = false;

export async function ensureDemoSketchesD1Schema(db: D1DatabaseLike): Promise<void> {
  if (sketchSchemaMigrated) return;
  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS demo_sketches (
          token TEXT PRIMARY KEY,
          request_code TEXT NOT NULL,
          slug TEXT NOT NULL,
          theme_id TEXT NOT NULL,
          overrides_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          views INTEGER NOT NULL DEFAULT 0
        )`
      )
      .run();
    await db
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_demo_sketches_request_code ON demo_sketches(request_code)`
      )
      .run();
    await db
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_demo_sketches_created_at ON demo_sketches(created_at DESC)`
      )
      .run();
    sketchSchemaMigrated = true;
  } catch (err) {
    console.warn('[demoSketchesDb] Auto-migrate warning:', err);
  }
}

export function isValidSketchToken(token: unknown): token is string {
  return typeof token === 'string' && SKETCH_TOKEN_REGEX.test(token.trim());
}

/**
 * Generates a cryptographically random URL-safe token of 32 chars (24 random bytes base64url, >= 22 chars).
 */
export function generateSketchToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export interface ValidateCreateSketchResult {
  ok: true;
  requestCode: string;
  slug: string;
  themeId: DemoThemeId;
  overrides: DemoSketchOverrides;
}

export interface ValidateCreateSketchError {
  ok: false;
  error: string;
}

export function validateCreateSketchPayload(
  raw: unknown
): ValidateCreateSketchResult | ValidateCreateSketchError {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Payload phải là JSON object hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;

  const requestCode = typeof body.requestCode === 'string' ? body.requestCode.trim() : '';
  if (!REQUEST_CODE_REGEX.test(requestCode)) {
    return { ok: false, error: 'requestCode không hợp lệ.' };
  }

  const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
  if (!isValidDemoSlug(slug)) {
    return { ok: false, error: 'slug mẫu ngành không hợp lệ.' };
  }

  const themeId = typeof body.themeId === 'string' ? body.themeId.trim() : '';
  if (!isDemoThemeId(themeId)) {
    return { ok: false, error: 'themeId không hợp lệ.' };
  }

  const overrides: DemoSketchOverrides = {};
  if (body.overrides !== undefined && body.overrides !== null) {
    if (typeof body.overrides !== 'object' || Array.isArray(body.overrides)) {
      return { ok: false, error: 'overrides phải là object.' };
    }
    const rawOverrides = body.overrides as Record<string, unknown>;
    for (const key of Object.keys(rawOverrides)) {
      if (!ALLOWED_OVERRIDE_KEYS.has(key)) {
        return { ok: false, error: `Trường overrides.${key} không được phép.` };
      }
    }

    if (rawOverrides.brandName !== undefined) {
      if (typeof rawOverrides.brandName !== 'string') {
        return { ok: false, error: 'overrides.brandName phải là chuỗi.' };
      }
      const cleanBrand = sanitizeSketchBrandName(rawOverrides.brandName);
      if (cleanBrand) {
        overrides.brandName = cleanBrand;
      }
    }

    if (rawOverrides.tagline !== undefined) {
      if (typeof rawOverrides.tagline !== 'string') {
        return { ok: false, error: 'overrides.tagline phải là chuỗi.' };
      }
      const cleanTagline = trimTaglineCleanly(rawOverrides.tagline, 90);
      if (cleanTagline) {
        overrides.tagline = cleanTagline;
      }
    }

    if (rawOverrides.accent !== undefined && rawOverrides.accent !== '') {
      if (!isValidHexColor(rawOverrides.accent)) {
        return { ok: false, error: 'overrides.accent phải là mã màu hex hợp lệ (#RRGGBB).' };
      }
      overrides.accent = ensureContrast(rawOverrides.accent, 4.5).accent;
    }
  }

  return {
    ok: true,
    requestCode,
    slug,
    themeId,
    overrides,
  };
}

function mapRowToSketch(row: DemoSketchRow): DemoSketchRecord {
  let parsedOverrides: DemoSketchOverrides = {};
  try {
    const raw = JSON.parse(row.overrides_json) as Record<string, unknown>;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      if (typeof raw.brandName === 'string' && raw.brandName.trim()) {
        parsedOverrides.brandName = sanitizeSketchBrandName(raw.brandName);
      }
      if (typeof raw.tagline === 'string' && raw.tagline.trim()) {
        parsedOverrides.tagline = trimTaglineCleanly(raw.tagline, 90);
      }
      if (typeof raw.accent === 'string' && isValidHexColor(raw.accent)) {
        parsedOverrides.accent = raw.accent.trim();
      }
    }
  } catch {
    parsedOverrides = {};
  }

  const themeId: DemoThemeId = isDemoThemeId(row.theme_id) ? row.theme_id : 'minimal_modern';

  return {
    token: row.token,
    requestCode: row.request_code,
    slug: row.slug,
    themeId,
    overrides: parsedOverrides,
    createdAt: row.created_at,
    views: Number.isFinite(Number(row.views)) ? Math.max(0, Number(row.views)) : 0,
  };
}

export async function createDemoSketchD1(
  db: D1DatabaseLike,
  input: {
    requestCode: string;
    slug: string;
    themeId: DemoThemeId;
    overrides: DemoSketchOverrides;
  }
): Promise<DemoSketchRecord> {
  await ensureDemoSketchesD1Schema(db);
  const token = generateSketchToken();
  const createdAt = new Date().toISOString();
  const overridesJson = JSON.stringify(input.overrides);

  await db
    .prepare(
      `INSERT INTO demo_sketches (token, request_code, slug, theme_id, overrides_json, created_at, views)
       VALUES (?, ?, ?, ?, ?, ?, 0)`
    )
    .bind(token, input.requestCode, input.slug, input.themeId, overridesJson, createdAt)
    .run();

  return {
    token,
    requestCode: input.requestCode,
    slug: input.slug,
    themeId: input.themeId,
    overrides: input.overrides,
    createdAt,
    views: 0,
  };
}

export async function getDemoSketchByTokenD1(
  db: D1DatabaseLike,
  token: string,
  incrementView: boolean
): Promise<DemoSketchRecord | null> {
  if (!isValidSketchToken(token)) return null;
  await ensureDemoSketchesD1Schema(db);

  if (incrementView) {
    await db
      .prepare(`UPDATE demo_sketches SET views = views + 1 WHERE token = ?`)
      .bind(token)
      .run();
  }

  const row = await db
    .prepare(
      `SELECT token, request_code, slug, theme_id, overrides_json, created_at, views
       FROM demo_sketches
       WHERE token = ?
       LIMIT 1`
    )
    .bind(token)
    .first<DemoSketchRow>();

  if (!row) return null;
  return mapRowToSketch(row);
}

/**
 * Updates ONLY `theme_id` for a demo sketch (strict least-privilege mutation).
 */
export async function updateDemoSketchThemeD1(
  db: D1DatabaseLike,
  token: string,
  themeId: DemoThemeId
): Promise<DemoSketchRecord | null> {
  if (!isValidSketchToken(token) || !isDemoThemeId(themeId)) return null;
  await ensureDemoSketchesD1Schema(db);

  const existing = await db
    .prepare(`SELECT token FROM demo_sketches WHERE token = ? LIMIT 1`)
    .bind(token)
    .first<{ token: string }>();

  if (!existing) return null;

  await db
    .prepare(`UPDATE demo_sketches SET theme_id = ? WHERE token = ?`)
    .bind(themeId, token)
    .run();

  return getDemoSketchByTokenD1(db, token, false);
}

export async function listDemoSketchesAdminD1(
  db: D1DatabaseLike,
  limit = 200
): Promise<DemoSketchAdminSummary[]> {
  await ensureDemoSketchesD1Schema(db);
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const res = await db
    .prepare(
      `SELECT token, request_code, slug, theme_id, created_at, views
       FROM demo_sketches
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .bind(safeLimit)
    .all<Omit<DemoSketchRow, 'overrides_json'>>();

  const rows = res.results || [];
  return rows.map((row) => ({
    requestCode: row.request_code,
    token: row.token,
    slug: row.slug,
    themeId: isDemoThemeId(row.theme_id) ? row.theme_id : 'minimal_modern',
    views: Number.isFinite(Number(row.views)) ? Math.max(0, Number(row.views)) : 0,
    createdAt: row.created_at,
  }));
}
