/**
 * Cloudflare D1 + KV Data Access Layer for Share-to-Boss Demo Snapshots (`/api/demo-snapshot`, `/snap/:shortId`).
 * - Pure Web Standards (`crypto.getRandomValues`, `crypto.subtle.digest`) for Cloudflare Workers & Node.
 * - Strict Zero-PII policy: only whitelists `{ brandName, tagline, accent }` and strips phone/email patterns.
 * - Multi-device stakeholder view tracking via salted daily SHA-256(IP + UA + date) — never stores raw IP.
 */

import type { D1DatabaseLike } from './cloudflareDb.ts';
import {
  isDemoThemeId,
  isValidDemoSlug,
  isValidHexColor,
  type DemoSketchOverrides,
  type DemoThemeId,
} from '../types/demoEngine';
import {
  sanitizeSketchBrandName,
  trimTaglineCleanly,
} from '../demoEngine/personalize';

export interface SnapshotKvLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete?(key: string): Promise<void>;
}

const SHORT_ID_REGEX = /^[A-Za-z0-9_-]{8,24}$/;
const DEAL_TOKEN_REGEX = /^[A-Za-z0-9_-]{8,64}$/;
const FEATURE_ID_REGEX = /^[a-z0-9_-]{2,64}$/i;
const SNAPSHOT_KV_TTL_SECONDS = 86_400;

export interface DemoSnapshotRecord {
  shortId: string;
  slug: string;
  themeId: DemoThemeId;
  overrides: DemoSketchOverrides;
  selectedFeatures: string[];
  estimatedMinVnd: number;
  estimatedMaxVnd: number;
  estimatedDays: number;
  parentDealToken: string;
  funnelSessionId: string;
  views: number;
  uniqueDevices: number;
  createdAt: string;
}

export interface CreateDemoSnapshotInput {
  slug: string;
  themeId: DemoThemeId;
  overrides: DemoSketchOverrides;
  selectedFeatures?: string[];
  estimatedMinVnd?: number;
  estimatedMaxVnd?: number;
  estimatedDays?: number;
  parentDealToken?: string;
  funnelSessionId?: string;
}

interface DemoSnapshotRow {
  short_id: string;
  slug: string;
  theme_id: string;
  overrides_json: string;
  selected_features_json: string;
  estimated_min_vnd: number;
  estimated_max_vnd: number;
  estimated_days: number;
  parent_deal_token: string;
  funnel_session_id: string;
  views: number;
  unique_devices: number;
  created_at: string;
}

const inMemorySnapshots = new Map<string, DemoSnapshotRecord>();
const inMemoryDeviceSets = new Map<string, Set<string>>();
let snapshotSchemaEnsured = false;

export function buildSnapshotKvKey(shortId: string): string {
  return `snap:v1:${shortId}`;
}

export function buildSnapshotDeviceKvKey(shortId: string, deviceHash: string): string {
  return `snap:dev:v1:${shortId}:${deviceHash}`;
}

export function isValidSnapshotShortId(shortId: string): boolean {
  return SHORT_ID_REGEX.test(shortId);
}

export function generateSnapshotShortId(length = 10): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export async function computeSnapshotDeviceHash(
  clientIp: string,
  userAgent: string,
  daySalt?: string,
): Promise<string> {
  const salt = daySalt || new Date().toISOString().slice(0, 10);
  const raw = `${clientIp.trim().slice(0, 64)}|${userAgent.trim().slice(0, 180)}|${salt}`;
  const encoded = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < 12; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function stripPii(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '')
    .replace(/(?:\+?84|0)(?:[\s.\-_]?\d){8,10}\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeSnapshotOverrides(raw: unknown): DemoSketchOverrides {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  const out: DemoSketchOverrides = {};

  if (typeof obj.brandName === 'string') {
    const clean = sanitizeSketchBrandName(stripPii(obj.brandName));
    if (clean) out.brandName = clean;
  }
  if (typeof obj.tagline === 'string') {
    const clean = trimTaglineCleanly(stripPii(obj.tagline), 110);
    if (clean) out.tagline = clean;
  }
  if (typeof obj.accent === 'string' && isValidHexColor(obj.accent.trim())) {
    out.accent = obj.accent.trim().toUpperCase();
  }
  return out;
}

export function validateCreateSnapshotPayload(
  raw: unknown,
): { ok: true; data: CreateDemoSnapshotInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Dữ liệu snapshot không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;
  const slug = String(body.slug || '').trim().toLowerCase();
  if (!isValidDemoSlug(slug)) {
    return { ok: false, error: 'Mã ngành mẫu (slug) không hợp lệ.' };
  }
  const rawTheme = String(body.themeId || 'minimal_modern').trim();
  const themeId: DemoThemeId = isDemoThemeId(rawTheme) ? rawTheme : 'minimal_modern';
  const overrides = sanitizeSnapshotOverrides(body.overrides);

  const selectedFeatures = Array.isArray(body.selectedFeatures)
    ? Array.from(
        new Set(
          body.selectedFeatures
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim())
            .filter((item) => FEATURE_ID_REGEX.test(item)),
        ),
      ).slice(0, 24)
    : [];

  const estimatedMinVnd = Math.max(0, Math.min(500_000_000, Math.round(Number(body.estimatedMinVnd || 0))));
  const estimatedMaxVnd = Math.max(
    estimatedMinVnd,
    Math.min(500_000_000, Math.round(Number(body.estimatedMaxVnd || estimatedMinVnd))),
  );
  const estimatedDays = Math.max(1, Math.min(180, Math.round(Number(body.estimatedDays || 5))));

  const rawParentDeal = typeof body.parentDealToken === 'string' ? body.parentDealToken.trim() : '';
  const parentDealToken = DEAL_TOKEN_REGEX.test(rawParentDeal) ? rawParentDeal : '';

  const funnelSessionId =
    typeof body.funnelSessionId === 'string'
      ? body.funnelSessionId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
      : '';

  return {
    ok: true,
    data: {
      slug,
      themeId,
      overrides,
      selectedFeatures,
      estimatedMinVnd,
      estimatedMaxVnd,
      estimatedDays,
      parentDealToken,
      funnelSessionId,
    },
  };
}

function rowToSnapshot(row: DemoSnapshotRow): DemoSnapshotRecord {
  let overrides: DemoSketchOverrides = {};
  let selectedFeatures: string[] = [];
  try {
    overrides = sanitizeSnapshotOverrides(JSON.parse(row.overrides_json || '{}'));
  } catch {
    overrides = {};
  }
  try {
    const parsed = JSON.parse(row.selected_features_json || '[]');
    if (Array.isArray(parsed)) {
      selectedFeatures = parsed.filter((item): item is string => typeof item === 'string').slice(0, 24);
    }
  } catch {
    selectedFeatures = [];
  }
  const themeId: DemoThemeId = isDemoThemeId(row.theme_id) ? row.theme_id : 'minimal_modern';
  return {
    shortId: row.short_id,
    slug: row.slug,
    themeId,
    overrides,
    selectedFeatures,
    estimatedMinVnd: Number(row.estimated_min_vnd || 0),
    estimatedMaxVnd: Number(row.estimated_max_vnd || 0),
    estimatedDays: Number(row.estimated_days || 5),
    parentDealToken: row.parent_deal_token || '',
    funnelSessionId: row.funnel_session_id || '',
    views: Number(row.views || 0),
    uniqueDevices: Number(row.unique_devices || 0),
    createdAt: row.created_at,
  };
}

export async function ensureDemoSnapshotsSchema(db: D1DatabaseLike | null | undefined): Promise<void> {
  if (!db || snapshotSchemaEnsured) return;
  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS demo_snapshots (
          short_id TEXT PRIMARY KEY,
          slug TEXT NOT NULL,
          theme_id TEXT NOT NULL,
          overrides_json TEXT NOT NULL,
          selected_features_json TEXT NOT NULL DEFAULT '[]',
          estimated_min_vnd INTEGER NOT NULL DEFAULT 0,
          estimated_max_vnd INTEGER NOT NULL DEFAULT 0,
          estimated_days INTEGER NOT NULL DEFAULT 5,
          parent_deal_token TEXT DEFAULT '',
          funnel_session_id TEXT DEFAULT '',
          views INTEGER NOT NULL DEFAULT 0,
          unique_devices INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
      )
      .run();
    await db
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_demo_snapshots_deal ON demo_snapshots(parent_deal_token)`,
      )
      .run();
    await db
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_demo_snapshots_created ON demo_snapshots(created_at DESC)`,
      )
      .run();
    snapshotSchemaEnsured = true;
  } catch (err) {
    console.warn('[demoSnapshotsDb] ensureSchema warning:', err instanceof Error ? err.message : String(err));
  }
}

export async function createDemoSnapshotD1(
  db: D1DatabaseLike | null | undefined,
  kv: SnapshotKvLike | null | undefined,
  input: CreateDemoSnapshotInput,
): Promise<DemoSnapshotRecord> {
  const shortId = generateSnapshotShortId(10);
  const createdAt = new Date().toISOString();
  const safeOverrides = sanitizeSnapshotOverrides(input.overrides);
  const selectedFeatures = Array.isArray(input.selectedFeatures)
    ? input.selectedFeatures.slice(0, 24)
    : [];

  const record: DemoSnapshotRecord = {
    shortId,
    slug: input.slug,
    themeId: input.themeId,
    overrides: safeOverrides,
    selectedFeatures,
    estimatedMinVnd: Math.max(0, Math.round(Number(input.estimatedMinVnd || 0))),
    estimatedMaxVnd: Math.max(0, Math.round(Number(input.estimatedMaxVnd || 0))),
    estimatedDays: Math.max(1, Math.round(Number(input.estimatedDays || 5))),
    parentDealToken: input.parentDealToken || '',
    funnelSessionId: input.funnelSessionId || '',
    views: 0,
    uniqueDevices: 0,
    createdAt,
  };

  if (db) {
    await ensureDemoSnapshotsSchema(db);
    await db
      .prepare(
        `INSERT INTO demo_snapshots (
          short_id, slug, theme_id, overrides_json, selected_features_json,
          estimated_min_vnd, estimated_max_vnd, estimated_days,
          parent_deal_token, funnel_session_id, views, unique_devices, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`,
      )
      .bind(
        record.shortId,
        record.slug,
        record.themeId,
        JSON.stringify(record.overrides),
        JSON.stringify(record.selectedFeatures),
        record.estimatedMinVnd,
        record.estimatedMaxVnd,
        record.estimatedDays,
        record.parentDealToken,
        record.funnelSessionId,
        record.createdAt,
      )
      .run();
  } else {
    inMemorySnapshots.set(record.shortId, record);
  }

  if (kv) {
    try {
      await kv.put(buildSnapshotKvKey(record.shortId), JSON.stringify(record), {
        expirationTtl: SNAPSHOT_KV_TTL_SECONDS,
      });
    } catch {
      // Non-fatal KV cache write
    }
  }

  return record;
}

export async function getDemoSnapshotMetadataEdge(
  db: D1DatabaseLike | null | undefined,
  kv: SnapshotKvLike | null | undefined,
  shortId: string,
): Promise<DemoSnapshotRecord | null> {
  if (!isValidSnapshotShortId(shortId)) return null;

  if (kv) {
    try {
      const cached = await kv.get(buildSnapshotKvKey(shortId));
      if (cached) {
        return JSON.parse(cached) as DemoSnapshotRecord;
      }
    } catch {
      // Fall through to D1
    }
  }

  if (db) {
    await ensureDemoSnapshotsSchema(db);
    const row = await db
      .prepare(`SELECT * FROM demo_snapshots WHERE short_id = ? LIMIT 1`)
      .bind(shortId)
      .first<DemoSnapshotRow>();
    if (!row) return null;
    const record = rowToSnapshot(row);
    if (kv) {
      try {
        await kv.put(buildSnapshotKvKey(shortId), JSON.stringify(record), {
          expirationTtl: SNAPSHOT_KV_TTL_SECONDS,
        });
      } catch {
        // Non-fatal
      }
    }
    return record;
  }

  return inMemorySnapshots.get(shortId) || null;
}

export async function getDemoSnapshotWithTrackingD1(
  db: D1DatabaseLike | null | undefined,
  kv: SnapshotKvLike | null | undefined,
  shortId: string,
  options?: {
    countView?: boolean;
    deviceHash?: string;
  },
): Promise<{
  snapshot: DemoSnapshotRecord | null;
  isNewDevice: boolean;
}> {
  if (!isValidSnapshotShortId(shortId)) {
    return { snapshot: null, isNewDevice: false };
  }

  const countView = options?.countView === true;
  const deviceHash = (options?.deviceHash || '').trim().slice(0, 32);

  let isNewDevice = false;
  if (countView && deviceHash) {
    if (kv) {
      try {
        const devKey = buildSnapshotDeviceKvKey(shortId, deviceHash);
        const alreadySeen = await kv.get(devKey);
        if (!alreadySeen) {
          isNewDevice = true;
          await kv.put(devKey, '1', { expirationTtl: SNAPSHOT_KV_TTL_SECONDS });
        }
      } catch {
        isNewDevice = false;
      }
    } else {
      const set = inMemoryDeviceSets.get(shortId) || new Set<string>();
      if (!set.has(deviceHash)) {
        set.add(deviceHash);
        inMemoryDeviceSets.set(shortId, set);
        isNewDevice = true;
      }
    }
  }

  if (!db) {
    const existing = inMemorySnapshots.get(shortId) || null;
    if (!existing) return { snapshot: null, isNewDevice: false };
    if (countView) {
      existing.views += 1;
      if (isNewDevice) existing.uniqueDevices += 1;
    }
    return { snapshot: { ...existing }, isNewDevice };
  }

  await ensureDemoSnapshotsSchema(db);
  if (countView) {
    const incDevice = isNewDevice ? 1 : 0;
    await db
      .prepare(
        `UPDATE demo_snapshots
         SET views = views + 1,
             unique_devices = unique_devices + ?
         WHERE short_id = ?`,
      )
      .bind(incDevice, shortId)
      .run();
  }

  const row = await db
    .prepare(`SELECT * FROM demo_snapshots WHERE short_id = ? LIMIT 1`)
    .bind(shortId)
    .first<DemoSnapshotRow>();

  if (!row) return { snapshot: null, isNewDevice: false };
  const snapshot = rowToSnapshot(row);

  if (kv) {
    try {
      await kv.put(buildSnapshotKvKey(shortId), JSON.stringify(snapshot), {
        expirationTtl: SNAPSHOT_KV_TTL_SECONDS,
      });
    } catch {
      // Non-fatal
    }
  }

  return { snapshot, isNewDevice };
}

export function resetInMemoryDemoSnapshotsForTest(): void {
  inMemorySnapshots.clear();
  inMemoryDeviceSets.clear();
  snapshotSchemaEnsured = false;
}
