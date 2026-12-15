/**
 * 100% Pure-Code Edge Website X-Ray Analyzer Engine (Zero LLM, Zero Node built-ins)
 *
 * Security & Reliability:
 *  - Strict SSRF guard: blocks loopback, RFC1918, link-local/cloud metadata, CGNAT, IPv6 private,
 *    credentials in URL, non-HTTP(S) schemes, and non-FQDN hostnames.
 *  - Manual redirect chain validation (max 3 hops; every Location hop re-validated for SSRF).
 *  - Hard 8s fetch timeout (AbortController) + 260 KB streaming HTML ceiling.
 *  - Transparent 5-pillar / 100-point scoring (Speed, Mobile, Images, SEO/AI, Security).
 *  - Deterministic industry matcher mapping to 1 of 12 Demo Packs + brand name extraction.
 */

import type { SeedDemoPackSlug } from '../data/demoPacks/index.ts';

export const XRAY_AUDIT_ID_REGEX = /^xray-[a-z0-9]{8,16}$/;
export const XRAY_COMPARE_ID_REGEX = /^xcmp-[a-z0-9]{8,16}$/;
export const XRAY_ANY_ID_REGEX = /^(?:xray|xcmp)-[a-z0-9]{8,16}$/;
export const XRAY_KV_TTL_SECONDS = 14 * 24 * 60 * 60; // 14 days (1,209,600s)
const XRAY_FETCH_TIMEOUT_MS = 8000;
const XRAY_MAX_BODY_BYTES = 260 * 1024; // 260 KB
const XRAY_MAX_REDIRECTS = 3;

export type XrayPillarId = 'speed' | 'mobile' | 'images' | 'seo' | 'security';
export type XrayGrade = 'good' | 'needs_upgrade' | 'critical';

export interface XrayCheckFinding {
  labelVi: string;
  labelEn: string;
  passed: boolean;
  severity: 'pass' | 'warn' | 'fail';
  detailVi?: string;
  detailEn?: string;
}

export interface XrayPillarResult {
  id: XrayPillarId;
  titleVi: string;
  titleEn: string;
  score: number;
  maxScore: 20;
  findings: XrayCheckFinding[];
}

export interface WebsiteXrayMetrics {
  ttfbMs: number;
  htmlBytes: number;
  statusCode: number;
  httpsEnabled: boolean;
  compression: string | null;
  hasCacheControl: boolean;
  totalImages: number;
  lazyImages: number;
  sizedImages: number;
  modernFormatImages: number;
  unoptimizedImagePct: number;
  titleLength: number;
  descriptionLength: number;
  h1Count: number;
  hasCanonical: boolean;
  hasOpenGraph: boolean;
  hasJsonLd: boolean;
  hasViewport: boolean;
}

export interface WebsiteXrayReport {
  id: string;
  analyzedAt: string;
  requestedUrl: string;
  finalUrl: string;
  domain: string;
  detectedBrandName: string;
  suggestedPack: SeedDemoPackSlug;
  industryMatched: boolean;
  overallScore: number;
  grade: XrayGrade;
  metrics: WebsiteXrayMetrics;
  pillars: XrayPillarResult[];
  topIssuesVi: string[];
  topIssuesEn: string[];
}

export interface XrayComparisonDeltas {
  /** Positive means primary site is slower (higher TTFB) than competitor. */
  ttfbDeltaMs: number;
  /** Positive means primary site scores higher; negative means primary trails competitor. */
  overallDelta: number;
  speedDelta: number;
  mobileDelta: number;
  imageDelta: number;
  seoDelta: number;
  securityDelta: number;
}

export interface WebsiteXrayComparisonReport {
  id: string;
  comparedAt: string;
  primaryReport: WebsiteXrayReport;
  competitorReport: WebsiteXrayReport;
  deltas: XrayComparisonDeltas;
  competitorAdvantagesVi: string[];
  competitorAdvantagesEn: string[];
  winningPlanVi: string[];
  winningPlanEn: string[];
}

export interface WebsiteXrayRawSnapshot {
  requestedUrl: string;
  finalUrl: string;
  statusCode: number;
  ttfbMs: number;
  html: string;
  htmlBytes: number;
  headers: Record<string, string>;
}

// =========================================================================
// 1. STRICT SSRF GUARD (Web Standard URL & IP/Hostname Validation)
// =========================================================================

export function isBlockedXrayHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '').trim();
  if (!host) return true;

  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host.endsWith('.local') ||
    host.endsWith('.localhost') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa') ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    return true;
  }

  // IPv4 literal check
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    const c = Number(ipv4Match[3]);
    const d = Number(ipv4Match[4]);
    if (a > 255 || b > 255 || c > 255 || d > 255) return true;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local & cloud metadata 169.254.169.254
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true;
  }

  // Numeric/hex obfuscated IPv4 literals (e.g. 2130706433 or 0x7f000001)
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }

  // IPv6 loopback / private / link-local / IPv4-mapped
  if (host.includes(':')) {
    if (
      host === '::1' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80') ||
      host.startsWith('::ffff:127.') ||
      host.startsWith('::ffff:10.') ||
      host.startsWith('::ffff:192.168.') ||
      host.startsWith('::ffff:169.254.') ||
      host.startsWith('::ffff:0.') ||
      host.startsWith('::ffff:172.')
    ) {
      return true;
    }
  }

  // Require public FQDN with at least one dot
  if (!host.includes('.')) return true;

  return false;
}

export function validateXrayTargetUrl(rawInput: string): {
  ok: true;
  url: URL;
  upgradedFromHttp: boolean;
} | {
  ok: false;
  error: string;
} {
  let candidate = String(rawInput || '').trim();
  if (!candidate || candidate.length > 500) {
    return { ok: false, error: 'Vui lòng nhập đường dẫn website hợp lệ.' };
  }
  if (/[\r\n\t\0\s]/.test(candidate)) {
    return { ok: false, error: 'Đường dẫn URL không được chứa khoảng trắng hoặc ký tự điều khiển.' };
  }

  const hadExplicitHttp = /^http:\/\//i.test(candidate);
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'Định dạng URL không hợp lệ (VD: https://webcuaban.vn).' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Chỉ chấp nhận đường dẫn HTTP/HTTPS công khai.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URL không được chứa thông tin đăng nhập.' };
  }
  if (parsed.port && parsed.port !== '443' && parsed.port !== '80') {
    return { ok: false, error: 'Chỉ hỗ trợ cổng web tiêu chuẩn (80/443).' };
  }
  if (isBlockedXrayHostname(parsed.hostname)) {
    return { ok: false, error: 'Chặn truy cập địa chỉ nội bộ hoặc không công khai (SSRF Guard).' };
  }

  let upgradedFromHttp = false;
  if (parsed.protocol === 'http:') {
    parsed.protocol = 'https:';
    upgradedFromHttp = hadExplicitHttp;
  }

  return { ok: true, url: parsed, upgradedFromHttp };
}

export function generateXrayAuditId(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `xray-${suffix}`;
}

export function generateXrayCompareId(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `xcmp-${suffix}`;
}

export function buildXrayReportKvKey(auditId: string): string {
  return `xray:report:${auditId}:v1`;
}

export function buildXrayCompareKvKey(compareId: string): string {
  return `xray:compare:${compareId}:v1`;
}

// =========================================================================
// 2. SAFE STREAMING FETCH WITH REDIRECT SSRF RE-VALIDATION
// =========================================================================

async function readResponseTextCapped(response: Response, maxBytes: number): Promise<{ text: string; bytes: number }> {
  if (!response.body) {
    const raw = await response.text();
    const encoded = new TextEncoder().encode(raw);
    if (encoded.byteLength <= maxBytes) {
      return { text: raw, bytes: encoded.byteLength };
    }
    return {
      text: new TextDecoder('utf-8', { fatal: false }).decode(encoded.slice(0, maxBytes)),
      bytes: maxBytes,
    };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = maxBytes - total;
      if (value.byteLength <= remaining) {
        chunks.push(value);
        total += value.byteLength;
      } else {
        chunks.push(value.slice(0, remaining));
        total += remaining;
        break;
      }
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // Ignore cancel errors
    }
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return {
    text: new TextDecoder('utf-8', { fatal: false }).decode(combined),
    bytes: total,
  };
}

async function fetchWithSsrfGuards(
  initialUrl: URL,
  allowHttpFallback = false
): Promise<{
  ok: true;
  snapshot: WebsiteXrayRawSnapshot;
} | {
  ok: false;
  error: string;
}> {
  let currentUrl = new URL(initialUrl.toString());
  const startedAt = Date.now();
  let ttfbMs = 0;

  for (let hop = 0; hop <= XRAY_MAX_REDIRECTS; hop += 1) {
    if (isBlockedXrayHostname(currentUrl.hostname)) {
      return { ok: false, error: 'Chặn chuyển hướng sang địa chỉ nội bộ không hợp lệ (SSRF Guard).' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), XRAY_FETCH_TIMEOUT_MS);

    let response: Response;
    const hopStart = Date.now();
    try {
      response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; DemoWeb0dXrayBot/1.0; +https://ytuongkh.duyvo.win)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
        },
      });
      ttfbMs = Math.max(1, Date.now() - hopStart);
    } catch {
      clearTimeout(timer);
      if (hop === 0 && allowHttpFallback && currentUrl.protocol === 'https:') {
        currentUrl.protocol = 'http:';
        continue;
      }
      return {
        ok: false,
        error: 'Không thể kết nối tới website (quá thời gian 8 giây hoặc lỗi SSL/DNS).',
      };
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || hop === XRAY_MAX_REDIRECTS) {
        return { ok: false, error: 'Website chuyển hướng quá nhiều lần (tối đa 3 lần).' };
      }
      let nextUrl: URL;
      try {
        nextUrl = new URL(location, currentUrl);
      } catch {
        return { ok: false, error: 'Đích chuyển hướng của website không hợp lệ.' };
      }
      if (nextUrl.protocol !== 'https:' && nextUrl.protocol !== 'http:') {
        return { ok: false, error: 'Chặn chuyển hướng sang giao thức không an toàn.' };
      }
      if (nextUrl.username || nextUrl.password || isBlockedXrayHostname(nextUrl.hostname)) {
        return { ok: false, error: 'Chặn chuyển hướng sang địa chỉ nội bộ (SSRF Guard).' };
      }
      currentUrl = nextUrl;
      continue;
    }

    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });

    const { text: html, bytes: htmlBytes } = await readResponseTextCapped(
      response,
      XRAY_MAX_BODY_BYTES
    );

    return {
      ok: true,
      snapshot: {
        requestedUrl: initialUrl.toString(),
        finalUrl: currentUrl.toString(),
        statusCode: response.status,
        ttfbMs: Math.max(ttfbMs, Math.min(Date.now() - startedAt, 15_000)),
        html,
        htmlBytes,
        headers,
      },
    };
  }

  return { ok: false, error: 'Không thể hoàn tất quá trình quét website.' };
}

// =========================================================================
// 3. PURE DETERMINISTIC HTML PARSING, 5-PILLAR SCORING & INDUSTRY MATCHING
// =========================================================================

function decodeBasicEntities(input: string): string {
  return String(input || '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripVietnameseTones(input: string): string {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

function extractMeta(html: string, attr: 'name' | 'property', key: string): string {
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const r1 = new RegExp(
    `<meta\\b[^>]*\\b${attr}\\s*=\\s*["']${esc}["'][^>]*\\bcontent\\s*=\\s*["']([^"']*)["'][^>]*>`,
    'i'
  );
  const m1 = r1.exec(html);
  if (m1?.[1]) return decodeBasicEntities(m1[1]);

  const r2 = new RegExp(
    `<meta\\b[^>]*\\bcontent\\s*=\\s*["']([^"']*)["'][^>]*\\b${attr}\\s*=\\s*["']${esc}["'][^>]*>`,
    'i'
  );
  const m2 = r2.exec(html);
  return m2?.[1] ? decodeBasicEntities(m2[1]) : '';
}

function extractTagText(html: string, tagName: string): string[] {
  const results: string[] = [];
  const re = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'gi');
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const clean = decodeBasicEntities(match[1].replace(/<[^>]+>/g, ' '));
    if (clean) results.push(clean);
    if (results.length >= 10) break;
  }
  return results;
}

const INDUSTRY_KEYWORD_RULES: Array<{ slug: SeedDemoPackSlug; keywords: string[] }> = [
  { slug: 'nha-khoa', keywords: ['nha khoa', 'rang ham mat', 'nieng rang', 'implant', 'boc rang su', 'dental', 'dentist'] },
  { slug: 'nail-spa', keywords: ['nail', 'spa', 'massage', 'tham my', 'lam dep', 'skincare', 'gội đầu', 'goi dau', 'noi mi', 'salon'] },
  { slug: 'cafe-fnb', keywords: ['ca phe', 'coffee', 'cafe', 'tra sua', 'nha hang', 'quan an', 'banh ngot', 'bakery', 'bistro', 'f&b', 'menu'] },
  { slug: 'garage-oto', keywords: ['garage', 'gara', 'o to', 'oto', 'sua xe', 'bao duong xe', 'auto care', 'lop xe', 'car wash'] },
  { slug: 'noi-that-xay-dung', keywords: ['noi that', 'xay dung', 'kien truc', 'thi cong', 'nha pho', 'interior', 'architecture', 'construction'] },
  { slug: 'medical-clinic', keywords: ['phong kham', 'benh vien', 'bac si', 'y te', 'da khoa', 'clinic', 'medical', 'health', 'chua benh'] },
  { slug: 'edtech-academy', keywords: ['trung tam', 'khoa hoc', 'hoc vien', 'giao duc', 'ielts', 'tieng anh', 'day them', 'academy', 'edu', 'luyen thi'] },
  { slug: 'gym-yoga', keywords: ['gym', 'yoga', 'pilates', 'fitness', 'the hinh', 'workout', 'pt ca nhan'] },
  {
    slug: 'ke-toan-luat',
    keywords: [
      'ke toan',
      'thue',
      'luat',
      'phap ly',
      'tu van doanh nghiep',
      'accounting',
      'tax',
      'law',
      'advisory',
      'thiet ke web',
      'webapp',
      'phan mem',
      'agency',
      'cong ty',
      'giai phap',
      'doanh nghiep',
      'tu van',
      'dich vu',
      'software',
      'digital',
    ],
  },
  { slug: 'tiec-cuoi-su-kien', keywords: ['tiec cuoi', 'su kien', 'wedding', 'event', 'nha hang tiec', 'hoi nghi', 'sanh tiec'] },
  { slug: 'nong-san-thuc-duong', keywords: ['thuc duong', 'dac san', 'mat ong', 'gao lut', 'tra thao moc', 'hat dinh duong'] },
  { slug: 'organic-store', keywords: ['nong san', 'huu co', 'organic', 'rau sach', 'thuc pham sach', 'trai cay'] },
  { slug: 'bat-dong-san', keywords: ['bat dong san', 'real estate', 'mua ban nha dat', 'nha dat', 'dat nen', 'shophouse', 'du an can ho', 'chung cu'] },
  { slug: 'khach-san-homestay', keywords: ['khach san', 'homestay', 'resort', 'villa nghi duong', 'dat phong', 'hotel', 'bungalow', 'farmstay'] },
  { slug: 'du-lich-tour', keywords: ['du lich', 'lu hanh', 'dat tour', 'tour du lich', 'travel', 'lich khoi hanh', 've may bay', 'team building'] },
  { slug: 'thu-y-petshop', keywords: ['thu y', 'petshop', 'pet shop', 'thu cung', 'cho meo', 'grooming', 'benh vien thu y', 'veterinary'] },
  { slug: 'salon-toc-barber', keywords: ['barber', 'barbershop', 'salon toc', 'cat toc', 'uon toc', 'nhuom toc', 'hair salon', 'tao mau toc'] },
  { slug: 'thoi-trang-localbrand', keywords: ['thoi trang', 'local brand', 'localbrand', 'streetwear', 'quan ao', 'fashion', 'apparel', 'ao thun', 'vay dam'] },
  { slug: 'my-pham-skincare', keywords: ['my pham', 'duoc my pham', 'cosmetics', 'serum', 'kem chong nang', 'son moi', 'nuoc hoa', 'sua rua mat'] },
  { slug: 'nha-thuoc-tpcn', keywords: ['nha thuoc', 'hieu thuoc', 'duoc si', 'thuc pham chuc nang', 'tpcn', 'pharmacy', 'vitamin', 'thiet bi y te'] },
  { slug: 'vat-lieu-xay-dung', keywords: ['vat lieu xay dung', 'vlxd', 'gach op lat', 'thiet bi ve sinh', 'son nuoc', 'xi mang', 'sat thep', 'building materials'] },
  { slug: 'dien-lanh-sua-chua', keywords: ['dien lanh', 've sinh may lanh', 'sua may lanh', 'sua dieu hoa', 'sua tu lanh', 'sua may giat', 'hvac', 'dien nuoc'] },
  { slug: 'van-tai-logistics', keywords: ['van tai', 'logistics', 'van chuyen', 'chanh xe', 'chuyen nha', 'chuyen van phong', 'xe tai', 'freight', 'kho van'] },
  { slug: 'in-an-bao-bi', keywords: ['in an', 'xuong in', 'bao bi', 'in hop giay', 'in tem nhan', 'in decal', 'in offset', 'printing', 'packaging'] },
  { slug: 'studio-chup-anh', keywords: ['studio chup anh', 'chup anh', 'chup hinh', 'quay phim', 'photography', 'lookbook', 'chup chan dung', 'phim truong'] },
  { slug: 'hoa-tuoi-qua-tang', keywords: ['hoa tuoi', 'shop hoa', 'tiem hoa', 'dien hoa', 'hoa khai truong', 'gio qua', 'qua tang', 'lan ho diep', 'florist'] },
  { slug: 'nha-hang-lau-nuong', keywords: ['lau nuong', 'quan nuong', 'quan lau', 'nha hang lau', 'bbq', 'buffet', 'hotpot', 'hai san', 'nuong than hoa'] },
  { slug: 'tiem-banh-kem', keywords: ['banh kem', 'tiem banh kem', 'banh sinh nhat', 'pastry', 'bento cake', 'banh mousse', 'tiramisu', 'tiem banh'] },
  { slug: 'trung-tam-ngoai-ngu', keywords: ['trung tam ngoai ngu', 'trung tam anh ngu', 'trung tam tieng anh', 'ngoai ngu', 'toeic', 'tieng nhat', 'tieng han', 'language center'] },
  { slug: 'cong-ty-phan-mem-saas', keywords: ['cong ty phan mem', 'saas', 'erp', 'crm', 'cloud platform', 'cong ty cong nghe', 'chuyen doi so', 'it outsourcing'] },
];

export interface XrayIndustryMatchResult {
  slug: SeedDemoPackSlug;
  industryMatched: boolean;
}

export function matchXrayIndustryPack(signals: {
  title: string;
  description: string;
  h1: string;
  url: string;
}): XrayIndustryMatchResult {
  const corpus = stripVietnameseTones(
    `${signals.title} ${signals.description} ${signals.h1} ${signals.url}`
  );
  let bestSlug: SeedDemoPackSlug = 'ke-toan-luat';
  let bestScore = 0;

  for (const rule of INDUSTRY_KEYWORD_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (corpus.includes(stripVietnameseTones(kw))) {
        score += kw.length >= 6 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestSlug = rule.slug;
    }
  }

  return {
    slug: bestSlug,
    industryMatched: bestScore > 0,
  };
}

function extractBrandName(
  ogSiteName: string,
  title: string,
  domain: string
): string {
  const cleanBrand = (raw: string) =>
    raw
      .replace(/[<>"'`\u0000-\u001F\u007F]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60);

  if (ogSiteName && ogSiteName.length >= 2 && ogSiteName.length <= 50) {
    return cleanBrand(ogSiteName);
  }

  if (title) {
    const firstSegment = title.split(/\s*[|–—:-]\s*/)[0]?.trim() || '';
    if (firstSegment.length >= 2 && firstSegment.length <= 45) {
      return cleanBrand(firstSegment);
    }
  }

  const rootLabel = domain.replace(/^www\./i, '').split('.')[0] || domain;
  return cleanBrand(rootLabel.charAt(0).toUpperCase() + rootLabel.slice(1));
}

/**
 * Pure deterministic 100-point scoring across 5 transparent pillars (20 pts each).
 */
export function scoreWebsiteXraySnapshot(
  snapshot: WebsiteXrayRawSnapshot,
  auditId = generateXrayAuditId()
): WebsiteXrayReport {
  const { html, headers, ttfbMs, htmlBytes, finalUrl, requestedUrl, statusCode } = snapshot;
  let domain = '';
  try {
    domain = new URL(finalUrl).hostname.toLowerCase();
  } catch {
    domain = requestedUrl.replace(/^https?:\/\//i, '').split('/')[0] || 'unknown';
  }

  const httpsEnabled = finalUrl.toLowerCase().startsWith('https://');
  const contentEncoding = (headers['content-encoding'] || '').toLowerCase() || null;
  const cacheControl = (headers['cache-control'] || '').trim();
  const hasCacheControl = cacheControl.length > 0;

  // --- Pillar 1: Speed & Infrastructure (20 pts) ---
  const speedFindings: XrayCheckFinding[] = [];
  let speedScore = 0;

  if (ttfbMs <= 300) {
    speedScore += 10;
    speedFindings.push({
      labelVi: `Phản hồi máy chủ nhanh (${ttfbMs} ms)`,
      labelEn: `Fast server response (${ttfbMs} ms)`,
      passed: true,
      severity: 'pass',
    });
  } else if (ttfbMs <= 650) {
    speedScore += 7;
    speedFindings.push({
      labelVi: `Phản hồi máy chủ trung bình (${ttfbMs} ms — mục tiêu < 300 ms)`,
      labelEn: `Moderate TTFB (${ttfbMs} ms — target < 300 ms)`,
      passed: false,
      severity: 'warn',
    });
  } else if (ttfbMs <= 1200) {
    speedScore += 4;
    speedFindings.push({
      labelVi: `Máy chủ phản hồi chậm (${ttfbMs} ms) dễ khiến khách thoát trên 4G`,
      labelEn: `Slow server TTFB (${ttfbMs} ms) increases mobile bounce rate`,
      passed: false,
      severity: 'fail',
    });
  } else {
    speedScore += 1;
    speedFindings.push({
      labelVi: `Máy chủ rất chậm (${ttfbMs} ms — vượt ngưỡng 1.2 giây)`,
      labelEn: `Very slow TTFB (${ttfbMs} ms — over 1.2s threshold)`,
      passed: false,
      severity: 'fail',
    });
  }

  const hasModernCompression = Boolean(
    contentEncoding && /(br|gzip|zstd)/i.test(contentEncoding)
  );
  if (hasModernCompression) {
    speedScore += 4;
    speedFindings.push({
      labelVi: `Đã bật nén dữ liệu (${contentEncoding})`,
      labelEn: `Compression enabled (${contentEncoding})`,
      passed: true,
      severity: 'pass',
    });
  } else {
    speedFindings.push({
      labelVi: 'Chưa phát hiện nén Brotli/Gzip trên phản hồi HTML',
      labelEn: 'Missing Brotli/Gzip compression on HTML response',
      passed: false,
      severity: 'warn',
    });
  }

  if (hasCacheControl) {
    speedScore += 3;
    speedFindings.push({
      labelVi: 'Có cấu hình header Cache-Control',
      labelEn: 'Cache-Control header configured',
      passed: true,
      severity: 'pass',
    });
  } else {
    speedFindings.push({
      labelVi: 'Thiếu header Cache-Control để tối ưu tải lại trang',
      labelEn: 'Missing Cache-Control header for repeat visits',
      passed: false,
      severity: 'warn',
    });
  }

  const htmlKb = Math.round(htmlBytes / 1024);
  if (htmlBytes <= 120 * 1024) {
    speedScore += 3;
    speedFindings.push({
      labelVi: `Dung lượng HTML gọn nhẹ (${htmlKb} KB)`,
      labelEn: `Lightweight HTML payload (${htmlKb} KB)`,
      passed: true,
      severity: 'pass',
    });
  } else if (htmlBytes <= 220 * 1024) {
    speedScore += 2;
    speedFindings.push({
      labelVi: `HTML hơi nặng (${htmlKb} KB — nên dưới 120 KB)`,
      labelEn: `HTML payload slightly heavy (${htmlKb} KB — ideal < 120 KB)`,
      passed: false,
      severity: 'warn',
    });
  } else {
    speedFindings.push({
      labelVi: `HTML quá nặng (${htmlKb} KB) làm chậm hiển thị màn hình đầu`,
      labelEn: `Oversized HTML (${htmlKb} KB) delays first paint`,
      passed: false,
      severity: 'fail',
    });
  }

  // --- Pillar 2: Mobile Friendly (20 pts) ---
  const mobileFindings: XrayCheckFinding[] = [];
  let mobileScore = 0;

  const viewportContent = extractMeta(html, 'name', 'viewport');
  const hasViewport = /width\s*=\s*device-width/i.test(viewportContent);
  if (hasViewport) {
    mobileScore += 12;
    mobileFindings.push({
      labelVi: 'Có khai báo meta viewport chuẩn di động (width=device-width)',
      labelEn: 'Responsive meta viewport tag present (width=device-width)',
      passed: true,
      severity: 'pass',
    });
  } else {
    mobileFindings.push({
      labelVi: 'Thiếu thẻ meta viewport chuẩn di động — trang dễ bị thu nhỏ chữ trên điện thoại',
      labelEn: 'Missing mobile viewport meta tag — text appears tiny on smartphones',
      passed: false,
      severity: 'fail',
    });
  }

  const disablesZoom = /user-scalable\s*=\s*(no|0)/i.test(viewportContent);
  if (!disablesZoom) {
    mobileScore += 4;
    mobileFindings.push({
      labelVi: 'Cho phép người dùng phóng to văn bản tự nhiên trên điện thoại',
      labelEn: 'Allows natural pinch-to-zoom accessibility on mobile',
      passed: true,
      severity: 'pass',
    });
  } else {
    mobileFindings.push({
      labelVi: 'Đang khóa phóng to màn hình (user-scalable=no), giảm điểm thân thiện di động',
      labelEn: 'Pinch-to-zoom is blocked (user-scalable=no)',
      passed: false,
      severity: 'warn',
    });
  }

  const hasFixedWideInline = /style\s*=\s*["'][^"']*(?:min-width|width)\s*:\s*(?:1[0-9]{3}|[2-9][0-9]{3})px/i.test(
    html
  );
  if (!hasFixedWideInline) {
    mobileScore += 4;
    mobileFindings.push({
      labelVi: 'Không phát hiện khung cố định chiều rộng quá khổ gây tràn ngang',
      labelEn: 'No oversized fixed-width inline blocks detected',
      passed: true,
      severity: 'pass',
    });
  } else {
    mobileFindings.push({
      labelVi: 'Phát hiện phần tử cố định chiều rộng > 1000px dễ gây tràn ngang trên mobile',
      labelEn: 'Detected fixed-width inline elements (>1000px) causing horizontal scroll',
      passed: false,
      severity: 'fail',
    });
  }

  // --- Pillar 3: Image Optimization (20 pts) ---
  const imageFindings: XrayCheckFinding[] = [];
  let imagesScore = 0;

  const imgTags = html.match(/<img\b[^>]*>/gi) || [];
  const totalImages = imgTags.length;
  let lazyImages = 0;
  let sizedImages = 0;
  let modernFormatImages = 0;

  for (const tag of imgTags) {
    if (/\bloading\s*=\s*["']lazy["']/i.test(tag)) lazyImages += 1;
    if (/\bwidth\s*=\s*["']?\d+/i.test(tag) && /\bheight\s*=\s*["']?\d+/i.test(tag)) {
      sizedImages += 1;
    }
    if (/\.(webp|avif)(?:[?"'\s>]|$)/i.test(tag)) {
      modernFormatImages += 1;
    }
  }
  const hasPictureModern = /<source\b[^>]*type\s*=\s*["']image\/(?:webp|avif)["']/i.test(html);
  if (hasPictureModern && modernFormatImages === 0 && totalImages > 0) {
    modernFormatImages = totalImages;
  }

  let unoptimizedImagePct = 0;
  if (totalImages === 0) {
    imagesScore = 14;
    imageFindings.push({
      labelVi: 'Không phát hiện thẻ ảnh <img> tĩnh trong HTML ban đầu',
      labelEn: 'No static <img> tags found in initial HTML',
      passed: true,
      severity: 'warn',
    });
  } else {
    const lazyDenominator = Math.max(1, totalImages - 1);
    const lazyRatio = Math.min(1, lazyImages / lazyDenominator);
    const sizedRatio = sizedImages / totalImages;
    const modernRatio = modernFormatImages / totalImages;

    imagesScore = Math.min(
      20,
      Math.round(lazyRatio * 7 + sizedRatio * 7 + modernRatio * 6)
    );
    unoptimizedImagePct = Math.round((1 - (lazyRatio + sizedRatio + modernRatio) / 3) * 100);

    imageFindings.push({
      labelVi: `Ảnh tải lười (lazy-load): ${lazyImages}/${totalImages} ảnh`,
      labelEn: `Lazy-loaded images: ${lazyImages}/${totalImages}`,
      passed: lazyRatio >= 0.6,
      severity: lazyRatio >= 0.6 ? 'pass' : 'warn',
    });
    imageFindings.push({
      labelVi: `Ảnh khai báo kích thước chống nhảy khung (CLS): ${sizedImages}/${totalImages} ảnh`,
      labelEn: `Images with explicit width/height (anti-CLS): ${sizedImages}/${totalImages}`,
      passed: sizedRatio >= 0.7,
      severity: sizedRatio >= 0.7 ? 'pass' : 'fail',
    });
    imageFindings.push({
      labelVi: `Ảnh định dạng nhẹ WebP/AVIF: ${modernFormatImages}/${totalImages} ảnh`,
      labelEn: `Modern WebP/AVIF format images: ${modernFormatImages}/${totalImages}`,
      passed: modernRatio >= 0.5,
      severity: modernRatio >= 0.5 ? 'pass' : 'fail',
    });
  }

  // --- Pillar 4: SEO & AI Search (20 pts) ---
  const seoFindings: XrayCheckFinding[] = [];
  let seoScore = 0;

  const titleList = extractTagText(html, 'title');
  const titleText = titleList[0] || '';
  const titleLength = titleText.length;
  if (titleLength >= 20 && titleLength <= 65) {
    seoScore += 4;
    seoFindings.push({
      labelVi: `Thẻ tiêu đề <title> chuẩn độ dài (${titleLength} ký tự)`,
      labelEn: `Optimal <title> length (${titleLength} chars)`,
      passed: true,
      severity: 'pass',
    });
  } else if (titleLength > 0) {
    seoScore += 2;
    seoFindings.push({
      labelVi: `Thẻ <title> có ${titleLength} ký tự (nên nằm trong 20–65 ký tự)`,
      labelEn: `<title> is ${titleLength} chars (recommended 20–65)`,
      passed: false,
      severity: 'warn',
    });
  } else {
    seoFindings.push({
      labelVi: 'Thiếu thẻ <title> trang web',
      labelEn: 'Missing <title> tag',
      passed: false,
      severity: 'fail',
    });
  }

  const descriptionText = extractMeta(html, 'name', 'description');
  const descriptionLength = descriptionText.length;
  if (descriptionLength >= 50 && descriptionLength <= 165) {
    seoScore += 4;
    seoFindings.push({
      labelVi: `Meta description chuẩn SEO (${descriptionLength} ký tự)`,
      labelEn: `Well-sized meta description (${descriptionLength} chars)`,
      passed: true,
      severity: 'pass',
    });
  } else if (descriptionLength > 0) {
    seoScore += 2;
    seoFindings.push({
      labelVi: `Meta description có ${descriptionLength} ký tự (chuẩn 50–160 ký tự)`,
      labelEn: `Meta description is ${descriptionLength} chars (ideal 50–160)`,
      passed: false,
      severity: 'warn',
    });
  } else {
    seoFindings.push({
      labelVi: 'Thiếu thẻ meta description mô tả trên kết quả Google',
      labelEn: 'Missing meta description for Google search snippets',
      passed: false,
      severity: 'fail',
    });
  }

  const hasCanonical = /<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*>/i.test(html);
  if (hasCanonical) {
    seoScore += 3;
    seoFindings.push({
      labelVi: 'Có thẻ canonical chống trùng lặp nội dung',
      labelEn: 'Canonical link tag present',
      passed: true,
      severity: 'pass',
    });
  } else {
    seoFindings.push({
      labelVi: 'Thiếu thẻ <link rel="canonical"> chống trùng lặp URL',
      labelEn: 'Missing canonical link tag',
      passed: false,
      severity: 'warn',
    });
  }

  const ogTitle = extractMeta(html, 'property', 'og:title');
  const ogImage = extractMeta(html, 'property', 'og:image');
  const ogSiteName = extractMeta(html, 'property', 'og:site_name');
  const hasOpenGraph = Boolean(ogTitle && ogImage);
  if (hasOpenGraph) {
    seoScore += 3;
    seoFindings.push({
      labelVi: 'Có đủ OpenGraph (og:title & og:image) khi gửi link qua Zalo/Facebook',
      labelEn: 'OpenGraph tags (og:title & og:image) configured for social sharing',
      passed: true,
      severity: 'pass',
    });
  } else {
    seoFindings.push({
      labelVi: 'Thiếu ảnh/tiêu đề OpenGraph khi chia sẻ link qua Zalo/Facebook',
      labelEn: 'Missing OpenGraph title/image preview for social links',
      passed: false,
      severity: 'warn',
    });
  }

  const h1Tags = extractTagText(html, 'h1');
  const h1Count = h1Tags.length;
  if (h1Count === 1) {
    seoScore += 3;
    seoFindings.push({
      labelVi: 'Cấu trúc tiêu đề chuẩn (đúng 1 thẻ <h1> chính)',
      labelEn: 'Clean heading hierarchy (exactly one <h1>)',
      passed: true,
      severity: 'pass',
    });
  } else if (h1Count > 1) {
    seoScore += 1;
    seoFindings.push({
      labelVi: `Có tới ${h1Count} thẻ <h1> trên cùng 1 trang (nên chỉ có 1 thẻ chính)`,
      labelEn: `Found ${h1Count} <h1> tags (recommended: exactly 1)`,
      passed: false,
      severity: 'warn',
    });
  } else {
    seoFindings.push({
      labelVi: 'Thiếu thẻ <h1> chính khiến Google & AI Search khó xác định chủ đề trang',
      labelEn: 'Missing primary <h1> heading for Search & AI crawlers',
      passed: false,
      severity: 'fail',
    });
  }

  const hasJsonLd = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>/i.test(html);
  if (hasJsonLd) {
    seoScore += 3;
    seoFindings.push({
      labelVi: 'Có dữ liệu có cấu trúc Schema JSON-LD cho Google & AI Search',
      labelEn: 'Schema.org JSON-LD structured data detected',
      passed: true,
      severity: 'pass',
    });
  } else {
    seoFindings.push({
      labelVi: 'Thiếu dữ liệu có cấu trúc Schema JSON-LD (bất lợi khi AI Search trích dẫn)',
      labelEn: 'Missing Schema JSON-LD structured data for Rich Results & AI Search',
      passed: false,
      severity: 'fail',
    });
  }

  // --- Pillar 5: Basic Security (20 pts) ---
  const securityFindings: XrayCheckFinding[] = [];
  let securityScore = 0;

  if (httpsEnabled) {
    securityScore += 8;
    securityFindings.push({
      labelVi: 'Đã kích hoạt chứng chỉ bảo mật HTTPS',
      labelEn: 'HTTPS encryption active',
      passed: true,
      severity: 'pass',
    });
  } else {
    securityFindings.push({
      labelVi: 'Website chưa chạy HTTPS — trình duyệt sẽ cảnh báo "Không bảo mật"',
      labelEn: 'Site is not served over HTTPS — browsers display security warnings',
      passed: false,
      severity: 'fail',
    });
  }

  if (headers['strict-transport-security']) {
    securityScore += 4;
    securityFindings.push({
      labelVi: 'Có header HSTS khóa kết nối bảo mật',
      labelEn: 'Strict-Transport-Security (HSTS) enabled',
      passed: true,
      severity: 'pass',
    });
  } else {
    securityFindings.push({
      labelVi: 'Thiếu header Strict-Transport-Security (HSTS)',
      labelEn: 'Missing Strict-Transport-Security (HSTS) header',
      passed: false,
      severity: 'warn',
    });
  }

  if ((headers['x-content-type-options'] || '').toLowerCase().includes('nosniff')) {
    securityScore += 4;
    securityFindings.push({
      labelVi: 'Có header X-Content-Type-Options: nosniff',
      labelEn: 'X-Content-Type-Options: nosniff enabled',
      passed: true,
      severity: 'pass',
    });
  } else {
    securityFindings.push({
      labelVi: 'Thiếu header X-Content-Type-Options chống giả mạo định dạng tệp',
      labelEn: 'Missing X-Content-Type-Options header',
      passed: false,
      severity: 'warn',
    });
  }

  if (headers['content-security-policy']) {
    securityScore += 4;
    securityFindings.push({
      labelVi: 'Có chính sách bảo vệ trình duyệt Content-Security-Policy (CSP)',
      labelEn: 'Content-Security-Policy (CSP) header active',
      passed: true,
      severity: 'pass',
    });
  } else {
    securityFindings.push({
      labelVi: 'Thiếu Content-Security-Policy (CSP) bảo vệ khách khỏi mã kịch bản lạ',
      labelEn: 'Missing Content-Security-Policy (CSP) browser protection',
      passed: false,
      severity: 'warn',
    });
  }

  const pillars: XrayPillarResult[] = [
    {
      id: 'speed',
      titleVi: 'Tốc độ & Hạ tầng',
      titleEn: 'Speed & Infrastructure',
      score: speedScore,
      maxScore: 20,
      findings: speedFindings,
    },
    {
      id: 'mobile',
      titleVi: 'Thân thiện Mobile',
      titleEn: 'Mobile Experience',
      score: mobileScore,
      maxScore: 20,
      findings: mobileFindings,
    },
    {
      id: 'images',
      titleVi: 'Tối ưu Hình ảnh',
      titleEn: 'Image Optimization',
      score: imagesScore,
      maxScore: 20,
      findings: imageFindings,
    },
    {
      id: 'seo',
      titleVi: 'SEO & AI Search',
      titleEn: 'SEO & AI Search',
      score: seoScore,
      maxScore: 20,
      findings: seoFindings,
    },
    {
      id: 'security',
      titleVi: 'Bảo mật cơ bản',
      titleEn: 'Essential Security',
      score: securityScore,
      maxScore: 20,
      findings: securityFindings,
    },
  ];

  const overallScore = Math.max(
    0,
    Math.min(100, pillars.reduce((sum, p) => sum + p.score, 0))
  );
  const grade: XrayGrade =
    overallScore >= 80 ? 'good' : overallScore >= 55 ? 'needs_upgrade' : 'critical';

  const failingItems = pillars
    .flatMap((p) => p.findings)
    .filter((f) => !f.passed)
    .sort((a, b) => (a.severity === 'fail' ? -1 : b.severity === 'fail' ? 1 : 0));

  const topIssuesVi = failingItems.slice(0, 6).map((f) => f.labelVi);
  const topIssuesEn = failingItems.slice(0, 6).map((f) => f.labelEn);

  const { slug: suggestedPack, industryMatched } = matchXrayIndustryPack({
    title: titleText,
    description: descriptionText,
    h1: h1Tags[0] || '',
    url: finalUrl,
  });

  const detectedBrandName = extractBrandName(ogSiteName, titleText, domain);

  return {
    id: auditId,
    analyzedAt: new Date().toISOString(),
    requestedUrl,
    finalUrl,
    domain,
    detectedBrandName,
    suggestedPack,
    industryMatched,
    overallScore,
    grade,
    metrics: {
      ttfbMs,
      htmlBytes,
      statusCode,
      httpsEnabled,
      compression: contentEncoding,
      hasCacheControl,
      totalImages,
      lazyImages,
      sizedImages,
      modernFormatImages,
      unoptimizedImagePct,
      titleLength,
      descriptionLength,
      h1Count,
      hasCanonical,
      hasOpenGraph,
      hasJsonLd,
      hasViewport,
    },
    pillars,
    topIssuesVi,
    topIssuesEn,
  };
}

export async function analyzeWebsiteXray(rawUrl: string): Promise<{
  ok: true;
  report: WebsiteXrayReport;
} | {
  ok: false;
  status: 400 | 422;
  error: string;
}> {
  const validated = validateXrayTargetUrl(rawUrl);
  if (!validated.ok) {
    return { ok: false, status: 400, error: validated.error };
  }

  const fetched = await fetchWithSsrfGuards(validated.url, validated.upgradedFromHttp);
  if (!fetched.ok) {
    return { ok: false, status: 422, error: fetched.error };
  }

  const report = scoreWebsiteXraySnapshot(fetched.snapshot);
  return { ok: true, report };
}

// =========================================================================
// 4. X-RAY 2.0 — PURE DETERMINISTIC COMPETITOR COMPARISON ENGINE
// =========================================================================

function getPillarScore(report: WebsiteXrayReport, id: XrayPillarId): number {
  const found = report.pillars.find((p) => p.id === id);
  return found ? found.score : 0;
}

/**
 * Pure deterministic head-to-head comparison between primary site and a competitor site.
 * Runs in < 1ms with zero network or LLM calls.
 */
export function compareWebsitesXray(
  primaryReport: WebsiteXrayReport,
  competitorReport: WebsiteXrayReport,
  compareId = generateXrayCompareId()
): WebsiteXrayComparisonReport {
  const speedDelta = getPillarScore(primaryReport, 'speed') - getPillarScore(competitorReport, 'speed');
  const mobileDelta = getPillarScore(primaryReport, 'mobile') - getPillarScore(competitorReport, 'mobile');
  const imageDelta = getPillarScore(primaryReport, 'images') - getPillarScore(competitorReport, 'images');
  const seoDelta = getPillarScore(primaryReport, 'seo') - getPillarScore(competitorReport, 'seo');
  const securityDelta =
    getPillarScore(primaryReport, 'security') - getPillarScore(competitorReport, 'security');

  const deltas: XrayComparisonDeltas = {
    ttfbDeltaMs: Math.round(primaryReport.metrics.ttfbMs - competitorReport.metrics.ttfbMs),
    overallDelta: Math.round(primaryReport.overallScore - competitorReport.overallScore),
    speedDelta,
    mobileDelta,
    imageDelta,
    seoDelta,
    securityDelta,
  };

  const competitorAdvantagesVi: string[] = [];
  const competitorAdvantagesEn: string[] = [];

  if (deltas.ttfbDeltaMs >= 80) {
    competitorAdvantagesVi.push(
      `Đối thủ phản hồi máy chủ nhanh hơn ${deltas.ttfbDeltaMs} ms (${competitorReport.metrics.ttfbMs} ms so với ${primaryReport.metrics.ttfbMs} ms).`
    );
    competitorAdvantagesEn.push(
      `Competitor responds ${deltas.ttfbDeltaMs} ms faster (${competitorReport.metrics.ttfbMs} ms vs ${primaryReport.metrics.ttfbMs} ms).`
    );
  }

  if (competitorReport.metrics.hasJsonLd && !primaryReport.metrics.hasJsonLd) {
    competitorAdvantagesVi.push(
      'Đối thủ đã có dữ liệu có cấu trúc Schema JSON-LD giúp Google & AI Search hiểu và đề xuất dịch vụ.'
    );
    competitorAdvantagesEn.push(
      'Competitor already ships Schema JSON-LD structured data for Google Rich Results and AI Search.'
    );
  }

  if (competitorReport.metrics.hasOpenGraph && !primaryReport.metrics.hasOpenGraph) {
    competitorAdvantagesVi.push(
      'Đối thủ có đủ ảnh/tiêu đề OpenGraph chuẩn khi gửi link qua Zalo và Facebook.'
    );
    competitorAdvantagesEn.push(
      'Competitor has complete OpenGraph previews (og:title & og:image) when shared on social channels.'
    );
  }

  if (seoDelta < 0) {
    competitorAdvantagesVi.push(
      `Đối thủ dẫn trước ${Math.abs(seoDelta)} điểm ở trụ cột SEO & AI Search (${getPillarScore(competitorReport, 'seo')}/20 so với ${getPillarScore(primaryReport, 'seo')}/20).`
    );
    competitorAdvantagesEn.push(
      `Competitor leads by ${Math.abs(seoDelta)} pts in SEO & AI Search (${getPillarScore(competitorReport, 'seo')}/20 vs ${getPillarScore(primaryReport, 'seo')}/20).`
    );
  }

  if (imageDelta < 0) {
    competitorAdvantagesVi.push(
      `Hình ảnh của đối thủ tối ưu tốt hơn ${Math.abs(imageDelta)} điểm (tỷ lệ ảnh chưa tối ưu ${competitorReport.metrics.unoptimizedImagePct}% so với ${primaryReport.metrics.unoptimizedImagePct}%).`
    );
    competitorAdvantagesEn.push(
      `Competitor leads by ${Math.abs(imageDelta)} pts in image optimization (${competitorReport.metrics.unoptimizedImagePct}% unoptimized vs ${primaryReport.metrics.unoptimizedImagePct}%).`
    );
  }

  if (mobileDelta < 0) {
    competitorAdvantagesVi.push(
      `Trải nghiệm di động của đối thủ cao hơn ${Math.abs(mobileDelta)} điểm — ít rào cản thao tác trên điện thoại.`
    );
    competitorAdvantagesEn.push(
      `Competitor scores ${Math.abs(mobileDelta)} pts higher on mobile friendliness.`
    );
  }

  if (securityDelta < 0) {
    competitorAdvantagesVi.push(
      `Đối thủ bật nhiều lớp bảo mật trình duyệt hơn (+${Math.abs(securityDelta)} điểm HSTS/CSP/HTTPS).`
    );
    competitorAdvantagesEn.push(
      `Competitor enforces stronger browser security headers (+${Math.abs(securityDelta)} pts).`
    );
  }

  // Fallback when primary is ahead or tied across metrics — still highlight top concrete gaps to widen the lead
  if (competitorAdvantagesVi.length === 0) {
    if (primaryReport.topIssuesVi.length > 0) {
      for (let i = 0; i < Math.min(3, primaryReport.topIssuesVi.length); i += 1) {
        competitorAdvantagesVi.push(`Điểm cần gia cố ngay: ${primaryReport.topIssuesVi[i]}`);
        competitorAdvantagesEn.push(
          `Priority gap to fix: ${primaryReport.topIssuesEn[i] || primaryReport.topIssuesVi[i]}`
        );
      }
    } else {
      competitorAdvantagesVi.push(
        `Website của bạn đang dẫn trước ${Math.max(0, deltas.overallDelta)} điểm — tối ưu thêm Cloudflare Edge sẽ tạo khoảng cách áp đảo với đối thủ.`
      );
      competitorAdvantagesEn.push(
        `Your site currently leads by ${Math.max(0, deltas.overallDelta)} pts — upgrading to Cloudflare Edge will lock in a decisive advantage.`
      );
    }
  }

  const targetSpeedMs = Math.min(150, Math.max(80, Math.round(competitorReport.metrics.ttfbMs * 0.45)));
  const winningPlanVi: string[] = [
    `Đưa toàn bộ trang lên Cloudflare Edge SSR + nén Brotli giúp TTFB đạt < ${targetSpeedMs} ms (vượt cả ${competitorReport.domain} hiện ${competitorReport.metrics.ttfbMs} ms).`,
    `Tự động tích hợp Schema JSON-LD, OpenGraph Zalo/Facebook và /llms.txt chuẩn AI Search để chiếm ưu thế tìm kiếm trước ${competitorReport.domain}.`,
    'Chuẩn hóa 100% ảnh WebP + lazy-load chống nhảy khung (CLS), bật trọn bộ HTTPS/HSTS/CSP và giữ nguyên thứ hạng Google cũ qua chuyển hướng 301.',
  ];

  const winningPlanEn: string[] = [
    `Deploy on Cloudflare Edge SSR + Brotli compression to push TTFB under ${targetSpeedMs} ms (outpacing ${competitorReport.domain} at ${competitorReport.metrics.ttfbMs} ms).`,
    `Ship built-in Schema JSON-LD, rich OpenGraph social previews, and /llms.txt so Search & AI assistants cite your brand ahead of ${competitorReport.domain}.`,
    'Deliver 100% WebP/lazy-loaded images with zero layout shift (CLS), full HSTS/CSP security headers, and 301 redirect preservation for existing rankings.',
  ];

  return {
    id: compareId,
    comparedAt: new Date().toISOString(),
    primaryReport,
    competitorReport,
    deltas,
    competitorAdvantagesVi: competitorAdvantagesVi.slice(0, 4),
    competitorAdvantagesEn: competitorAdvantagesEn.slice(0, 4),
    winningPlanVi,
    winningPlanEn,
  };
}
