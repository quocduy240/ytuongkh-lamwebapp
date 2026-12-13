import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Monitor,
  Smartphone,
  Sparkles,
  Tablet,
} from 'lucide-react';
import { lookupCms210MediaBlueprint } from '../../data/cms60ArticlesMatrix';
import {
  resolveCmsPostDynamic,
  toPortfolioSnapshotItems,
  type PortfolioSnapshotItem,
} from '../../edge/cmsTokenResolver';
import { DEFAULT_COMPLETED_PROJECTS } from '../../edge/portfolioScraperEngine';
import type {
  CmsDynamicBlockPayload,
  CmsResolvedPostResponse,
  CoreCmsMediaItem,
  CoreCmsPost,
  CoreGlobalVariable,
  CoreProduct,
} from '../../types/corePlatform';
import type { CompletedWebProject } from '../../types/ideaForm';
import {
  buildR2ImageUrl,
  FIRST10_34_MEDIA_MAP,
} from '../../utils/resolveCmsMedia';

export interface TocHeading {
  id: string;
  level: 2 | 3;
  text: string;
}

const DEFAULT_VAR_SEED: Array<{
  varKey: string;
  label: string;
  category: CoreGlobalVariable['category'];
  valueVi: string;
  valueEn: string;
}> = [
  { varKey: 'brand_name', label: 'Thương hiệu', category: 'brand', valueVi: 'DemoWeb0đ', valueEn: 'DemoWeb0đ' },
  { varKey: 'site_domain', label: 'Tên miền', category: 'brand', valueVi: 'ytuongkh.duyvo.win', valueEn: 'ytuongkh.duyvo.win' },
  { varKey: 'demo_cost', label: 'Chi phí Demo', category: 'pricing', valueVi: '0đ', valueEn: '$0' },
  { varKey: 'demo_time', label: 'Thời gian Demo', category: 'stats', valueVi: '24–48 giờ', valueEn: '24–48 hours' },
  { varKey: 'process_stages', label: 'Số giai đoạn', category: 'stats', valueVi: '6 giai đoạn', valueEn: '6 stages' },
  { varKey: 'uptime_sla', label: 'Ổn định', category: 'stats', valueVi: '99.9%', valueEn: '99.9%' },
  { varKey: 'lcp_new', label: 'LCP mới', category: 'stats', valueVi: '0.7s LCP', valueEn: '0.7s LCP' },
  { varKey: 'lcp_old', label: 'LCP cũ', category: 'stats', valueVi: '5.4s', valueEn: '5.4s' },
  { varKey: 'mobile_score', label: 'Điểm Mobile', category: 'stats', valueVi: '98/100 Mobile', valueEn: '98/100 Mobile' },
  { varKey: 'starter_price', label: 'Khung giá', category: 'pricing', valueVi: '7.5 – 13.5 triệu VNĐ', valueEn: '$300 – $550' },
  {
    varKey: 'promo_current',
    label: 'Ưu đãi',
    category: 'promo',
    valueVi: 'Miễn phí 100% bản Demo chạy thật 24–48h',
    valueEn: '100% Free Live Demo in 24–48h',
  },
];

export const DEFAULT_CMS_GLOBAL_VARS_MAP: Record<string, CoreGlobalVariable> = Object.fromEntries(
  DEFAULT_VAR_SEED.map((item) => [
    item.varKey,
    {
      ...item,
      description: '',
      updatedAt: '',
      updatedBy: 'system',
    },
  ]),
);

export function cleanCmsPreviewText(raw: string): string {
  return String(raw || '')
    .replace(/\{\{var\.brand_name\}\}/g, 'DemoWeb0đ')
    .replace(/\{\{var\.site_domain\}\}/g, 'ytuongkh.duyvo.win')
    .replace(/\{\{var\.demo_cost\}\}/g, '0đ')
    .replace(/\{\{var\.demo_time\}\}/g, '24–48 giờ')
    .replace(/\{\{var\.lcp_old\}\}/g, '5.4s')
    .replace(/\{\{var\.lcp_new\}\}/g, '0.7s LCP')
    .replace(/\{\{var\.mobile_score\}\}/g, '98/100 Mobile')
    .replace(/\{\{var\.uptime_sla\}\}/g, '99.9%')
    .replace(/\{\{var\.starter_price\}\}/g, '7.5 – 13.5 triệu VNĐ')
    .replace(/\{\{var\.process_stages\}\}/g, '6 giai đoạn')
    .replace(/\{\{var\.promo_current\}\}/g, 'Miễn phí 100% bản Demo chạy thật 24–48h')
    .replace(/\{\{project\.langthangboston\.name\}\}/g, 'Lang Thang Boston')
    .replace(/\{\{project\.langthangboston\.url\}\}/g, 'langthangboston.com')
    .replace(/\{\{project\.daythemnhantri\.name\}\}/g, 'Trung tâm Dạy thêm Nhân Trí')
    .replace(/\{\{project\.daythemnhantri\.url\}\}/g, 'daythemnhantri.com')
    .replace(/\{\{project\.toankhaisang\.name\}\}/g, 'Toán Học Khai Sáng')
    .replace(/\{\{project\.toankhaisang\.url\}\}/g, 'toankhaisang.app')
    .replace(/\{\{project\.count\}\}/g, '3+ sản phẩm thực tế');
}

export function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64) || 'muc'
  );
}

export function extractTocHeadings(markdown: string): TocHeading[] {
  const headings: TocHeading[] = [];
  const lines = markdown.split('\n');
  for (const line of lines) {
    const m2 = line.match(/^##\s+(.+)$/);
    if (m2) {
      const text = m2[1].trim();
      headings.push({ id: slugifyHeading(text), level: 2, text });
      continue;
    }
    const m3 = line.match(/^###\s+(.+)$/);
    if (m3) {
      const text = m3[1].trim();
      headings.push({ id: slugifyHeading(text), level: 3, text });
    }
  }
  return headings;
}

export function resolveCmsPostLocallyFallback(
  localPost: CoreCmsPost,
  opts: {
    lang: 'vi' | 'en';
    allPosts: CoreCmsPost[];
    products: CoreProduct[];
    completedProjects?: CompletedWebProject[];
  },
): CmsResolvedPostResponse {
  const fallbackProjects = toPortfolioSnapshotItems(
    opts.completedProjects?.length ? opts.completedProjects : DEFAULT_COMPLETED_PROJECTS,
  );
  const dynamic = resolveCmsPostDynamic(localPost, {
    lang: opts.lang,
    adminPreview: false,
    variables: DEFAULT_CMS_GLOBAL_VARS_MAP,
    products: opts.products,
    projects: fallbackProjects,
    mediaByKey: {},
  });

  const coverBp = localPost.coverMediaKey
    ? lookupCms210MediaBlueprint(localPost.coverMediaKey)
    : null;
  const coverFirst10Meta = localPost.coverMediaKey
    ? FIRST10_34_MEDIA_MAP[localPost.coverMediaKey]
    : undefined;
  const coverMedia: CoreCmsMediaItem | null = coverBp
    ? {
        id: `bp-${coverBp.index}`,
        r2Key: coverBp.r2Key,
        postSlug: coverBp.postSlug,
        phase: coverBp.phase,
        role: 'cover',
        sha256Hash: '',
        mimeType: coverFirst10Meta ? 'image/webp' : 'image/svg+xml',
        width: coverFirst10Meta?.width || coverBp.width,
        height: coverFirst10Meta?.height || coverBp.height,
        sizeBytes: 0,
        altText: coverFirst10Meta?.alt_text || coverBp.altText,
        caption: coverFirst10Meta?.caption || coverBp.caption,
        watermarked: true,
        watermarkLabel: 'DemoWeb0đ',
        versionTs: localPost.coverVersionTs || coverFirst10Meta?.version_ts || 1,
        createdAt: localPost.createdAt,
        updatedAt: localPost.updatedAt,
      }
    : localPost.coverMediaKey
      ? {
          id: `cover-${localPost.id}`,
          r2Key: localPost.coverMediaKey,
          postSlug: localPost.slug,
          phase: localPost.phase || 1,
          role: 'cover',
          sha256Hash: '',
          mimeType: 'image/webp',
          width: coverFirst10Meta?.width || 1200,
          height: coverFirst10Meta?.height || 630,
          sizeBytes: 0,
          altText: coverFirst10Meta?.alt_text || dynamic.resolvedTitle,
          caption: coverFirst10Meta?.caption || dynamic.resolvedExcerpt,
          watermarked: true,
          watermarkLabel: 'DemoWeb0đ',
          versionTs: localPost.coverVersionTs || coverFirst10Meta?.version_ts || 1,
          createdAt: localPost.createdAt,
          updatedAt: localPost.updatedAt,
        }
      : null;

  const bySlug = new Map(opts.allPosts.map((p) => [p.slug.toLowerCase(), p]));
  const prevFound = localPost.prevSlug ? bySlug.get(localPost.prevSlug.toLowerCase()) || null : null;
  const nextFound = localPost.nextSlug ? bySlug.get(localPost.nextSlug.toLowerCase()) || null : null;
  const relatedFound = (localPost.relatedSlugs || [])
    .map((s) => bySlug.get(s.toLowerCase()))
    .filter((p): p is CoreCmsPost => Boolean(p))
    .slice(0, 3);

  return {
    post: localPost,
    resolvedTitle: dynamic.resolvedTitle,
    resolvedExcerpt: dynamic.resolvedExcerpt,
    resolvedContent: dynamic.resolvedContent,
    resolvedFaq: dynamic.resolvedFaq,
    resolvedBlocks: dynamic.resolvedBlocks,
    missingTokens: dynamic.missingTokens,
    coverMedia,
    prevPost: prevFound
      ? {
          slug: prevFound.slug,
          title: cleanCmsPreviewText(prevFound.title),
          phase: prevFound.phase,
          seriesOrder: prevFound.seriesOrder,
        }
      : null,
    nextPost: nextFound
      ? {
          slug: nextFound.slug,
          title: cleanCmsPreviewText(nextFound.title),
          phase: nextFound.phase,
          seriesOrder: nextFound.seriesOrder,
        }
      : null,
    relatedPosts: relatedFound.map((r) => ({
      slug: r.slug,
      title: cleanCmsPreviewText(r.title),
      excerpt: cleanCmsPreviewText(r.excerpt),
      phase: r.phase,
      seriesOrder: r.seriesOrder,
      coverMediaKey: r.coverMediaKey,
      category: r.category,
    })),
    globalVars: DEFAULT_CMS_GLOBAL_VARS_MAP,
  };
}

function safeHref(raw: string): string | null {
  try {
    const u = new URL(raw, window.location.origin);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.toString();
  } catch {
    // ignore
  }
  return null;
}

/**
 * Renders inline bold (**...**), italic (*...*), inline code (`...`), and Markdown links ([text](url)) safely via React nodes.
 */
export function renderInlineMarkdown(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`b-${keyCounter++}`} className="font-bold text-[#0B192C]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      nodes.push(
        <em key={`i-${keyCounter++}`} className="italic text-slate-800">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`c-${keyCounter++}`}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.88em] text-[#C8102E]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const lm = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (lm) {
        const href = safeHref(lm[2]);
        if (href) {
          nodes.push(
            <a
              key={`a-${keyCounter++}`}
              href={href}
              target={href.startsWith(window.location.origin) ? undefined : '_blank'}
              rel={href.startsWith(window.location.origin) ? undefined : 'noreferrer'}
              className="font-semibold text-[#C8102E] underline decoration-red-300 underline-offset-2 hover:text-[#0B192C]"
            >
              {lm[1]}
            </a>,
          );
        } else {
          nodes.push(lm[1]);
        }
      }
    }
    lastIdx = match.index + token.length;
  }
  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }
  return nodes;
}

export function CmsR2Figure({
  src,
  alt,
  caption,
  width,
  height,
  isCover,
}: {
  src: string;
  alt: string;
  caption?: string;
  width?: number;
  height?: number;
  isCover?: boolean;
}) {
  return (
    <figure className={isCover ? 'my-0' : 'my-7'}>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
        <img
          src={src}
          alt={alt}
          width={width || (isCover ? 1200 : 1280)}
          height={height || (isCover ? 630 : 720)}
          loading={isCover ? 'eager' : 'lazy'}
          decoding="async"
          className="h-auto w-full object-cover"
        />
      </div>
      {caption && (
        <figcaption className="mt-2 text-center text-xs italic text-slate-500">{caption}</figcaption>
      )}
    </figure>
  );
}

export function DynamicEmbedBlockView({
  block,
  articleSlug,
  onNavigateHomeWithPreset,
}: {
  block: CmsDynamicBlockPayload;
  articleSlug: string;
  onNavigateHomeWithPreset: (preset?: string, refSlug?: string) => void;
}) {
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [icebergOpen, setIcebergOpen] = useState(false);

  if (block.type === 'img-r2') {
    const media = block.media;
    const key = media?.r2Key || block.attrs.key || '';
    if (!key) return null;
    const src = buildR2ImageUrl(key, undefined, media?.versionTs);
    if (!src) return null;
    return (
      <CmsR2Figure
        src={src}
        alt={block.attrs.alt || media?.altText || 'Minh họa DemoWeb0đ'}
        caption={block.attrs.caption || media?.caption || ''}
        width={media?.width || 1280}
        height={media?.height || 720}
      />
    );
  }

  if (block.type === 'pricing-cards') {
    const resolvedObj = (block.resolvedData || {}) as { products?: CoreProduct[] };
    const items = Array.isArray(resolvedObj.products) ? resolvedObj.products : [];
    return (
      <div className="my-7 rounded-2xl border border-slate-200 bg-slate-50/80 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#C8102E]">
            Bảng gói giải pháp đồng bộ trực tiếp (SSOT)
          </span>
          <button
            type="button"
            onClick={() => onNavigateHomeWithPreset('corporate', articleSlug)}
            className="text-xs font-bold text-[#0B192C] hover:text-[#C8102E]"
          >
            Nhận Demo 0đ trước khi chốt →
          </button>
        </div>
        <div className="grid gap-3.5 md:grid-cols-3">
          {items.slice(0, 3).map((pkg) => (
            <div
              key={pkg.id}
              className={`flex flex-col justify-between rounded-xl border bg-white p-4 ${
                pkg.featured ? 'border-[#C8102E] ring-1 ring-red-100' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="text-[11px] font-mono font-semibold text-slate-400">{pkg.sku}</div>
                <h4 className="mt-1 text-sm font-bold text-[#0B192C]">{pkg.name}</h4>
                <div className="mt-2 text-lg font-extrabold text-[#C8102E] tabular-nums">
                  {pkg.priceVnd.toLocaleString('vi-VN')}đ
                </div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{pkg.shortDesc}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateHomeWithPreset('corporate', articleSlug)}
                className="mt-4 w-full rounded-lg bg-[#0B192C] px-3 py-2 text-xs font-bold text-white hover:bg-[#162a47]"
              >
                Đăng ký Demo 0đ gói này
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (block.type === 'portfolio-showcase') {
    const items = Array.isArray(block.resolvedData)
      ? (block.resolvedData as PortfolioSnapshotItem[])
      : [];
    return (
      <div className="my-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#0B192C]">
            Dự án thực tế đã triển khai ({items.length} sản phẩm đang chạy)
          </h4>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
            Live Production
          </span>
        </div>
        <div className="grid gap-3.5 md:grid-cols-3">
          {items.map((proj) => (
            <div
              key={proj.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div>
                <span className="inline-block rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 border border-slate-200">
                  {proj.categoryVi}
                </span>
                <h5 className="mt-2 text-sm font-bold text-[#0B192C]">{proj.titleVi}</h5>
                <p className="mt-1 text-xs text-slate-600 line-clamp-3">{proj.summaryVi}</p>
              </div>
              <div className="mt-3 flex items-center justify-between pt-2 border-t border-slate-200/70">
                <a
                  href={proj.liveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#C8102E] hover:underline"
                >
                  Xem Web thật <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  onClick={() => onNavigateHomeWithPreset('corporate', articleSlug)}
                  className="text-[11px] font-semibold text-slate-700 hover:text-[#0B192C]"
                >
                  Làm tương tự
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (block.type === 'live-preview') {
    const resolvedPreview = (block.resolvedData || {}) as {
      project?: PortfolioSnapshotItem;
      device?: string;
    };
    const project = resolvedPreview.project;
    if (!project?.liveUrl) return null;
    const frameWidthClass =
      device === 'mobile'
        ? 'max-w-[375px]'
        : device === 'tablet'
          ? 'max-w-[768px]'
          : 'max-w-full';
    return (
      <div className="my-7 overflow-hidden rounded-2xl border border-slate-200 bg-[#0B192C] text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div>
            <div className="text-xs font-bold text-white">{project.titleVi}</div>
            <div className="font-mono text-[11px] text-slate-300">{project.liveUrl}</div>
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'desktop', icon: Monitor, label: 'Desktop' },
                { id: 'tablet', icon: Tablet, label: 'Tablet' },
                { id: 'mobile', icon: Smartphone, label: 'Mobile' },
              ] as const
            ).map((d) => {
              const Icon = d.icon;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDevice(d.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    device === d.id
                      ? 'bg-[#C8102E] text-white'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{d.label}</span>
                </button>
              );
            })}
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-white/20 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/10"
            >
              Mở tab mới <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
        <div className="flex justify-center bg-slate-900 p-3">
          <iframe
            src={project.liveUrl}
            title={`Live preview ${project.titleVi}`}
            loading="lazy"
            className={`h-[440px] w-full ${frameWidthClass} rounded-xl border border-white/15 bg-white transition-all duration-300`}
          />
        </div>
      </div>
    );
  }

  if (block.type === 'before-after') {
    return (
      <div className="my-7 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-rose-700">
            Trước khi nâng cấp · Web cũ cồng kềnh
          </div>
          <ul className="mt-3 space-y-2 text-xs text-slate-700">
            <li>• Phải đặt cọc 30–50% ngay khi chỉ mới nhìn bản vẽ tĩnh</li>
            <li>• Tải trang 3–6 giây, rớt khách trên di động 4G</li>
            <li>• Phụ thuộc plugin rác, dễ lỗi bảo mật &amp; khó tự cập nhật</li>
          </ul>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
            Sau khi áp dụng DemoWeb0đ · Cloudflare Fullstack
          </div>
          <ul className="mt-3 space-y-2 text-xs text-slate-800 font-medium">
            <li className="flex items-start gap-1.5">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              Nhận bản Demo chạy thật 0đ sau 24–48 giờ trước khi quyết định
            </li>
            <li className="flex items-start gap-1.5">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              Tốc độ Edge &lt; 0.7s LCP, First-Byte SEO + R2 WebP tối ưu tuyệt đối
            </li>
            <li className="flex items-start gap-1.5">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              Admin CMS dữ liệu động — sửa 1 biến, cập nhật đồng loạt toàn trang
            </li>
          </ul>
        </div>
      </div>
    );
  }

  if (block.type === 'iceberg-3-7') {
    return (
      <div className="my-7 rounded-2xl border border-slate-200 bg-gradient-to-br from-[#0B192C] to-[#13294B] p-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
              Mô hình Tảng băng 3/7 — Hệ thống Web Thật
            </span>
            <h4 className="mt-1 text-base font-bold">
              30% Giao diện nổi (Frontend) · 70% Hạ tầng vận hành ngầm (Cloudflare Edge + D1 + R2)
            </h4>
          </div>
          <button
            type="button"
            onClick={() => setIcebergOpen((v) => !v)}
            className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
          >
            {icebergOpen ? 'Thu gọn 7 tầng ngầm' : 'Xem 7 tầng hạ tầng ngầm'}
          </button>
        </div>
        {icebergOpen && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs text-slate-200">
            {[
              '1. Edge CDN & WAF chống Bot/Scraper',
              '2. First-Byte HTMLRewriter SEO & Schema',
              '3. Cloudflare D1 SQLite (CMS & Đơn hàng)',
              '4. Cloudflare KV Cache < 5ms',
              '5. Cloudflare R2 Media & Watermark tự động',
              '6. Admin Portal phân quyền RBAC',
              '7. Cron tự động hóa xuất bản & sao lưu',
            ].map((layer) => (
              <div key={layer} className="rounded-xl border border-white/15 bg-white/5 px-3 py-2">
                {layer}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (block.type === 'roadmap-6-steps') {
    const steps = [
      '1. Gửi ý tưởng 3 phút',
      '2. Phân tích cấu trúc & đối thủ',
      '3. Dựng Demo chạy thật 0đ (24–48h)',
      '4. Trải nghiệm & góp ý tinh chỉnh trực tiếp',
      '5. Ký duyệt & gắn tên miền thật',
      '6. Bàn giao & đồng hành vận hành',
    ];
    return (
      <div className="my-7 rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <div className="mb-3 text-xs font-bold uppercase tracking-wider text-[#0B192C]">
          Lộ trình 6 bước nhận Web chạy thật không rủi ro
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((s) => (
            <div
              key={s}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800"
            >
              {s}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (block.type === 'cta-form') {
    const ctaData = (block.resolvedData || {}) as {
      preset?: string;
      title?: string;
      subtitle?: string;
    };
    const preset = String(ctaData.preset || block.attrs.preset || 'corporate');
    const title =
      ctaData.title ||
      'Sẵn sàng xem trước giao diện thật dành riêng cho doanh nghiệp của bạn?';
    const subtitle =
      ctaData.subtitle ||
      'Hệ thống sẽ tự động điền sẵn đúng loại hình từ bài viết này để bạn gửi ý tưởng chỉ trong 3 phút — không cọc, không ràng buộc.';
    return (
      <div className="my-8 rounded-2xl border border-[#C8102E]/25 bg-gradient-to-r from-[#0B192C] via-[#13294B] to-[#1D3557] p-6 text-white shadow-lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Nhận bản Demo chạy thật 0đ trong 24–48 giờ
            </div>
            <h4 className="mt-2 font-display text-lg font-bold text-white">{title}</h4>
            <p className="mt-1 text-xs text-slate-200">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateHomeWithPreset(preset, articleSlug)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-5 py-3 text-xs font-bold text-white shadow-md hover:bg-[#a60c24] transition"
          >
            Nhận Demo 0đ ngay
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return null;
}

export function CmsMarkdownBody({
  resolvedContent,
  resolvedBlocks,
  articleSlug,
  onNavigateHomeWithPreset,
}: {
  resolvedContent: string;
  resolvedBlocks: CmsDynamicBlockPayload[];
  articleSlug: string;
  onNavigateHomeWithPreset: (preset?: string, refSlug?: string) => void;
}) {
  const blocksById = new Map<string, CmsDynamicBlockPayload>(
    resolvedBlocks.map((b) => [b.id, b]),
  );

  const markdownLines = resolvedContent.split('\n');
  const renderedBody: React.ReactNode[] = [];
  let listBuffer: string[] = [];
  let orderedBuffer: string[] = [];
  let tableBuffer: string[] = [];

  const splitTableRow = (row: string): string[] =>
    row
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());

  const isTableSeparator = (row: string): boolean => {
    const cells = splitTableRow(row);
    return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
  };

  const flushList = (keyPrefix: string) => {
    if (listBuffer.length > 0) {
      renderedBody.push(
        <ul
          key={`ul-${keyPrefix}`}
          className="my-4 space-y-2 pl-5 list-disc text-[15px] text-slate-700 leading-relaxed"
        >
          {listBuffer.map((item, i) => (
            <li key={i}>{renderInlineMarkdown(item)}</li>
          ))}
        </ul>,
      );
      listBuffer = [];
    }
    if (orderedBuffer.length > 0) {
      renderedBody.push(
        <ol
          key={`ol-${keyPrefix}`}
          className="my-4 space-y-2 pl-5 list-decimal text-[15px] text-slate-700 leading-relaxed"
        >
          {orderedBuffer.map((item, i) => (
            <li key={i}>{renderInlineMarkdown(item)}</li>
          ))}
        </ol>,
      );
      orderedBuffer = [];
    }
    if (tableBuffer.length > 0) {
      const hasHeaderSep = tableBuffer.length >= 2 && isTableSeparator(tableBuffer[1]);
      const headerCells = hasHeaderSep ? splitTableRow(tableBuffer[0]) : [];
      const bodyRows = (hasHeaderSep ? tableBuffer.slice(2) : tableBuffer).map(splitTableRow);
      renderedBody.push(
        <div
          key={`tbl-${keyPrefix}`}
          className="my-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs"
        >
          <table className="w-full min-w-[480px] border-collapse text-left text-xs sm:text-sm">
            {headerCells.length > 0 && (
              <thead className="bg-[#0B192C] text-white">
                <tr>
                  {headerCells.map((cell, ci) => (
                    <th key={ci} className="px-4 py-3 font-bold">
                      {renderInlineMarkdown(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody className="divide-y divide-slate-200">
              {bodyRows.map((cells, ri) => (
                <tr key={ri} className={ri % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                  {cells.map((cell, ci) => (
                    <td key={ci} className="px-4 py-3 align-top text-slate-700 leading-relaxed">
                      {renderInlineMarkdown(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      tableBuffer = [];
    }
  };

  markdownLines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`empty-${idx}`);
      return;
    }

    const blockMatch = line.match(/^\[\[CMS_BLOCK:(blk_\d+)\]\]$/);
    if (blockMatch) {
      flushList(`blk-${idx}`);
      const blk = blocksById.get(blockMatch[1]);
      if (blk) {
        renderedBody.push(
          <DynamicEmbedBlockView
            key={blk.id}
            block={blk}
            articleSlug={articleSlug}
            onNavigateHomeWithPreset={onNavigateHomeWithPreset}
          />,
        );
      }
      return;
    }

    if (line.startsWith('|') && line.endsWith('|') && line.split('|').length >= 3) {
      if (listBuffer.length > 0 || orderedBuffer.length > 0) {
        flushList(`pre-tbl-${idx}`);
      }
      tableBuffer.push(line);
      return;
    }

    if (line.startsWith('## ')) {
      flushList(`h2-${idx}`);
      const text = line.slice(3).trim();
      renderedBody.push(
        <h2
          key={`h2-${idx}`}
          id={slugifyHeading(text)}
          className="mt-9 mb-3 scroll-mt-24 font-display text-xl sm:text-2xl font-extrabold text-[#0B192C]"
        >
          {text}
        </h2>,
      );
      return;
    }

    if (line.startsWith('### ')) {
      flushList(`h3-${idx}`);
      const text = line.slice(4).trim();
      renderedBody.push(
        <h3
          key={`h3-${idx}`}
          id={slugifyHeading(text)}
          className="mt-6 mb-2 scroll-mt-24 font-display text-lg font-bold text-[#0B192C]"
        >
          {text}
        </h3>,
      );
      return;
    }

    if (line.startsWith('> ')) {
      flushList(`bq-${idx}`);
      renderedBody.push(
        <blockquote
          key={`bq-${idx}`}
          className="my-5 rounded-r-xl border-l-4 border-[#C8102E] bg-red-50/50 px-4 py-3 text-sm italic text-slate-800"
        >
          {renderInlineMarkdown(line.slice(2).trim())}
        </blockquote>,
      );
      return;
    }

    const orderedMatch = line.match(/^\d+\.\s+(.+)$/);
    if (orderedMatch) {
      if (listBuffer.length > 0 || tableBuffer.length > 0) {
        flushList(`pre-ol-${idx}`);
      }
      orderedBuffer.push(orderedMatch[1].trim());
      return;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (orderedBuffer.length > 0 || tableBuffer.length > 0) {
        flushList(`pre-ul-${idx}`);
      }
      listBuffer.push(line.slice(2).trim());
      return;
    }

    flushList(`p-${idx}`);
    renderedBody.push(
      <p key={`p-${idx}`} className="my-4 text-[15.5px] text-slate-700 leading-[1.8]">
        {renderInlineMarkdown(line)}
      </p>,
    );
  });
  flushList('end');

  return <>{renderedBody}</>;
}
