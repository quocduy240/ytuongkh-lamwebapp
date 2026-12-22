/**
 * Deterministic Dynamic CMS Token & Embed Block Resolver (100% Pure Code — Zero LLM)
 * Shared between Cloudflare Workers Edge (First-Byte SEO & API) and React Frontend.
 *
 * Inline tokens:
 *   {{var.<var_key>}}
 *   {{pkg.<sku_or_slug>.name}} | {{pkg.<sku_or_slug>.price}}
 *   {{project.<slug>.name}} | {{project.<slug>.url}} | {{project.<slug>.category}} | {{project.count}}
 *
 * Dynamic embed blocks (written on their own line in Markdown):
 *   [block:pricing-cards category="all|ecommerce|service|edtech"]
 *   [block:portfolio-showcase id="daythemnhantri|langthangboston|toankhaisang|all"]
 *   [block:live-preview id="<slug>" device="desktop|mobile"]
 *   [block:before-after]
 *   [block:iceberg-3-7]
 *   [block:roadmap-6-steps]
 *   [block:cta-form preset="<type>" title="..." subtitle="..."]
 *   [img:r2 key="cms/p1/bai-01/fig-01.webp" alt="..." caption="..."]
 */

import type {
  CmsDynamicBlockPayload,
  CoreCmsFaqItem,
  CoreCmsMediaItem,
  CoreCmsPost,
  CoreGlobalVariable,
  CoreProduct,
} from '../types/corePlatform.ts';
import type { CompletedWebProject } from '../types/ideaForm.ts';
import { lookupCms210MediaBlueprint } from '../data/cms60ArticlesMatrix.ts';
import { FIRST10_34_MEDIA_MAP } from '../utils/resolveCmsMedia.ts';

export interface PortfolioSnapshotItem {
  id: string;
  slug: string;
  titleVi: string;
  titleEn: string;
  taglineVi: string;
  taglineEn: string;
  summaryVi: string;
  summaryEn: string;
  categoryVi: string;
  categoryEn: string;
  liveUrl: string;
  domain: string;
  themeColor: string;
  faviconUrl?: string;
  status: string;
  features: Array<{ titleVi: string; titleEn: string; descVi: string; descEn: string }>;
}

export interface CmsResolverContext {
  lang: 'vi' | 'en';
  adminPreview?: boolean;
  variables: Record<string, CoreGlobalVariable>;
  products: CoreProduct[];
  packages?: Array<{
    id: string;
    code: string;
    nameVi: string;
    nameEn: string;
    taglineVi: string;
    taglineEn: string;
    priceVnd: number;
    priceUsd: number;
    deliveryDays: string;
    featuresVi: string[];
    featuresEn: string[];
    enabled: boolean;
  }>;
  projects: PortfolioSnapshotItem[];
  mediaByKey: Record<string, CoreCmsMediaItem>;
}

export interface CmsResolutionResult {
  resolvedTitle: string;
  resolvedExcerpt: string;
  resolvedContent: string;
  resolvedFaq: CoreCmsFaqItem[];
  resolvedBlocks: CmsDynamicBlockPayload[];
  missingTokens: string[];
  tokensUsed: string[];
}

const INLINE_TOKEN_RE = /\{\{\s*([a-zA-Z0-9_.:-]{2,96})\s*\}\}/g;
const BLOCK_LINE_RE = /^\[(block:[a-z0-9-]+|img:r2)([^\]]*)\]$/i;
const ATTR_PAIR_RE = /([a-zA-Z0-9_-]+)\s*=\s*"([^"]*)"/g;

export function formatVndCurrency(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  return `${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`;
}

export function normalizeSlugKey(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\.(com|vn|win|app|net|org|io).*$/, '')
    .replace(/[^a-z0-9_-]/g, '');
}

export function toPortfolioSnapshotItems(projects: CompletedWebProject[]): PortfolioSnapshotItem[] {
  return projects
    .filter((p) => p && p.status === 'published')
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
    .map((p) => {
      const slug = normalizeSlugKey(p.domain || p.id || p.title?.vi || '');
      return {
        id: p.id,
        slug: slug || p.id,
        titleVi: p.title?.vi || p.domain,
        titleEn: p.title?.en || p.title?.vi || p.domain,
        taglineVi: p.tagline?.vi || '',
        taglineEn: p.tagline?.en || p.tagline?.vi || '',
        summaryVi: p.summary?.vi || '',
        summaryEn: p.summary?.en || p.summary?.vi || '',
        categoryVi: p.category?.vi || '',
        categoryEn: p.category?.en || p.category?.vi || '',
        liveUrl: p.url,
        domain: p.domain,
        themeColor: p.themeColor || '#0B192C',
        faviconUrl: p.faviconUrl,
        status: p.status,
        features: (p.features || []).slice(0, 6).map((f) => ({
          titleVi: f.title?.vi || '',
          titleEn: f.title?.en || f.title?.vi || '',
          descVi: f.description?.vi || '',
          descEn: f.description?.en || f.description?.vi || '',
        })),
      };
    });
}

function parseBlockAttrs(rawAttrs: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  ATTR_PAIR_RE.lastIndex = 0;
  let match: RegExpExecArray | null = ATTR_PAIR_RE.exec(rawAttrs);
  while (match) {
    attrs[match[1].toLowerCase()] = match[2];
    match = ATTR_PAIR_RE.exec(rawAttrs);
  }
  return attrs;
}

function findProductOrPackage(
  slugOrSku: string,
  ctx: CmsResolverContext
): { name: string; priceVnd: number } | null {
  const key = slugOrSku.trim().toLowerCase();
  const prod = ctx.products.find(
    (p) =>
      p.sku.toLowerCase() === key ||
      p.id.toLowerCase() === key ||
      normalizeSlugKey(p.sku) === normalizeSlugKey(key) ||
      normalizeSlugKey(p.id) === normalizeSlugKey(key)
  );
  if (prod) {
    return { name: prod.name, priceVnd: prod.priceVnd };
  }
  const pkg = (ctx.packages || []).find(
    (p) =>
      p.code.toLowerCase() === key ||
      p.id.toLowerCase() === key ||
      normalizeSlugKey(p.code) === normalizeSlugKey(key)
  );
  if (pkg) {
    return { name: ctx.lang === 'en' ? pkg.nameEn : pkg.nameVi, priceVnd: pkg.priceVnd };
  }
  return null;
}

function findProject(slugOrId: string, ctx: CmsResolverContext): PortfolioSnapshotItem | null {
  const key = normalizeSlugKey(slugOrId);
  return (
    ctx.projects.find(
      (p) =>
        p.id.toLowerCase() === slugOrId.trim().toLowerCase() ||
        p.slug === key ||
        normalizeSlugKey(p.domain) === key
    ) || null
  );
}

/**
 * Extracts all inline tokens and block tags referenced in a post for usage stats & audit.
 */
export function extractTokensAndBlocks(post: Pick<CoreCmsPost, 'title' | 'excerpt' | 'content' | 'faqItems'>): string[] {
  const found = new Set<string>();
  const faqText = (post.faqItems || []).map((f) => `${f.q}\n${f.a}`).join('\n');
  const fullText = `${post.title || ''}\n${post.excerpt || ''}\n${post.content || ''}\n${faqText}`;

  INLINE_TOKEN_RE.lastIndex = 0;
  let m: RegExpExecArray | null = INLINE_TOKEN_RE.exec(fullText);
  while (m) {
    found.add(m[1].trim());
    m = INLINE_TOKEN_RE.exec(fullText);
  }

  for (const rawLine of fullText.split('\n')) {
    const trimmed = rawLine.trim();
    const bm = BLOCK_LINE_RE.exec(trimmed);
    if (bm) {
      const tagType = bm[1].toLowerCase();
      const attrs = parseBlockAttrs(bm[2] || '');
      if (tagType === 'img:r2' && attrs.key) {
        found.add(`img:r2:${attrs.key}`);
      } else {
        const suffix = attrs.id || attrs.category || attrs.preset || '';
        found.add(suffix ? `${tagType}:${suffix}` : tagType);
      }
    }
  }
  return Array.from(found).slice(0, 60);
}

/**
 * Resolves a single inline string containing `{{...}}` tokens.
 */
export function resolveInlineTokens(
  input: string,
  ctx: CmsResolverContext,
  missingTokensCollector: Set<string>,
  tokensUsedCollector?: Set<string>,
  sourceArticleSlug?: string
): string {
  if (!input || !input.includes('{{')) return input || '';

  const srcQuery = sourceArticleSlug
    ? `?src=article:${encodeURIComponent(sourceArticleSlug)}`
    : '';

  return input.replace(INLINE_TOKEN_RE, (_full, rawExpr: string) => {
    const expr = String(rawExpr || '').trim();
    tokensUsedCollector?.add(expr);

    // 0. Product-Led Funnel Tokens: {{DEMO_CARD:<slug>}}, {{XRAY_CTA}}, {{QUICK_TCO_TABLE}}
    if (expr.toUpperCase().startsWith('DEMO_CARD:')) {
      const slug = expr.slice('DEMO_CARD:'.length).trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
      if (slug.length >= 2) {
        const href = `/mau/${encodeURIComponent(slug)}${srcQuery}`;
        const label = slug.replace(/-/g, ' ');
        return ctx.lang === 'en'
          ? `\n> **Interactive Live Demo (${label})** — Test real speed, mobile UX & instant quote: [Launch 0đ Demo →](${href})\n`
          : `\n> **Trải nghiệm Mẫu Demo Tương tác (${label})** — Đổi tên thương hiệu, bật tắt tính năng & xem giá tức thì: [Mở Demo chạy thật 0đ →](${href})\n`;
      }
    }

    if (expr.toUpperCase() === 'XRAY_CTA') {
      const href = `/${srcQuery ? `${srcQuery}&tool=xray` : '?tool=xray'}#xray`;
      return ctx.lang === 'en'
        ? `\n> **Free Website X-Ray & Competitor Benchmark** — Score 5 pillars in 5 seconds & auto-generate an upgrade sketch: [Run Free X-Ray →](${href})\n`
        : `\n> **Chụp X-Quang Website & So găng Đối thủ (Miễn phí 0đ)** — Chấm điểm 5 trụ cột trong 5 giây và tự động dựng bản Demo vượt đối thủ: [Quét Website ngay →](${href})\n`;
    }

    if (expr.toUpperCase() === 'QUICK_TCO_TABLE') {
      return [
        '',
        '| Hạng mục chi phí (3 năm) | Web giá rẻ truyền thống | DemoWeb0đ (Cloudflare Edge) |',
        '| :--- | :--- | :--- |',
        '| Chi phí dựng ban đầu | 2.5tr – 4tr (không Demo trước) | Lite MVP 4.9tr · Growth Full 9.5tr (0đ có Demo trước) |',
        '| Hosting & Gia hạn 3 năm | 4.5tr – 9tr (VPS / Shared Hosting) | **0đ/tháng** (Cloudflare Workers + D1 + KV + R2 Free Tier) |',
        '| Bảo mật & Tốc độ tải | 3–6 giây, dễ lỗi plugin | **< 0.8 giây LCP**, SSL & chống DDoS Enterprise |',
        '| Tự triển khai nhanh | Không hỗ trợ | **Starter Kit $10** (~250k) — Hoàn 100% khi đặt cọc làm trọn gói |',
        '',
      ].join('\n');
    }

    const parts = expr.split('.');

    // 1. {{var.<var_key>}}
    if (parts[0] === 'var' && parts.length >= 2) {
      const varKey = parts.slice(1).join('.').toLowerCase();
      const v = ctx.variables[varKey];
      if (v) {
        return ctx.lang === 'en' ? v.valueEn || v.valueVi : v.valueVi || v.valueEn;
      }
      missingTokensCollector.add(`{{${expr}}}`);
      return ctx.adminPreview ? `[THIẾU BIẾN: ${expr}]` : '';
    }

    // 2. {{pkg.<sku_or_slug>.<name|price>}}
    if (parts[0] === 'pkg' && parts.length >= 3) {
      const field = parts[parts.length - 1].toLowerCase();
      const skuOrSlug = parts.slice(1, -1).join('.');
      const found = findProductOrPackage(skuOrSlug, ctx);
      if (found) {
        if (field === 'name') return found.name;
        if (field === 'price') return formatVndCurrency(found.priceVnd);
      }
      missingTokensCollector.add(`{{${expr}}}`);
      return ctx.adminPreview ? `[THIẾU GÓI: ${expr}]` : '';
    }

    // 3. {{project.count}} or {{project.<slug>.<name|url|category>}}
    if (parts[0] === 'project') {
      if (parts.length === 2 && parts[1] === 'count') {
        const count = Math.max(ctx.projects.length, 3);
        return ctx.lang === 'en' ? `${count}+ live projects` : `${count}+ sản phẩm thực tế`;
      }
      if (parts.length >= 3) {
        const field = parts[parts.length - 1].toLowerCase();
        const slug = parts.slice(1, -1).join('.');
        const proj = findProject(slug, ctx);
        if (proj) {
          if (field === 'name') return ctx.lang === 'en' ? proj.titleEn : proj.titleVi;
          if (field === 'url') return proj.liveUrl;
          if (field === 'category') return ctx.lang === 'en' ? proj.categoryEn : proj.categoryVi;
          if (field === 'domain') return proj.domain;
        }
      }
      missingTokensCollector.add(`{{${expr}}}`);
      return ctx.adminPreview ? `[THIẾU DỰ ÁN: ${expr}]` : '';
    }

    missingTokensCollector.add(`{{${expr}}}`);
    return ctx.adminPreview ? `[TOKEN KHÔNG HỢP LỆ: ${expr}]` : '';
  });
}

/**
 * Resolves a complete CMS post: inline tokens in title/excerpt/content/FAQ + Dynamic Embed Blocks.
 * Block lines in `resolvedContent` are replaced with deterministic placeholder markers
 * `<!--CMS_BLOCK:blk_0-->` so Frontend renders interactive components seamlessly in exact order.
 */
export function resolveCmsPostDynamic(
  post: CoreCmsPost,
  ctx: CmsResolverContext
): CmsResolutionResult {
  const missingTokens = new Set<string>();
  const tokensUsed = new Set<string>();
  const resolvedBlocks: CmsDynamicBlockPayload[] = [];

  const resolvedTitle = resolveInlineTokens(post.title || '', ctx, missingTokens, tokensUsed, post.slug);
  const resolvedExcerpt = resolveInlineTokens(post.excerpt || '', ctx, missingTokens, tokensUsed, post.slug);
  const resolvedFaq: CoreCmsFaqItem[] = (post.faqItems || []).map((item) => ({
    q: resolveInlineTokens(item.q || '', ctx, missingTokens, tokensUsed, post.slug),
    a: resolveInlineTokens(item.a || '', ctx, missingTokens, tokensUsed, post.slug),
  }));

  const lines = String(post.content || '').split('\n');
  const outLines: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const blockMatch = BLOCK_LINE_RE.exec(trimmed);
    if (!blockMatch) {
      outLines.push(resolveInlineTokens(rawLine, ctx, missingTokens, tokensUsed, post.slug));
      continue;
    }

    const rawKind = blockMatch[1].toLowerCase();
    const attrs = parseBlockAttrs(blockMatch[2] || '');
    // Resolve inline tokens inside block attributes (e.g. title="Nhận Demo {{var.demo_cost}}")
    for (const [k, v] of Object.entries(attrs)) {
      attrs[k] = resolveInlineTokens(v, ctx, missingTokens, tokensUsed, post.slug);
    }

    const blockId = `blk_${resolvedBlocks.length}`;

    if (rawKind === 'img:r2') {
      const r2Key = (attrs.key || '').trim();
      tokensUsed.add(`img:r2:${r2Key}`);
      const uploadedMedia = r2Key ? ctx.mediaByKey[r2Key] || null : null;
      const first10Meta = !uploadedMedia && r2Key ? FIRST10_34_MEDIA_MAP[r2Key] || null : null;
      const blueprint = !uploadedMedia && r2Key ? lookupCms210MediaBlueprint(r2Key) : null;
      const media: CoreCmsMediaItem | null =
        uploadedMedia ||
        (blueprint
          ? {
              id: `bp-${blueprint.index}`,
              r2Key: blueprint.r2Key,
              postSlug: blueprint.postSlug,
              phase: blueprint.phase,
              role: blueprint.role,
              sha256Hash: '',
              mimeType: first10Meta ? 'image/webp' : 'image/svg+xml',
              width: first10Meta?.width || blueprint.width,
              height: first10Meta?.height || blueprint.height,
              sizeBytes: 0,
              altText: attrs.alt || first10Meta?.alt_text || blueprint.altText,
              caption: attrs.caption || first10Meta?.caption || blueprint.caption,
              watermarked: true,
              watermarkLabel: 'DemoWeb0đ',
              versionTs: first10Meta?.version_ts || 1,
              createdAt: '',
              updatedAt: '',
            }
          : null);
      const missingReason = !r2Key
        ? 'Thiếu thuộc tính key="..." trên thẻ [img:r2]'
        : !media
          ? `Không tìm thấy ảnh R2 với khóa "${r2Key}" trong thư viện Media.`
          : undefined;
      if (missingReason) {
        missingTokens.add(`[img:r2 key="${r2Key}"]`);
      }
      if (!missingReason || ctx.adminPreview) {
        resolvedBlocks.push({
          id: blockId,
          type: 'img-r2',
          rawTag: trimmed,
          attrs,
          media,
          missingReason,
        });
        outLines.push(`[[CMS_BLOCK:${blockId}]]`);
      }
      continue;
    }

    const blockName = rawKind.replace(/^block:/, '') as CmsDynamicBlockPayload['type'];
    tokensUsed.add(rawKind);

    let missingReason: string | undefined;
    let resolvedData: unknown = undefined;

    if (blockName === 'pricing-cards') {
      const cat = (attrs.category || 'all').toLowerCase();
      const pkgs = (ctx.packages || []).filter((p) => p.enabled !== false);
      const activeProds = ctx.products.filter((p) => p.status === 'active');
      const fallbackProds: CoreProduct[] = [
        {
          id: 'pkg-starter-edge',
          sku: 'WEB-STARTER-EDGE',
          name: 'Website Doanh nghiệp & Landing Page Edge',
          category: 'service',
          priceVnd: 7500000,
          compareAtVnd: 9500000,
          stock: 99,
          variants: ['Tiêu chuẩn', 'Song ngữ VI/EN'],
          accentTone: '#0B192C',
          shortDesc: 'Tốc độ 0.7s LCP, SEO First-Byte HTMLRewriter, bảo mật AES-256 & CMS quản trị động. Demo 0đ trong 24–48h.',
          status: 'active',
          featured: false,
          createdAt: '',
          updatedAt: '',
        },
        {
          id: 'pkg-pro-commerce',
          sku: 'WEB-PRO-COMMERCE',
          name: 'Website Bán hàng / Đặt lịch + VietQR Tự động',
          category: 'ecommerce',
          priceVnd: 11500000,
          compareAtVnd: 14500000,
          stock: 99,
          variants: ['Shop Online', 'Spa / Booking', 'POS + Kho SKU'],
          accentTone: '#C8102E',
          shortDesc: 'Giỏ hàng 3 chạm / Đặt lịch 20 giây, VietQR HMAC-SHA256 + Stripe USD, đồng bộ Google Sheets & Calendar.',
          status: 'active',
          featured: true,
          createdAt: '',
          updatedAt: '',
        },
        {
          id: 'pkg-edtech-webapp',
          sku: 'WEBAPP-EDTECH-CUSTOM',
          name: 'Webapp EdTech / Hệ thống Nghiệp vụ Riêng',
          category: 'edtech',
          priceVnd: 13500000,
          compareAtVnd: 18000000,
          stock: 99,
          variants: ['Cổng Học vụ CMS', 'Webapp Tương tác', 'AI-Coding Đồng hành'],
          accentTone: '#1D4ED8',
          shortDesc: 'Kiến trúc Clean Architecture trên Cloudflare Workers + D1 + R2, phân quyền RBAC & nâng cấp theo Vòng lặp Kaizen.',
          status: 'active',
          featured: false,
          createdAt: '',
          updatedAt: '',
        },
      ];
      const baseProds = activeProds.length > 0 ? activeProds : fallbackProds;
      const catFiltered =
        cat === 'all'
          ? baseProds
          : baseProds.filter((p) => {
              const hay = `${p.category} ${p.name} ${p.shortDesc}`.toLowerCase();
              if (cat === 'ecommerce') return hay.includes('ecommerce') || hay.includes('bán hàng') || hay.includes('shop') || hay.includes('pos') || hay.includes('vietqr');
              if (cat === 'service') return hay.includes('service') || hay.includes('đặt lịch') || hay.includes('spa') || hay.includes('doanh nghiệp');
              if (cat === 'edtech') return hay.includes('edtech') || hay.includes('giáo dục') || hay.includes('học') || hay.includes('webapp');
              return true;
            });
      const finalProds = catFiltered.length > 0 ? catFiltered : baseProds;
      resolvedData = { category: cat, packages: pkgs, products: finalProds };
    } else if (blockName === 'portfolio-showcase') {
      const targetId = (attrs.id || 'all').trim().toLowerCase();
      const matched =
        targetId === 'all'
          ? ctx.projects
          : ctx.projects.filter(
              (p) =>
                p.slug === normalizeSlugKey(targetId) ||
                p.id.toLowerCase() === targetId ||
                normalizeSlugKey(p.domain) === normalizeSlugKey(targetId)
            );
      resolvedData = matched;
      if (matched.length === 0) {
        missingReason = `Không tìm thấy dự án "${targetId}" trong danh sách Portfolio đã xuất bản.`;
        missingTokens.add(trimmed);
      }
    } else if (blockName === 'live-preview') {
      const targetId = (attrs.id || '').trim().toLowerCase();
      const proj = findProject(targetId, ctx) || ctx.projects[0] || null;
      resolvedData = proj ? { project: proj, device: attrs.device === 'mobile' ? 'mobile' : 'desktop' } : null;
      if (!proj) {
        missingReason = `Không tìm thấy dự án "${targetId}" để mô phỏng live-preview.`;
        missingTokens.add(trimmed);
      }
    } else if (blockName === 'before-after') {
      resolvedData = {
        lcpOld: ctx.variables.lcp_old?.valueVi || '5.4s',
        lcpNew: ctx.variables.lcp_new?.valueVi || '0.7s LCP',
        mobileScore: ctx.variables.mobile_score?.valueVi || '98/100 Mobile',
      };
    } else if (blockName === 'iceberg-3-7') {
      resolvedData = { compact: true };
    } else if (blockName === 'roadmap-6-steps') {
      resolvedData = {
        stagesLabel:
          ctx.lang === 'en'
            ? ctx.variables.process_stages?.valueEn || '6 stages'
            : ctx.variables.process_stages?.valueVi || '6 giai đoạn',
      };
    } else if (blockName === 'cta-form') {
      resolvedData = {
        preset: attrs.preset || post.ctaPreset || 'corporate',
        refSlug: post.slug,
        title:
          attrs.title ||
          (ctx.lang === 'en'
            ? `Get Your ${ctx.variables.demo_cost?.valueEn || '$0'} Live Interactive Demo in ${ctx.variables.demo_time?.valueEn || '24–48h'}`
            : `Nhận bản Demo chạy thật ${ctx.variables.demo_cost?.valueVi || '0đ'} trong ${ctx.variables.demo_time?.valueVi || '24–48 giờ'}`),
        subtitle:
          attrs.subtitle ||
          (ctx.lang === 'en'
            ? ctx.variables.promo_current?.valueEn || '100% Free Live Demo before any commitment'
            : ctx.variables.promo_current?.valueVi || 'Miễn phí 100% bản Demo chạy thật, hài lòng mới triển khai'),
      };
    } else {
      missingReason = `Khối động không được hỗ trợ: [${rawKind}]`;
      missingTokens.add(trimmed);
    }

    if (!missingReason || ctx.adminPreview) {
      resolvedBlocks.push({
        id: blockId,
        type: blockName,
        rawTag: trimmed,
        attrs,
        missingReason,
        resolvedData,
      });
      outLines.push(`[[CMS_BLOCK:${blockId}]]`);
    }
  }

  return {
    resolvedTitle,
    resolvedExcerpt,
    resolvedContent: outLines.join('\n'),
    resolvedFaq,
    resolvedBlocks,
    missingTokens: Array.from(missingTokens),
    tokensUsed: Array.from(tokensUsed),
  };
}
