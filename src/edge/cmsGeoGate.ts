/**
 * Deterministic CMS GEO / AEO Readiness Gate (100% Pure Code — Zero LLM)
 * Evaluates an article on a 100-point rubric optimized for Google AI Overview, Perplexity, ChatGPT Search & Featured Snippets.
 *
 * Scoring Breakdown (max 100 pts, pass >= 80):
 *  - Single H1 structure:              +15 pts
 *  - Answer-First summary (25-70 w):   +25 pts
 *  - Comparison / Data Table (>= 1):   +20 pts
 *  - Structured FAQ items (>= 3):      +15 pts
 *  - Product-Led internal link (/mau/ or /audit or Demo/X-Ray token): +15 pts
 *  - All R2 / Markdown / HTML images have non-empty alt text:         +10 pts
 */

import type { CoreCmsFaqItem, CoreCmsPost } from '../types/corePlatform.ts';

export interface CmsGeoGateInput {
  title?: string;
  content?: string;
  answerFirstVi?: string;
  faqItems?: CoreCmsFaqItem[];
  faqJson?: string;
  industrySlug?: string;
}

export interface CmsGeoGateResult {
  score: number;
  passed: boolean;
  breakdown: {
    h1: number;
    answerFirst: number;
    table: number;
    faq: number;
    internalLink: number;
    imageAlt: number;
  };
  answerFirstWords: number;
  faqCount: number;
  issues: string[];
}

function countWords(text: string): number {
  const cleaned = String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function countBodyH1s(content: string): number {
  const mdH1Matches = content.match(/^#\s+[^\n#]+/gm) || [];
  const htmlH1Matches = content.match(/<h1[\s>]/gi) || [];
  return mdH1Matches.length + htmlH1Matches.length;
}

function hasComparisonTable(content: string): boolean {
  if (/<table[\s>]/i.test(content)) return true;
  if (/\{\{\s*QUICK_TCO_TABLE\s*\}\}/i.test(content)) return true;
  // Standard Markdown pipe table: header row + separator row like | --- | --- |
  return /^\|.+\|\s*\n\|[\s:|-]+\|/m.test(content);
}

function hasProductLedInternalLink(content: string): boolean {
  if (/\/mau\/[a-z0-9_-]+/i.test(content)) return true;
  if (/\/audit(?:\/|\b)/i.test(content)) return true;
  if (/\{\{\s*DEMO_CARD:[a-z0-9_-]+\s*\}\}/i.test(content)) return true;
  if (/\{\{\s*XRAY_CTA\s*\}\}/i.test(content)) return true;
  return false;
}

function checkAllImagesHaveAlt(content: string): { ok: boolean; missingCount: number } {
  let missingCount = 0;

  // 1. [img:r2 key="..." alt="..."]
  const r2TagRe = /\[img:r2([^\]]*)\]/gi;
  let m: RegExpExecArray | null = r2TagRe.exec(content);
  while (m) {
    const attrs = m[1] || '';
    const altMatch = attrs.match(/alt\s*=\s*"([^"]*)"/i);
    if (!altMatch || altMatch[1].trim().length < 2) {
      missingCount += 1;
    }
    m = r2TagRe.exec(content);
  }

  // 2. Markdown images ![alt](url)
  const mdImgRe = /!\[([^\]]*)\]\([^)]+\)/g;
  let mdM: RegExpExecArray | null = mdImgRe.exec(content);
  while (mdM) {
    if (!mdM[1] || mdM[1].trim().length < 2) {
      missingCount += 1;
    }
    mdM = mdImgRe.exec(content);
  }

  // 3. HTML <img ...>
  const htmlImgRe = /<img\b([^>]*)>/gi;
  let hM: RegExpExecArray | null = htmlImgRe.exec(content);
  while (hM) {
    const attrs = hM[1] || '';
    const altMatch = attrs.match(/alt\s*=\s*["']([^"']*)["']/i);
    if (!altMatch || altMatch[1].trim().length < 2) {
      missingCount += 1;
    }
    hM = htmlImgRe.exec(content);
  }

  return { ok: missingCount === 0, missingCount };
}

function parseFaqCount(input: CmsGeoGateInput): number {
  if (Array.isArray(input.faqItems) && input.faqItems.length > 0) {
    return input.faqItems.filter((f) => f && f.q?.trim() && f.a?.trim()).length;
  }
  if (typeof input.faqJson === 'string' && input.faqJson.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(input.faqJson) as CoreCmsFaqItem[];
      if (Array.isArray(parsed)) {
        return parsed.filter((f) => f && typeof f.q === 'string' && f.q.trim() && typeof f.a === 'string' && f.a.trim()).length;
      }
    } catch {
      return 0;
    }
  }
  return 0;
}

export function evaluateCmsGeoScore(post: CmsGeoGateInput | Partial<CoreCmsPost>): CmsGeoGateResult {
  const title = String(post.title || '').trim();
  const content = String(post.content || '');
  const answerFirstVi = String(post.answerFirstVi || '').trim();
  const issues: string[] = [];

  // 1. Single H1 (+15)
  const bodyH1Count = countBodyH1s(content);
  const h1Ok = bodyH1Count === 1 || (bodyH1Count === 0 && title.length >= 10);
  const h1 = h1Ok ? 15 : 0;
  if (!h1Ok) {
    issues.push(
      bodyH1Count > 1
        ? `Phát hiện ${bodyH1Count} thẻ H1 trong bài viết (chỉ được phép có đúng 1 H1).`
        : 'Thiếu tiêu đề H1 chuẩn SEO.'
    );
  }

  // 2. Answer-First 25–70 words (+25)
  const answerFirstWords = countWords(answerFirstVi);
  const answerFirstOk = answerFirstWords >= 25 && answerFirstWords <= 70;
  const answerFirst = answerFirstOk ? 25 : 0;
  if (!answerFirstOk) {
    issues.push(
      answerFirstWords === 0
        ? 'Thiếu đoạn tóm tắt Answer-First (25–70 từ) để AI trích dẫn trực tiếp.'
        : `Đoạn Answer-First đang có ${answerFirstWords} từ (chuẩn GEO cần từ 25 đến 70 từ).`
    );
  }

  // 3. Comparison Table (+20)
  const tableOk = hasComparisonTable(content);
  const table = tableOk ? 20 : 0;
  if (!tableOk) {
    issues.push('Cần ít nhất 1 bảng so sánh (Markdown table, <table> hoặc {{QUICK_TCO_TABLE}}).');
  }

  // 4. Structured FAQ >= 3 (+15)
  const faqCount = parseFaqCount(post);
  const faqOk = faqCount >= 3;
  const faq = faqOk ? 15 : 0;
  if (!faqOk) {
    issues.push(`Mới có ${faqCount}/3 câu hỏi FAQ có cấu trúc cho Schema FAQPage.`);
  }

  // 5. Internal Product-Led Link (+15)
  const linkOk = hasProductLedInternalLink(content);
  const internalLink = linkOk ? 15 : 0;
  if (!linkOk) {
    issues.push('Thiếu liên kết dẫn về mẫu ngành (/mau/...) hoặc công cụ X-Quang (/audit, {{DEMO_CARD:...}}, {{XRAY_CTA}}).');
  }

  // 6. Image Alt Completeness (+10)
  const imgCheck = checkAllImagesHaveAlt(content);
  const imageAlt = imgCheck.ok ? 10 : 0;
  if (!imgCheck.ok) {
    issues.push(`Có ${imgCheck.missingCount} hình ảnh R2/Markdown/HTML đang thiếu thuộc tính alt mô tả.`);
  }

  const score = h1 + answerFirst + table + faq + internalLink + imageAlt;
  return {
    score,
    passed: score >= 80,
    breakdown: {
      h1,
      answerFirst,
      table,
      faq,
      internalLink,
      imageAlt,
    },
    answerFirstWords,
    faqCount,
    issues,
  };
}
