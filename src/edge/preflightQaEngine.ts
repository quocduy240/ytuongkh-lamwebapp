/**
 * 0-Token Server-Side Pre-Flight Demo QA, SEO & Security Scorecard Engine
 * Strictly SSRF-hardened: HTTPS-only public hostnames (blocks localhost, private IPv4/IPv6, link-local).
 */

import type { PreflightQaCheck, PreflightQaReport } from '../types/architectStudio.ts';

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.startsWith('fe80:') ||
    host.startsWith('fc') ||
    host.startsWith('fd')
  ) {
    return true;
  }

  // Block raw IPv4 private/loopback/metadata ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  return false;
}

export function validatePublicHttpsUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'Vui lòng nhập URL bản Demo cần kiểm định.' };
  }
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return { ok: false, error: 'Định dạng URL không hợp lệ.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Chỉ cho phép kiểm định URL công khai sử dụng giao thức HTTPS.' };
  }
  if (isBlockedHostname(parsed.hostname)) {
    return { ok: false, error: 'Từ chối truy cập địa chỉ nội bộ/riêng tư (SSRF Protection).' };
  }
  return { ok: true, url: parsed };
}

function extractMetaContent(html: string, pattern: RegExp): string {
  const m = html.match(pattern);
  return (m?.[1] || '').replace(/\s+/g, ' ').trim();
}

export async function runPreflightDemoQa(rawUrl: string): Promise<PreflightQaReport> {
  const validation = validatePublicHttpsUrl(rawUrl);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  let currentUrl = validation.url.toString();
  const startedAt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8500);

  let response: Response | null = null;
  try {
    for (let hop = 0; hop <= 3; hop += 1) {
      const res = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; StudioPreflightQA/1.0; +https://ytuongkh.duyvo.win)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location || hop === 3) {
          response = res;
          break;
        }
        let nextResolved: string;
        try {
          nextResolved = new URL(location, currentUrl).toString();
        } catch {
          throw new Error('URL chuyển hướng không hợp lệ.');
        }
        const hopCheck = validatePublicHttpsUrl(nextResolved);
        if (!hopCheck.ok) {
          throw new Error(hopCheck.error);
        }
        currentUrl = hopCheck.url.toString();
        continue;
      }
      response = res;
      break;
    }
    if (!response) {
      throw new Error('Không nhận được phản hồi hợp lệ từ máy chủ đích.');
    }
  } catch (err) {
    clearTimeout(timeout);
    const msg = err instanceof Error ? err.message : 'Connection error';
    throw new Error(`Không thể kết nối tới URL bản Demo (${msg}).`);
  } finally {
    clearTimeout(timeout);
  }
  const targetUrl = currentUrl;

  const ttfbMs = Math.max(1, Date.now() - startedAt);
  const rawHtml = await response.text().catch(() => '');
  const html = rawHtml.slice(0, 180_000);
  const headers = response.headers;

  const isCloudflareEdge = Boolean(
    headers.get('cf-ray') || (headers.get('server') || '').toLowerCase().includes('cloudflare')
  );
  const contentEncoding = (headers.get('content-encoding') || '').toLowerCase();
  const hasHsts = Boolean(headers.get('strict-transport-security'));
  const hasCsp = Boolean(headers.get('content-security-policy'));
  const hasNoSniff = (headers.get('x-content-type-options') || '').toLowerCase().includes('nosniff');
  const hasFrameGuard = Boolean(
    headers.get('x-frame-options') || (headers.get('content-security-policy') || '').includes('frame-ancestors')
  );

  const pageTitle = extractMetaContent(html, /<title[^>]*>([\s\S]*?)<\/title>/i).slice(0, 140);
  const metaDescription =
    extractMetaContent(html, /<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i) ||
    extractMetaContent(html, /<meta[^>]*content=["']([^"']+)["'][^>]*name=["']description["']/i);
  const hasOgTitle = /property=["']og:title["']/i.test(html);
  const hasOgImage = /property=["']og:image["']/i.test(html);
  const hasViewport = /name=["']viewport["']/i.test(html);
  const hasJsonLd = /type=["']application\/ld\+json["']/i.test(html);
  const hasCanonical = /rel=["']canonical["']/i.test(html);
  const hasH1 = /<h1\b[^>]*>[\s\S]*?<\/h1>/i.test(html);

  const checks: PreflightQaCheck[] = [
    {
      id: 'http_status',
      category: 'performance',
      labelVi: 'Trạng thái HTTP phản hồi trực tuyến',
      labelEn: 'Live HTTP Availability',
      status: response.ok ? 'pass' : 'fail',
      points: response.ok ? 15 : 0,
      maxPoints: 15,
      detailVi: `HTTP ${response.status} (${response.url})`,
      detailEn: `HTTP ${response.status} (${response.url})`,
    },
    {
      id: 'ttfb_speed',
      category: 'performance',
      labelVi: 'Tốc độ phản hồi Edge (TTFB)',
      labelEn: 'Edge Response Speed (TTFB)',
      status: ttfbMs <= 600 ? 'pass' : ttfbMs <= 1400 ? 'warn' : 'fail',
      points: ttfbMs <= 600 ? 15 : ttfbMs <= 1400 ? 9 : 3,
      maxPoints: 15,
      detailVi: `${ttfbMs} ms ${isCloudflareEdge ? '· Phát hiện hạ tầng Cloudflare Edge' : '· Server phản hồi trực tiếp'}`,
      detailEn: `${ttfbMs} ms ${isCloudflareEdge ? '· Cloudflare Edge detected' : '· Direct origin response'}`,
    },
    {
      id: 'edge_compression',
      category: 'performance',
      labelVi: 'Cloudflare Edge / Nén truyền tải (Brotli / Gzip)',
      labelEn: 'Cloudflare Edge & Transport Compression',
      status: isCloudflareEdge || contentEncoding.includes('br') || contentEncoding.includes('gzip') ? 'pass' : 'warn',
      points: isCloudflareEdge ? 10 : contentEncoding ? 8 : 4,
      maxPoints: 10,
      detailVi: isCloudflareEdge
        ? `Cloudflare Ray: ${headers.get('cf-ray') || 'Active'} · Encoding: ${contentEncoding || 'auto'}`
        : `Encoding: ${contentEncoding || 'Chưa thấy cf-ray (cân nhắc proxy qua Cloudflare)'}`,
      detailEn: isCloudflareEdge
        ? `Cloudflare Ray: ${headers.get('cf-ray') || 'Active'} · Encoding: ${contentEncoding || 'auto'}`
        : `Encoding: ${contentEncoding || 'No cf-ray header detected'}`,
    },
    {
      id: 'https_hsts',
      category: 'security',
      labelVi: 'Bảo mật HTTPS & HSTS Header',
      labelEn: 'HTTPS & HSTS Security Header',
      status: hasHsts ? 'pass' : 'warn',
      points: hasHsts ? 10 : 6,
      maxPoints: 10,
      detailVi: hasHsts
        ? 'Đã bật Strict-Transport-Security chuẩn mã hóa TLS.'
        : 'Đang chạy HTTPS nhưng chưa có Strict-Transport-Security header.',
      detailEn: hasHsts
        ? 'Strict-Transport-Security header active.'
        : 'Running on HTTPS without Strict-Transport-Security header.',
    },
    {
      id: 'csp_headers',
      category: 'security',
      labelVi: 'Lá chắn CSP, X-Content-Type-Options & Anti-Clickjacking',
      labelEn: 'CSP, NoSniff & Clickjacking Protection',
      status: hasCsp && hasNoSniff ? 'pass' : hasNoSniff || hasFrameGuard ? 'warn' : 'fail',
      points: (hasCsp ? 5 : 0) + (hasNoSniff ? 3 : 0) + (hasFrameGuard ? 2 : 0),
      maxPoints: 10,
      detailVi: `CSP: ${hasCsp ? 'Có' : 'Chưa'} · NoSniff: ${hasNoSniff ? 'Có' : 'Chưa'} · FrameGuard: ${hasFrameGuard ? 'Có' : 'Chưa'}`,
      detailEn: `CSP: ${hasCsp ? 'Yes' : 'Missing'} · NoSniff: ${hasNoSniff ? 'Yes' : 'Missing'} · FrameGuard: ${hasFrameGuard ? 'Yes' : 'Missing'}`,
    },
    {
      id: 'seo_title_desc',
      category: 'seo',
      labelVi: 'Thẻ Tiêu đề (<title>) & Mô tả Meta SEO',
      labelEn: 'HTML <title> & Meta Description',
      status: pageTitle.length >= 10 && metaDescription.length >= 30 ? 'pass' : pageTitle ? 'warn' : 'fail',
      points: (pageTitle.length >= 10 ? 8 : pageTitle ? 4 : 0) + (metaDescription.length >= 30 ? 7 : 0),
      maxPoints: 15,
      detailVi: pageTitle
        ? `Title: "${pageTitle.slice(0, 68)}" · Meta desc: ${metaDescription ? `${metaDescription.length} ký tự` : 'Thiếu'}`
        : 'Thiếu thẻ <title> và <meta name="description">.',
      detailEn: pageTitle
        ? `Title: "${pageTitle.slice(0, 68)}" · Meta desc: ${metaDescription ? `${metaDescription.length} chars` : 'Missing'}`
        : 'Missing <title> and <meta name="description">.',
    },
    {
      id: 'social_og_schema',
      category: 'seo',
      labelVi: 'Thẻ chia sẻ Zalo/Facebook (OpenGraph) & Schema JSON-LD',
      labelEn: 'OpenGraph Social Cards & JSON-LD Schema',
      status: hasOgTitle && (hasOgImage || hasJsonLd) ? 'pass' : hasOgTitle || hasJsonLd ? 'warn' : 'fail',
      points: (hasOgTitle ? 5 : 0) + (hasOgImage ? 3 : 0) + (hasJsonLd ? 4 : 0) + (hasCanonical ? 3 : 0),
      maxPoints: 15,
      detailVi: `og:title: ${hasOgTitle ? 'Có' : 'Thiếu'} · og:image: ${hasOgImage ? 'Có' : 'Thiếu'} · JSON-LD: ${hasJsonLd ? 'Có' : 'Thiếu'} · Canonical: ${hasCanonical ? 'Có' : 'Thiếu'}`,
      detailEn: `og:title: ${hasOgTitle ? 'Yes' : 'No'} · og:image: ${hasOgImage ? 'Yes' : 'No'} · JSON-LD: ${hasJsonLd ? 'Yes' : 'No'} · Canonical: ${hasCanonical ? 'Yes' : 'No'}`,
    },
    {
      id: 'mobile_viewport_h1',
      category: 'mobile_ux',
      labelVi: 'Chuẩn Responsive Mobile (Viewport) & Cấu trúc H1',
      labelEn: 'Mobile Viewport Meta & Semantic H1',
      status: hasViewport && hasH1 ? 'pass' : hasViewport ? 'warn' : 'fail',
      points: (hasViewport ? 7 : 0) + (hasH1 ? 3 : 0),
      maxPoints: 10,
      detailVi: `Viewport Mobile: ${hasViewport ? 'Đạt chuẩn' : 'Thiếu'} · Thẻ H1 chính: ${hasH1 ? 'Có' : 'Render động SPA'}`,
      detailEn: `Mobile Viewport: ${hasViewport ? 'Valid' : 'Missing'} · H1 tag: ${hasH1 ? 'Found' : 'Client-rendered SPA'}`,
    },
  ];

  const totalScore = Math.min(
    100,
    checks.reduce((acc, item) => acc + item.points, 0)
  );
  const grade: PreflightQaReport['grade'] =
    totalScore >= 90 ? 'A+' : totalScore >= 80 ? 'A' : totalScore >= 68 ? 'B' : 'C';

  const zaloSummaryVi = [
    `✅ PHIẾU KIỂM ĐỊNH CHẤT LƯỢNG BẢN DEMO (PRE-FLIGHT QA)`,
    `• Đường dẫn kiểm định: ${targetUrl}`,
    `• Điểm sức khỏe tổng thể: ${totalScore}/100 (Hạng ${grade})`,
    `• Tốc độ phản hồi Edge: ${ttfbMs} ms${isCloudflareEdge ? ' (Cloudflare Edge Global)' : ''}`,
    `• Tiêu đề SEO: ${pageTitle || '(Chưa cập nhật)'}`,
    `• Bảo mật HTTPS/Headers: ${hasHsts ? 'HSTS Đạt' : 'HTTPS Đạt'} · Mobile Viewport: ${hasViewport ? 'Chuẩn đa thiết bị' : 'Cần bổ sung'}`,
    `Mời anh/chị trải nghiệm trực tiếp bản Demo và chấm ghim góp ý ngay trên màn hình nếu muốn tinh chỉnh thêm!`,
  ].join('\n');

  return {
    url: targetUrl,
    checkedAt: new Date().toISOString(),
    httpStatus: response.status,
    ttfbMs,
    isCloudflareEdge,
    pageTitle,
    totalScore,
    grade,
    checks,
    zaloSummaryVi,
  };
}
