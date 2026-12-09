/**
 * Pure Web-Standard R2 Media Security Validator & 60-Article Integrity Auditor (Zero LLM)
 * - Magic-byte verification for WebP / PNG / JPEG (<= 2MB)
 * - SHA-256 cryptographic digest via Web Crypto API for global deduplication
 * - Safe R2 key builder (`cms/p{0|1|2|3}/{post_slug}/{cover|fig-01|fig-02|fig-03|asset}.webp`)
 * - Deterministic Integrity Audit across all posts (tokens, media quotas, prev/next nav links)
 */

import type {
  CoreCmsMediaItem,
  CoreCmsMediaRole,
  CoreCmsPost,
  CoreGlobalVariable,
  CoreProduct,
  CmsIntegrityAuditReport,
  CmsIntegrityIssue,
} from '../types/corePlatform.ts';
import {
  resolveCmsPostDynamic,
  type PortfolioSnapshotItem,
} from './cmsTokenResolver.ts';

export const MAX_CMS_MEDIA_BYTES = 2 * 1024 * 1024; // 2MB hard edge ceiling
export const SAFE_CMS_R2_KEY_REGEX = /^cms\/p[0-3]\/[a-z0-9][a-z0-9-]{0,119}\/[a-z0-9][a-z0-9_-]{0,60}\.(webp|png|jpe?g)$/;

export function detectImageMagicBytes(
  bytes: Uint8Array
): { valid: boolean; mimeType?: 'image/webp' | 'image/png' | 'image/jpeg'; ext?: 'webp' | 'png' | 'jpg' } {
  if (!bytes || bytes.length < 12) return { valid: false };

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { valid: true, mimeType: 'image/webp', ext: 'webp' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { valid: true, mimeType: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { valid: true, mimeType: 'image/jpeg', ext: 'jpg' };
  }

  return { valid: false };
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  const arr = Array.from(new Uint8Array(digest));
  return arr.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function decodeBase64DataUrlToBytes(dataUrl: string): Uint8Array | null {
  const trimmed = String(dataUrl || '').trim();
  const base64Part = trimmed.includes(',') ? trimmed.split(',').slice(1).join(',') : trimmed;
  if (!base64Part) return null;
  try {
    const bin = atob(base64Part);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function buildCanonicalCmsR2Key(params: {
  phase: 0 | 1 | 2 | 3;
  postSlug: string;
  role: CoreCmsMediaRole;
  ext: 'webp' | 'png' | 'jpg';
  uniqueSuffix?: string;
}): string {
  const safePhase: 0 | 1 | 2 | 3 = [0, 1, 2, 3].includes(params.phase) ? params.phase : 0;
  const safeSlug =
    String(params.postSlug || 'shared')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 100) || 'shared';

  const roleFileBase: Record<CoreCmsMediaRole, string> = {
    cover: 'cover',
    inline_1: 'fig-01',
    inline_2: 'fig-02',
    inline_3: 'fig-03',
    shared: `asset-${params.uniqueSuffix || Date.now().toString(36)}`,
  };
  const base = roleFileBase[params.role] || 'fig-01';
  const suffix =
    params.role !== 'shared' && params.uniqueSuffix
      ? `-${params.uniqueSuffix.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 8)}`
      : '';
  return `cms/p${safePhase}/${safeSlug}/${base}${suffix}.${params.ext}`;
}

/**
 * Deterministic Integrity Auditor (100% Pure Code — Zero LLM)
 * Audits all CMS posts against Global Variables, Products, Portfolio Snapshot, and R2 Media Library.
 */
export function runCmsIntegrityAudit(params: {
  posts: CoreCmsPost[];
  media: CoreCmsMediaItem[];
  variables: CoreGlobalVariable[];
  products: CoreProduct[];
  projects: PortfolioSnapshotItem[];
}): CmsIntegrityAuditReport {
  const issues: CmsIntegrityIssue[] = [];
  const varMap: Record<string, CoreGlobalVariable> = {};
  for (const v of params.variables) varMap[v.varKey] = v;

  const mediaByKey: Record<string, CoreCmsMediaItem> = {};
  const mediaByPost = new Map<string, CoreCmsMediaItem[]>();
  for (const m of params.media) {
    mediaByKey[m.r2Key] = m;
    if (m.postSlug) {
      const list = mediaByPost.get(m.postSlug) || [];
      list.push(m);
      mediaByPost.set(m.postSlug, list);
    }
  }

  const slugCounts = new Map<string, number>();
  const slugSet = new Set<string>();
  for (const p of params.posts) {
    const s = p.slug.trim().toLowerCase();
    slugSet.add(s);
    slugCounts.set(s, (slugCounts.get(s) || 0) + 1);
  }

  let postsMissingMedia = 0;
  let postsWithBrokenTokens = 0;
  let postsWithBrokenNav = 0;

  for (const post of params.posts) {
    const phase = post.phase || 1;
    const slug = post.slug.trim().toLowerCase();

    if ((slugCounts.get(slug) || 0) > 1) {
      issues.push({
        postId: post.id,
        postSlug: slug,
        postTitle: post.title,
        phase,
        severity: 'error',
        code: 'duplicate_slug',
        message: `Slug "${slug}" bị trùng lặp giữa nhiều bài viết.`,
      });
    }

    // 1. Dynamic Token & Embed Block check
    const resolved = resolveCmsPostDynamic(post, {
      lang: post.lang || 'vi',
      adminPreview: true,
      variables: varMap,
      products: params.products,
      projects: params.projects,
      mediaByKey,
    });

    if (resolved.missingTokens.length > 0) {
      postsWithBrokenTokens += 1;
      issues.push({
        postId: post.id,
        postSlug: slug,
        postTitle: post.title,
        phase,
        severity: 'error',
        code: 'missing_token',
        message: `Thiếu/lỗi ${resolved.missingTokens.length} token hoặc block: ${resolved.missingTokens.slice(0, 3).join(', ')}`,
      });
    }

    // 2. Media coverage check (1 cover + >= 2 inline images)
    const postMedia = mediaByPost.get(slug) || [];
    const hasCover =
      (post.coverMediaKey && Boolean(mediaByKey[post.coverMediaKey])) ||
      postMedia.some((m) => m.role === 'cover');
    const inlineCount = postMedia.filter((m) => m.role.startsWith('inline_')).length;
    const embeddedR2Imgs = resolved.resolvedBlocks.filter(
      (b) => b.type === 'img-r2' && !b.missingReason
    ).length;

    let mediaGap = false;
    if (!hasCover) {
      mediaGap = true;
      issues.push({
        postId: post.id,
        postSlug: slug,
        postTitle: post.title,
        phase,
        severity: 'warning',
        code: 'missing_cover',
        message: 'Chưa gắn ảnh Cover R2 độc nhất (1200×630 WebP Watermark DemoWeb0đ).',
      });
    }
    if (Math.max(inlineCount, embeddedR2Imgs) < 2) {
      mediaGap = true;
      issues.push({
        postId: post.id,
        postSlug: slug,
        postTitle: post.title,
        phase,
        severity: 'warning',
        code: 'low_inline_media',
        message: `Mới có ${Math.max(inlineCount, embeddedR2Imgs)}/2 ảnh minh họa nội dung R2.`,
      });
    }
    if (mediaGap) postsMissingMedia += 1;

    // 3. Series prev_slug / next_slug / related_slugs check
    let navBroken = false;
    if (post.prevSlug && !slugSet.has(post.prevSlug.toLowerCase())) {
      navBroken = true;
      issues.push({
        postId: post.id,
        postSlug: slug,
        postTitle: post.title,
        phase,
        severity: 'warning',
        code: 'broken_nav_slug',
        message: `prev_slug "${post.prevSlug}" chưa tồn tại trong danh sách bài viết.`,
      });
    }
    if (post.nextSlug && !slugSet.has(post.nextSlug.toLowerCase())) {
      navBroken = true;
      issues.push({
        postId: post.id,
        postSlug: slug,
        postTitle: post.title,
        phase,
        severity: 'warning',
        code: 'broken_nav_slug',
        message: `next_slug "${post.nextSlug}" chưa tồn tại trong danh sách bài viết.`,
      });
    }
    if (navBroken) postsWithBrokenNav += 1;
  }

  return {
    checkedAt: new Date().toISOString(),
    totalPosts: params.posts.length,
    publishedPosts: params.posts.filter((p) => p.status === 'published').length,
    scheduledPosts: params.posts.filter((p) => p.status === 'scheduled').length,
    draftPosts: params.posts.filter((p) => p.status === 'draft').length,
    totalMedia: params.media.length,
    postsMissingMedia,
    postsWithBrokenTokens,
    postsWithBrokenNav,
    issues,
  };
}
