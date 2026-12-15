/**
 * Pure Web-Standard Edge SSR Semantic HTML Renderer (Zero Node built-ins, Zero external deps)
 *
 * Injects crawler-readable semantic HTML (<main>, <article>, <h1>-<h3>, <p>, <dl>, <a href>)
 * into <div id="root"> at Cloudflare Edge via HTMLRewriter.
 * Because src/main.tsx mounts via createRoot().render() (not hydrateRoot), React replaces
 * #root cleanly on boot with zero hydration mismatch while Googlebot & AI Search bots see
 * complete structured content at First Byte.
 *
 * Security:
 *  - Every dynamic text string is strictly HTML-escaped (escapeHtml).
 *  - Every URL (href/src) is validated to allow only root-relative "/" or "https://" / "http://".
 *  - Raw HTML tags and CMS block comment markers in Markdown are never passed through unescaped.
 *  - Strict 45 KB UTF-8 ceiling keeps HTML responses ultra-fast for FCP/TTFB.
 */

import type { CoreCmsFaqItem } from '../types/corePlatform.ts';
import type { DemoIndustryPack, DemoIndustryPackSummary } from '../types/demoEngine.ts';
import { pickLocalizedText } from '../types/demoEngine.ts';

export const SSR_MAX_BYTES = 45 * 1024; // 45 KB UTF-8 hard ceiling

export const HOME_SSR_HERO_FALLBACK_IMG = '/og-cover.jpg';

/**
 * Minified Critical CSS (~2.1 KB raw / ~1 KB gzip) scoped strictly to `.essr-*`
 * so First Paint matches the React Header + 2-column Hero + Card Grid / Centered Article
 * with zero FOUC and zero collision with Tailwind utilities.
 */
export function buildEdgeSsrCriticalCss(): string {
  return [
    '.essr-shell{min-height:100vh;background:var(--season-page-bg,#F8FAFC);color:#0B192C;font:400 .95rem/1.6 "Be Vietnam Pro",system-ui,sans-serif}',
    '.essr-shell *{box-sizing:border-box}',
    '.essr-header{position:sticky;top:0;z-index:20;height:64px;background:var(--season-header-bg,rgba(255,255,255,.94));border-bottom:1px solid #e2e8f0;display:flex;align-items:center}',
    '.essr-header-in,.essr-section,.essr-footer{width:100%;max-width:72rem;margin:0 auto;padding:0 1.25rem}',
    '.essr-header-in{display:flex;align-items:center;justify-content:space-between;gap:1rem}',
    '.essr-brand{font:800 1.05rem/1 inherit;color:#0B192C;text-decoration:none;display:inline-flex;align-items:center;gap:.5rem}',
    '.essr-brand-dot{width:10px;height:10px;border-radius:99px;background:var(--season-accent,#C8102E)}',
    '.essr-nav{display:none;gap:1.25rem;font:600 .875rem/1 inherit}.essr-nav a{color:#334155;text-decoration:none}',
    '.essr-hero{max-width:72rem;margin:0 auto;padding:1.75rem 1.25rem 2.25rem;display:grid;grid-template-columns:1fr;gap:1.75rem;align-items:center}',
    '.essr-kicker{font:700 .75rem/1.3 inherit;color:var(--season-accent,#C8102E);margin:0 0 .5rem}',
    '.essr-h1,.essr-shell h1{font:800 clamp(1.75rem,3.2vw,2.75rem)/1.16 inherit;letter-spacing:-.02em;color:#0B192C;margin:0 0 .85rem}',
    '.essr-lead{color:#475569;margin:0 0 1.2rem;max-width:36rem}',
    '.essr-actions{display:flex;flex-wrap:wrap;align-items:center;gap:.85rem 1.2rem;margin:0 0 1.2rem}',
    '.essr-btn-primary{display:inline-flex;align-items:center;min-height:44px;padding:.7rem 1.35rem;border-radius:12px;background:var(--season-accent,#C8102E);color:#fff;font:700 .9rem/1 inherit;text-decoration:none}',
    '.essr-btn-link{color:#0B192C;font:600 .875rem/1.3 inherit;text-decoration:underline;text-underline-offset:4px}',
    '.essr-pillars{list-style:none;margin:1.2rem 0 0;padding:1rem 0 0;border-top:1px solid #e2e8f0;display:grid;gap:.55rem;font-size:.82rem;color:#475569}',
    '.essr-hero-stage{aspect-ratio:16/10;border-radius:16px;overflow:hidden;background:#e2e8f0;border:1px solid #e2e8f0}',
    '.essr-hero-img{width:100%;height:100%;object-fit:cover;display:block}',
    '.essr-section{padding:1.25rem}.essr-section h2{font:800 1.2rem/1.3 inherit;margin:0 0 .9rem}',
    '.essr-grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:.85rem}',
    '.essr-card,.essr-faq{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;font-size:.86rem;color:#475569}',
    '.essr-card a{color:#0B192C;font-weight:700;text-decoration:none;display:block;margin-bottom:4px}',
    '.essr-article,[data-edge-ssr="article"]>article{max-width:48rem;margin:0 auto;padding:2rem 1rem 3rem;line-height:1.75;color:#1e293b}',
    '.essr-article img,[data-edge-ssr="article"] img{width:100%;height:auto;border-radius:16px;display:block}',
    '.essr-crumb,.essr-meta{font-size:.8rem;color:#64748b;margin:0 0 .9rem}.essr-crumb a{color:#0B192C;text-decoration:none;font-weight:600}',
    '.essr-faq{margin:1.5rem 0}.essr-faq dt{font-weight:700;margin-top:.7rem}.essr-faq dd{margin:.25rem 0 0}',
    '.essr-footer{margin-top:1.5rem;padding:1.5rem 1.25rem;border-top:1px solid #e2e8f0;font-size:.82rem;color:#64748b}',
    '@media(min-width:640px){.essr-pillars{grid-template-columns:repeat(3,1fr)}}',
    '@media(min-width:768px){.essr-nav{display:flex}}',
    '@media(min-width:1024px){.essr-hero{grid-template-columns:1.05fr .95fr;padding:2.5rem 1.5rem;gap:2.5rem}}',
  ].join('');
}

export const EDGE_SSR_CRITICAL_CSS = buildEdgeSsrCriticalCss();

const TEXT_ENCODER = new TextEncoder();

function renderSsrTopHeader(isEn: boolean): string {
  return [
    '<header class="essr-header">',
    '<div class="essr-header-in">',
    '<a href="/" class="essr-brand"><span class="essr-brand-dot" aria-hidden="true"></span><span>DemoWeb0đ</span></a>',
    `<nav class="essr-nav" aria-label="${escapeHtml(isEn ? 'Primary Navigation' : 'Điều hướng chính')}">`,
    `<a href="/#mau-nganh">${escapeHtml(isEn ? 'Industry Demos' : 'Mẫu theo ngành')}</a>`,
    `<a href="/bai-viet">${escapeHtml(isEn ? 'Articles' : 'Kho bài viết')}</a>`,
    `<a href="/#bieu-mau">${escapeHtml(isEn ? 'Get $0 Demo' : 'Nhận Demo 0đ')}</a>`,
    '</nav>',
    '</div>',
    '</header>',
  ].join('');
}

export interface HomeSsrPostSummary {
  slug: string;
  title: string;
  excerpt?: string;
  category?: string;
  publishedAt?: string | null;
  updatedAt?: string;
}

export interface HomeSsrCaseStudySummary {
  brandName: string;
  industry?: string;
  demoUrl?: string;
  demoScore?: number;
  oldScore?: number;
  speedGainPct?: number;
  clientRating: number;
  clientTestimonial?: string;
}

export interface ArticleSsrInput {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category?: string;
  authorName?: string;
  publishedAt?: string | null;
  updatedAt?: string;
  coverImageUrl?: string | null;
  coverImageAlt?: string;
  faqItems?: CoreCmsFaqItem[];
}

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeSafeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (/[\r\n\t\0<>'"`]/.test(trimmed)) return null;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function sanitizePreloadImageUrl(raw: unknown): string | null {
  const safe = sanitizeSafeUrl(raw);
  if (!safe) return null;
  if (safe.startsWith('/') || safe.startsWith('https://')) {
    return safe;
  }
  return null;
}

function byteLengthUtf8(str: string): number {
  return TEXT_ENCODER.encode(str).byteLength;
}

function stripInlineMarkdown(line: string): string {
  return line
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Converts Markdown content (post-token resolution) into strictly escaped semantic HTML blocks.
 * Never passes raw HTML through; strips <!--CMS_BLOCK:...--> markers and fenced code noise cleanly.
 */
export function markdownToSafeSemanticHtml(markdown: string, maxBytes = 28 * 1024): string {
  const lines = String(markdown || '').split(/\r?\n/);
  const parts: string[] = [];
  let usedBytes = 0;
  let inCodeFence = false;
  let listItems: string[] = [];

  const pushPart = (html: string): boolean => {
    const len = byteLengthUtf8(html) + 1;
    if (usedBytes + len > maxBytes) return false;
    parts.push(html);
    usedBytes += len;
    return true;
  };

  const flushList = (): boolean => {
    if (listItems.length === 0) return true;
    const html = `<ul>${listItems.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
    listItems = [];
    return pushPart(html);
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;

    // Skip blank lines and CMS embed block placeholder markers
    if (!trimmed || /^<!--\s*CMS_BLOCK:[^>]*-->$/i.test(trimmed)) {
      if (!flushList()) break;
      continue;
    }

    // Skip horizontal rules and markdown table separator rows
    if (/^([-*_])\1{2,}$/.test(trimmed) || /^\|?[\s:-]+\|[\s|:-]*$/.test(trimmed)) {
      if (!flushList()) break;
      continue;
    }

    // Headings
    const h2Match = /^##\s+(.+)$/.exec(trimmed);
    if (h2Match) {
      if (!flushList()) break;
      const text = stripInlineMarkdown(h2Match[1]);
      if (text && !pushPart(`<h2>${escapeHtml(text)}</h2>`)) break;
      continue;
    }

    const h3Match = /^###{1,3}\s+(.+)$/.exec(trimmed);
    if (h3Match) {
      if (!flushList()) break;
      const text = stripInlineMarkdown(h3Match[1]);
      if (text && !pushPart(`<h3>${escapeHtml(text)}</h3>`)) break;
      continue;
    }

    const h1Match = /^#\s+(.+)$/.exec(trimmed);
    if (h1Match) {
      if (!flushList()) break;
      const text = stripInlineMarkdown(h1Match[1]);
      if (text && !pushPart(`<h2>${escapeHtml(text)}</h2>`)) break;
      continue;
    }

    // Bullet or numbered list items
    const listMatch = /^(?:[-*+]|\d+[.)])\s+(.+)$/.exec(trimmed);
    if (listMatch) {
      const text = stripInlineMarkdown(listMatch[1]);
      if (text) {
        listItems.push(text);
        if (listItems.length >= 16 && !flushList()) break;
      }
      continue;
    }

    // Blockquote
    const quoteMatch = /^>\s+(.+)$/.exec(trimmed);
    if (quoteMatch) {
      if (!flushList()) break;
      const text = stripInlineMarkdown(quoteMatch[1]);
      if (text && !pushPart(`<blockquote><p>${escapeHtml(text)}</p></blockquote>`)) break;
      continue;
    }

    // Markdown table row -> readable paragraph
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      if (!flushList()) break;
      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map((c) => stripInlineMarkdown(c))
        .filter(Boolean);
      if (cells.length > 0 && !pushPart(`<p>${escapeHtml(cells.join(' — '))}</p>`)) break;
      continue;
    }

    // Standard paragraph
    if (!flushList()) break;
    const text = stripInlineMarkdown(trimmed);
    if (text && !pushPart(`<p>${escapeHtml(text)}</p>`)) break;
  }

  flushList();
  return parts.join('\n');
}

function clampSectionsWithinBudget(
  wrapperStart: string,
  wrapperEnd: string,
  sections: string[],
  maxBytes = SSR_MAX_BYTES
): string {
  const baseBytes = byteLengthUtf8(wrapperStart) + byteLengthUtf8(wrapperEnd) + 4;
  let usedBytes = baseBytes;
  const accepted: string[] = [];

  for (const section of sections) {
    if (!section) continue;
    const len = byteLengthUtf8(section) + 1;
    if (usedBytes + len > maxBytes) {
      break;
    }
    accepted.push(section);
    usedBytes += len;
  }

  return `${wrapperStart}\n${accepted.join('\n')}\n${wrapperEnd}`;
}

/**
 * 1. Homepage Edge SSR Semantic HTML (`/`).
 */
export function renderHomeSsrHtml(
  origin: string,
  lang: 'vi' | 'en',
  demoPacks: DemoIndustryPackSummary[],
  latestPosts: HomeSsrPostSummary[],
  caseStudies: HomeSsrCaseStudySummary[] = [],
  heroImageUrl?: string
): string {
  const isEn = lang === 'en';
  const cleanOrigin = (sanitizeSafeUrl(origin) || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '');
  const safeHeroImg = sanitizePreloadImageUrl(heroImageUrl) || HOME_SSR_HERO_FALLBACK_IMG;

  const kicker = isEn
    ? 'DemoWeb0đ · Full-Stack Cloudflare Edge Engineering'
    : 'DemoWeb0đ · Thiết kế Website & Webapp trên Cloudflare Edge';

  const h1 = isEn
    ? 'Custom Website & Webapp Engineering — $0 Live Interactive Demo in 24–48 Hours'
    : 'Thiết kế Website & Webapp theo yêu cầu — 0đ có bản Demo chạy thật trong 24–48 giờ';

  const lead = isEn
    ? 'DemoWeb0đ builds fast, conversion-focused websites and custom webapps for businesses, clinics, cafes, and training centers on Cloudflare Edge.'
    : 'DemoWeb0đ thiết kế website và webapp tốc độ cao cho cửa hàng, phòng khám, doanh nghiệp và trung tâm đào tạo trên hạ tầng Cloudflare Edge.';

  const pillars = isEn
    ? [
        'Modernize legacy websites with sub-second loading and strong technical SEO.',
        'Build custom webapps 100% tailored to bookings, quotes, QR ordering, and CRM workflows.',
        'Lifetime DevOps care, automated backups, and strict security on Cloudflare Workers, D1, KV & R2.',
      ]
    : [
        'Nâng cấp web cũ lên chuẩn tốc độ cao, tối ưu SEO và trải nghiệm di động.',
        'Dựng webapp mới 100% theo nghiệp vụ thực tế: đặt lịch, báo giá, menu QR, giỏ hàng và CRM.',
        'Bảo trì DevOps trọn đời, bảo mật đa lớp và vận hành bền bỉ trên Cloudflare Edge.',
      ];

  const topHeader = renderSsrTopHeader(isEn);

  const heroSection = [
    '<section class="essr-hero">',
    '<div>',
    `<p class="essr-kicker">${escapeHtml(kicker)}</p>`,
    `<h1>${escapeHtml(h1)}</h1>`,
    `<p class="essr-lead">${escapeHtml(lead)}</p>`,
    '<div class="essr-actions">',
    `<a href="#bieu-mau" class="essr-btn-primary">${escapeHtml(isEn ? 'Request your $0 Live Demo' : 'Gửi ý tưởng nhận bản Demo 0đ')}</a>`,
    `<a href="/bai-viet" class="essr-btn-link">${escapeHtml(isEn ? 'Knowledge Base & Guides' : 'Kho bài viết kiến thức')}</a>`,
    `<a href="/core" class="essr-btn-link">${escapeHtml(isEn ? 'Explore Core CMS' : 'Trải nghiệm Core CMS')}</a>`,
    '</div>',
    `<ul class="essr-pillars">${pillars.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`,
    '</div>',
    '<div class="essr-hero-stage">',
    `<img src="${escapeHtml(safeHeroImg)}" alt="${escapeHtml(h1)}" width="1376" height="860" class="essr-hero-img" fetchpriority="high" decoding="async" />`,
    '</div>',
    '</section>',
  ].join('\n');

  const packItemsHtml = demoPacks
    .slice(0, 24)
    .map((pack) => {
      const href = `/mau/${encodeURIComponent(pack.slug)}`;
      const industryLabel = pickLocalizedText(pack.industry, lang);
      const tagline = pickLocalizedText(pack.tagline, lang);
      return `<li class="essr-card"><a href="${escapeHtml(href)}"><strong>${escapeHtml(industryLabel)}</strong> — ${escapeHtml(pack.brandName)}</a><span>${escapeHtml(tagline)}</span></li>`;
    })
    .join('\n');

  const demoNavSection = packItemsHtml
    ? [
        `<nav class="essr-section" aria-label="${escapeHtml(isEn ? 'Industry Website Demos' : 'Mẫu website theo ngành')}">`,
        `<h2>${escapeHtml(isEn ? 'Interactive Industry Website Demos' : 'Mẫu website tương tác theo ngành')}</h2>`,
        `<ul class="essr-grid">\n${packItemsHtml}\n</ul>`,
        '</nav>',
      ].join('\n')
    : '';

  const postItemsHtml = latestPosts
    .slice(0, 12)
    .map((post) => {
      const href = `/bai-viet/${encodeURIComponent(post.slug)}`;
      const excerpt = post.excerpt ? `<span>${escapeHtml(post.excerpt.slice(0, 180))}</span>` : '';
      return `<li class="essr-card"><a href="${escapeHtml(href)}">${escapeHtml(post.title)}</a>${excerpt}</li>`;
    })
    .join('\n');

  const postsSection = postItemsHtml
    ? [
        `<section class="essr-section" aria-label="${escapeHtml(isEn ? 'Latest Articles' : 'Bài viết mới nhất')}">`,
        `<h2>${escapeHtml(isEn ? 'Latest Engineering & Growth Articles' : 'Bài viết kiến thức mới nhất')}</h2>`,
        `<ul class="essr-grid">\n${postItemsHtml}\n</ul>`,
        `<p style="margin-top:1rem"><a href="/bai-viet" class="essr-btn-link">${escapeHtml(isEn ? 'View all published articles' : 'Xem toàn bộ kho bài viết')}</a></p>`,
        '</section>',
      ].join('\n')
    : '';

  const caseStudyItemsHtml = caseStudies
    .filter((cs) => cs && cs.brandName && cs.clientRating >= 4)
    .slice(0, 5)
    .map((cs) => {
      const safeDemoUrl = sanitizeSafeUrl(cs.demoUrl);
      const titleHtml = safeDemoUrl
        ? `<a href="${escapeHtml(safeDemoUrl)}"><strong>${escapeHtml(cs.brandName)}</strong></a>`
        : `<strong>${escapeHtml(cs.brandName)}</strong>`;
      const metaParts: string[] = [];
      if (cs.industry) metaParts.push(cs.industry);
      metaParts.push(`${cs.clientRating}/5★`);
      if (typeof cs.demoScore === 'number' && cs.demoScore > 0) {
        metaParts.push(
          typeof cs.oldScore === 'number' && cs.oldScore > 0
            ? `${cs.oldScore} → ${cs.demoScore}/100`
            : `${cs.demoScore}/100`
        );
      }
      const quote = cs.clientTestimonial
        ? ` — “${escapeHtml(cs.clientTestimonial.slice(0, 160))}”`
        : '';
      return `<li class="essr-card">${titleHtml}<span>(${escapeHtml(metaParts.join(' · '))})${quote}</span></li>`;
    })
    .join('\n');

  const caseStudiesSection = caseStudyItemsHtml
    ? [
        `<section class="essr-section" aria-label="${escapeHtml(isEn ? 'Verified Client Case Studies' : 'Dự án khách hàng đã nghiệm thu')}">`,
        `<h2>${escapeHtml(isEn ? 'Verified Client Case Studies' : 'Dự án khách hàng đã nghiệm thu')}</h2>`,
        `<ul class="essr-grid">\n${caseStudyItemsHtml}\n</ul>`,
        '</section>',
      ].join('\n')
    : '';

  const footerSection = `<footer class="essr-footer"><p>${escapeHtml(`DemoWeb0đ (${cleanOrigin.replace(/^https?:\/\//, '')})`)} · <a href="/sitemap.xml">Sitemap</a> · <a href="/llms.txt">LLMs.txt</a></p></footer>`;

  return clampSectionsWithinBudget(
    '<main data-edge-ssr="home" class="essr-shell">',
    '</main>',
    [topHeader, heroSection, demoNavSection, caseStudiesSection, postsSection, footerSection],
    SSR_MAX_BYTES
  );
}

/**
 * 2. Article Detail Edge SSR Semantic HTML (`/bai-viet/:slug`).
 */
export function renderArticleSsrHtml(
  origin: string,
  lang: 'vi' | 'en',
  post: ArticleSsrInput,
  relatedPosts: HomeSsrPostSummary[] = []
): string {
  const isEn = lang === 'en';
  const cleanOrigin = (sanitizeSafeUrl(origin) || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '');
  const isoDate = post.publishedAt || post.updatedAt || '';
  const safeCoverUrl = sanitizeSafeUrl(post.coverImageUrl);

  const breadcrumbSection = [
    '<nav class="essr-crumb" aria-label="Breadcrumb">',
    `<a href="/">${escapeHtml(isEn ? 'Home' : 'Trang chủ')}</a> › `,
    `<a href="/bai-viet">${escapeHtml(isEn ? 'Articles' : 'Bài viết')}</a> › `,
    `<span>${escapeHtml(post.title)}</span>`,
    '</nav>',
  ].join('');

  const metaBits: string[] = [];
  if (post.category) metaBits.push(`<span>${escapeHtml(post.category)}</span>`);
  if (post.authorName) metaBits.push(`<span>${escapeHtml(post.authorName)}</span>`);
  if (isoDate) {
    metaBits.push(`<time datetime="${escapeHtml(isoDate)}">${escapeHtml(isoDate.slice(0, 10))}</time>`);
  }

  const coverHtml = safeCoverUrl
    ? `<figure><img src="${escapeHtml(safeCoverUrl)}" alt="${escapeHtml(post.coverImageAlt || post.title)}" width="1200" height="630" loading="eager" fetchpriority="high" /></figure>`
    : '';

  const articleHeader = [
    '<header>',
    `<h1>${escapeHtml(post.title)}</h1>`,
    metaBits.length > 0 ? `<p class="essr-meta">${metaBits.join(' · ')}</p>` : '',
    post.excerpt ? `<p class="essr-lead">${escapeHtml(post.excerpt)}</p>` : '',
    coverHtml,
    '</header>',
  ]
    .filter(Boolean)
    .join('\n');

  const bodyHtml = markdownToSafeSemanticHtml(post.content, 28 * 1024);
  const articleBodySection = bodyHtml ? `<section>\n${bodyHtml}\n</section>` : '';

  const faqItems = (post.faqItems || []).filter((item) => item?.q && item?.a).slice(0, 10);
  const faqSection =
    faqItems.length > 0
      ? [
          `<section class="essr-faq" aria-label="${escapeHtml(isEn ? 'Frequently Asked Questions' : 'Câu hỏi thường gặp')}">`,
          `<h2>${escapeHtml(isEn ? 'Frequently Asked Questions' : 'Câu hỏi thường gặp')}</h2>`,
          '<dl>',
          ...faqItems.map(
            (f) => `<dt>${escapeHtml(f.q)}</dt><dd>${escapeHtml(f.a)}</dd>`
          ),
          '</dl>',
          '</section>',
        ].join('\n')
      : '';

  const filteredRelated = relatedPosts
    .filter((item) => item.slug && item.slug !== post.slug)
    .slice(0, 4);

  const relatedSection =
    filteredRelated.length > 0
      ? [
          `<section aria-label="${escapeHtml(isEn ? 'Related Articles' : 'Bài viết liên quan')}">`,
          `<h2>${escapeHtml(isEn ? 'Related Articles' : 'Bài viết liên quan')}</h2>`,
          '<ul class="essr-grid">',
          ...filteredRelated.map(
            (r) => `<li class="essr-card"><a href="${escapeHtml(`/bai-viet/${encodeURIComponent(r.slug)}`)}">${escapeHtml(r.title)}</a></li>`
          ),
          '</ul>',
          '</section>',
        ].join('\n')
      : '';

  const ctaSection = [
    '<aside class="essr-footer">',
    `<div class="essr-actions"><a href="/" class="essr-btn-primary">${escapeHtml(isEn ? 'Request a $0 Live Demo for your business' : 'Nhận bản Demo 0đ cho doanh nghiệp của bạn')}</a><a href="/bai-viet" class="essr-btn-link">${escapeHtml(isEn ? 'All Articles' : 'Xem thêm bài viết')}</a></div>`,
    `<p>${escapeHtml(`Nguồn: ${cleanOrigin}/bai-viet/${encodeURIComponent(post.slug)}`)}</p>`,
    '</aside>',
  ].join('\n');

  return clampSectionsWithinBudget(
    `<main data-edge-ssr="article" class="essr-shell">${renderSsrTopHeader(isEn)}<article>`,
    '</article></main>',
    [breadcrumbSection, articleHeader, articleBodySection, faqSection, relatedSection, ctaSection],
    SSR_MAX_BYTES
  );
}

/**
 * 3. Demo Pack Detail Edge SSR Semantic HTML (`/mau/:slug`).
 */
export function renderDemoPackSsrHtml(
  origin: string,
  lang: 'vi' | 'en',
  pack: DemoIndustryPack,
  relatedPacks: DemoIndustryPackSummary[] = []
): string {
  const isEn = lang === 'en';
  const cleanOrigin = (sanitizeSafeUrl(origin) || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '');
  const industryTitle = pickLocalizedText(pack.industry, lang);
  const tagline = pickLocalizedText(pack.tagline, lang);
  const seoDesc = pickLocalizedText(pack.seo.description, lang);

  const heroBlock = pack.blocks.find((b) => b.type === 'hero');
  const heroHeadline =
    heroBlock && heroBlock.type === 'hero'
      ? pickLocalizedText(heroBlock.data.headline, lang)
      : `${industryTitle} — ${pack.brandName}`;
  const heroSubheadline =
    heroBlock && heroBlock.type === 'hero'
      ? pickLocalizedText(heroBlock.data.subheadline, lang)
      : seoDesc || tagline;
  const heroImageUrl = sanitizeSafeUrl(
    (heroBlock && heroBlock.type === 'hero' ? heroBlock.data.imageUrl : undefined) ||
      pack.seo.ogImage
  );
  const heroImageAlt =
    (heroBlock && heroBlock.type === 'hero' && heroBlock.data.imageAlt
      ? pickLocalizedText(heroBlock.data.imageAlt, lang)
      : '') || `${industryTitle} — ${pack.brandName}`;

  const topHeader = renderSsrTopHeader(isEn);

  const heroSection = [
    '<section class="essr-hero">',
    '<div>',
    '<nav class="essr-crumb" aria-label="Breadcrumb">',
    `<a href="/">${escapeHtml(isEn ? 'Home' : 'Trang chủ')}</a> › `,
    `<a href="/#mau-nganh">${escapeHtml(isEn ? 'Industry Demos' : 'Mẫu theo ngành')}</a> › `,
    `<span>${escapeHtml(industryTitle)}</span>`,
    '</nav>',
    `<p class="essr-kicker">${escapeHtml(heroHeadline)}</p>`,
    `<h1>${escapeHtml(`${industryTitle} — ${pack.brandName}`)}</h1>`,
    `<p class="essr-lead">${escapeHtml(heroSubheadline || tagline)}</p>`,
    '<div class="essr-actions">',
    `<a href="/#bieu-mau" class="essr-btn-primary">${escapeHtml(isEn ? 'Customize for my brand ($0)' : 'Tùy biến theo tên thương hiệu (0đ)')}</a>`,
    `<a href="/#mau-nganh" class="essr-btn-link">${escapeHtml(isEn ? 'Browse all demos' : 'Xem các mẫu ngành khác')}</a>`,
    '</div>',
    '</div>',
    '<div class="essr-hero-stage">',
    `<img src="${escapeHtml(heroImageUrl || HOME_SSR_HERO_FALLBACK_IMG)}" alt="${escapeHtml(heroImageAlt)}" width="1200" height="675" class="essr-hero-img" loading="eager" fetchpriority="high" />`,
    '</div>',
    '</section>',
  ].join('\n');

  // Extract structured service/product/pricing items & interactive feature labels from pack blocks
  const catalogItems: string[] = [];
  const interactiveLabels: string[] = [];
  const faqPairs: Array<{ q: string; a: string }> = [];

  for (const block of pack.blocks) {
    if (block.type === 'services') {
      for (const item of block.data.items.slice(0, 8)) {
        const name = pickLocalizedText(item.title, lang);
        const desc = pickLocalizedText(item.description, lang);
        const price = item.priceLabel ? ` (${item.priceLabel})` : '';
        catalogItems.push(`${name}${price}: ${desc}`);
      }
    } else if (block.type === 'productGrid') {
      interactiveLabels.push(isEn ? 'Interactive product catalog & shopping cart' : 'Danh mục sản phẩm & giỏ hàng tương tác');
      for (const prod of block.data.products.slice(0, 8)) {
        const name = pickLocalizedText(prod.name, lang);
        const summary = prod.summary ? `: ${pickLocalizedText(prod.summary, lang)}` : '';
        catalogItems.push(`${name} (${prod.price})${summary}`);
      }
    } else if (block.type === 'qrMenu') {
      interactiveLabels.push(isEn ? 'Table QR menu & instant ordering' : 'Menu QR tại bàn & giỏ món đặt nhanh');
      for (const item of block.data.items.slice(0, 8)) {
        const name = pickLocalizedText(item.name, lang);
        const price = item.priceLabel || `${item.priceVnd.toLocaleString('vi-VN')}đ`;
        catalogItems.push(`${name} (${price})`);
      }
    } else if (block.type === 'pricing') {
      for (const tier of block.data.tiers.slice(0, 6)) {
        const name = pickLocalizedText(tier.name, lang);
        const desc = tier.description ? `: ${pickLocalizedText(tier.description, lang)}` : '';
        catalogItems.push(`${name} — ${tier.price}${desc}`);
      }
    } else if (block.type === 'booking') {
      interactiveLabels.push(
        pickLocalizedText(block.data.heading, lang) ||
          (isEn ? 'Online appointment booking' : 'Đặt lịch hẹn trực tuyến chọn dịch vụ & khung giờ')
      );
    } else if (block.type === 'estimator') {
      interactiveLabels.push(
        pickLocalizedText(block.data.heading, lang) ||
          (isEn ? 'Instant cost estimator' : 'Công cụ tự tính dự toán chi phí ngay trên trang')
      );
    } else if (block.type === 'multiStepQuote') {
      interactiveLabels.push(
        pickLocalizedText(block.data.heading, lang) ||
          (isEn ? 'Multi-step quote wizard' : 'Biểu mẫu nhận báo giá theo quy mô nhiều bước')
      );
    } else if (block.type === 'availability') {
      interactiveLabels.push(
        pickLocalizedText(block.data.heading, lang) ||
          (isEn ? 'Live availability calendar' : 'Xem lịch trống trực quan theo ngày/tháng')
      );
    } else if (block.type === 'loyalty') {
      interactiveLabels.push(
        pickLocalizedText(block.data.heading, lang) ||
          (isEn ? 'Customer loyalty points' : 'Tích điểm thành viên & ưu đãi quay lại')
      );
    } else if (block.type === 'faq') {
      for (const item of block.data.items.slice(0, 8)) {
        const q = pickLocalizedText(item.question, lang);
        const a = pickLocalizedText(item.answer, lang);
        if (q && a) faqPairs.push({ q, a });
      }
    }
  }

  for (const feat of pack.features.slice(0, 8)) {
    if (feat && !interactiveLabels.includes(feat)) {
      interactiveLabels.push(feat);
    }
  }

  const catalogSection =
    catalogItems.length > 0
      ? [
          `<section class="essr-section" aria-label="${escapeHtml(isEn ? 'Featured Services & Products' : 'Dịch vụ & Sản phẩm minh họa')}">`,
          `<h2>${escapeHtml(isEn ? 'Featured Services & Offerings' : 'Dịch vụ & Sản phẩm minh họa')}</h2>`,
          `<ul class="essr-grid">${catalogItems.slice(0, 12).map((item) => `<li class="essr-card">${escapeHtml(item)}</li>`).join('')}</ul>`,
          '</section>',
        ].join('\n')
      : '';

  const featuresSection =
    interactiveLabels.length > 0
      ? [
          `<section class="essr-section" aria-label="${escapeHtml(isEn ? 'Interactive Capabilities' : 'Tính năng tương tác có sẵn')}">`,
          `<h2>${escapeHtml(isEn ? 'Interactive Features Included' : 'Tính năng tương tác chạy thật có sẵn')}</h2>`,
          `<ul class="essr-grid">${interactiveLabels.slice(0, 10).map((f) => `<li class="essr-card">${escapeHtml(f)}</li>`).join('')}</ul>`,
          '</section>',
        ].join('\n')
      : '';

  const faqSection =
    faqPairs.length > 0
      ? [
          `<section class="essr-section" aria-label="${escapeHtml(isEn ? 'FAQ' : 'Câu hỏi thường gặp')}">`,
          '<div class="essr-faq">',
          `<h2>${escapeHtml(isEn ? 'Frequently Asked Questions' : 'Câu hỏi thường gặp')}</h2>`,
          '<dl>',
          ...faqPairs.map((f) => `<dt>${escapeHtml(f.q)}</dt><dd>${escapeHtml(f.a)}</dd>`),
          '</dl>',
          '</div>',
          '</section>',
        ].join('\n')
      : '';

  const otherPacks = relatedPacks.filter((p) => p.slug !== pack.slug).slice(0, 6);
  const relatedNavSection =
    otherPacks.length > 0
      ? [
          `<nav class="essr-section" aria-label="${escapeHtml(isEn ? 'Other Industry Demos' : 'Các mẫu ngành liên quan')}">`,
          `<h2>${escapeHtml(isEn ? 'Explore Other Industry Demos' : 'Các mẫu website ngành khác')}</h2>`,
          '<ul class="essr-grid">',
          ...otherPacks.map((p) => {
            const label = pickLocalizedText(p.industry, lang);
            return `<li class="essr-card"><a href="${escapeHtml(`/mau/${encodeURIComponent(p.slug)}`)}">${escapeHtml(`${label} — ${p.brandName}`)}</a></li>`;
          }),
          '</ul>',
          '</nav>',
        ].join('\n')
      : '';

  const ctaSection = [
    '<aside class="essr-footer">',
    `<p><a href="/" class="essr-btn-link">${escapeHtml(isEn ? 'Get a free custom demo for your brand' : 'Nhận bản Demo 0đ mang tên thương hiệu của bạn')}</a></p>`,
    `<p>${escapeHtml(`DemoWeb0đ · ${cleanOrigin}/mau/${encodeURIComponent(pack.slug)}`)}</p>`,
    '</aside>',
  ].join('\n');

  return clampSectionsWithinBudget(
    '<main data-edge-ssr="demo-pack" class="essr-shell">',
    '</main>',
    [topHeader, heroSection, catalogSection, featuresSection, faqSection, relatedNavSection, ctaSection],
    SSR_MAX_BYTES
  );
}
