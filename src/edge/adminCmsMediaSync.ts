/**
 * Admin CMS Media Manifest Sync Handler (POST /api/admin/cms/media/sync-manifest)
 * Pure Web Standard Edge module — validates incoming manifest entries, upserts idempotently
 * into Cloudflare D1 `core_cms_media`, updates `core_cms_posts.cover_media_key` for covers,
 * and busts KV caches (`cms:posts:published:v1` + core public feed).
 */

import type { CoreCmsMediaItem, CoreCmsMediaRole } from '../types/corePlatform';
import type { MediaManifestEntry } from '../utils/resolveCmsMedia';
import {
  type D1DatabaseLike,
  updateCoreCmsPostCoverKeyD1,
  upsertCmsMediaD1,
} from './cloudflareDb';

const SAFE_CMS_MANIFEST_R2_KEY_REGEX =
  /^cms\/(?:p[1-3]|shared)\/[a-z0-9][a-z0-9._/-]{2,180}\.(?:webp|png|jpe?g|svg)$/i;

const ALLOWED_ROLES = new Set<CoreCmsMediaRole>([
  'cover',
  'inline_1',
  'inline_2',
  'inline_3',
  'shared',
]);

const ALLOWED_MIME_TYPES = new Set([
  'image/webp',
  'image/png',
  'image/jpeg',
  'image/svg+xml',
]);

export interface SyncMediaManifestResult {
  ok: boolean;
  synced: number;
  coversUpdated: number;
  skipped: number;
  errors: Array<{ index: number; r2_key?: string; error: string }>;
}

function normalizeManifestEntry(
  raw: Record<string, unknown>,
  index: number,
): { ok: true; item: CoreCmsMediaItem } | { ok: false; error: string; r2Key?: string } {
  const r2Key = String(raw.r2_key ?? raw.r2Key ?? '').trim().replace(/^\/+/, '');
  if (!r2Key || r2Key.includes('..') || !SAFE_CMS_MANIFEST_R2_KEY_REGEX.test(r2Key)) {
    return {
      ok: false,
      r2Key,
      error: `Khóa R2 không hợp lệ tại dòng ${index + 1}: "${r2Key}"`,
    };
  }

  const rawRole = String(raw.role ?? '').trim() as CoreCmsMediaRole;
  const role: CoreCmsMediaRole = ALLOWED_ROLES.has(rawRole) ? rawRole : 'inline_1';

  const postSlug = String(raw.post_slug ?? raw.postSlug ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 140);

  const rawPhase = Math.round(Number(raw.phase ?? 1));
  const phase = (rawPhase >= 0 && rawPhase <= 3 ? rawPhase : 1) as 0 | 1 | 2 | 3;

  const rawMime = String(raw.mime_type ?? raw.mimeType ?? 'image/webp').trim().toLowerCase();
  const mimeType = ALLOWED_MIME_TYPES.has(rawMime) ? rawMime : 'image/webp';

  const sha256Hash = String(raw.sha256_hash ?? raw.sha256Hash ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 80);
  if (!sha256Hash) {
    return {
      ok: false,
      r2Key,
      error: `Thiếu sha256_hash tại dòng ${index + 1} (${r2Key})`,
    };
  }

  const width = Math.max(1, Math.min(8192, Math.round(Number(raw.width) || (role === 'cover' ? 1200 : 1280))));
  const height = Math.max(1, Math.min(8192, Math.round(Number(raw.height) || (role === 'cover' ? 630 : 720))));
  const sizeBytes = Math.max(0, Math.min(50_000_000, Math.round(Number(raw.size_bytes ?? raw.sizeBytes) || 0)));
  const versionTs = Math.max(
    1,
    Math.round(Number(raw.version_ts ?? raw.versionTs) || Math.floor(Date.now() / 1000)),
  );
  const id = String(raw.id ?? `med-sync-${index + 1}`)
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 96) || `med-sync-${index + 1}`;
  const altText = String(raw.alt_text ?? raw.altText ?? 'DemoWeb0đ').trim().slice(0, 300);
  const caption = String(raw.caption ?? '').trim().slice(0, 500);
  const nowIso = new Date().toISOString();

  return {
    ok: true,
    item: {
      id,
      r2Key,
      postSlug,
      phase,
      role,
      sha256Hash,
      mimeType,
      width,
      height,
      sizeBytes,
      altText,
      caption,
      watermarked: true,
      watermarkLabel: 'DemoWeb0đ',
      versionTs,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

export async function syncMediaManifestToD1(
  db: D1DatabaseLike,
  rawEntries: ReadonlyArray<MediaManifestEntry | Record<string, unknown>>,
): Promise<SyncMediaManifestResult> {
  const limited = rawEntries.slice(0, 500);
  let synced = 0;
  let coversUpdated = 0;
  let skipped = 0;
  const errors: Array<{ index: number; r2_key?: string; error: string }> = [];

  for (let i = 0; i < limited.length; i += 1) {
    const entry = limited[i];
    if (!entry || typeof entry !== 'object') {
      skipped += 1;
      errors.push({ index: i, error: 'Bản ghi không phải JSON object.' });
      continue;
    }

    const normalized = normalizeManifestEntry(entry as Record<string, unknown>, i);
    if (!normalized.ok) {
      skipped += 1;
      errors.push({ index: i, r2_key: normalized.r2Key, error: normalized.error });
      continue;
    }

    await upsertCmsMediaD1(db, normalized.item);
    synced += 1;

    if (normalized.item.role === 'cover' && normalized.item.postSlug) {
      const updated = await updateCoreCmsPostCoverKeyD1(
        db,
        normalized.item.postSlug,
        normalized.item.r2Key,
      );
      if (updated) coversUpdated += 1;
    }
  }

  return {
    ok: synced > 0,
    synced,
    coversUpdated,
    skipped,
    errors,
  };
}
