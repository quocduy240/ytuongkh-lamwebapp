import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  HelpCircle,
  Layers,
  List,
  Loader2,
  Monitor,
  Search,
  Smartphone,
  Sparkles,
  Tablet,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useCorePlatform } from '../../context/CorePlatformContext';
import {
  resolveCmsPostDynamic,
  toPortfolioSnapshotItems,
  type PortfolioSnapshotItem,
} from '../../edge/cmsTokenResolver';
import {
  CMS_TOPIC_CLUSTERS,
  type CmsTopicClusterId,
} from '../../data/cms60ArticlesMatrix';
import { DEFAULT_COMPLETED_PROJECTS } from '../../edge/portfolioScraperEngine';
import { fetchResolvedCmsPostBySlug } from '../../services/cmsDynamicService';
import type {
  CmsDynamicBlockPayload,
  CmsResolvedPostResponse,
  CoreCmsPost,
  CoreProduct,
} from '../../types/corePlatform';

interface CmsArticleDetailPageProps {
  slug: string | null;
  onNavigateSlug: (slug: string | null) => void;
  onNavigateHomeWithPreset: (preset?: string, refSlug?: string) => void;
}

interface TocHeading {
  id: string;
  level: 2 | 3;
  text: string;
}

const PHASE_META: Record<1 | 2 | 3, { title: string; badge: string; desc: string }> = {
  1: {
    title: 'Giai đoạn 1 · Nhận thức & Tư duy Làm Web Đúng',
    badge: 'bg-sky-50 text-sky-800 border-sky-200',
    desc: 'Phá bỏ nỗi sợ mất tiền oan, hiểu rõ cách hoạt động của Demo 0đ và chi phí sở hữu web thật.',
  },
  2: {
    title: 'Giai đoạn 2 · Đánh giá Kiến trúc & Hiệu năng',
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    desc: 'So sánh hạ tầng Cloudflare Edge, Core Web Vitals, SEO First-Byte và các bài toán thực chiến.',
  },
  3: {
    title: 'Giai đoạn 3 · Chuyển đổi & Thực thi theo Ngành',
    badge: 'bg-red-50 text-red-700 border-red-200',
    desc: 'Giải pháp cụ thể cho từng mô hình kinh doanh, dự toán minh bạch và lộ trình 6 bước nhận Demo.',
  },
};

function slugifyHeading(text: string): string {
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

function extractTocHeadings(markdown: string): TocHeading[] {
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
function renderInlineMarkdown(text: string): React.ReactNode[] {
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

function CmsR2Figure({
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

function DynamicEmbedBlockView({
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
    const versionSuffix = media?.versionTs ? `?v=${media.versionTs}` : '';
    const src = `/api/files/${key}${versionSuffix}`;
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
            <li>• Phụ thuộc plugin rác, dễ lỗi bảo mật & khó tự cập nhật</li>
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
              Tốc độ Edge &lt; 0.3s, First-Byte SEO + R2 WebP tối ưu tuyệt đối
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

export function CmsArticleDetailPage({
  slug,
  onNavigateSlug,
  onNavigateHomeWithPreset,
}: CmsArticleDetailPageProps) {
  const { lang, siteSettings } = useAppContext();
  const { cmsPosts, products } = useCorePlatform();

  // Hub index filters
  const [phaseFilter, setPhaseFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [clusterFilter, setClusterFilter] = useState<'all' | CmsTopicClusterId>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Detail state
  const [resolved, setResolved] = useState<CmsResolvedPostResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const publishedPosts = useMemo(
    () =>
      cmsPosts
        .filter((p) => p.status === 'published')
        .sort((a, b) => {
          const pa = a.phase || 1;
          const pb = b.phase || 1;
          if (pa !== pb) return pa - pb;
          return (a.seriesOrder || 999) - (b.seriesOrder || 999);
        }),
    [cmsPosts],
  );

  useEffect(() => {
    if (!slug) {
      setResolved(null);
      setDetailError(null);
      return;
    }

    let cancelled = false;
    setLoadingDetail(true);
    setDetailError(null);

    fetchResolvedCmsPostBySlug(slug, { lang })
      .then((res) => {
        if (!cancelled) {
          setResolved(res);
          document.title = `${res.resolvedTitle} | Duy Võ Studio`;
        }
      })
      .catch(() => {
        if (cancelled) return;
        // Graceful fallback to local/context post resolved client-side
        const localPost = cmsPosts.find((p) => p.slug === slug);
        if (localPost) {
          const fallbackProjects = toPortfolioSnapshotItems(
            siteSettings.completedProjects?.length
              ? siteSettings.completedProjects
              : DEFAULT_COMPLETED_PROJECTS,
          );
          const dynamic = resolveCmsPostDynamic(localPost, {
            lang,
            adminPreview: false,
            variables: {},
            products,
            projects: fallbackProjects,
            mediaByKey: {},
          });
          setResolved({
            post: localPost,
            resolvedTitle: dynamic.resolvedTitle,
            resolvedExcerpt: dynamic.resolvedExcerpt,
            resolvedContent: dynamic.resolvedContent,
            resolvedFaq: dynamic.resolvedFaq,
            resolvedBlocks: dynamic.resolvedBlocks,
            missingTokens: dynamic.missingTokens,
            coverMedia: null,
            prevPost: null,
            nextPost: null,
            relatedPosts: [],
            globalVars: {},
          });
          document.title = `${dynamic.resolvedTitle} | Duy Võ Studio`;
        } else {
          setDetailError('Không tìm thấy bài viết bạn yêu cầu hoặc bài viết chưa được xuất bản.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, lang, cmsPosts, products, siteSettings.completedProjects]);

  const tocHeadings = useMemo(
    () => (resolved ? extractTocHeadings(resolved.resolvedContent) : []),
    [resolved],
  );

  // =========================================================================
  // VIEW 1: KNOWLEDGE HUB INDEX (/bai-viet)
  // =========================================================================
  if (!slug) {
    const cleanCardText = (raw: string): string =>
      raw
        .replace(/\{\{var\.brand_name\}\}/g, 'DemoWeb0đ')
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

    const q = searchTerm.trim().toLowerCase();
    const visiblePosts = publishedPosts.filter((p) => {
      if (phaseFilter !== 'all' && (p.phase || 1) !== phaseFilter) return false;
      if (clusterFilter !== 'all' && (p.topicCluster || '') !== clusterFilter) return false;
      if (q) {
        const hay = `${p.title} ${p.excerpt} ${p.category} ${p.topicCluster || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigateHomeWithPreset()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B192C] hover:border-[#0B192C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại Trang chủ
          </button>
          <button
            type="button"
            onClick={() => onNavigateHomeWithPreset('corporate')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8102E] px-4 py-2 text-xs font-bold text-white hover:bg-[#a60c24]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Đăng ký nhận Demo 0đ
          </button>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-[#0B192C] to-[#13294B] p-7 text-white shadow-lg">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-amber-300">
              <BookOpen className="h-3.5 w-3.5" />
              Cẩm nang Tri thức Web Fullstack · 3 Giai đoạn × 20 Bài
            </span>
            <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold text-emerald-300">
              Đang mở {publishedPosts.length}/60 bài · Tự động ra mắt 2 bài/ngày
            </span>
          </div>
          <h1 className="mt-3 font-display text-2xl font-extrabold sm:text-4xl">
            Kiến thức Thiết kế Web Thật, Demo 0đ & Hạ tầng Cloudflare
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-200 leading-relaxed">
            Chuỗi 60 bài viết phân tầng theo 6 cụm chủ đề và hành trình ra quyết định — toàn bộ bảng
            giá, chỉ số cam kết và dự án minh họa đều đồng bộ trực tiếp theo dữ liệu thật trên hệ
            thống.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm bài viết, ngành nghề, chủ đề..."
                className="w-full rounded-xl border border-white/15 bg-white/10 py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-300 focus:border-white/40 focus:outline-none"
              />
            </div>
            {(['all', 1, 2, 3] as const).map((ph) => (
              <button
                key={String(ph)}
                type="button"
                onClick={() => setPhaseFilter(ph)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  phaseFilter === ph
                    ? 'bg-[#C8102E] text-white'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                {ph === 'all' ? `Tất cả (${publishedPosts.length})` : `Giai đoạn ${ph}`}
              </button>
            ))}
          </div>

          {/* 6 Topic Cluster Filter Chips */}
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setClusterFilter('all')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                clusterFilter === 'all'
                  ? 'bg-white text-[#0B192C]'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              Mọi cụm chủ đề
            </button>
            {(Object.keys(CMS_TOPIC_CLUSTERS) as CmsTopicClusterId[]).map((cid) => (
              <button
                key={cid}
                type="button"
                onClick={() => setClusterFilter(cid)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  clusterFilter === cid
                    ? 'bg-amber-400 text-[#0B192C]'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                {CMS_TOPIC_CLUSTERS[cid].labelVi}
              </button>
            ))}
          </div>
        </div>

        {/* Phase Sections */}
        <div className="mt-8 space-y-8">
          {([1, 2, 3] as const).map((ph) => {
            if (phaseFilter !== 'all' && phaseFilter !== ph) return null;
            const list = visiblePosts.filter((p) => (p.phase || 1) === ph);
            if (list.length === 0) return null;
            const meta = PHASE_META[ph];
            return (
              <section key={ph} className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}
                    >
                      <Layers className="h-3 w-3" />
                      Giai đoạn {ph}
                    </span>
                    <h2 className="mt-1.5 font-display text-xl font-bold text-[#0B192C]">
                      {meta.title}
                    </h2>
                    <p className="text-xs text-slate-600">{meta.desc}</p>
                  </div>
                  <span className="text-xs font-semibold text-slate-500">{list.length} bài viết</span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((post) => (
                    <article
                      key={post.id}
                      onClick={() => onNavigateSlug(post.slug)}
                      className="group flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-[#0B192C] hover:shadow-md"
                    >
                      <div>
                        {post.coverMediaKey ? (
                          <div className="relative aspect-[1200/630] bg-slate-100 overflow-hidden">
                            <img
                              src={`/api/files/${post.coverMediaKey}`}
                              alt={cleanCardText(post.title)}
                              loading="lazy"
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                            />
                            {post.seriesOrder ? (
                              <span className="absolute left-2.5 top-2.5 rounded-md bg-[#0B192C]/85 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                                Bài {String(post.seriesOrder).padStart(2, '0')}/60
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <div
                            className={`flex h-28 items-end bg-gradient-to-br ${
                              post.coverTone || 'from-[#0B192C] to-[#1E3A5F]'
                            } p-4 text-white`}
                          >
                            <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-[10px] font-bold">
                              GĐ{post.phase || 1} · #{post.seriesOrder || 1}
                            </span>
                          </div>
                        )}
                        <div className="p-4">
                          <div className="flex items-center gap-2 text-[11px] text-slate-500">
                            <span className="font-semibold text-[#C8102E]">{post.category}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" /> {post.readingMinutes || post.readMinutes || 5} phút
                            </span>
                          </div>
                          <h3 className="mt-1.5 text-sm font-bold text-[#0B192C] line-clamp-2 group-hover:text-[#C8102E]">
                            {cleanCardText(post.title)}
                          </h3>
                          <p className="mt-1.5 text-xs text-slate-600 line-clamp-3 leading-relaxed">
                            {cleanCardText(post.excerpt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs font-bold text-[#0B192C]">
                        <span>Đọc chi tiết</span>
                        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1 text-[#C8102E]" />
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: ARTICLE DETAIL PAGE (/bai-viet/:slug)
  // =========================================================================
  if (loadingDetail) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col items-center justify-center px-4 py-24 text-slate-500">
        <Loader2 className="h-7 w-7 animate-spin text-[#C8102E]" />
        <p className="mt-3 text-sm font-semibold">Đang tải bài viết & đồng bộ dữ liệu động...</p>
      </div>
    );
  }

  if (detailError || !resolved) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#0B192C]">
          Không tìm thấy bài viết
        </h1>
        <p className="mt-2 text-sm text-slate-600">{detailError}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigateSlug(null)}
            className="rounded-xl bg-[#0B192C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#162a47]"
          >
            Xem danh sách Kiến thức
          </button>
          <button
            type="button"
            onClick={() => onNavigateHomeWithPreset()}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-[#0B192C]"
          >
            Về Trang chủ
          </button>
        </div>
      </div>
    );
  }

  const {
    post,
    resolvedTitle,
    resolvedExcerpt,
    resolvedContent,
    resolvedFaq,
    resolvedBlocks,
  } = resolved;
  const blocksById = new Map<string, CmsDynamicBlockPayload>(
    resolvedBlocks.map((b) => [b.id, b]),
  );
  const phaseNum: 1 | 2 | 3 = post.phase === 2 || post.phase === 3 ? post.phase : 1;

  // Render markdown sections split by [[CMS_BLOCK:blk_N]] markers (supports tables, <ol>, <ul>, headings, quotes)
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
            articleSlug={post.slug}
            onNavigateHomeWithPreset={onNavigateHomeWithPreset}
          />,
        );
      }
      return;
    }

    // Markdown table row (starts and ends with | or contains at least 2 pipes)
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

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500"
      >
        <button
          type="button"
          onClick={() => onNavigateHomeWithPreset()}
          className="hover:text-[#0B192C]"
        >
          Trang chủ
        </button>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
        <button
          type="button"
          onClick={() => onNavigateSlug(null)}
          className="hover:text-[#0B192C]"
        >
          Kiến thức
        </button>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
        <span className="font-semibold text-[#C8102E]">
          Giai đoạn {phaseNum} {post.seriesOrder ? `· Bài ${post.seriesOrder}/60` : ''}
        </span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Main Article Content */}
        <article className="lg:col-span-8">
          <header className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`rounded-full border px-2.5 py-0.5 font-bold ${PHASE_META[phaseNum].badge}`}
              >
                {post.category}
              </span>
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                {post.readingMinutes || post.readMinutes || 5} phút đọc
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-600 font-medium">{post.authorName || 'Duy Võ Studio'}</span>
            </div>

            <h1 className="font-display text-2xl font-extrabold leading-tight text-[#0B192C] sm:text-4xl">
              {resolvedTitle}
            </h1>

            <p className="text-base text-slate-600 leading-relaxed">{resolvedExcerpt}</p>

            {resolved.coverMedia && (
              <div className="pt-2">
                <CmsR2Figure
                  src={`/api/files/${resolved.coverMedia.r2Key}?v=${resolved.coverMedia.versionTs}`}
                  alt={resolved.coverMedia.altText}
                  caption={resolved.coverMedia.caption}
                  width={resolved.coverMedia.width}
                  height={resolved.coverMedia.height}
                  isCover
                />
              </div>
            )}
          </header>

          {/* Dynamic Rendered Markdown + Embedded Interactive Components */}
          <div className="mt-8">{renderedBody}</div>

          {/* Context-Aware End-of-Article CTA if post didn't manually embed cta-form */}
          {!resolvedBlocks.some((b) => b.type === 'cta-form') && (
            <DynamicEmbedBlockView
              block={{
                id: 'auto-cta',
                type: 'cta-form',
                rawTag: '[block:cta-form]',
                attrs: { preset: post.ctaPreset || 'corporate' },
                resolvedData: {
                  preset: post.ctaPreset || 'corporate',
                  refSlug: post.slug,
                },
              }}
              articleSlug={post.slug}
              onNavigateHomeWithPreset={onNavigateHomeWithPreset}
            />
          )}

          {/* FAQ Accordion (Synced with FAQPage JSON-LD) */}
          {resolvedFaq.length > 0 && (
            <section className="mt-10 rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0B192C]">
                <HelpCircle className="h-5 w-5 text-[#C8102E]" />
                Câu hỏi thường gặp
              </h2>
              <div className="mt-4 divide-y divide-slate-200">
                {resolvedFaq.map((faq, idx) => {
                  const isOpen = openFaqIdx === idx;
                  return (
                    <div key={idx} className="py-3">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-3 text-left text-sm font-bold text-[#0B192C]"
                      >
                        <span>{faq.q}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-slate-500 transition ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {faq.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Prev / Next Series Navigation */}
          {(resolved.prevPost || resolved.nextPost) && (
            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {resolved.prevPost ? (
                <button
                  type="button"
                  onClick={() => onNavigateSlug(resolved.prevPost!.slug)}
                  className="flex flex-col items-start rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-[#0B192C]"
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400">
                    <ArrowLeft className="h-3 w-3" /> Bài trước trong chuỗi
                  </span>
                  <span className="mt-1 text-sm font-bold text-[#0B192C] line-clamp-2">
                    {resolved.prevPost.title}
                  </span>
                </button>
              ) : (
                <div />
              )}
              {resolved.nextPost && (
                <button
                  type="button"
                  onClick={() => onNavigateSlug(resolved.nextPost!.slug)}
                  className="flex flex-col items-end rounded-2xl border border-slate-200 bg-white p-4 text-right hover:border-[#C8102E]"
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C8102E]">
                    Bài tiếp theo <ArrowRight className="h-3 w-3" />
                  </span>
                  <span className="mt-1 text-sm font-bold text-[#0B192C] line-clamp-2">
                    {resolved.nextPost.title}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Cross-Phase Related Articles */}
          {resolved.relatedPosts.length > 0 && (
            <section className="mt-10">
              <h3 className="font-display text-lg font-bold text-[#0B192C]">
                Bài viết liên quan nên đọc tiếp
              </h3>
              <div className="mt-3 grid gap-3.5 sm:grid-cols-3">
                {resolved.relatedPosts.map((rel) => (
                  <button
                    key={rel.slug}
                    type="button"
                    onClick={() => onNavigateSlug(rel.slug)}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-[#0B192C]"
                  >
                    <div>
                      <span className="text-[10px] font-bold uppercase text-[#C8102E]">
                        Giai đoạn {rel.phase || 1}
                      </span>
                      <div className="mt-1 text-xs font-bold text-[#0B192C] line-clamp-2">
                        {rel.title}
                      </div>
                    </div>
                    <span className="mt-2 text-[11px] font-semibold text-slate-500">
                      Đọc bài →
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </article>

        {/* Right Sticky Sidebar: Auto TOC + Quick Demo 0đ CTA */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="sticky top-24 space-y-5">
            {tocHeadings.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                  <List className="h-4 w-4 text-[#C8102E]" />
                  Mục lục bài viết
                </div>
                <nav className="mt-3 space-y-1.5">
                  {tocHeadings.map((h) => (
                    <a
                      key={h.id}
                      href={`#${h.id}`}
                      className={`block text-xs leading-snug text-slate-600 hover:text-[#C8102E] ${
                        h.level === 3 ? 'pl-3 text-[11px]' : 'font-semibold text-slate-800'
                      }`}
                    >
                      {h.text}
                    </a>
                  ))}
                </nav>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-[#0B192C] p-5 text-white shadow-md">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                <Sparkles className="h-3 w-3" />
                DemoWeb0đ · Duy Võ Studio
              </div>
              <h4 className="mt-2 font-display text-base font-bold">
                Muốn xem bản Demo chạy thật cho lĩnh vực của bạn?
              </h4>
              <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                Gửi ý tưởng 3 phút → nhận bản Demo hoạt động thật miễn phí trong 24–48 giờ. Chỉ thanh
                toán khi ưng ý hoàn toàn.
              </p>
              <button
                type="button"
                onClick={() => onNavigateHomeWithPreset(post.ctaPreset || 'corporate', post.slug)}
                className="mt-4 w-full rounded-xl bg-[#C8102E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#a60c24]"
              >
                Gửi ý tưởng nhận Demo 0đ →
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
