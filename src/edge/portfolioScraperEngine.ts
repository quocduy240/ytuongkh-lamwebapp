/**
 * 100% Pure-Code Website Metadata & Structure Extractor Plugin
 * Zero LLM / Zero AI SDK / Zero Node.js built-ins — Web Standards only.
 *
 * Security & Reliability:
 * - Strict SSRF protection (HTTPS only, blocks loopback, RFC1918 private IPs, link-local, metadata endpoints)
 * - Manual redirect validation (max 3 hops, every hop re-validated)
 * - Timeout guard (8s) + response body size cap (260 KB)
 * - Pure deterministic HTML meta/OG/heading/nav/schema/header parser
 * - Auto-detects iframe embeddability via X-Frame-Options & CSP frame-ancestors
 */

import type { CompletedWebProject, PortfolioFeatureHighlight } from '../types/ideaForm.ts';

export const PORTFOLIO_EXTRACTOR_VERSION = 'pure_code_html_parser_v1';

export const DEFAULT_COMPLETED_PROJECTS: CompletedWebProject[] = [
  {
    id: 'proj-daythemnhantri',
    url: 'https://daythemnhantri.com/',
    domain: 'daythemnhantri.com',
    title: {
      vi: 'Trung Tâm Dạy Thêm Nhân Trí',
      en: 'Nhan Tri Tutoring Center Portal',
    },
    tagline: {
      vi: 'Cổng học vụ CMS, lịch học động & luyện đề chuẩn GDPT 2018 cho học sinh Cấp 1–2–3',
      en: 'Academic CMS portal, dynamic scheduling & GDPT 2018 exam prep for Grades 1–12',
    },
    summary: {
      vi: 'Hệ thống website & cổng quản lý học vụ toàn diện dành cho giáo viên, học sinh và phụ huynh. Tổ chức khóa học rõ ràng theo từng khối lớp, theo dõi học bạ trực tuyến, kho luyện đề và hỗ trợ đóng học phí nhanh gọn.',
      en: 'Comprehensive education portal serving teachers, students, and parents with structured multi-grade courses, live academic records, practice exam banks, and online tuition tracking.',
    },
    category: {
      vi: 'Giáo dục & Cổng học vụ CMS',
      en: 'Education & Academic CMS',
    },
    suggestedWebsiteType: 'custom_webapp',
    thumbnailUrl: '/og-cover.jpg',
    faviconUrl: 'https://www.google.com/s2/favicons?domain=daythemnhantri.com&sz=64',
    themeColor: '#0F4C81',
    techBadges: ['Cổng Học vụ CMS', 'Responsive Mobile', 'SEO Chuẩn Google', 'HTTPS Edge'],
    embedAllowed: true,
    status: 'published',
    displayOrder: 1,
    extractorVersion: PORTFOLIO_EXTRACTOR_VERSION,
    features: [
      {
        id: 'nt-f1',
        areaTag: 'Cổng Học vụ CMS',
        highlightMetric: 'Cấp 1 · 2 · 3',
        title: {
          vi: 'Phân luồng khóa học & cổng đăng nhập đa vai trò',
          en: 'Multi-grade course catalog & role-based portal',
        },
        description: {
          vi: 'Sắp xếp trực quan lộ trình học theo từng cấp lớp giúp phụ huynh và học sinh tìm đúng lớp, xem lịch khai giảng và đăng ký trong 1 phút.',
          en: 'Clean grade-level navigation helping parents and students browse classes, schedules, and enroll effortlessly.',
        },
      },
      {
        id: 'nt-f2',
        areaTag: 'Thời khóa biểu & Học bạ',
        highlightMetric: 'Cập nhật tức thì',
        title: {
          vi: 'Thời khóa biểu động & quản lý học bạ trực tuyến',
          en: 'Dynamic timetable & online student report cards',
        },
        description: {
          vi: 'Theo dõi lịch học từng buổi, điểm danh và tiến độ nắm bài của học sinh minh bạch ngay trên điện thoại hoặc máy tính.',
          en: 'Live class timetables, attendance tracking, and transparent academic progress accessible on any device.',
        },
      },
      {
        id: 'nt-f3',
        areaTag: 'Luyện đề GDPT 2018',
        highlightMetric: 'Chuẩn cấu trúc mới',
        title: {
          vi: 'Kho bài tập & luyện đề bám sát chương trình mới',
          en: 'Structured GDPT 2018 practice & exam bank',
        },
        description: {
          vi: 'Hỗ trợ học sinh ôn luyện có hệ thống theo chuyên đề, tự đánh giá năng lực và củng cố kiến thức trọng tâm trước kỳ thi.',
          en: 'Topic-grouped practice tests allowing students to self-assess and strengthen core concepts before exams.',
        },
      },
      {
        id: 'nt-f4',
        areaTag: 'Học phí & Vận hành',
        highlightMetric: 'Minh bạch 100%',
        title: {
          vi: 'Tra cứu và thanh toán học phí trực tuyến gọn nhẹ',
          en: 'Streamlined online tuition lookup & billing',
        },
        description: {
          vi: 'Giảm tải khâu ghi chép thủ công cho giáo vụ, thông báo rõ ràng kỳ đóng học phí và lưu vết lịch sử giao dịch.',
          en: 'Eliminates manual spreadsheet bookkeeping with clear billing cycles and transparent payment history.',
        },
      },
    ],
  },
  {
    id: 'proj-langthangboston',
    url: 'https://langthangboston.com/',
    domain: 'langthangboston.com',
    title: {
      vi: 'Lang Thang Boston',
      en: 'Lang Thang Boston — Travel & Culture Hub',
    },
    tagline: {
      vi: 'Cẩm nang du lịch, văn hóa Boston & đặt Walking Tour tiếng Việt tại vùng New England',
      en: 'Boston travel guide, Vietnamese cultural stories & 1-Day Walking Tour booking hub',
    },
    summary: {
      vi: 'Không gian trải nghiệm du lịch & đời sống Boston giàu cảm xúc dành cho du khách và cộng đồng người Việt tại Mỹ. Trình bày sinh động lịch trình 1-Day Tour qua các địa danh lịch sử, bài viết văn hóa và kênh kết nối đặt lịch nhanh.',
      en: 'Editorial travel and local culture platform showcasing Boston landmarks, Vietnamese community stories in New England, and seamless weekend walking tour bookings.',
    },
    category: {
      vi: 'Du lịch, Nội dung & Đặt Tour',
      en: 'Travel, Editorial & Tour Booking',
    },
    suggestedWebsiteType: 'booking_service',
    thumbnailUrl: '/og-cover.jpg',
    faviconUrl: 'https://www.google.com/s2/favicons?domain=langthangboston.com&sz=64',
    themeColor: '#B45309',
    techBadges: ['Editorial UX', 'Đặt lịch Tour', 'Tối ưu Ảnh & SEO', 'Mobile-First'],
    embedAllowed: true,
    status: 'published',
    displayOrder: 2,
    extractorVersion: PORTFOLIO_EXTRACTOR_VERSION,
    features: [
      {
        id: 'ltb-f1',
        areaTag: 'Hành trình 1-Day Tour',
        highlightMetric: 'Walking Tour',
        title: {
          vi: 'Trình bày lịch trình khám phá các biểu tượng Boston',
          en: 'Visual itinerary across iconic Boston landmarks',
        },
        description: {
          vi: 'Giới thiệu trực quan tuyến điểm Boston Common, Massachusetts State House, Quincy Market và Boston Harbor giúp du khách hình dung ngay hành trình.',
          en: 'Rich visual route breakdowns covering Boston Common, State House, Quincy Market, and Boston Harbor.',
        },
      },
      {
        id: 'ltb-f2',
        areaTag: 'Nội dung & Cộng đồng',
        highlightMetric: 'New England',
        title: {
          vi: 'Chuyên mục văn hóa & cộng đồng người Việt tại Boston',
          en: 'Vietnamese community stories & local culture',
        },
        description: {
          vi: 'Bố cục bài viết dạng tạp chí dễ đọc trên smartphone, ghi lại lễ hội, mùa thu New England và nhịp sống khu Little Saigon Dorchester.',
          en: 'Mobile-friendly editorial storytelling featuring local festivals, autumn foliage, and Dorchester Little Saigon life.',
        },
      },
      {
        id: 'ltb-f3',
        areaTag: 'Kết nối & Đặt lịch',
        highlightMetric: 'Chuyển đổi nhanh',
        title: {
          vi: 'Kênh liên hệ đặt tour cuối tuần & kết nối đa nền tảng',
          en: 'Frictionless tour inquiry & social channel sync',
        },
        description: {
          vi: 'Tích hợp nút hành động rõ ràng giúp khách xem bài viết hoặc video có thể gửi yêu cầu đặt tour tiếng Việt ngay lập tức.',
          en: 'Clear call-to-action flows converting readers and viewers into confirmed weekend walking tour guests.',
        },
      },
      {
        id: 'ltb-f4',
        areaTag: 'Hiệu năng & SEO',
        highlightMetric: 'Tải siêu nhanh',
        title: {
          vi: 'Tối ưu cấu trúc SEO du lịch & hiển thị sắc nét',
          en: 'Travel SEO architecture & crisp media loading',
        },
        description: {
          vi: 'Tổ chức danh mục, thẻ tiêu đề và hình ảnh tối ưu băng thông giúp trang lên hạng tìm kiếm tự nhiên và chia sẻ đẹp trên mạng xã hội.',
          en: 'Clean URL hierarchy, OpenGraph cards, and lightweight imagery tuned for organic search and social sharing.',
        },
      },
    ],
  },
  {
    id: 'proj-toankhaisang',
    url: 'https://toankhaisang.app/',
    domain: 'toankhaisang.app',
    title: {
      vi: 'Toán Học Khai Sáng',
      en: 'Toan Hoc Khai Sang — ZPD Math Platform',
    },
    tagline: {
      vi: 'Nền tảng lớp học Toán tương tác Lớp 4–12 theo phương pháp Vùng Phát Triển Gần (ZPD)',
      en: 'Interactive Grade 4–12 Math Webapp built on Vygotsky’s Zone of Proximal Development',
    },
    summary: {
      vi: 'Webapp giáo dục chuyên sâu mang triết lý “Khai sáng cho trẻ — Hạnh phúc của thầy”. Kết hợp lớp học đa bảng tương tác trực tiếp với giáo viên, cơ chế Trợ lực 3 nấc — Hạ trợ lực và bàn học hình học trực quan giúp học sinh tự lập tư duy.',
      en: 'High-precision math learning webapp combining real-time multi-board classrooms, 3-step progressive support & fading workflows, and visual geometry tools for Grades 4–12.',
    },
    category: {
      vi: 'Webapp EdTech & Lớp học Realtime',
      en: 'EdTech Webapp & Realtime Classroom',
    },
    suggestedWebsiteType: 'custom_webapp',
    thumbnailUrl: '/og-cover.jpg',
    faviconUrl: 'https://www.google.com/s2/favicons?domain=toankhaisang.app&sz=64',
    themeColor: '#C8102E',
    techBadges: ['Cloudflare Edge', 'Lớp học Đa bảng', 'Trợ lực — Hạ trợ lực', 'Webapp Realtime'],
    embedAllowed: true,
    status: 'published',
    displayOrder: 3,
    extractorVersion: PORTFOLIO_EXTRACTOR_VERSION,
    features: [
      {
        id: 'tks-f1',
        areaTag: 'Lớp học ZPD',
        highlightMetric: 'Lớp 4 → 12',
        title: {
          vi: 'Phòng học tương tác đa bảng sĩ số nhỏ theo thời gian thực',
          en: 'Real-time multi-board small-group classrooms',
        },
        description: {
          vi: 'Giáo viên quan sát trực tiếp từng bảng làm bài của học sinh, hỗ trợ đúng thời điểm và đảm bảo nhịp học tập trung.',
          en: 'Teachers monitor each student’s live board in real time to intervene at the exact moment needed.',
        },
      },
      {
        id: 'tks-f2',
        areaTag: 'Sư phạm 3 Nấc',
        highlightMetric: 'Trợ lực — Hạ trợ lực',
        title: {
          vi: 'Hệ thống gợi mở 3 nấc & bài kiểm chứng tự lập',
          en: '3-tier progressive hints & independent mastery check',
        },
        description: {
          vi: 'Dẫn dắt học sinh hiểu bản chất từng bước thay vì chép lời giải, sau đó hạ trợ lực bằng bài tương đương để xác nhận năng lực làm chủ thật.',
          en: 'Guides students to reason through concepts step by step, then removes hints via twin problems to verify true mastery.',
        },
      },
      {
        id: 'tks-f3',
        areaTag: 'Bàn học Hình học',
        highlightMetric: 'Trực quan hóa',
        title: {
          vi: 'Bảng vẽ hình học, mô phỏng & công cụ toán học chuyên dụng',
          en: 'Interactive geometry canvas & math tools',
        },
        description: {
          vi: 'Giúp học sinh chuyển hóa từ trực giác hình ảnh sang lập luận chứng minh chặt chẽ ngay trên trình duyệt web.',
          en: 'Bridges visual geometric intuition and formal mathematical proof directly inside the browser.',
        },
      },
      {
        id: 'tks-f4',
        areaTag: 'Kiến trúc Edge',
        highlightMetric: 'Độ trễ cực thấp',
        title: {
          vi: 'Vận hành Fullstack tốc độ cao, lộ trình cá nhân hóa',
          en: 'Low-latency Fullstack Edge & personalized roadmap',
        },
        description: {
          vi: 'Theo dõi tiến bộ chi tiết theo từng chuyên đề cho học sinh, giáo viên và phụ huynh trên nền tảng web hiện đại, ổn định.',
          en: 'Tracks topic-by-topic mastery clearly for students, teachers, and parents on fast modern web infrastructure.',
        },
      },
    ],
  },
];

// =========================================================================
// SSRF GUARD — PURE WEB STANDARD URL & HOST VALIDATION
// =========================================================================

function isPrivateOrBlockedHostname(hostname: string): boolean {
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
    if (a > 255 || b > 255 || Number(ipv4Match[3]) > 255 || Number(ipv4Match[4]) > 255) {
      return true;
    }
    if (a === 0 || a === 10 || a === 127) return true; // 0/8, 10/8, 127/8
    if (a === 169 && b === 254) return true; // link-local & cloud metadata 169.254.169.254
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a >= 224) return true; // multicast / reserved
  }

  // IPv6 private/link-local/loopback check
  if (host.includes(':')) {
    if (
      host === '::1' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80') ||
      host.startsWith('::ffff:127.') ||
      host.startsWith('::ffff:10.') ||
      host.startsWith('::ffff:192.168.') ||
      host.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
  }

  // Require at least one dot for a public FQDN
  if (!host.includes('.')) return true;
  return false;
}

export function normalizeAndValidatePublicUrl(rawInput: string): {
  ok: true;
  url: URL;
} | {
  ok: false;
  error: string;
} {
  let candidate = String(rawInput || '').trim();
  if (!candidate) {
    return { ok: false, error: 'URL không được để trống.' };
  }
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'Định dạng URL không hợp lệ.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Chỉ chấp nhận đường dẫn HTTP/HTTPS công khai.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URL không được chứa thông tin đăng nhập.' };
  }
  if (isPrivateOrBlockedHostname(parsed.hostname)) {
    return { ok: false, error: 'Chặn truy cập địa chỉ nội bộ hoặc không công khai (SSRF Guard).' };
  }
  // Upgrade to HTTPS for canonical security
  if (parsed.protocol === 'http:') {
    parsed.protocol = 'https:';
  }
  return { ok: true, url: parsed };
}

// =========================================================================
// PURE DETERMINISTIC HTML PARSING HELPERS (0 LLM, 0 EXTERNAL PARSER LIBS)
// =========================================================================

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  );
}

function sanitizePublicCopy(text: string, maxLen = 240): string {
  const cleaned = decodeHtmlEntities(text)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, maxLen);
}

function extractMetaContent(html: string, attrName: 'name' | 'property', key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern1 = new RegExp(
    `<meta\\b[^>]*\\b${attrName}\\s*=\\s*["']${escaped}["'][^>]*\\bcontent\\s*=\\s*["']([^"']+)["'][^>]*>`,
    'i'
  );
  const pattern2 = new RegExp(
    `<meta\\b[^>]*\\bcontent\\s*=\\s*["']([^"']+)["'][^>]*\\b${attrName}\\s*=\\s*["']${escaped}["'][^>]*>`,
    'i'
  );
  const match = html.match(pattern1) || html.match(pattern2);
  return match?.[1] ? decodeHtmlEntities(match[1]) : '';
}

function extractLinkHref(html: string, relPattern: string): string {
  const pattern1 = new RegExp(
    `<link\\b[^>]*\\brel\\s*=\\s*["'][^"']*${relPattern}[^"']*["'][^>]*\\bhref\\s*=\\s*["']([^"']+)["'][^>]*>`,
    'i'
  );
  const pattern2 = new RegExp(
    `<link\\b[^>]*\\bhref\\s*=\\s*["']([^"']+)["'][^>]*\\brel\\s*=\\s*["'][^"']*${relPattern}[^"']*["'][^>]*>`,
    'i'
  );
  const match = html.match(pattern1) || html.match(pattern2);
  return match?.[1] ? match[1].trim() : '';
}

function extractTagTexts(html: string, tag: 'h1' | 'h2' | 'h3', limit = 10): string[] {
  const regex = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  const results: string[] = [];
  const seen = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = regex.exec(html)) !== null && results.length < limit) {
    const text = sanitizePublicCopy(stripTags(m[1]), 110);
    const key = text.toLowerCase();
    if (text.length >= 6 && !seen.has(key)) {
      seen.add(key);
      results.push(text);
    }
  }
  return results;
}

function extractNavLabels(html: string, limit = 8): string[] {
  const navMatch = html.match(/<(?:nav|header)\b[^>]*>([\s\S]*?)<\/(?:nav|header)>/i);
  if (!navMatch) return [];
  const anchorRegex = /<a\b[^>]*>([\s\S]*?)<\/a>/gi;
  const labels: string[] = [];
  const seen = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = anchorRegex.exec(navMatch[1])) !== null && labels.length < limit) {
    const label = sanitizePublicCopy(stripTags(m[1]), 40);
    const key = label.toLowerCase();
    if (label.length >= 2 && label.length <= 36 && !seen.has(key)) {
      seen.add(key);
      labels.push(label);
    }
  }
  return labels;
}

function resolveSafeHttpsAsset(rawAsset: string, baseUrl: URL): string {
  if (!rawAsset) return '';
  try {
    const resolved = new URL(rawAsset, baseUrl);
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return '';
    if (isPrivateOrBlockedHostname(resolved.hostname)) return '';
    return resolved.toString();
  } catch {
    return '';
  }
}

function detectCategoryDeterministic(corpus: string): {
  category: { vi: string; en: string };
  suggestedWebsiteType: string;
  defaultColor: string;
} {
  const lower = corpus.toLowerCase();
  if (
    /(học|toán|giáo dục|dạy thêm|khóa học|lớp học|học sinh|luyện đề|academy|school|edu|lms|tutor)/i.test(
      lower
    )
  ) {
    return {
      category: { vi: 'Giáo dục & Nền tảng Học tập', en: 'Education & Learning Platform' },
      suggestedWebsiteType: 'custom_webapp',
      defaultColor: '#0F4C81',
    };
  }
  if (
    /(tour|du lịch|travel|boston|khám phá|ẩm thực|khách sạn|hotel|resort|booking|đặt lịch|spa|nail|salon|clinic)/i.test(
      lower
    )
  ) {
    return {
      category: { vi: 'Du lịch, Dịch vụ & Đặt lịch', en: 'Travel, Service & Booking' },
      suggestedWebsiteType: 'booking_service',
      defaultColor: '#B45309',
    };
  }
  if (/(giỏ hàng|sản phẩm|shop|store|mua ngay|thanh toán|ecommerce|bán hàng|cart|checkout)/i.test(lower)) {
    return {
      category: { vi: 'Thương mại Điện tử & Bán hàng', en: 'E-Commerce & Online Store' },
      suggestedWebsiteType: 'ecommerce',
      defaultColor: '#059669',
    };
  }
  if (/(webapp|dashboard|crm|portal|saas|workspace|quản trị|hệ thống|app)/i.test(lower)) {
    return {
      category: { vi: 'Webapp & Hệ thống Nghiệp vụ', en: 'Custom Webapp & Portal' },
      suggestedWebsiteType: 'custom_webapp',
      defaultColor: '#C8102E',
    };
  }
  return {
    category: { vi: 'Website Thương hiệu & Dịch vụ', en: 'Brand & Corporate Website' },
    suggestedWebsiteType: 'company_profile',
    defaultColor: '#0B192C',
  };
}

function checkIframeEmbedAllowed(headers: Headers): boolean {
  const xfo = (headers.get('x-frame-options') || '').trim().toUpperCase();
  if (xfo.includes('DENY') || xfo.includes('SAMEORIGIN')) {
    return false;
  }
  const csp = headers.get('content-security-policy') || '';
  const faMatch = csp.match(/frame-ancestors\s+([^;]+)/i);
  if (faMatch) {
    const val = faMatch[1].trim().toLowerCase();
    if (val === "'none'" || val === "'self'" || !val.includes('*')) {
      return false;
    }
  }
  return true;
}

export interface PureCodeScrapeDiagnostics {
  httpStatus: number;
  finalUrl: string;
  responseTimeMs: number;
  embedAllowed: boolean;
  extractedHeadingsCount: number;
  navLinksCount: number;
  hasOpenGraph: boolean;
  hasJsonLd: boolean;
  serverHeader?: string;
}

export interface PureCodeScrapeResult {
  project: CompletedWebProject;
  diagnostics: PureCodeScrapeDiagnostics;
}

export async function scrapePublicWebsitePureCode(
  rawUrl: string
): Promise<{ ok: true; data: PureCodeScrapeResult } | { ok: false; error: string }> {
  const validated = normalizeAndValidatePublicUrl(rawUrl);
  if (!validated.ok) {
    return validated;
  }

  const startMs = Date.now();
  let currentUrl = validated.url;
  let finalResponse: Response | null = null;

  for (let hop = 0; hop <= 3; hop++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
          'User-Agent': 'DuyVoStudioPortfolioInspector/1.0 (+https://ytuongkh.duyvo.win)',
        },
      });
      clearTimeout(timeoutId);

      if (resp.status >= 300 && resp.status < 400) {
        const loc = resp.headers.get('location');
        if (!loc || hop === 3) {
          return { ok: false, error: 'Trang đích chuyển hướng quá nhiều lần.' };
        }
        const nextUrl = new URL(loc, currentUrl);
        const hopCheck = normalizeAndValidatePublicUrl(nextUrl.toString());
        if (!hopCheck.ok) {
          return { ok: false, error: 'Chặn chuyển hướng sang địa chỉ không hợp lệ (SSRF Guard).' };
        }
        currentUrl = hopCheck.url;
        continue;
      }

      finalResponse = resp;
      break;
    } catch {
      clearTimeout(timeoutId);
      return {
        ok: false,
        error: 'Không thể kết nối tới trang web đích (hết thời gian chờ hoặc lỗi mạng).',
      };
    }
  }

  if (!finalResponse) {
    return { ok: false, error: 'Không nhận được phản hồi từ máy chủ đích.' };
  }

  if (!finalResponse.ok) {
    return {
      ok: false,
      error: `Trang web trả về mã HTTP ${finalResponse.status}. Vui lòng kiểm tra lại đường dẫn.`,
    };
  }

  // Read up to 260 KB of HTML cleanly to guard Worker CPU/memory
  let html = '';
  const maxBytes = 260_000;
  try {
    if (finalResponse.body) {
      const reader = finalResponse.body.getReader();
      const decoder = new TextDecoder('utf-8', { fatal: false });
      let received = 0;
      while (received < maxBytes) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          received += value.byteLength;
          html += decoder.decode(value, { stream: true });
        }
      }
      html += decoder.decode();
      await reader.cancel().catch(() => undefined);
    } else {
      html = (await finalResponse.text()).slice(0, maxBytes);
    }
  } catch {
    return { ok: false, error: 'Lỗi khi đọc nội dung HTML từ trang đích.' };
  }

  const responseTimeMs = Math.max(1, Date.now() - startMs);
  const embedAllowed = checkIframeEmbedAllowed(finalResponse.headers);
  const domain = currentUrl.hostname.replace(/^www\./i, '');

  const rawTitleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const htmlTitle = rawTitleMatch?.[1] ? sanitizePublicCopy(stripTags(rawTitleMatch[1]), 110) : '';
  const ogTitle = extractMetaContent(html, 'property', 'og:title');
  const ogSiteName = extractMetaContent(html, 'property', 'og:site_name');
  const metaDesc = extractMetaContent(html, 'name', 'description');
  const ogDesc = extractMetaContent(html, 'property', 'og:description');
  const ogImageRaw = extractMetaContent(html, 'property', 'og:image');
  const themeColorRaw = extractMetaContent(html, 'name', 'theme-color');
  const iconHrefRaw =
    extractLinkHref(html, 'apple-touch-icon') || extractLinkHref(html, 'icon');

  const h1List = extractTagTexts(html, 'h1', 3);
  const h2List = extractTagTexts(html, 'h2', 8);
  const h3List = extractTagTexts(html, 'h3', 6);
  const navLabels = extractNavLabels(html, 8);
  const allHeadings = [...h1List, ...h2List, ...h3List];

  const hasJsonLd = /<script[^>]*type\s*=\s*["']application\/ld\+json["']/i.test(html);
  const hasViewport = /<meta[^>]*name\s*=\s*["']viewport["']/i.test(html);
  const hasForm = /<form\b/i.test(html);
  const serverHeader = finalResponse.headers.get('server') || '';
  const cfRay = finalResponse.headers.get('cf-ray');

  const resolvedTitle =
    sanitizePublicCopy(ogSiteName || ogTitle || htmlTitle || domain, 90) || domain;
  const resolvedTagline =
    sanitizePublicCopy(
      h1List[0] && h1List[0].toLowerCase() !== resolvedTitle.toLowerCase()
        ? h1List[0]
        : htmlTitle || metaDesc || `Sản phẩm web thực tế tại ${domain}`,
      140
    ) || `Sản phẩm web thực tế tại ${domain}`;
  const resolvedSummary =
    sanitizePublicCopy(
      metaDesc ||
        ogDesc ||
        `Website/Webapp vận hành thực tế tại ${domain}, thiết kế chuẩn responsive đa thiết bị, tối ưu tốc độ và cấu trúc SEO.`,
      260
    ) || `Website vận hành thực tế tại ${domain}.`;

  const corpus = [resolvedTitle, resolvedTagline, resolvedSummary, ...allHeadings, ...navLabels].join(
    ' '
  );
  const classification = detectCategoryDeterministic(corpus);

  const validThemeColor = /^#[0-9a-f]{3,8}$/i.test(themeColorRaw)
    ? themeColorRaw
    : classification.defaultColor;

  const thumbnailUrl = resolveSafeHttpsAsset(ogImageRaw, currentUrl) || '/og-cover.jpg';
  const faviconUrl =
    resolveSafeHttpsAsset(iconHrefRaw, currentUrl) ||
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;

  // Deterministic Tech Fingerprint Badges (100% pure code)
  const techBadges: string[] = [];
  if (cfRay || /cloudflare/i.test(serverHeader)) techBadges.push('Cloudflare Edge');
  if (hasViewport) techBadges.push('Responsive Mobile');
  if (hasJsonLd) techBadges.push('Schema.org SEO');
  if (ogTitle || ogImageRaw) techBadges.push('OpenGraph Ready');
  if (hasForm) techBadges.push('Tương tác Biểu mẫu');
  techBadges.push('HTTPS Live');

  // Synthesize structured Feature Highlights deterministically from extracted headings & nav
  const features: PortfolioFeatureHighlight[] = [];
  const candidateHeadings = [...h2List, ...h3List].filter(
    (h) => h.toLowerCase() !== resolvedTitle.toLowerCase() && h.length >= 8
  );

  for (let i = 0; i < Math.min(4, candidateHeadings.length); i++) {
    const heading = candidateHeadings[i];
    const areaTag = navLabels[i] || `Phân khu 0${i + 1}`;
    features.push({
      id: `ext-f-${i + 1}`,
      areaTag,
      highlightMetric: i === 0 ? `${responseTimeMs}ms TTFB` : `Live #0${i + 1}`,
      title: { vi: heading, en: heading },
      description: {
        vi: `Khối nội dung & chức năng thực tế được trích xuất tự động từ cấu trúc trang ${domain} (khu vực "${areaTag}").`,
        en: `Live functional section extracted deterministically from ${domain} ("${areaTag}" landmark).`,
      },
    });
  }

  if (features.length < 3) {
    if (navLabels.length > 0) {
      features.push({
        id: 'ext-nav',
        areaTag: 'Điều hướng chính',
        highlightMetric: `${navLabels.length} mục`,
        title: {
          vi: `Cấu trúc luồng điều hướng: ${navLabels.slice(0, 4).join(' · ')}`,
          en: `Primary navigation flow: ${navLabels.slice(0, 4).join(' · ')}`,
        },
        description: {
          vi: 'Tổ chức thanh menu rõ ràng giúp khách truy cập tìm đúng thông tin và thao tác chuyển đổi mượt mà trên cả máy tính lẫn điện thoại.',
          en: 'Clear top-level navigation guiding visitors to core pages smoothly across desktop and mobile.',
        },
      });
    }
    features.push({
      id: 'ext-perf',
      areaTag: 'Hiệu năng & SEO',
      highlightMetric: `${responseTimeMs}ms`,
      title: {
        vi: 'Kiến trúc web hiện đại, chuẩn SEO & tương thích đa thiết bị',
        en: 'Modern responsive architecture & technical SEO',
      },
      description: {
        vi: `Phản hồi trực tiếp qua HTTPS${hasJsonLd ? ', tích hợp sẵn dữ liệu có cấu trúc Schema.org' : ''}${hasViewport ? ' và hiển thị tối ưu cho smartphone' : ''}.`,
        en: `Served over HTTPS${hasJsonLd ? ' with Schema.org structured data' : ''}${hasViewport ? ' and mobile-first responsive viewport' : ''}.`,
      },
    });
  }

  const slugId = `proj-${domain.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}`;

  const project: CompletedWebProject = {
    id: slugId,
    url: currentUrl.toString(),
    domain,
    title: { vi: resolvedTitle, en: resolvedTitle },
    tagline: { vi: resolvedTagline, en: resolvedTagline },
    summary: { vi: resolvedSummary, en: resolvedSummary },
    category: classification.category,
    suggestedWebsiteType: classification.suggestedWebsiteType,
    thumbnailUrl,
    faviconUrl,
    themeColor: validThemeColor,
    techBadges: techBadges.slice(0, 5),
    features: features.slice(0, 4),
    embedAllowed,
    status: 'published',
    displayOrder: 99,
    scrapedAt: new Date().toISOString(),
    extractorVersion: PORTFOLIO_EXTRACTOR_VERSION,
  };

  return {
    ok: true,
    data: {
      project,
      diagnostics: {
        httpStatus: finalResponse.status,
        finalUrl: currentUrl.toString(),
        responseTimeMs,
        embedAllowed,
        extractedHeadingsCount: allHeadings.length,
        navLinksCount: navLabels.length,
        hasOpenGraph: Boolean(ogTitle || ogDesc || ogImageRaw),
        hasJsonLd,
        serverHeader: serverHeader || undefined,
      },
    },
  };
}

export function sanitizeCompletedProjectsList(
  raw?: CompletedWebProject[] | null
): CompletedWebProject[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_COMPLETED_PROJECTS;
  }
  const cleaned: CompletedWebProject[] = [];
  for (let i = 0; i < Math.min(raw.length, 40); i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const urlCheck = normalizeAndValidatePublicUrl(item.url || '');
    if (!urlCheck.ok) continue;
    const domain = item.domain?.trim() || urlCheck.url.hostname.replace(/^www\./i, '');
    const safeThumb =
      typeof item.thumbnailUrl === 'string' &&
      (item.thumbnailUrl.startsWith('/') || item.thumbnailUrl.startsWith('https://'))
        ? item.thumbnailUrl.trim().slice(0, 500)
        : '/og-cover.jpg';
    const safeColor = /^#[0-9a-f]{3,8}$/i.test(item.themeColor || '')
      ? item.themeColor
      : '#0B192C';

    const features: PortfolioFeatureHighlight[] = Array.isArray(item.features)
      ? item.features
          .filter((f) => f && typeof f === 'object' && (f.title?.vi || f.title?.en))
          .slice(0, 8)
          .map((f, idx) => ({
            id: String(f.id || `f-${idx + 1}`).slice(0, 48),
            areaTag: sanitizePublicCopy(f.areaTag || `Tính năng 0${idx + 1}`, 40),
            highlightMetric: f.highlightMetric
              ? sanitizePublicCopy(f.highlightMetric, 32)
              : undefined,
            title: {
              vi: sanitizePublicCopy(f.title?.vi || f.title?.en || '', 120),
              en: sanitizePublicCopy(f.title?.en || f.title?.vi || '', 120),
            },
            description: {
              vi: sanitizePublicCopy(f.description?.vi || f.description?.en || '', 320),
              en: sanitizePublicCopy(f.description?.en || f.description?.vi || '', 320),
            },
          }))
      : [];

    cleaned.push({
      id: String(item.id || `proj-${i + 1}`).slice(0, 64),
      url: urlCheck.url.toString(),
      domain,
      title: {
        vi: sanitizePublicCopy(item.title?.vi || domain, 100),
        en: sanitizePublicCopy(item.title?.en || item.title?.vi || domain, 100),
      },
      tagline: {
        vi: sanitizePublicCopy(item.tagline?.vi || '', 160),
        en: sanitizePublicCopy(item.tagline?.en || item.tagline?.vi || '', 160),
      },
      summary: {
        vi: sanitizePublicCopy(item.summary?.vi || '', 420),
        en: sanitizePublicCopy(item.summary?.en || item.summary?.vi || '', 420),
      },
      category: {
        vi: sanitizePublicCopy(item.category?.vi || 'Website Thực tế', 80),
        en: sanitizePublicCopy(item.category?.en || item.category?.vi || 'Live Website', 80),
      },
      suggestedWebsiteType: String(item.suggestedWebsiteType || 'company_profile').slice(0, 64),
      thumbnailUrl: safeThumb,
      faviconUrl:
        typeof item.faviconUrl === 'string' && item.faviconUrl.startsWith('https://')
          ? item.faviconUrl.slice(0, 300)
          : `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`,
      themeColor: safeColor,
      techBadges: Array.isArray(item.techBadges)
        ? item.techBadges.map((b) => sanitizePublicCopy(String(b), 32)).filter(Boolean).slice(0, 6)
        : ['HTTPS Live'],
      features,
      embedAllowed: item.embedAllowed !== false,
      status: item.status === 'hidden' ? 'hidden' : 'published',
      displayOrder: Number.isFinite(Number(item.displayOrder)) ? Number(item.displayOrder) : i + 1,
      scrapedAt: typeof item.scrapedAt === 'string' ? item.scrapedAt : undefined,
      extractorVersion: item.extractorVersion || PORTFOLIO_EXTRACTOR_VERSION,
      ...(typeof item.isDemoProject === 'boolean' ? { isDemoProject: item.isDemoProject } : {}),
      ...(typeof item.productionUrl === 'string' &&
      item.productionUrl.trim().startsWith('https://')
        ? { productionUrl: item.productionUrl.trim().slice(0, 300) }
        : {}),
      ...(typeof item.clientRequestCode === 'string' && item.clientRequestCode.trim()
        ? { clientRequestCode: sanitizePublicCopy(item.clientRequestCode, 40) }
        : {}),
      ...(typeof item.clientName === 'string' && item.clientName.trim()
        ? { clientName: sanitizePublicCopy(item.clientName, 80) }
        : {}),
    });
  }

  return cleaned.length > 0
    ? cleaned.sort((a, b) => a.displayOrder - b.displayOrder)
    : DEFAULT_COMPLETED_PROJECTS;
}

/**
 * 100% Pure-Code, SSRF-Guarded Live Preview HTML Proxy Helper.
 * Used as an isolated fallback when a showcase website sends `X-Frame-Options: DENY/SAMEORIGIN`
 * or restrictive `CSP frame-ancestors` so Admin/Visitors can still inspect the real site
 * inside Desktop / Tablet / Mobile device mockups safely (served with opaque-origin CSP sandbox).
 */
export async function fetchLivePreviewHtmlPureCode(
  rawUrl: string
): Promise<
  | { ok: true; html: string; finalUrl: string }
  | { ok: false; error: string; status?: number }
> {
  const validated = normalizeAndValidatePublicUrl(rawUrl);
  if (!validated.ok) {
    return { ok: false, error: validated.error, status: 400 };
  }

  let currentUrl = validated.url;
  let finalResponse: Response | null = null;

  for (let hop = 0; hop <= 3; hop++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
          'User-Agent':
            'Mozilla/5.0 (compatible; DuyVoStudioPreview/1.0; +https://ytuongkh.duyvo.win)',
        },
      });
      clearTimeout(timeoutId);

      if (resp.status >= 300 && resp.status < 400) {
        const loc = resp.headers.get('location');
        if (!loc || hop === 3) {
          return { ok: false, error: 'Trang đích chuyển hướng quá nhiều lần.', status: 502 };
        }
        const nextUrl = new URL(loc, currentUrl);
        const hopCheck = normalizeAndValidatePublicUrl(nextUrl.toString());
        if (!hopCheck.ok) {
          return {
            ok: false,
            error: 'Chặn chuyển hướng sang địa chỉ không công khai (SSRF Guard).',
            status: 403,
          };
        }
        currentUrl = hopCheck.url;
        continue;
      }

      finalResponse = resp;
      break;
    } catch {
      clearTimeout(timeoutId);
      return {
        ok: false,
        error: 'Không thể kết nối tới website đích (hết thời gian chờ hoặc lỗi mạng).',
        status: 504,
      };
    }
  }

  if (!finalResponse) {
    return { ok: false, error: 'Không nhận được phản hồi từ website đích.', status: 502 };
  }

  const contentType = (finalResponse.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
    return {
      ok: false,
      error: 'URL đích không trả về tài liệu HTML hợp lệ để mô phỏng.',
      status: 415,
    };
  }

  let html = '';
  try {
    html = (await finalResponse.text()).slice(0, 520_000);
  } catch {
    return { ok: false, error: 'Lỗi đọc nội dung HTML từ website đích.', status: 502 };
  }

  // Strip restrictive meta CSP / X-Frame-Options tags inside HTML head
  html = html
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi, '')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?x-frame-options["']?[^>]*>/gi, '');

  // Compute canonical directory base URL so relative assets (CSS, JS, images, fonts) resolve cleanly
  const dirPath = currentUrl.pathname.endsWith('/')
    ? currentUrl.pathname
    : currentUrl.pathname.replace(/[^/]*$/, '');
  const baseHref = `${currentUrl.origin}${dirPath}`.replace(/"/g, '&quot;');
  const baseTag = `<base href="${baseHref}" target="_blank">`;

  if (!/<base\b/i.test(html)) {
    if (/<head\b[^>]*>/i.test(html)) {
      html = html.replace(/<head\b[^>]*>/i, (match) => `${match}\n${baseTag}`);
    } else {
      html = `${baseTag}\n${html}`;
    }
  }

  return {
    ok: true,
    html,
    finalUrl: currentUrl.toString(),
  };
}

