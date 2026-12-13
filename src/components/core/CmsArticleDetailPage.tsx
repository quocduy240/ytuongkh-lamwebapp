import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock,
  HelpCircle,
  Layers,
  List,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useCorePlatform } from '../../context/CorePlatformContext';
import {
  CMS_TOPIC_CLUSTERS,
  type CmsTopicClusterId,
} from '../../data/cms60ArticlesMatrix';
import { fetchResolvedCmsPostBySlug } from '../../services/cmsDynamicService';
import type { CmsResolvedPostResponse } from '../../types/corePlatform';
import {
  cleanCmsPreviewText,
  CmsMarkdownBody,
  CmsR2Figure,
  DynamicEmbedBlockView,
  extractTocHeadings,
  resolveCmsPostLocallyFallback,
} from './CmsArticleRichContent';
import { buildR2ImageUrl } from '../../utils/resolveCmsMedia';

interface CmsArticleDetailPageProps {
  slug: string | null;
  onNavigateSlug: (slug: string | null) => void;
  onNavigateHomeWithPreset: (preset?: string, refSlug?: string) => void;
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
        // Graceful fallback to local/context post resolved client-side with full variables, cover & images
        const localPost = cmsPosts.find((p) => p.slug === slug);
        if (localPost) {
          const fallbackResolved = resolveCmsPostLocallyFallback(localPost, {
            lang,
            allPosts: publishedPosts,
            products,
            completedProjects: siteSettings.completedProjects,
          });
          setResolved(fallbackResolved);
          document.title = `${fallbackResolved.resolvedTitle} | Duy Võ Studio`;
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
    const cleanCardText = cleanCmsPreviewText;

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
              Đã đồng bộ {publishedPosts.length}/60 bài viết &amp; 190 hình ảnh R2 DemoWeb0đ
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
                              src={buildR2ImageUrl(post.coverMediaKey, undefined, post.coverVersionTs)}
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
  const phaseNum: 1 | 2 | 3 = post.phase === 2 || post.phase === 3 ? post.phase : 1;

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
                  src={buildR2ImageUrl(
                    resolved.coverMedia.r2Key,
                    resolved.mediaMap,
                    resolved.coverMedia.versionTs,
                  )}
                  alt={resolved.coverMedia.altText || resolvedTitle}
                  caption={resolved.coverMedia.caption}
                  width={resolved.coverMedia.width}
                  height={resolved.coverMedia.height}
                  isCover
                />
              </div>
            )}
          </header>

          {/* Dynamic Rendered Markdown + Embedded Interactive Components */}
          <div className="mt-8">
            <CmsMarkdownBody
              resolvedContent={resolvedContent}
              resolvedBlocks={resolvedBlocks}
              articleSlug={post.slug}
              onNavigateHomeWithPreset={onNavigateHomeWithPreset}
            />
          </div>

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
                    className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white text-left hover:border-[#0B192C] transition"
                  >
                    <div>
                      {rel.coverMediaKey && (
                        <div className="aspect-[1200/630] w-full overflow-hidden bg-slate-100">
                          <img
                            src={buildR2ImageUrl(
                              rel.coverMediaKey,
                              resolved.mediaMap,
                              rel.coverVersionTs,
                            )}
                            alt={cleanCmsPreviewText(rel.title)}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                          />
                        </div>
                      )}
                      <div className="p-3.5">
                        <span className="text-[10px] font-bold uppercase text-[#C8102E]">
                          Giai đoạn {rel.phase || 1}
                          {rel.seriesOrder ? ` · Bài ${String(rel.seriesOrder).padStart(2, '0')}` : ''}
                        </span>
                        <div className="mt-1 text-xs font-bold text-[#0B192C] line-clamp-2 group-hover:text-[#C8102E]">
                          {cleanCmsPreviewText(rel.title)}
                        </div>
                      </div>
                    </div>
                    <span className="px-3.5 pb-3 text-[11px] font-semibold text-slate-500">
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
