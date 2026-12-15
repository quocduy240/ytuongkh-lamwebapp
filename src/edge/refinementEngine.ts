/**
 * Server-Side AI & Embeddable Widget Engine for:
 *  1. Zero-Friction AI Intake Auto-Fill (Text + SSRF-safe URL + Multimodal Image -> Structured JSON)
 *  2. AI Studio Master Refinement Prompt Compiler (Client Pins + GitHub + Cloudflare Worker -> Master Prompt)
 *  3. Outbound Webhook Notifier for Matured Refinement Batches
 *  4. Shadow-DOM Isolated Embeddable Feedback Script for External Cloudflare Worker Demos
 */

import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { DemoStyleId, Language } from '../types/ideaForm.ts';
import type {
  AiIntakeAutofillFields,
  AiIntakeAutofillRequest,
  AiIntakeAutofillResponse,
  AiIntakePreviewBlueprint,
  RefinementBatch,
  RefinementProject,
} from '../types/refinement.ts';
import { validateSafeWebhookUrl } from './security.ts';

const VALID_WEBSITE_TYPES = new Set([
  'landing',
  'corporate',
  'ecommerce',
  'booking',
  'portfolio',
  'webapp',
  'unsure',
]);

const VALID_GOALS = new Set([
  'leads',
  'brand',
  'sales',
  'booking',
  'ops',
  'goal_other',
]);

const VALID_STYLES = new Set<DemoStyleId>([
  'minimal_modern',
  'luxury_premium',
  'nail_spa_beauty',
  'tech_dark',
  'friendly_creative',
  'corporate_pro',
]);

const VALID_FEATURES = new Set([
  'contact_form',
  'zalo_chat',
  'booking_calendar',
  'cart_checkout',
  'blog_seo',
  'multilingual',
  'member_login',
  'cms_admin',
  'analytics_dashboard',
  'ai_assistant',
]);

const VALID_PAGES = new Set([
  'home',
  'about',
  'products',
  'pricing',
  'portfolio',
  'blog',
  'contact',
  'faq',
]);

const PRIVATE_IP_OR_HOST_PATTERNS: RegExp[] = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /\.localhost$/i,
  /^127\./,
  /^10\./,
  /^0\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./,
  /^\[?::1\]?$/i,
  /^\[?fe80:/i,
  /^\[?fc/i,
  /^\[?fd/i,
  /^metadata\.google\.internal$/i,
];

function isPublicSafeFetchUrl(raw: string): { ok: boolean; normalized?: string; reason?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, reason: 'Empty URL' };
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, reason: 'Only http and https URLs are allowed.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes('.') || PRIVATE_IP_OR_HOST_PATTERNS.some((re) => re.test(host))) {
      return { ok: false, reason: 'Private or internal network addresses are blocked.' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, reason: 'URLs with embedded credentials are not allowed.' };
    }
    return { ok: true, normalized: parsed.toString() };
  } catch {
    return { ok: false, reason: 'Invalid URL syntax.' };
  }
}

function stripHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function fetchSafePublicUrlMetadata(rawUrl: string): Promise<{
  ok: boolean;
  url?: string;
  title?: string;
  description?: string;
  themeColor?: string;
  headings?: string[];
  excerpt?: string;
}> {
  const check = isPublicSafeFetchUrl(rawUrl);
  if (!check.ok || !check.normalized) {
    return { ok: false };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    let currentUrl = check.normalized;
    let resp: Response | null = null;
    for (let hop = 0; hop <= 3; hop += 1) {
      const res = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; DuyVoStudioBriefAnalyzer/1.0)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location || hop === 3) {
          resp = res;
          break;
        }
        let nextResolved: string;
        try {
          nextResolved = new URL(location, currentUrl).toString();
        } catch {
          return { ok: false };
        }
        const hopCheck = isPublicSafeFetchUrl(nextResolved);
        if (!hopCheck.ok || !hopCheck.normalized) return { ok: false };
        currentUrl = hopCheck.normalized;
        continue;
      }
      resp = res;
      break;
    }

    if (!resp || !resp.ok) return { ok: false, url: currentUrl };

    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
      return { ok: true, url: currentUrl };
    }

    const rawHtml = (await resp.text()).slice(0, 120_000);
    const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const metaDescMatch =
      rawHtml.match(
        /<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i
      ) ||
      rawHtml.match(
        /<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i
      ) ||
      rawHtml.match(
        /<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i
      );
    const themeColorMatch = rawHtml.match(
      /<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)["'][^>]*>/i
    );

    const headings: string[] = [];
    const headingRegex = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
    let hMatch: RegExpExecArray | null;
    while ((hMatch = headingRegex.exec(rawHtml)) !== null && headings.length < 10) {
      const cleanH = stripHtmlEntities(hMatch[1].replace(/<[^>]+>/g, ' '));
      if (cleanH.length >= 3 && cleanH.length <= 140) {
        headings.push(cleanH);
      }
    }

    const strippedBody = stripHtmlEntities(
      rawHtml
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
    ).slice(0, 2200);

    return {
      ok: true,
      url: check.normalized,
      title: titleMatch ? stripHtmlEntities(titleMatch[1]).slice(0, 160) : undefined,
      description: metaDescMatch ? stripHtmlEntities(metaDescMatch[1]).slice(0, 320) : undefined,
      themeColor: themeColorMatch ? themeColorMatch[1].trim().slice(0, 20) : undefined,
      headings,
      excerpt: strippedBody,
    };
  } catch {
    return { ok: false, url: check.normalized };
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// 1. AI ZERO-FRICTION INTAKE AUTO-FILL (GEMINI 4 HYDROGEN)
// ============================================================================

export async function runAiIntakeAutofillWithGemini(
  input: AiIntakeAutofillRequest,
  geminiApiKey?: string
): Promise<AiIntakeAutofillResponse> {
  const apiKey = (geminiApiKey || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY chưa được cấu hình trên máy chủ (Settings > Secrets).');
  }

  const lang: Language = input.lang === 'en' ? 'en' : 'vi';
  const description = (input.description || '').trim().slice(0, 2500);
  const referenceUrl = (input.referenceUrl || '').trim().slice(0, 400);

  let urlMeta: Awaited<ReturnType<typeof fetchSafePublicUrlMetadata>> | null = null;
  if (referenceUrl) {
    urlMeta = await fetchSafePublicUrlMetadata(referenceUrl);
  }

  const hasImage =
    typeof input.sampleImageBase64 === 'string' &&
    input.sampleImageBase64.trim().length > 100 &&
    input.sampleImageBase64.length <= 5_500_000 &&
    typeof input.sampleImageMimeType === 'string' &&
    /^image\/(png|jpeg|jpg|webp)$/.test(input.sampleImageMimeType);

  if (!description && !referenceUrl && !hasImage) {
    throw new Error(
      lang === 'en'
        ? 'Provide a short description, reference URL, or sample design image.'
        : 'Vui lòng nhập mô tả ngắn, dán URL tham khảo hoặc tải lên ảnh mẫu.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const promptLines: string[] = [
    `Output language for prose fields: ${lang === 'en' ? 'English' : 'Vietnamese'}.`,
    'Extract structured website project brief fields from the user signals below.',
  ];
  if (description) {
    promptLines.push(`\n[USER QUICK DESCRIPTION]\n${description}`);
  }
  if (referenceUrl) {
    promptLines.push(`\n[USER PROVIDED URL]\n${referenceUrl}`);
    if (urlMeta?.ok) {
      promptLines.push(
        `[EXTRACTED PUBLIC SITE METADATA]\nTitle: ${urlMeta.title || 'N/A'}\nDescription: ${urlMeta.description || 'N/A'}\nTheme color: ${urlMeta.themeColor || 'N/A'}\nHeadings: ${(urlMeta.headings || []).join(' | ')}\nExcerpt: ${urlMeta.excerpt || ''}`
      );
    }
  }
  if (hasImage) {
    promptLines.push(
      '\n[SAMPLE DESIGN IMAGE ATTACHED]\nAnalyze its visual aesthetic, dominant 2 HEX brand colors, layout structure, industry vibe, and recommended visualStyle.'
    );
  }

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (hasImage && input.sampleImageBase64 && input.sampleImageMimeType) {
    const cleanBase64 = input.sampleImageBase64.replace(/^data:image\/[a-z+]+;base64,/i, '').trim();
    parts.push({
      inlineData: {
        mimeType: input.sampleImageMimeType === 'image/jpg' ? 'image/jpeg' : input.sampleImageMimeType,
        data: cleanBase64,
      },
    });
  }
  parts.push({ text: promptLines.join('\n') });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      systemInstruction:
        'You are a senior web design strategist auto-filling a client project brief form accurately and concisely. ' +
        'Strictly use only the allowed enum IDs when provided: ' +
        'websiteType in [landing, corporate, ecommerce, booking, portfolio, webapp, unsure]; ' +
        'primaryGoal in [leads, brand, sales, booking, ops, goal_other]; ' +
        'visualStyle in [minimal_modern, luxury_premium, nail_spa_beauty, tech_dark, friendly_creative, corporate_pro]; ' +
        'desiredFeatures items in [contact_form, zalo_chat, booking_calendar, cart_checkout, blog_seo, multilingual, member_login, cms_admin, analytics_dashboard, ai_assistant]; ' +
        'requiredPages items in [home, about, products, pricing, portfolio, blog, contact, faq]; ' +
        'brandColors must be 1 to 2 valid #RRGGBB hex codes.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          brandName: { type: Type.STRING, description: 'Brand or business name inferred.' },
          websiteType: { type: Type.STRING, description: 'Allowed websiteType ID.' },
          industry: { type: Type.STRING, description: 'Concise industry name.' },
          primaryGoal: { type: Type.STRING, description: 'Allowed primaryGoal ID.' },
          businessSummary: {
            type: Type.STRING,
            description: '2-3 crisp sentences describing the business and website vision.',
          },
          targetAudience: {
            type: Type.STRING,
            description: 'Target customers in 1 concise sentence.',
          },
          visualStyle: { type: Type.STRING, description: 'Allowed DemoStyleId.' },
          brandColors: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '1-2 hex color codes like #0B192C.',
          },
          desiredFeatures: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3-6 allowed feature IDs.',
          },
          requiredPages: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3-6 allowed page IDs.',
          },
          freeformNotes: {
            type: Type.STRING,
            description: 'Key visual or functional notes extracted from image/URL/text.',
          },
          confidenceSummary: {
            type: Type.STRING,
            description: '1 short natural sentence explaining what details were detected and filled (never mention AI or models).',
          },
          previewHeroHeadline: {
            type: Type.STRING,
            description: 'Sharp 6-12 word homepage hero headline tailored to the client business.',
          },
          previewHeroSubheadline: {
            type: Type.STRING,
            description: '1 concise sentence explaining value proposition for the homepage hero.',
          },
          previewPrimaryCta: {
            type: Type.STRING,
            description: 'Short 2-5 word primary CTA button label.',
          },
          previewSections: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '4-5 short homepage section titles in logical conversion order.',
          },
        },
      },
    },
  });

  const rawText = (response.text || '{}').trim();
  const parsed = JSON.parse(rawText) as Record<string, unknown>;

  const fields: AiIntakeAutofillFields = {};
  if (typeof parsed.brandName === 'string' && parsed.brandName.trim()) {
    fields.brandName = parsed.brandName.trim().slice(0, 120);
  }
  if (typeof parsed.websiteType === 'string' && VALID_WEBSITE_TYPES.has(parsed.websiteType)) {
    fields.websiteType = parsed.websiteType;
  }
  if (typeof parsed.industry === 'string' && parsed.industry.trim()) {
    fields.industry = parsed.industry.trim().slice(0, 100);
  }
  if (typeof parsed.primaryGoal === 'string' && VALID_GOALS.has(parsed.primaryGoal)) {
    fields.primaryGoal = parsed.primaryGoal;
  }
  if (typeof parsed.businessSummary === 'string' && parsed.businessSummary.trim()) {
    fields.businessSummary = parsed.businessSummary.trim().slice(0, 800);
  }
  if (typeof parsed.targetAudience === 'string' && parsed.targetAudience.trim()) {
    fields.targetAudience = parsed.targetAudience.trim().slice(0, 300);
  }
  if (
    typeof parsed.visualStyle === 'string' &&
    VALID_STYLES.has(parsed.visualStyle as DemoStyleId)
  ) {
    fields.visualStyle = parsed.visualStyle as DemoStyleId;
  }
  if (Array.isArray(parsed.brandColors)) {
    const cleanColors = parsed.brandColors
      .filter((c): c is string => typeof c === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c.trim()))
      .map((c) => c.trim().toUpperCase())
      .slice(0, 2);
    if (cleanColors.length > 0) fields.brandColors = cleanColors;
  }
  if (Array.isArray(parsed.desiredFeatures)) {
    const cleanFeatures = Array.from(
      new Set(
        parsed.desiredFeatures.filter(
          (f): f is string => typeof f === 'string' && VALID_FEATURES.has(f)
        )
      )
    ).slice(0, 7);
    if (cleanFeatures.length > 0) fields.desiredFeatures = cleanFeatures;
  }
  if (Array.isArray(parsed.requiredPages)) {
    const cleanPages = Array.from(
      new Set(
        parsed.requiredPages.filter((p): p is string => typeof p === 'string' && VALID_PAGES.has(p))
      )
    ).slice(0, 7);
    if (cleanPages.length > 0) fields.requiredPages = cleanPages;
  }
  if (referenceUrl) {
    const normalizedUrl = urlMeta?.url || referenceUrl;
    fields.templateReferenceUrl = normalizedUrl;
    if (
      description.toLowerCase().includes('web cũ') ||
      description.toLowerCase().includes('hiện tại') ||
      description.toLowerCase().includes('nâng cấp') ||
      description.toLowerCase().includes('redesign')
    ) {
      fields.existingDomain = normalizedUrl;
    }
  }
  if (typeof parsed.freeformNotes === 'string' && parsed.freeformNotes.trim()) {
    fields.freeformNotes = parsed.freeformNotes.trim().slice(0, 700);
  }

  const extractedCount = Object.keys(fields).length;
  const rawConfidence =
    typeof parsed.confidenceSummary === 'string' && parsed.confidenceSummary.trim()
      ? parsed.confidenceSummary
          .trim()
          .replace(/\b(AI|Gemini)\b/gi, lang === 'en' ? 'System' : 'Hệ thống')
          .slice(0, 260)
      : '';
  const confidenceSummary =
    rawConfidence ||
    (lang === 'en'
      ? `Auto-filled ${extractedCount} brief fields from your notes.`
      : `Hệ thống đã phân tích và điền sẵn ${extractedCount} nhóm thông tin vào biểu mẫu.`);

  const fallbackBrand =
    fields.brandName ||
    urlMeta?.title?.split(/[|\-–]/)[0]?.trim().slice(0, 60) ||
    (lang === 'en' ? 'Your Brand Studio' : 'Thương Hiệu Của Bạn');

  const rawSections = Array.isArray(parsed.previewSections)
    ? parsed.previewSections
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 1)
        .map((s) => s.trim().slice(0, 48))
        .slice(0, 5)
    : [];

  const previewBlueprint: AiIntakePreviewBlueprint = {
    brandName: fallbackBrand,
    heroHeadline:
      typeof parsed.previewHeroHeadline === 'string' && parsed.previewHeroHeadline.trim()
        ? parsed.previewHeroHeadline.trim().slice(0, 120)
        : lang === 'en'
          ? `Modern digital experience built for ${fallbackBrand}`
          : `Giải pháp Website & Webapp chuyên nghiệp cho ${fallbackBrand}`,
    heroSubheadline:
      typeof parsed.previewHeroSubheadline === 'string' && parsed.previewHeroSubheadline.trim()
        ? parsed.previewHeroSubheadline.trim().slice(0, 200)
        : fields.businessSummary ||
          (lang === 'en'
            ? 'Fast mobile-first interface backed by clean operational workflows and automated customer intake.'
            : 'Giao diện tinh gọn chuẩn di động kết hợp quy trình vận hành tự động và bảo mật dữ liệu khách hàng.'),
    primaryCta:
      typeof parsed.previewPrimaryCta === 'string' && parsed.previewPrimaryCta.trim()
        ? parsed.previewPrimaryCta.trim().slice(0, 36)
        : fields.primaryGoal === 'booking'
          ? lang === 'en'
            ? 'Book Now'
            : 'Đặt lịch ngay'
          : fields.primaryGoal === 'sales'
            ? lang === 'en'
              ? 'Shop Collection'
              : 'Xem sản phẩm'
            : lang === 'en'
              ? 'Get Free Consultation'
              : 'Nhận tư vấn ngay',
    sections:
      rawSections.length >= 3
        ? rawSections
        : lang === 'en'
          ? ['Hero & Value Proposition', 'Core Services', 'Client Proof', 'Interactive Form & CTA']
          : ['Khối Mở đầu & Giá trị cốt lõi', 'Dịch vụ / Sản phẩm nổi bật', 'Dự án & Đánh giá thực tế', 'Đặt lịch / Liên hệ 1 chạm'],
    accentHex: fields.brandColors?.[0] || '#0B192C',
  };

  return {
    ok: true,
    modelUsed: 'gemini-4-hydrogen',
    fields,
    previewBlueprint,
    extractedCount,
    sourceSignals: {
      usedText: description.length > 0,
      usedUrl: Boolean(referenceUrl),
      urlTitle: urlMeta?.title,
      usedImage: hasImage,
    },
    confidenceSummary,
  };
}

// ============================================================================
// 2. AI STUDIO MASTER REFINEMENT PROMPT COMPILER (GEMINI 4 HYDROGEN)
// ============================================================================

export async function compileAiStudioRefinementPrompt(params: {
  project: RefinementProject;
  batch: RefinementBatch;
  extraAdminNote?: string;
  lang?: Language;
  geminiApiKey?: string;
}): Promise<{ prompt: string; modelUsed: string }> {
  const apiKey = (params.geminiApiKey || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY chưa được cấu hình trên máy chủ (Settings > Secrets).');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const isEn = params.lang === 'en';
  const contextBlock = [
    `PROJECT TITLE: ${params.project.title}`,
    `PROJECT KEY: ${params.project.projectKey}`,
    `REFINEMENT ROUND: #${params.batch.roundNumber}`,
    `GITHUB DEMO REPOSITORY: ${params.project.githubRepoUrl || '(Not linked yet — update in Admin Launchpad)'}`,
    `CLOUDFLARE WORKER LIVE URL: ${params.project.cloudflareWorkerUrl || params.project.demoUrl || '(Not linked yet)'}`,
    `AI STUDIO PROJECT URL: ${params.project.aistudioProjectUrl || '(Current AI Studio project)'}`,
    params.extraAdminNote?.trim()
      ? `ADDITIONAL ADMIN ARCHITECT DIRECTIVE:\n${params.extraAdminNote.trim().slice(0, 1200)}`
      : '',
    '',
    'CONSOLIDATED CLIENT VISUAL FEEDBACK PINS:',
    params.batch.consolidatedMarkdown,
  ]
    .filter(Boolean)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: contextBlock,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      systemInstruction: isEn
        ? 'You are a Principal Full-Stack Web Architect & UX Director writing a direct, copy-paste-ready upgrade prompt for Google AI Studio Build. ' +
          'Transform casual client feedback pins into an exact, structured engineering & web-design specification that AI Studio can execute immediately in one turn. ' +
          'MUST include: 1) Project & Deployment Context header (explicitly quoting GitHub Repo URL and Cloudflare Worker Live URL), ' +
          '2) Design Thinking & UX Interpretation (explaining the root design/conversion goal behind each client request), ' +
          '3) Pin-by-Pin Actionable Code & UI Specification (referencing Pin #, section, viewport, coordinates, exact spacing/typography/color/layout/state adjustments), ' +
          '4) Non-Destructive Guardrails (preserve existing working routes, responsive mobile/desktop layout, Cloudflare Worker compatibility, zero broken links), ' +
          '5) Quick Post-Build Verification Checklist. Write cleanly in Markdown, ready to paste directly into AI Studio without preamble.'
        : 'Bạn là Kiến trúc sư Web Full-stack & Giám đốc UX cao cấp, chuyên chuyển hóa góp ý đời thường của khách hàng thành bản Prompt Nâng Cấp chuẩn kỹ thuật để dán thẳng vào Google AI Studio Build và thực thi chính xác ngay trong 1 lượt. ' +
          'Bản Prompt đầu ra BẮT BUỘC viết bằng tiếng Việt sắc nét kèm thuật ngữ UI/UX/kỹ thuật chuẩn xác, định dạng Markdown sạch, KHÔNG có lời chào thừa, gồm đúng 5 phần: ' +
          '1) Bối cảnh Dự án & Hạ tầng Triển khai (ghi rõ Link GitHub bản demo, Link Cloudflare Worker đang chạy, Vòng tinh chỉnh), ' +
          '2) Giải mã Tư duy Thiết kế Web & UX (diễn giải mong muốn ẩn sau lời góp ý bình dân của khách thành mục tiêu thị giác/chuyển đổi cụ thể), ' +
          '3) Kế hoạch Tinh chỉnh Chi tiết Theo Từng Điểm Ghim (ánh xạ Ghim #01, #02... tới đúng section, màn hình desktop/mobile, tọa độ %, thay đổi bố cục/màu sắc/typography/dữ liệu/tương tác cụ thể), ' +
          '4) Quy tắc Bảo toàn Hệ thống (không làm hỏng tính năng cũ, giữ chuẩn responsive đa thiết bị, tương thích Cloudflare Worker), ' +
          '5) Checklist Nghiệm thu nhanh trước khi deploy lại Cloudflare Worker.',
    },
  });

  const compiled = (response.text || '').trim();
  if (!compiled) {
    throw new Error('AI không trả về nội dung Prompt. Vui lòng thử biên dịch lại.');
  }

  return {
    prompt: compiled,
    modelUsed: 'gemini-4-hydrogen',
  };
}

// ============================================================================
// 3. OUTBOUND WEBHOOK DISPATCHER FOR MATURED BATCHES
// ============================================================================

export async function dispatchRefinementWebhook(params: {
  webhookUrl: string;
  project: RefinementProject;
  batch: RefinementBatch;
  appBaseUrl: string;
  event: 'batch_ready' | 'deployed_verify' | 'test_ping';
}): Promise<{ ok: boolean; httpStatus?: number; error?: string }> {
  const url = params.webhookUrl.trim();
  if (!url) return { ok: false, error: 'Webhook URL is empty.' };

  const validation = validateSafeWebhookUrl(url);
  if (!validation.valid) {
    return { ok: false, error: validation.reason || 'Webhook URL blocked by safety policy.' };
  }

  const launchpadUrl = `${params.appBaseUrl.replace(/\/+$/, '')}/?admin=1`;
  const titleLine =
    params.event === 'test_ping'
      ? `[Test] Kết nối Webhook Quy trình Tinh chỉnh Demo thành công`
      : params.event === 'deployed_verify'
        ? `[Đã Deploy bản mới] ${params.project.title} — Vòng #${params.batch.roundNumber} sẵn sàng khách nghiệm thu`
        : `[Đợt góp ý sẵn sàng] ${params.project.title} · ${params.batch.itemCount} điểm ghim (Vòng #${params.batch.roundNumber})`;

  const summaryText = [
    titleLine,
    `• Dự án: ${params.project.title} (${params.project.projectKey})`,
    `• Khách hàng: ${params.project.clientName || 'Khách xem Demo'}`,
    `• GitHub: ${params.project.githubRepoUrl || '(Chưa gắn)'}`,
    `• Cloudflare Worker: ${params.project.cloudflareWorkerUrl || params.project.demoUrl || '(Chưa gắn)'}`,
    `• Mở Admin Launchpad 1-Click: ${launchpadUrl}`,
  ].join('\n');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const resp = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: params.event,
        text: summaryText,
        content: summaryText,
        refinement: {
          projectKey: params.project.projectKey,
          projectTitle: params.project.title,
          batchId: params.batch.id,
          roundNumber: params.batch.roundNumber,
          itemCount: params.batch.itemCount,
          status: params.batch.status,
          githubRepoUrl: params.project.githubRepoUrl,
          cloudflareWorkerUrl: params.project.cloudflareWorkerUrl,
          aistudioProjectUrl: params.project.aistudioProjectUrl,
          launchpadUrl,
          consolidatedMarkdown: params.batch.consolidatedMarkdown.slice(0, 6000),
        },
      }),
    });
    return { ok: resp.ok, httpStatus: resp.status };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Webhook request failed' };
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// 4. SHADOW-DOM ISOLATED EMBEDDABLE WORKER FEEDBACK WIDGET SCRIPT
// ============================================================================

export function generateEmbeddableFeedbackWidgetScript(params: {
  apiOrigin: string;
  projectKey: string;
  widgetToken: string;
  projectTitle: string;
}): string {
  const cfg = JSON.stringify({
    apiOrigin: params.apiOrigin.replace(/\/+$/, ''),
    projectKey: params.projectKey,
    widgetToken: params.widgetToken,
    projectTitle: params.projectTitle,
  });

  // Zero-dependency Shadow-DOM script using safe DOM creation (textContent only, zero innerHTML on user data)
  return `(function(){
  if (window.__DUYVO_REFINEMENT_WIDGET_LOADED__) return;
  window.__DUYVO_REFINEMENT_WIDGET_LOADED__ = true;
  var CFG = ${cfg};
  var state = { pinMode: false, drawerOpen: false, pins: [], pendingCoord: null, submitting: false };

  var host = document.createElement('div');
  host.id = 'duyvo-refinement-widget-host';
  host.style.position = 'fixed';
  host.style.inset = '0';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '2147483000';
  document.body.appendChild(host);

  var shadow = host.attachShadow({ mode: 'open' });
  var style = document.createElement('style');
  style.textContent = [
    '*,*::before,*::after{box-sizing:border-box;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;}',
    '.dock{position:fixed;right:18px;bottom:18px;display:flex;gap:8px;pointer-events:auto;z-index:20;}',
    '.btn{border:1px solid #0B192C;background:#0B192C;color:#fff;padding:10px 14px;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 8px 24px rgba(11,25,44,.22);white-space:nowrap;}',
    '.btn.accent{background:#C8102E;border-color:#C8102E;}',
    '.btn.ghost{background:#fff;color:#0B192C;border-color:#cbd5e1;}',
    '.banner{position:fixed;top:14px;left:50%;transform:translateX(-50%);background:#0B192C;color:#fff;padding:10px 16px;border-radius:10px;font-size:12px;font-weight:600;pointer-events:auto;box-shadow:0 8px 24px rgba(0,0,0,.22);display:none;align-items:center;gap:12px;}',
    '.banner.open{display:flex;}',
    '.capture{position:fixed;inset:0;cursor:crosshair;pointer-events:none;background:rgba(11,25,44,.04);display:none;}',
    '.capture.open{display:block;pointer-events:auto;}',
    '.composer{position:fixed;width:320px;max-width:calc(100vw - 24px);background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:14px;box-shadow:0 16px 40px rgba(11,25,44,.24);pointer-events:auto;display:none;z-index:30;}',
    '.composer.open{display:block;}',
    '.field{width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;font-size:12px;margin-top:8px;color:#0B192C;}',
    '.drawer{position:fixed;top:0;right:0;bottom:0;width:360px;max-width:92vw;background:#fff;border-left:1px solid #e2e8f0;box-shadow:-12px 0 36px rgba(11,25,44,.16);pointer-events:auto;display:none;flex-direction:column;z-index:25;}',
    '.drawer.open{display:flex;}',
    '.drawer-hd{padding:16px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;}',
    '.drawer-bd{padding:14px;overflow:auto;flex:1;display:flex;flex-direction:column;gap:10px;}',
    '.card{border:1px solid #e2e8f0;border-radius:10px;padding:10px;background:#f8fafc;}',
    '.meta{font-size:11px;color:#64748b;margin-bottom:4px;}',
    '.txt{font-size:12px;color:#0B192C;line-height:1.5;white-space:pre-wrap;}',
    '.drawer-ft{padding:12px 16px;border-top:1px solid #e2e8f0;display:flex;gap:8px;}'
  ].join('');
  shadow.appendChild(style);

  var capture = document.createElement('div');
  capture.className = 'capture';
  shadow.appendChild(capture);

  var banner = document.createElement('div');
  banner.className = 'banner';
  var bannerText = document.createElement('span');
  bannerText.textContent = 'Chế độ Ghim Góp Ý: Bấm trực tiếp vào vị trí cần chỉnh sửa trên trang';
  var bannerCancel = document.createElement('button');
  bannerCancel.className = 'btn ghost';
  bannerCancel.style.padding = '5px 10px';
  bannerCancel.textContent = 'Thoát ghim';
  banner.appendChild(bannerText);
  banner.appendChild(bannerCancel);
  shadow.appendChild(banner);

  var dock = document.createElement('div');
  dock.className = 'dock';
  var pinToggleBtn = document.createElement('button');
  pinToggleBtn.className = 'btn accent';
  pinToggleBtn.textContent = 'Ghim góp ý trực tiếp';
  var listToggleBtn = document.createElement('button');
  listToggleBtn.className = 'btn';
  listToggleBtn.textContent = 'Danh sách (0)';
  dock.appendChild(pinToggleBtn);
  dock.appendChild(listToggleBtn);
  shadow.appendChild(dock);

  var composer = document.createElement('div');
  composer.className = 'composer';
  var compTitle = document.createElement('div');
  compTitle.style.fontWeight = '700';
  compTitle.style.fontSize = '13px';
  compTitle.style.color = '#0B192C';
  compTitle.textContent = 'Góp ý tại vị trí đã chọn';
  var compMeta = document.createElement('div');
  compMeta.className = 'meta';
  var compName = document.createElement('input');
  compName.className = 'field';
  compName.placeholder = 'Tên của bạn (tùy chọn)';
  var compCat = document.createElement('select');
  compCat.className = 'field';
  [['layout_ui','Bố cục & Giao diện'],['content_media','Nội dung & Hình ảnh'],['color_type','Màu sắc & Kiểu chữ'],['feature_flow','Tính năng & Luồng'],['bug_responsive','Lỗi hiển thị / Mobile']].forEach(function(opt){
    var o = document.createElement('option'); o.value = opt[0]; o.textContent = opt[1]; compCat.appendChild(o);
  });
  var compText = document.createElement('textarea');
  compText.className = 'field';
  compText.rows = 3;
  compText.placeholder = 'Mô tả ngắn điều bạn muốn điều chỉnh ở vị trí này...';
  var compRow = document.createElement('div');
  compRow.style.display = 'flex';
  compRow.style.gap = '8px';
  compRow.style.marginTop = '10px';
  var compSend = document.createElement('button');
  compSend.className = 'btn accent';
  compSend.style.flex = '1';
  compSend.textContent = 'Lưu điểm góp ý';
  var compClose = document.createElement('button');
  compClose.className = 'btn ghost';
  compClose.textContent = 'Hủy';
  compRow.appendChild(compSend);
  compRow.appendChild(compClose);
  composer.appendChild(compTitle);
  composer.appendChild(compMeta);
  composer.appendChild(compName);
  composer.appendChild(compCat);
  composer.appendChild(compText);
  composer.appendChild(compRow);
  shadow.appendChild(composer);

  var drawer = document.createElement('div');
  drawer.className = 'drawer';
  var dHead = document.createElement('div');
  dHead.className = 'drawer-hd';
  var dTitle = document.createElement('div');
  dTitle.style.fontWeight = '800';
  dTitle.style.fontSize = '14px';
  dTitle.style.color = '#0B192C';
  dTitle.textContent = 'Góp ý: ' + CFG.projectTitle;
  var dClose = document.createElement('button');
  dClose.className = 'btn ghost';
  dClose.style.padding = '5px 10px';
  dClose.textContent = 'Đóng';
  dHead.appendChild(dTitle);
  dHead.appendChild(dClose);
  var dBody = document.createElement('div');
  dBody.className = 'drawer-bd';
  var dFoot = document.createElement('div');
  dFoot.className = 'drawer-ft';
  var flushBtn = document.createElement('button');
  flushBtn.className = 'btn accent';
  flushBtn.style.width = '100%';
  flushBtn.textContent = 'Gửi chốt đợt cho Studio ngay';
  dFoot.appendChild(flushBtn);
  drawer.appendChild(dHead);
  drawer.appendChild(dBody);
  drawer.appendChild(dFoot);
  shadow.appendChild(drawer);

  function renderDrawer(){
    listToggleBtn.textContent = 'Danh sách (' + state.pins.length + ')';
    dBody.textContent = '';
    if (!state.pins.length){
      var empty = document.createElement('div');
      empty.className = 'meta';
      empty.textContent = 'Chưa có góp ý nào. Bấm "Ghim góp ý trực tiếp" rồi chấm lên bất kỳ khu vực nào bạn muốn sửa.';
      dBody.appendChild(empty);
      return;
    }
    state.pins.forEach(function(p){
      var card = document.createElement('div');
      card.className = 'card';
      var m = document.createElement('div');
      m.className = 'meta';
      m.textContent = '#' + String(p.pinNumber).padStart(2,'0') + ' · ' + (p.sectionLabel || 'Trang') + ' · X:' + Math.round(p.coordXPct) + '% Y:' + Math.round(p.coordYPct) + '%';
      var t = document.createElement('div');
      t.className = 'txt';
      t.textContent = p.comment;
      card.appendChild(m);
      card.appendChild(t);
      dBody.appendChild(card);
    });
  }

  function loadPins(){
    fetch(CFG.apiOrigin + '/api/refinement/public/project?projectKey=' + encodeURIComponent(CFG.projectKey) + '&token=' + encodeURIComponent(CFG.widgetToken))
      .then(function(r){ return r.json(); })
      .then(function(data){
        if (data && data.activeBatch && Array.isArray(data.activeBatch.items)) {
          state.pins = data.activeBatch.items;
          renderDrawer();
        }
      }).catch(function(){});
  }

  function setPinMode(on){
    state.pinMode = on;
    capture.classList.toggle('open', on);
    banner.classList.toggle('open', on);
    if (!on) composer.classList.remove('open');
  }

  pinToggleBtn.addEventListener('click', function(){ setPinMode(!state.pinMode); });
  bannerCancel.addEventListener('click', function(){ setPinMode(false); });
  listToggleBtn.addEventListener('click', function(){
    state.drawerOpen = !state.drawerOpen;
    drawer.classList.toggle('open', state.drawerOpen);
    if (state.drawerOpen) loadPins();
  });
  dClose.addEventListener('click', function(){ state.drawerOpen = false; drawer.classList.remove('open'); });
  compClose.addEventListener('click', function(){ composer.classList.remove('open'); });

  capture.addEventListener('click', function(ev){
    var x = ev.clientX;
    var y = ev.clientY;
    capture.style.pointerEvents = 'none';
    var under = document.elementFromPoint(x, y);
    capture.style.pointerEvents = 'auto';
    var docH = Math.max(document.documentElement.scrollHeight, window.innerHeight, 1);
    var docW = Math.max(document.documentElement.scrollWidth, window.innerWidth, 1);
    var xPct = Math.round(((x + window.scrollX) / docW) * 1000) / 10;
    var yPct = Math.round(((y + window.scrollY) / docH) * 1000) / 10;
    var sectionEl = under && under.closest ? under.closest('section,header,footer,main,article,form') : null;
    var headingEl = sectionEl ? sectionEl.querySelector('h1,h2,h3') : null;
    var secLabel = (headingEl && headingEl.textContent ? headingEl.textContent.trim().slice(0,80) : '') || (sectionEl && sectionEl.tagName ? sectionEl.tagName.toLowerCase() : 'Khu vực trang');
    var selector = under ? (under.tagName.toLowerCase() + (under.id ? '#' + under.id : '')) : '';
    state.pendingCoord = { xPct: xPct, yPct: yPct, secLabel: secLabel, selector: selector };
    compMeta.textContent = secLabel + ' · X:' + xPct + '% Y:' + yPct + '%';
    composer.style.left = Math.min(Math.max(12, x - 160), window.innerWidth - 332) + 'px';
    composer.style.top = Math.min(Math.max(60, y + 12), window.innerHeight - 280) + 'px';
    composer.classList.add('open');
    compText.focus();
  });

  compSend.addEventListener('click', function(){
    if (state.submitting || !state.pendingCoord) return;
    var comment = compText.value.trim();
    if (comment.length < 2) { compText.focus(); return; }
    state.submitting = true;
    compSend.textContent = 'Đang gửi...';
    var vp = window.innerWidth < 640 ? 'mobile' : (window.innerWidth < 1024 ? 'tablet' : 'desktop');
    fetch(CFG.apiOrigin + '/api/refinement/public/pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectKey: CFG.projectKey,
        widgetToken: CFG.widgetToken,
        demoUrl: window.location.href,
        authorName: compName.value.trim() || 'Khách xem Demo',
        category: compCat.value,
        priority: 'normal',
        comment: comment,
        pagePath: window.location.pathname,
        sectionLabel: state.pendingCoord.secLabel,
        cssSelector: state.pendingCoord.selector,
        coordXPct: state.pendingCoord.xPct,
        coordYPct: state.pendingCoord.yPct,
        viewportType: vp,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight
      })
    }).then(function(r){ return r.json(); }).then(function(data){
      if (data && data.batch && Array.isArray(data.batch.items)) {
        state.pins = data.batch.items;
        renderDrawer();
      }
      compText.value = '';
      composer.classList.remove('open');
      setPinMode(false);
      state.drawerOpen = true;
      drawer.classList.add('open');
    }).finally(function(){
      state.submitting = false;
      compSend.textContent = 'Lưu điểm góp ý';
    });
  });

  flushBtn.addEventListener('click', function(){
    flushBtn.textContent = 'Đang gửi chốt đợt...';
    fetch(CFG.apiOrigin + '/api/refinement/public/flush', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectKey: CFG.projectKey, widgetToken: CFG.widgetToken })
    }).then(function(){
      flushBtn.textContent = 'Đã gửi chốt đợt cho Studio!';
      setTimeout(function(){ flushBtn.textContent = 'Gửi chốt đợt cho Studio ngay'; }, 3000);
    }).catch(function(){
      flushBtn.textContent = 'Gửi chốt đợt cho Studio ngay';
    });
  });

  loadPins();
})();`;
}
