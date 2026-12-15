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

const TEXT_ENCODER = new TextEncoder();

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
  caseStudies: HomeSsrCaseStudySummary[] = []
): string {
  const isEn = lang === 'en';
  const cleanOrigin = (sanitizeSafeUrl(origin) || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '');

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

  const headerSection = [
    '<header>',
    `<h1>${escapeHtml(h1)}</h1>`,
    `<p>${escapeHtml(lead)}</p>`,
    `<ul>${pillars.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`,
    `<p><a href="#bieu-mau">${escapeHtml(isEn ? 'Request your $0 Live Demo' : 'Gửi ý tưởng nhận bản Demo 0đ')}</a> · <a href="/bai-viet">${escapeHtml(isEn ? 'Knowledge Base & Guides' : 'Kho bài viết kiến thức')}</a> · <a href="/core">${escapeHtml(isEn ? 'Explore Core CMS' : 'Trải nghiệm Core CMS')}</a></p>`,
    '</header>',
  ].join('\n');

  const packItemsHtml = demoPacks
    .slice(0, 24)
    .map((pack) => {
      const href = `/mau/${encodeURIComponent(pack.slug)}`;
      const industryLabel = pickLocalizedText(pack.industry, lang);
      const tagline = pickLocalizedText(pack.tagline, lang);
      return `<li><a href="${escapeHtml(href)}"><strong>${escapeHtml(industryLabel)}</strong> — ${escapeHtml(pack.brandName)}</a>: ${escapeHtml(tagline)}</li>`;
    })
    .join('\n');

  const demoNavSection = packItemsHtml
    ? [
        `<nav aria-label="${escapeHtml(isEn ? 'Industry Website Demos' : 'Mẫu website theo ngành')}">`,
        `<h2>${escapeHtml(isEn ? 'Interactive Industry Website Demos' : 'Mẫu website tương tác theo ngành')}</h2>`,
        `<ul>\n${packItemsHtml}\n</ul>`,
        '</nav>',
      ].join('\n')
    : '';

  const postItemsHtml = latestPosts
    .slice(0, 12)
    .map((post) => {
      const href = `/bai-viet/${encodeURIComponent(post.slug)}`;
      const excerpt = post.excerpt ? ` — ${escapeHtml(post.excerpt.slice(0, 180))}` : '';
      return `<li><a href="${escapeHtml(href)}">${escapeHtml(post.title)}</a>${excerpt}</li>`;
    })
    .join('\n');

  const postsSection = postItemsHtml
    ? [
        `<section aria-label="${escapeHtml(isEn ? 'Latest Articles' : 'Bài viết mới nhất')}">`,
        `<h2>${escapeHtml(isEn ? 'Latest Engineering & Growth Articles' : 'Bài viết kiến thức mới nhất')}</h2>`,
        `<ul>\n${postItemsHtml}\n</ul>`,
        `<p><a href="/bai-viet">${escapeHtml(isEn ? 'View all published articles' : 'Xem toàn bộ kho bài viết')}</a></p>`,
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
      return `<li>${titleHtml} (${escapeHtml(metaParts.join(' · '))})${quote}</li>`;
    })
    .join('\n');

  const caseStudiesSection = caseStudyItemsHtml
    ? [
        `<section aria-label="${escapeHtml(isEn ? 'Verified Client Case Studies' : 'Dự án khách hàng đã nghiệm thu')}">`,
        `<h2>${escapeHtml(isEn ? 'Verified Client Case Studies' : 'Dự án khách hàng đã nghiệm thu')}</h2>`,
        `<ul>\n${caseStudyItemsHtml}\n</ul>`,
        '</section>',
      ].join('\n')
    : '';

  const footerSection = `<footer><p>${escapeHtml(`DemoWeb0đ (${cleanOrigin.replace(/^https?:\/\//, '')})`)} · <a href="/sitemap.xml">Sitemap</a> · <a href="/llms.txt">LLMs.txt</a></p></footer>`;

  return clampSectionsWithinBudget(
    '<main data-edge-ssr="home">',
    '</main>',
    [headerSection, demoNavSection, caseStudiesSection, postsSection, footerSection],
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
    '<nav aria-label="Breadcrumb">',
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
    ? `<figure><img src="${escapeHtml(safeCoverUrl)}" alt="${escapeHtml(post.coverImageAlt || post.title)}" width="1200" height="630" loading="eager" /></figure>`
    : '';

  const articleHeader = [
    '<header>',
    `<h1>${escapeHtml(post.title)}</h1>`,
    metaBits.length > 0 ? `<p>${metaBits.join(' · ')}</p>` : '',
    post.excerpt ? `<p>${escapeHtml(post.excerpt)}</p>` : '',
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
          `<section aria-label="${escapeHtml(isEn ? 'Frequently Asked Questions' : 'Câu hỏi thường gặp')}">`,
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
          '<ul>',
          ...filteredRelated.map(
            (r) => `<li><a href="${escapeHtml(`/bai-viet/${encodeURIComponent(r.slug)}`)}">${escapeHtml(r.title)}</a></li>`
          ),
          '</ul>',
          '</section>',
        ].join('\n')
      : '';

  const ctaSection = [
    '<aside>',
    `<p><a href="/">${escapeHtml(isEn ? 'Request a $0 Live Demo for your business' : 'Nhận bản Demo 0đ cho doanh nghiệp của bạn')}</a> · <a href="/bai-viet">${escapeHtml(isEn ? 'All Articles' : 'Xem thêm bài viết')}</a></p>`,
    `<p>${escapeHtml(`Nguồn: ${cleanOrigin}/bai-viet/${encodeURIComponent(post.slug)}`)}</p>`,
    '</aside>',
  ].join('\n');

  return clampSectionsWithinBudget(
    '<main data-edge-ssr="article"><article>',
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

  const breadcrumbSection = [
    '<nav aria-label="Breadcrumb">',
    `<a href="/">${escapeHtml(isEn ? 'Home' : 'Trang chủ')}</a> › `,
    `<a href="/#mau-nganh">${escapeHtml(isEn ? 'Industry Demos' : 'Mẫu theo ngành')}</a> › `,
    `<span>${escapeHtml(industryTitle)}</span>`,
    '</nav>',
  ].join('');

  const heroSection = [
    '<header>',
    `<h1>${escapeHtml(`${industryTitle} — ${pack.brandName}`)}</h1>`,
    `<p><strong>${escapeHtml(heroHeadline)}</strong></p>`,
    `<p>${escapeHtml(heroSubheadline || tagline)}</p>`,
    heroImageUrl
      ? `<figure><img src="${escapeHtml(heroImageUrl)}" alt="${escapeHtml(heroImageAlt)}" width="1200" height="675" loading="eager" /></figure>`
      : '',
    '</header>',
  ]
    .filter(Boolean)
    .join('\n');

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
          `<section aria-label="${escapeHtml(isEn ? 'Featured Services & Products' : 'Dịch vụ & Sản phẩm minh họa')}">`,
          `<h2>${escapeHtml(isEn ? 'Featured Services & Offerings' : 'Dịch vụ & Sản phẩm minh họa')}</h2>`,
          `<ul>${catalogItems.slice(0, 12).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`,
          '</section>',
        ].join('\n')
      : '';

  const featuresSection =
    interactiveLabels.length > 0
      ? [
          `<section aria-label="${escapeHtml(isEn ? 'Interactive Capabilities' : 'Tính năng tương tác có sẵn')}">`,
          `<h2>${escapeHtml(isEn ? 'Interactive Features Included' : 'Tính năng tương tác chạy thật có sẵn')}</h2>`,
          `<ul>${interactiveLabels.slice(0, 10).map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>`,
          '</section>',
        ].join('\n')
      : '';

  const faqSection =
    faqPairs.length > 0
      ? [
          `<section aria-label="${escapeHtml(isEn ? 'FAQ' : 'Câu hỏi thường gặp')}">`,
          `<h2>${escapeHtml(isEn ? 'Frequently Asked Questions' : 'Câu hỏi thường gặp')}</h2>`,
          '<dl>',
          ...faqPairs.map((f) => `<dt>${escapeHtml(f.q)}</dt><dd>${escapeHtml(f.a)}</dd>`),
          '</dl>',
          '</section>',
        ].join('\n')
      : '';

  const otherPacks = relatedPacks.filter((p) => p.slug !== pack.slug).slice(0, 6);
  const relatedNavSection =
    otherPacks.length > 0
      ? [
          `<nav aria-label="${escapeHtml(isEn ? 'Other Industry Demos' : 'Các mẫu ngành liên quan')}">`,
          `<h2>${escapeHtml(isEn ? 'Explore Other Industry Demos' : 'Các mẫu website ngành khác')}</h2>`,
          '<ul>',
          ...otherPacks.map((p) => {
            const label = pickLocalizedText(p.industry, lang);
            return `<li><a href="${escapeHtml(`/mau/${encodeURIComponent(p.slug)}`)}">${escapeHtml(`${label} — ${p.brandName}`)}</a></li>`;
          }),
          '</ul>',
          '</nav>',
        ].join('\n')
      : '';

  const ctaSection = [
    '<aside>',
    `<p><a href="/">${escapeHtml(isEn ? 'Get a free custom demo for your brand' : 'Nhận bản Demo 0đ mang tên thương hiệu của bạn')}</a></p>`,
    `<p>${escapeHtml(`DemoWeb0đ · ${cleanOrigin}/mau/${encodeURIComponent(pack.slug)}`)}</p>`,
    '</aside>',
  ].join('\n');

  return clampSectionsWithinBudget(
    '<main data-edge-ssr="demo-pack">',
    '</main>',
    [breadcrumbSection, heroSection, catalogSection, featuresSection, faqSection, relatedNavSection, ctaSection],
    SSR_MAX_BYTES
  );
}
