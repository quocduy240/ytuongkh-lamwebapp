/**
 * 100% PURE DETERMINISTIC ENGINE (ZERO-LLM / ZERO AI SDK / ZERO NODE BUILT-INS)
 *
 * Converts collected client intake briefs into:
 *  1) `demo-<project-slug>-aistudio-cloudflare.md` — Full-Stack Clean Architecture +
 *     Zero-LLM + 6-Pillar QA Audit specification ready for Google AI Studio.
 *  2) Parallel Cloudflare provisioning CLI (`init-cf-project.sh <slug>`) + Regex auto-parser
 *     for terminal / CLOUDFLARE_BLUEPRINT.md output (D1_ID, KV_ID, R2_BUCKET, ADMIN_TOKEN).
 *  3) Follow-up Prompt #2 to bind live D1 + KV + R2 infrastructure into the AI Studio build.
 *  4) 6-Pillar Pre-Release QA Audit prompts (Core Flows, Edge Cases, OWASP, Perf, UI/A11y, Code).
 *  5) Contextual Client Demo Credentials (Email or Phone/Zalo) & copy-paste Zalo handoff message.
 */

import {
  CatalogConfig,
  DomainAdvancedFeature,
  IdeaFormData,
  Language,
  ProjectIdentity,
  SubmittedRecord,
} from '../types/ideaForm';
import { computeInstantPackageEstimate } from './packageEstimator';
import {
  resolveAiAutomationTaskLabels,
  resolveColorDisplayName,
  resolveContactChannelLabel,
  resolveDesignBudgetLabel,
  resolveDomainSummary,
  resolveFeatureLabels,
  resolveMaintenanceBudgetLabel,
  resolvePrimaryGoalLabel,
  resolveTimelineLabel,
  resolveVisualStyleLabel,
  resolveWebsiteTypeLabel,
  slugifyVietnamese,
} from './promptGenerator';
import {
  compileSelectedFeaturesArchitecture,
  extractSqlTableNames,
  type CompiledFeatureArchitecture,
} from '../data/demoFeatureCatalog';

export type DemoLoginContextMode = 'auto' | 'email' | 'phone' | 'token_only';

export interface CloudflareInfraConfig {
  projectSlug: string;
  d1Name: string;
  d1Id: string;
  kvTitle: string;
  kvId: string;
  r2Bucket: string;
  adminToken: string;
  demoLiveUrl: string;
}

export interface ContextualDemoCredentials {
  modeUsed: 'email' | 'phone' | 'token_only';
  loginIdentifier: string;
  loginLabelVi: string;
  loginLabelEn: string;
  demoPassword: string;
  adminToken: string;
  adminPath: string;
}

export interface RefinementHubLinkConfig {
  projectKey: string;
  widgetToken?: string;
  hubOrigin?: string;
}

export interface DemoVsProductionUrlMap {
  baseSlug: string;
  demoSlug: string;
  demoUrl: string;
  productionUrl: string;
  customDomainDetected: string | null;
  differenceRuleVi: string;
  differenceRuleEn: string;
}

export type CloudflareAddonServiceId =
  | 'turnstile'
  | 'waf_rate_limit'
  | 'images_cdn'
  | 'cron_triggers'
  | 'queues'
  | 'email_routing'
  | 'durable_objects'
  | 'stream_video'
  | 'web_analytics';

export interface AdaptiveCloudflareServiceItem {
  id: CloudflareAddonServiceId;
  name: string;
  shortLabel: string;
  bindingKey: string;
  tierNote: 'free_ready' | 'optional_paid';
  recommended: boolean;
  enabled: boolean;
  reasonVi: string;
  workerEnvLine: string;
  adapterFile: string;
  implementationGuideVi: string;
}

export interface AdaptiveCloudflareStackPlan {
  coreServices: Array<{
    name: string;
    bindingKey: string;
    resourceName: string;
    roleVi: string;
  }>;
  addonServices: AdaptiveCloudflareServiceItem[];
  activeAddons: AdaptiveCloudflareServiceItem[];
  stackSummaryLine: string;
  wranglerJsonc: string;
  workerEnvLines: string[];
  needsR2: boolean;
  needsScheduledHandler: boolean;
  needsQueueHandler: boolean;
  needsDurableObjectExport: boolean;
  compiledFeatures: CompiledFeatureArchitecture;
}

export interface AdminVisualRationale {
  brandName: string;
  requestCode: string;
  websiteTypeLabel: string;
  industryLabel: string;
  goalLabel: string;
  visualStyleLabel: string;
  timelineLabel: string;
  budgetLabel: string;
  complexityTierVi: string;
  complexityTierEn: string;
  estimatedPriceRangeVi: string;
  leadScore: number | null;
  leadTier: string | null;
  frontendHighlightsVi: string[];
  backendHighlightsVi: string[];
  riskChecks: Array<{ level: 'ok' | 'warn'; textVi: string; textEn: string }>;
  urlMap: DemoVsProductionUrlMap;
  adaptiveStack: AdaptiveCloudflareStackPlan;
}

export interface UnifiedClientFeedbackItem {
  id: string;
  source: 'd1_pin' | 'firestore_demo' | 'admin_note';
  authorName: string;
  category: string;
  priority: 'high' | 'medium' | 'low';
  pagePath?: string;
  sectionLabel?: string;
  coordXPct?: number;
  coordYPct?: number;
  viewportType?: string;
  comment: string;
  createdAt?: string;
  roundNumber?: number;
}

export interface AiStudioDemoBlueprintParams {
  record: SubmittedRecord;
  formData: IdeaFormData;
  catalog: CatalogConfig;
  projectSlug: string;
  identity?: ProjectIdentity | null;
  domainFeatures?: DomainAdvancedFeature[];
  adminNotes?: string;
  adminReviewFeedback?: string;
  credentials: ContextualDemoCredentials;
  infra?: Partial<CloudflareInfraConfig>;
  refinementHub?: RefinementHubLinkConfig;
  selectedCloudflareAddons?: CloudflareAddonServiceId[];
  includeZeroLlmRule?: boolean;
  includeQaChecklist?: boolean;
  includeGithubActionsWorkflow?: boolean;
  baseDomain?: string;
}

export interface ParsedCfInitOutput {
  projectSlug?: string;
  d1Name?: string;
  d1Id?: string;
  kvId?: string;
  r2Bucket?: string;
  adminToken?: string;
  matchedFields: string[];
}

/**
 * Deterministic slug normalizer matching Cloudflare Workers & `init-cf-project.sh` rules:
 * lowercase, alphanumeric + hyphens only, no leading/trailing hyphens, max 32 chars.
 */
export function sanitizeCloudflareProjectSlug(raw: string): string {
  const slug = slugifyVietnamese(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '');
  return slug || 'demo-client-web';
}

/**
 * Auto-proposes a clean Cloudflare project slug from client intake brief data.
 */
export function suggestCloudflareProjectSlug(
  formData: IdeaFormData,
  requestCode: string
): string {
  const brand = (formData.brandName || '').trim();
  if (brand.length >= 2) {
    return sanitizeCloudflareProjectSlug(brand);
  }
  const industry = (formData.industry || '').trim();
  const fullName = (formData.fullName || '').trim();
  if (industry.length >= 2) {
    return sanitizeCloudflareProjectSlug(`${industry}-${fullName.split(/\s+/).slice(-1)[0] || ''}`);
  }
  if (fullName.length >= 2) {
    return sanitizeCloudflareProjectSlug(fullName);
  }
  return sanitizeCloudflareProjectSlug(requestCode || 'duyvo-demo');
}

/**
 * Builds exact output filename requested: `demo-<ten-du-an>-aistudio-cloudflare.md`
 */
export function buildDemoBlueprintFilename(projectSlug: string): string {
  const clean = sanitizeCloudflareProjectSlug(projectSlug).replace(/^demo-/, '');
  return `demo-${clean}-aistudio-cloudflare.md`;
}

export function buildRefinementBlueprintFilename(projectSlug: string, roundNumber: number): string {
  const clean = sanitizeCloudflareProjectSlug(projectSlug).replace(/^demo-/, '');
  const safeRound = Math.max(2, Math.floor(roundNumber || 2));
  return `refine-demo-${clean}-v${safeRound}-aistudio.md`;
}

/**
 * Extracts a clean hostname (e.g. "trungtamnhantri.com") if the client provided a real domain.
 */
function extractCleanCustomDomain(raw?: string): string | null {
  const value = (raw || '').trim().toLowerCase();
  if (!value) return null;
  const cleaned = value
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/^demo\./, '')
    .split('/')[0]
    .trim();
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(cleaned) && !cleaned.endsWith('.duyvo.win')) {
    return cleaned;
  }
  return null;
}

/**
 * Standardizes the Demo vs. Production URL convention:
 * - Link Demo and Link Trang Thật differ strictly by the leading "demo" prefix:
 *   • Custom domain: `https://demo.<domain>` vs `https://<domain>`
 *   • Platform subdomain: `https://demo-<slug>.<baseDomain>` vs `https://<slug>.<baseDomain>`
 */
export function resolveDemoVsProductionUrls(params: {
  formData: IdeaFormData;
  projectSlug: string;
  baseDomain?: string;
  explicitDemoUrl?: string;
}): DemoVsProductionUrlMap {
  const baseDomain = (params.baseDomain || 'duyvo.win').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const cleanSlug = sanitizeCloudflareProjectSlug(params.projectSlug);
  const baseSlug = cleanSlug.replace(/^demo-/, '') || 'client-web';
  const demoSlug = `demo-${baseSlug}`.slice(0, 32).replace(/-+$/, '');

  const customDomain = extractCleanCustomDomain(params.formData.existingDomain);

  const defaultDemoUrl = customDomain
    ? `https://demo.${customDomain}`
    : `https://${demoSlug}.${baseDomain}`;
  const productionUrl = customDomain
    ? `https://${customDomain}`
    : `https://${baseSlug}.${baseDomain}`;

  const explicitClean = (params.explicitDemoUrl || '').trim();
  const demoUrl = explicitClean.startsWith('https://') ? explicitClean : defaultDemoUrl;

  return {
    baseSlug,
    demoSlug,
    demoUrl,
    productionUrl,
    customDomainDetected: customDomain,
    differenceRuleVi: customDomain
      ? `Khác đúng tiền tố "demo." ở đầu: demo.${customDomain} (Demo) → ${customDomain} (Trang thật)`
      : `Khác đúng chữ "demo-" ở đầu: ${demoSlug}.${baseDomain} (Demo) → ${baseSlug}.${baseDomain} (Trang thật)`,
    differenceRuleEn: customDomain
      ? `Differs only by leading "demo.": demo.${customDomain} (Demo) → ${customDomain} (Production)`
      : `Differs only by leading "demo-": ${demoSlug}.${baseDomain} (Demo) → ${baseSlug}.${baseDomain} (Production)`,
  };
}

/**
 * 100% Pure Deterministic Cloudflare Architecture Selector.
 * Always provisions the Core 4 Stack (Workers + Assets, D1, KV, R2), then inspects the
 * client's profile (websiteType, industry, features, notes, domainFeatures) to auto-select
 * matching Cloudflare Edge services & emit a ready-to-deploy `wrangler.jsonc` for the
 * shortest 1-shot pipeline: Copy .md -> AI Studio -> GitHub -> Cloudflare -> Demo WebApp.
 */
export function resolveAdaptiveCloudflareStack(params: {
  formData: IdeaFormData;
  projectSlug: string;
  infra?: Partial<CloudflareInfraConfig>;
  domainFeatures?: DomainAdvancedFeature[];
  baseDomain?: string;
  refinementHub?: RefinementHubLinkConfig;
  overrideAddonIds?: CloudflareAddonServiceId[];
}): AdaptiveCloudflareStackPlan {
  const { formData, infra, domainFeatures = [], baseDomain = 'duyvo.win', refinementHub } = params;
  const slug = sanitizeCloudflareProjectSlug(params.projectSlug);
  const d1Name = infra?.d1Name?.trim() || `${slug}-db`;
  const d1Id = infra?.d1Id?.trim() || '<D1_DATABASE_ID>';
  const kvTitle = infra?.kvTitle?.trim() || `${slug}-kv`;
  const kvId = infra?.kvId?.trim() || '<KV_NAMESPACE_ID>';
  const r2Bucket = infra?.r2Bucket?.trim() || `${slug}-r2`;

  const urlMap = resolveDemoVsProductionUrls({
    formData,
    projectSlug: slug,
    baseDomain,
    explicitDemoUrl: infra?.demoLiveUrl,
  });

  const compiledFeatures = compileSelectedFeaturesArchitecture(
    domainFeatures,
    formData.selectedDemoFeatureIds
  );
  const hasExplicitFeatureSelections = compiledFeatures.selectedItems.length > 0;

  const featureSet = new Set((formData.features || []).map((f) => f.toLowerCase()));
  const websiteType = (formData.websiteType || '').toLowerCase();
  const searchableText = [
    websiteType,
    formData.industry || '',
    formData.primaryGoal || '',
    formData.primaryGoalDetail || '',
    formData.businessSummary || '',
    formData.otherFeature || '',
    formData.freeformNotes || '',
    ...(formData.aiAutomationTasks || []),
    ...domainFeatures.filter((d) => d.selected).map((d) => `${d.title} ${d.category} ${d.implementationHint}`),
  ]
    .join(' ')
    .toLowerCase();

  const hasKeyword = (re: RegExp) => re.test(searchableText);

  const isEcommerce =
    websiteType.includes('ecommerce') ||
    featureSet.has('ecommerce') ||
    featureSet.has('online_payment') ||
    hasKeyword(/bán hàng|giỏ hàng|đơn hàng|thanh toán|vietqr|momo|vnpay|shop|cửa hàng|sản phẩm|kho/);
  const isBooking =
    websiteType.includes('booking') ||
    websiteType.includes('nail') ||
    featureSet.has('booking_calendar') ||
    hasKeyword(/đặt lịch|lịch hẹn|booking|spa|nail|salon|nha khoa|phòng khám|tư vấn lịch|khung giờ/);
  const isVisualHeavy =
    isEcommerce ||
    isBooking ||
    websiteType.includes('portfolio') ||
    websiteType.includes('real_estate') ||
    hasKeyword(/bất động sản|nội thất|kiến trúc|nhà hàng|cafe|khách sạn|homestay|thời trang|ảnh|gallery|thư viện|menu|nhiếp ảnh/);
  const isRealtime =
    hasKeyword(/realtime|thời gian thực|chat trực tiếp|live chat|lớp học|phòng học|bảng trắng|multiplayer|đấu giá|websocket|đồng bộ trực tiếp|giữ chỗ tức thì/);
  const isVideoCourse =
    websiteType.includes('education') ||
    hasKeyword(/video|khóa học|bài giảng|học trực tuyến|lms|livestream|stream|khóa đào tạo|clip/);
  const hasAsyncWorkflows =
    isEcommerce ||
    isBooking ||
    featureSet.has('crm_integration') ||
    featureSet.has('ai_web_automation') ||
    hasKeyword(/webhook|zalo|crm|đồng bộ|tự động gửi|thông báo đơn|hàng đợi|queue|google sheet/);
  const hasScheduledJobs =
    isBooking ||
    isEcommerce ||
    isVideoCourse ||
    featureSet.has('ai_web_automation') ||
    hasKeyword(/nhắc lịch|định kỳ|báo cáo ngày|tổng hợp|cron|hết hạn|tự động làm mới/);
  const hasEmailNeed =
    isEcommerce ||
    isBooking ||
    featureSet.has('member_portal') ||
    featureSet.has('crm_integration') ||
    hasKeyword(/email|xác nhận đơn|hóa đơn|báo giá|đăng ký thành viên|liên hệ/);
  const hasAnalyticsSeo =
    featureSet.has('seo_analytics') ||
    featureSet.has('blog_cms') ||
    websiteType.includes('landing') ||
    websiteType.includes('corporate') ||
    websiteType.includes('company') ||
    hasKeyword(/seo|google|quảng cáo|landing|thương hiệu|chuyển đổi|analytics|thống kê/);

  const rawAddons: Omit<AdaptiveCloudflareServiceItem, 'enabled'>[] = [
    {
      id: 'turnstile',
      name: 'Cloudflare Turnstile (Chống Bot Form)',
      shortLabel: 'Turnstile',
      bindingKey: 'TURNSTILE_SECRET_KEY',
      tierNote: 'free_ready',
      recommended: true,
      reasonVi: 'Bảo vệ form liên hệ/đặt lịch/đặt hàng và trang /gop-y khỏi spam bot mà không gây khó chịu cho khách.',
      workerEnvLine: '  TURNSTILE_SITE_KEY?: string;\n  TURNSTILE_SECRET_KEY?: string;',
      adapterFile: 'src/worker/adapters/turnstileAdapter.ts',
      implementationGuideVi:
        'Xác thực token Turnstile ở POST công khai nếu có `env.TURNSTILE_SECRET_KEY`; tự động bỏ qua mượt mà (fail-open có log) ở chế độ Demo chưa gắn secret.',
    },
    {
      id: 'waf_rate_limit',
      name: 'Cloudflare Edge Rate Limit & Anti-Scraper',
      shortLabel: 'Edge Rate Limit',
      bindingKey: 'KV Sliding Window + Security Headers',
      tierNote: 'free_ready',
      recommended: true,
      reasonVi: 'Chặn brute-force đăng nhập /admin, chống cào dữ liệu AI (GPTBot/CCBot) và giới hạn tần suất ghi API.',
      workerEnvLine: '  RATE_LIMIT_MAX_PER_MIN?: string;',
      adapterFile: 'src/worker/middleware/securityEdge.ts',
      implementationGuideVi:
        'Gắn middleware giới hạn theo IP qua `env.KV` (mặc định 60 req/phút, riêng `/api/auth/verify` tối đa 10 lần/phút) + Security Headers (CSP, X-Frame-Options, Referrer-Policy) + `robots.txt` chặn AI scraper.',
    },
    {
      id: 'images_cdn',
      name: 'Cloudflare Images / R2 CDN Optimization',
      shortLabel: 'Images CDN',
      bindingKey: '/api/files/* + WebP/Cache',
      tierNote: 'free_ready',
      recommended: hasExplicitFeatureSelections ? compiledFeatures.needsR2 : isVisualHeavy,
      reasonVi:
        compiledFeatures.needsR2 || isVisualHeavy
          ? 'Ngành giàu hình ảnh / có tính năng R2 Media — tự động nén ảnh client (<= 1600px, WebP/JPEG), phục vụ từ R2 kèm Cache-Control immutable + lazy loading.'
          : 'Tối ưu băng thông ảnh R2 và tốc độ tải LCP trên 4G điện thoại.',
      workerEnvLine: '  R2_PUBLIC_BASE_URL?: string;',
      adapterFile: 'src/worker/adapters/mediaAdapter.ts',
      implementationGuideVi:
        'Nén ảnh ngay phía trình duyệt trước khi upload lên R2 (`<= 2MB`), phục vụ qua `/api/files/:key` kèm `ETag`, `Cache-Control: public, max-age=31536000, immutable` và hỗ trợ `cdn-cgi/image` khi bật trên domain thật.',
    },
    {
      id: 'cron_triggers',
      name: 'Cloudflare Cron Triggers (Tác vụ Định kỳ)',
      shortLabel: 'Cron Triggers',
      bindingKey: 'triggers.crons',
      tierNote: 'free_ready',
      recommended: hasExplicitFeatureSelections ? compiledFeatures.needsCron : hasScheduledJobs,
      reasonVi:
        compiledFeatures.needsCron || hasScheduledJobs
          ? 'Tự động chạy nhắc lịch hẹn/chăm sóc định kỳ, dọn phiên cũ và tổng hợp báo cáo ngày mà không cần server ngoài.'
          : 'Chạy lịch tự động định kỳ (dọn dữ liệu tạm, báo cáo tổng hợp).',
      workerEnvLine: '  CRON_WEBHOOK_URL?: string;',
      adapterFile: 'src/worker/jobs/scheduledJobs.ts',
      implementationGuideVi:
        'Export handler `scheduled(controller, env, ctx)` trong `src/worker/index.ts` để chạy nhắc lịch/chăm sóc khách hàng, dọn session hết hạn và ghi trạng thái vào D1 `job_logs`.',
    },
    {
      id: 'web_analytics',
      name: 'Cloudflare Web Analytics & SEO Edge',
      shortLabel: 'SEO & Analytics',
      bindingKey: 'CF_WEB_ANALYTICS_TOKEN',
      tierNote: 'free_ready',
      recommended: hasAnalyticsSeo,
      reasonVi: hasAnalyticsSeo
        ? 'Chuẩn hóa SEO (sitemap.xml, robots.txt, JSON-LD động từ D1) và đo lường chuyển đổi nhẹ không xâm phạm quyền riêng tư.'
        : 'Đo lượt truy cập chuẩn Privacy-First + sitemap động trên Edge.',
      workerEnvLine: '  CF_WEB_ANALYTICS_TOKEN?: string;',
      adapterFile: 'src/worker/routes/seoRoutes.ts',
      implementationGuideVi:
        'Phục vụ động `/sitemap.xml`, `/robots.txt` và thẻ OpenGraph/JSON-LD chuẩn ngành; chèn script Cloudflare Web Analytics chỉ khi có `CF_WEB_ANALYTICS_TOKEN`.',
    },
    {
      id: 'email_routing',
      name: 'Cloudflare Email Workers / Webhook Alert',
      shortLabel: 'Email / Alert',
      bindingKey: 'SEND_EMAIL (hoặc Webhook)',
      tierNote: 'optional_paid',
      recommended: hasEmailNeed,
      reasonVi: hasEmailNeed
        ? 'Gửi xác nhận tự động khi khách đặt lịch/đặt hàng/gửi liên hệ mà không làm chậm phản hồi UI.'
        : 'Gửi email thông báo tự động khi có khách hàng mới.',
      workerEnvLine: '  NOTIFY_WEBHOOK_URL?: string;\n  ADMIN_NOTIFY_EMAIL?: string;',
      adapterFile: 'src/worker/adapters/notifyAdapter.ts',
      implementationGuideVi:
        'Đóng gói qua `notifyAdapter.ts` chạy nền bằng `ctx.waitUntil(...)`: ưu tiên bắn Webhook/Email Workers nếu đã cấu hình, tự động ghi log vào bảng D1 `job_logs` nếu chưa gắn biến môi trường (0 lỗi 500).',
    },
    {
      id: 'queues',
      name: 'Cloudflare Queues (Hàng đợi Xử lý Nền)',
      shortLabel: 'Queues',
      bindingKey: 'JOBS_QUEUE (Adapter dự phòng)',
      tierNote: 'optional_paid',
      recommended: hasAsyncWorkflows,
      reasonVi: hasAsyncWorkflows
        ? 'Tách tác vụ nặng (đồng bộ đơn/CRM/Zalo webhook, xuất dữ liệu) ra xử lý bất đồng bộ, giữ API phản hồi < 30ms.'
        : 'Xử lý tác vụ nền có retry khi tải cao.',
      workerEnvLine: '  JOBS_QUEUE?: Queue<unknown>;',
      adapterFile: 'src/worker/adapters/queueAdapter.ts',
      implementationGuideVi:
        'Tạo `enqueueJob(env, ctx, payload)`: nếu `env.JOBS_QUEUE` đã gắn thì đẩy vào Cloudflare Queue, ngược lại chạy trực tiếp qua `ctx.waitUntil(...)` + ghi trạng thái vào D1 `job_logs` (tương thích hoàn hảo cả gói Free lẫn Paid).',
    },
    {
      id: 'durable_objects',
      name: 'Cloudflare Durable Objects (Realtime State)',
      shortLabel: 'Durable Objects',
      bindingKey: 'ROOM_DO (SQLite-backed)',
      tierNote: 'free_ready',
      recommended: isRealtime,
      reasonVi: isRealtime
        ? 'Hồ sơ có yếu tố tương tác thời gian thực / giữ chỗ đồng thời — dùng Durable Objects SQLite WebSocket giữ trạng thái tức thì.'
        : 'Dùng cho phòng chat/lớp học trực tuyến hoặc khóa suất giữ chỗ đồng thời.',
      workerEnvLine: '  ROOM_DO?: DurableObjectNamespace;',
      adapterFile: 'src/worker/durable/RoomStateDO.ts',
      implementationGuideVi:
        'Triển khai `RoomStateDO` dùng WebSocket Hibernation API trong `src/worker/durable/RoomStateDO.ts`, có fallback REST polling qua D1 nếu chưa bật DO binding.',
    },
    {
      id: 'stream_video',
      name: 'Cloudflare Stream (Video / Khóa học HLS)',
      shortLabel: 'Stream Video',
      bindingKey: 'CF_STREAM_ACCOUNT_ID',
      tierNote: 'optional_paid',
      recommended: isVideoCourse,
      reasonVi: isVideoCourse
        ? 'Phát video bài giảng/giới thiệu mượt mà bằng HLS chống tải lậu (Signed URL), dự phòng R2/iframe cho bản Demo.'
        : 'Hạ tầng video HLS tối ưu băng thông cho khóa học hoặc video thương hiệu.',
      workerEnvLine: '  CF_STREAM_ACCOUNT_ID?: string;\n  CF_STREAM_TOKEN?: string;',
      adapterFile: 'src/worker/adapters/streamAdapter.ts',
      implementationGuideVi:
        'Bọc trình phát video trong `streamAdapter.ts`: dùng Cloudflare Stream HLS khi có `CF_STREAM_ACCOUNT_ID`, tự fallback về MP4 trên R2 hoặc YouTube privacy-enhanced embed ở bản Demo.',
    },
  ];

  const overrideSet = params.overrideAddonIds ? new Set(params.overrideAddonIds) : null;
  const addonServices: AdaptiveCloudflareServiceItem[] = rawAddons.map((item) => ({
    ...item,
    enabled: overrideSet ? overrideSet.has(item.id) : item.recommended,
  }));
  const activeAddons = addonServices.filter((s) => s.enabled);

  const enabledIds = new Set(activeAddons.map((a) => a.id));
  const needsR2 = hasExplicitFeatureSelections
    ? compiledFeatures.needsR2 || enabledIds.has('images_cdn')
    : true;
  const needsScheduledHandler = enabledIds.has('cron_triggers') || compiledFeatures.needsCron;
  const needsQueueHandler = enabledIds.has('queues');
  const needsDurableObjectExport = enabledIds.has('durable_objects');

  const coreServices = [
    {
      name: 'Cloudflare Workers + Static Assets',
      bindingKey: 'ASSETS',
      resourceName: slug,
      roleVi: 'Chạy toàn bộ SPA React (`./dist`) + REST API `/api/*` trên cùng 1 Edge Worker (< 30ms, 0 CORS).',
    },
    {
      name: 'Cloudflare D1 (SQLite Edge DB)',
      bindingKey: 'DB',
      resourceName: d1Name,
      roleVi: 'Lưu trữ dữ liệu nghiệp vụ, các bảng chuyên biệt của tính năng đã chọn & bảng góp ý `demo_feedbacks`.',
    },
    {
      name: 'Cloudflare KV (Edge Cache)',
      bindingKey: 'KV',
      resourceName: kvTitle,
      roleVi: 'Cache đọc công khai (< 20ms), cấu hình thương hiệu và bộ đếm chống spam Rate Limit.',
    },
    ...(needsR2
      ? [
          {
            name: 'Cloudflare R2 (Object Storage)',
            bindingKey: 'R2',
            resourceName: r2Bucket,
            roleVi: 'Lưu ảnh/media upload trực tiếp từ điện thoại kèm watermark & Cache-Control immutable (0đ phí băng thông egress).',
          },
        ]
      : []),
  ];

  const enabledCoreIds = ['workers', 'd1', 'kv', ...(needsR2 ? ['r2'] : [])];

  const wranglerLines: string[] = [
    '{',
    '  "$schema": "node_modules/wrangler/config-schema.json",',
    `  "name": "${slug}",`,
    '  "main": "src/worker/index.ts",',
    '  "compatibility_date": "2026-12-01",',
    '  "compatibility_flags": ["nodejs_compat"],',
    '  "observability": {',
    '    "enabled": true',
    '  },',
    '  "assets": {',
    '    "directory": "./dist",',
    '    "binding": "ASSETS",',
    '    "not_found_handling": "single-page-application",',
    '    "run_worker_first": ["/api/*", "/sitemap.xml", "/robots.txt"]',
    '  },',
    '  "vars": {',
    '    "APP_ENV": "demo",',
    `    "DEMO_BASE_URL": "${urlMap.demoUrl}",`,
    `    "PRODUCTION_URL": "${urlMap.productionUrl}",`,
    `    "REFINEMENT_HUB_URL": "${(refinementHub?.hubOrigin || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '')}",`,
    `    "REFINEMENT_PROJECT_KEY": "${refinementHub?.projectKey || urlMap.demoSlug}",`,
    `    "ENABLED_CF_SERVICES": "${[...enabledCoreIds, ...activeAddons.map((a) => a.id)].join(',')}"`,
    '  },',
    '  "d1_databases": [',
    '    {',
    '      "binding": "DB",',
    `      "database_name": "${d1Name}",`,
    `      "database_id": "${d1Id}",`,
    '      "migrations_dir": "migrations"',
    '    }',
    '  ],',
    '  "kv_namespaces": [',
    '    {',
    '      "binding": "KV",',
    `      "id": "${kvId}"`,
    '    }',
    '  ]',
  ];

  if (needsR2) {
    wranglerLines[wranglerLines.length - 1] += ',';
    wranglerLines.push(
      '  "r2_buckets": [',
      '    {',
      '      "binding": "R2",',
      `      "bucket_name": "${r2Bucket}"`,
      '    }',
      '  ]'
    );
  }

  if (needsScheduledHandler) {
    wranglerLines[wranglerLines.length - 1] += ',';
    wranglerLines.push(
      '  "triggers": {',
      '    "crons": ["0 1 * * *"]',
      '  }'
    );
  }

  if (needsDurableObjectExport) {
    wranglerLines[wranglerLines.length - 1] += ',';
    wranglerLines.push(
      '  "durable_objects": {',
      '    "bindings": [',
      '      {',
      '        "name": "ROOM_DO",',
      '        "class_name": "RoomStateDO"',
      '      }',
      '    ]',
      '  },',
      '  "migrations": [',
      '    {',
      '      "tag": "v1",',
      '      "new_sqlite_classes": ["RoomStateDO"]',
      '    }',
      '  ]'
    );
  }

  if (needsQueueHandler) {
    wranglerLines.push(
      '  // Mở khóa khối "queues" bên dưới khi bật Workers Paid trên Cloudflare Dashboard (gói Free tự fallback ctx.waitUntil + D1 job_logs):',
      '  // "queues": {',
      `  //   "producers": [{ "binding": "JOBS_QUEUE", "queue": "${slug}-jobs" }],`,
      `  //   "consumers": [{ "queue": "${slug}-jobs", "max_batch_size": 10 }]`,
      '  // }'
    );
  }

  if (enabledIds.has('email_routing')) {
    wranglerLines.push(
      '  // Tùy chọn gửi Email trực tiếp qua Cloudflare Email Routing (hoặc dùng NOTIFY_WEBHOOK_URL):',
      '  // "send_email": [{ "name": "SEND_EMAIL" }]'
    );
  }

  wranglerLines.push('}');

  const rawEnvLines = [
    '  ASSETS: Fetcher;',
    '  DB?: D1Database;',
    '  KV?: KVNamespace;',
    ...(needsR2 ? ['  R2?: R2Bucket;'] : []),
    '  ADMIN_TOKEN?: string;',
    '  DEMO_LOGIN_ID?: string;',
    '  DEMO_LOGIN_PASS?: string;',
    '  APP_ENV?: string;',
    '  DEMO_BASE_URL?: string;',
    '  PRODUCTION_URL?: string;',
    '  REFINEMENT_HUB_URL?: string;',
    '  REFINEMENT_PROJECT_KEY?: string;',
    ...activeAddons.map((a) => a.workerEnvLine),
    ...(compiledFeatures.needsTurnstile && !enabledIds.has('turnstile')
      ? ['  TURNSTILE_SITE_KEY?: string;\n  TURNSTILE_SECRET_KEY?: string;']
      : []),
    ...(compiledFeatures.needsCron && !enabledIds.has('cron_triggers')
      ? ['  CRON_WEBHOOK_URL?: string;']
      : []),
  ];
  const workerEnvLines = Array.from(new Set(rawEnvLines));

  const stackSummaryParts = [
    'Workers + Assets',
    'D1',
    'KV',
    ...(needsR2 ? ['R2'] : []),
    ...activeAddons.map((a) => a.shortLabel),
    ...(needsScheduledHandler && !enabledIds.has('cron_triggers') ? ['Cron Triggers'] : []),
  ];
  const stackSummaryLine = Array.from(new Set(stackSummaryParts)).join(' + ');

  return {
    coreServices,
    addonServices,
    activeAddons,
    stackSummaryLine,
    wranglerJsonc: wranglerLines.join('\n'),
    workerEnvLines,
    needsR2,
    needsScheduledHandler,
    needsQueueHandler,
    needsDurableObjectExport,
    compiledFeatures,
  };
}

/**
 * 100% Pure Deterministic Admin Executive Rationale ("Giải trình trực quan cho Admin").
 * Summarizes the client brief, 3/10 Frontend + 7/10 Backend Cloudflare plan,
 * Demo-vs-Production domain map, and missing-data risk checks in < 2ms.
 */
export function buildAdminVisualBriefRationale(params: {
  record: SubmittedRecord;
  formData: IdeaFormData;
  catalog: CatalogConfig;
  projectSlug: string;
  baseDomain?: string;
  explicitDemoUrl?: string;
  isPiiLocked?: boolean;
}): AdminVisualRationale {
  const { record, formData, catalog, projectSlug, baseDomain = 'duyvo.win', explicitDemoUrl, isPiiLocked } = params;
  const brandName = (formData.brandName || formData.fullName || record.requestCode).trim();
  const websiteTypeLabel = resolveWebsiteTypeLabel(catalog, formData.websiteType, 'vi');
  const industryLabel = (formData.industry || 'Đa ngành / Chưa ghi rõ').trim();
  const goalLabel = resolvePrimaryGoalLabel(catalog, formData.primaryGoal, 'vi');
  const visualStyleLabel = resolveVisualStyleLabel(catalog, formData.visualStyle, 'vi');
  const timelineLabel = resolveTimelineLabel(catalog, formData.timeline, 'vi');
  const budgetLabel = resolveDesignBudgetLabel(catalog, formData.designBudget, 'vi');
  const featureLabels = resolveFeatureLabels(catalog, formData.features, 'vi');
  const estimate = computeInstantPackageEstimate(formData, 'vi');
  const urlMap = resolveDemoVsProductionUrls({
    formData,
    projectSlug,
    baseDomain,
    explicitDemoUrl,
  });

  const featureCount = featureLabels.length;
  const isWebApp = formData.websiteType === 'custom_webapp' || formData.websiteType === 'ecommerce_store';
  const complexityTierVi =
    isWebApp || featureCount >= 7
      ? 'Chuyên sâu (Demo lõi 24–48h · Full 7–10 ngày)'
      : featureCount >= 4
        ? 'Tiêu chuẩn (Demo 12–24h · Full 3–5 ngày)'
        : 'Tinh gọn (Demo 2–4h · Full 1–3 ngày)';
  const complexityTierEn =
    isWebApp || featureCount >= 7
      ? 'Advanced (Core Demo 24–48h · Full 7–10d)'
      : featureCount >= 4
        ? 'Standard (Demo 12–24h · Full 3–5d)'
        : 'Rapid (Demo 2–4h · Full 1–3d)';

  const frontendHighlightsVi = [
    `Loại hình: ${websiteTypeLabel} · Phong cách: ${visualStyleLabel}`,
    `Mục tiêu chuyển đổi chính: ${goalLabel}`,
    featureCount > 0
      ? `Tính năng ưu tiên (${featureCount}): ${featureLabels.slice(0, 4).join(', ')}${featureCount > 4 ? ` (+${featureCount - 4})` : ''}`
      : 'Trọng tâm giới thiệu dịch vụ rõ ràng, nút gọi/Zalo tức thì, chuẩn 375px Mobile-First',
    'Nhúng sẵn Nút Góp ý ghim điểm + Trang /gop-y để khách comment tinh chỉnh ngay trên bản Demo',
  ];

  const adaptiveStack = resolveAdaptiveCloudflareStack({
    formData,
    projectSlug: urlMap.demoSlug,
    baseDomain,
    infra: explicitDemoUrl ? { demoLiveUrl: explicitDemoUrl } : undefined,
  });

  const backendHighlightsVi = [
    `Hạ tầng tự cấu hình: ${adaptiveStack.stackSummaryLine}`,
    'Lõi 100% Code Thuần trên Cloudflare Workers (0 gọi LLM, 0 chi phí token duy trì)',
    'Clean Architecture 3 lớp (src/core · src/worker · src/client) + tự khởi tạo bảng D1 ngay lần chạy đầu',
    'Luồng tốc hành 4 chạm: Copy .md → AI Studio → Push GitHub → Cloudflare Git Deploy → Demo Live',
    'Đồng bộ comment khách về Backend ytuongkh.duyvo.win để xuất .md tinh chỉnh tức thì',
  ];

  const riskChecks: Array<{ level: 'ok' | 'warn'; textVi: string; textEn: string }> = [];
  if (isPiiLocked) {
    riskChecks.push({
      level: 'warn',
      textVi: 'Hồ sơ đang mã hóa PII — cần giải mã trước để lấy đúng SĐT/Email tạo tài khoản Backend Demo & gửi Zalo.',
      textEn: 'PII is encrypted — decrypt first to populate real Email/Phone for Demo Backend Login & Zalo.',
    });
  } else {
    riskChecks.push({
      level: 'ok',
      textVi: 'Thông tin liên hệ đã sẵn sàng để tạo tài khoản Demo Backend & gửi tin nhắn Zalo.',
      textEn: 'Client contact details are unlocked for Demo Login & Zalo handoff.',
    });
  }

  if (!formData.phoneZalo?.trim() && !formData.email?.trim()) {
    riskChecks.push({
      level: 'warn',
      textVi: 'Thiếu cả SĐT/Zalo và Email — tài khoản Backend Demo sẽ dùng chế độ ADMIN_TOKEN.',
      textEn: 'Missing both Phone/Zalo and Email — Demo Backend will fall back to ADMIN_TOKEN mode.',
    });
  }

  if (!formData.industry?.trim() && !formData.otherFeature?.trim() && !formData.businessSummary?.trim()) {
    riskChecks.push({
      level: 'warn',
      textVi: 'Khách chưa mô tả sâu ngành nghề/yêu cầu riêng — nên bổ sung vài dòng ghi chú Admin trước khi tải .md.',
      textEn: 'Industry/custom notes are sparse — add a quick Admin note before generating the .md blueprint.',
    });
  } else {
    riskChecks.push({
      level: 'ok',
      textVi: 'Đủ ngữ cảnh ngành nghề để AI Studio đổ dữ liệu mẫu tiếng Việt chân thực (không Lorem Ipsum).',
      textEn: 'Enough domain context for AI Studio to generate realistic Vietnamese seed data.',
    });
  }

  if (urlMap.customDomainDetected) {
    riskChecks.push({
      level: 'ok',
      textVi: `Phát hiện tên miền riêng (${urlMap.customDomainDetected}) — quy hoạch Demo: demo.${urlMap.customDomainDetected} → Thật: ${urlMap.customDomainDetected}.`,
      textEn: `Custom domain detected (${urlMap.customDomainDetected}) — Demo: demo.${urlMap.customDomainDetected} → Prod: ${urlMap.customDomainDetected}.`,
    });
  }

  return {
    brandName,
    requestCode: record.requestCode,
    websiteTypeLabel,
    industryLabel,
    goalLabel,
    visualStyleLabel,
    timelineLabel,
    budgetLabel,
    complexityTierVi,
    complexityTierEn,
    estimatedPriceRangeVi: `${estimate.tierName} (${estimate.priceRangeLabel})`,
    leadScore:
      typeof record.workflowMeta?.leadQualification?.score === 'number'
        ? record.workflowMeta.leadQualification.score
        : null,
    leadTier: record.workflowMeta?.leadQualification?.tier || null,
    frontendHighlightsVi,
    backendHighlightsVi,
    riskChecks,
    urlMap,
    adaptiveStack,
  };
}

/**
 * Deterministically derives a clean 100% pure-code Demo Backend login credential set
 * adapted to client context (Email or Phone/Zalo) so clients can immediately test Admin UX.
 */
export function buildContextualDemoCredentials(params: {
  formData: IdeaFormData;
  projectSlug: string;
  requestCode: string;
  mode: DemoLoginContextMode;
  customPassword?: string;
  adminToken?: string;
}): ContextualDemoCredentials {
  const cleanEmail = (params.formData.email || '').trim().toLowerCase();
  const cleanPhone = (params.formData.phoneZalo || '').replace(/\s+/g, '').trim();
  const digitsOnly = cleanPhone.replace(/\D/g, '');
  const slugPrefix = sanitizeCloudflareProjectSlug(params.projectSlug)
    .replace(/-/g, '')
    .slice(0, 6);
  const codeTail = (params.requestCode || '2026').replace(/[^a-zA-Z0-9]/g, '').slice(-4) || '2026';

  const defaultDemoPass =
    params.customPassword?.trim() ||
    (digitsOnly.length >= 4
      ? `Demo@${digitsOnly.slice(-4)}`
      : `Demo@${slugPrefix || 'web'}${codeTail}`);

  const resolvedToken = (params.adminToken || '').trim() || `demo_${slugPrefix}_${codeTail}_cf`;

  let modeUsed: 'email' | 'phone' | 'token_only' = 'token_only';
  let loginIdentifier = resolvedToken;

  if (params.mode === 'email' || (params.mode === 'auto' && cleanEmail.includes('@'))) {
    if (cleanEmail.includes('@')) {
      modeUsed = 'email';
      loginIdentifier = cleanEmail;
    } else if (cleanPhone.length >= 6) {
      modeUsed = 'phone';
      loginIdentifier = cleanPhone;
    }
  } else if (params.mode === 'phone' || (params.mode === 'auto' && cleanPhone.length >= 6)) {
    if (cleanPhone.length >= 6) {
      modeUsed = 'phone';
      loginIdentifier = cleanPhone;
    } else if (cleanEmail.includes('@')) {
      modeUsed = 'email';
      loginIdentifier = cleanEmail;
    }
  }

  return {
    modeUsed,
    loginIdentifier,
    loginLabelVi:
      modeUsed === 'email'
        ? 'Email quản trị Demo'
        : modeUsed === 'phone'
          ? 'SĐT / Zalo quản trị Demo'
          : 'Mã Admin Token',
    loginLabelEn:
      modeUsed === 'email'
        ? 'Demo Admin Email'
        : modeUsed === 'phone'
          ? 'Demo Admin Phone/Zalo'
          : 'Admin Token',
    demoPassword: defaultDemoPass,
    adminToken: resolvedToken,
    adminPath: '/admin',
  };
}

/**
 * Pure-Regex parser that extracts Cloudflare resource IDs & ADMIN_TOKEN
 * from pasted `init-cf-project.sh` terminal logs OR `CLOUDFLARE_BLUEPRINT.md`.
 */
export function parseInitCfProjectOutput(rawText: string): ParsedCfInitOutput {
  const text = rawText || '';
  const result: ParsedCfInitOutput = { matchedFields: [] };

  const projectMatch =
    text.match(/PROJECT_NAME:\s*"?([a-z0-9-]+)"?/i) ||
    text.match(/khởi tạo hạ tầng Cloudflare cho dự án:\s*([a-z0-9-]+)/i) ||
    text.match(/"name":\s*"([a-z0-9-]+)"/i);
  if (projectMatch?.[1]) {
    result.projectSlug = sanitizeCloudflareProjectSlug(projectMatch[1]);
    result.matchedFields.push('PROJECT_NAME');
  }

  const d1NameMatch =
    text.match(/D1_NAME:\s*"?([a-z0-9-]+)"?/i) ||
    text.match(/"database_name":\s*"([a-z0-9-]+)"/i);
  if (d1NameMatch?.[1]) {
    result.d1Name = d1NameMatch[1].trim();
    result.matchedFields.push('D1_NAME');
  }

  const d1IdMatch =
    text.match(/D1_ID:\s*"?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"?/i) ||
    text.match(/D1 ID:\s*([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i) ||
    text.match(/"database_id":\s*"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/i) ||
    text.match(/\b([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/i);
  if (d1IdMatch?.[1]) {
    result.d1Id = d1IdMatch[1].toLowerCase();
    result.matchedFields.push('D1_ID');
  }

  const kvIdMatch =
    text.match(/KV_ID:\s*"?([0-9a-f]{32})"?/i) ||
    text.match(/KV ID:\s*([0-9a-f]{32})/i) ||
    text.match(/"binding":\s*"KV"[\s\S]{0,120}?"id":\s*"([0-9a-f]{32})"/i) ||
    text.match(/"id":\s*"([0-9a-f]{32})"/i);
  if (kvIdMatch?.[1]) {
    result.kvId = kvIdMatch[1].toLowerCase();
    result.matchedFields.push('KV_ID');
  }

  const r2Match =
    text.match(/R2_BUCKET:\s*"?([a-z0-9-]+)"?/i) ||
    text.match(/R2 Bucket:\s*([a-z0-9-]+)/i) ||
    text.match(/"bucket_name":\s*"([a-z0-9-]+)"/i);
  if (r2Match?.[1]) {
    result.r2Bucket = r2Match[1].trim();
    result.matchedFields.push('R2_BUCKET');
  }

  // Match ADMIN_TOKEN carefully (avoid colliding with KV_ID)
  const tokenExplicitMatch =
    text.match(/ADMIN_TOKEN\s*=\s*"?([a-zA-Z0-9_-]{16,128})"?/) ||
    text.match(/echo\s+"([a-zA-Z0-9_-]{16,128})"\s*\|\s*npx\s+wrangler\s+secret\s+put\s+ADMIN_TOKEN/) ||
    text.match(/MÃ ADMIN_TOKEN CỦA BẠN[^\n]*\n\s*([0-9a-f]{32})/i) ||
    text.match(/Value:\s*([0-9a-f]{32})/i);
  if (tokenExplicitMatch?.[1] && tokenExplicitMatch[1] !== result.kvId) {
    result.adminToken = tokenExplicitMatch[1].trim();
    result.matchedFields.push('ADMIN_TOKEN');
  }

  return result;
}

/**
 * Deterministically maps client's websiteType to recommended D1 domain tables & Backend modules.
 */
function buildDomainDataSchemaSql(websiteType: string, industry: string): {
  domainSummaryVi: string;
  extraTablesSql: string;
  adminModulesVi: string[];
} {
  switch (websiteType) {
    case 'ecommerce':
      return {
        domainSummaryVi: 'Cửa hàng bán hàng trực tuyến (Sản phẩm, Danh mục, Giỏ hàng, Đơn hàng, Mã giảm giá)',
        adminModulesVi: [
          'Quản lý Danh mục & Sản phẩm (CRUD D1 + Upload ảnh R2 + Tồn kho)',
          'Quản lý Đơn hàng & Trạng thái giao nhận (D1 + lọc nhanh)',
          'Cấu hình Banner khuyến mãi & Thông tin thương hiệu (KV Cache)',
        ],
        extraTablesSql: `CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  price_vnd INTEGER NOT NULL DEFAULT 0,
  compare_price_vnd INTEGER DEFAULT 0,
  stock_qty INTEGER DEFAULT 10,
  image_url TEXT,
  summary TEXT,
  status TEXT DEFAULT 'active',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT UNIQUE NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_address TEXT,
  items_json TEXT NOT NULL,
  total_vnd INTEGER NOT NULL DEFAULT 0,
  status TEXT DEFAULT 'new',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);`,
      };
    case 'booking_service':
    case 'nail_spa':
      return {
        domainSummaryVi: 'Website dịch vụ & đặt lịch hẹn trực tuyến (Bảng giá dịch vụ, Khung giờ, Quản lý lịch hẹn)',
        adminModulesVi: [
          'Quản lý Bảng giá Dịch vụ & Thời lượng thực hiện (CRUD D1 + Ảnh R2)',
          'Quản lý Lịch hẹn khách đặt online (Xác nhận / Đổi lịch / Hoàn tất)',
          'Quản lý Thư viện hình ảnh thực tế & Đánh giá khách hàng',
        ],
        extraTablesSql: `CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'signature',
  duration_min INTEGER DEFAULT 45,
  price_vnd INTEGER NOT NULL DEFAULT 0,
  image_url TEXT,
  description TEXT,
  status TEXT DEFAULT 'active',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_code TEXT UNIQUE NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  service_name TEXT NOT NULL,
  booking_date TEXT NOT NULL,
  booking_time TEXT NOT NULL,
  notes TEXT,
  status TEXT DEFAULT 'pending',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);`,
      };
    case 'company_profile':
      return {
        domainSummaryVi: 'Website giới thiệu doanh nghiệp & hồ sơ năng lực (Dịch vụ, Dự án tiêu biểu, Tin tức, Liên hệ)',
        adminModulesVi: [
          'Quản lý Dự án / Công trình tiêu biểu (CRUD D1 + Ảnh R2)',
          'Quản lý Bài viết / Tin tức chuyên ngành (Chuẩn SEO)',
          'Hộp thư Khách hàng liên hệ & Yêu cầu báo giá',
        ],
        extraTablesSql: `CREATE TABLE IF NOT EXISTS portfolio_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  sector TEXT DEFAULT '${(industry || 'Doanh nghiệp').replace(/'/g, "''")}',
  summary TEXT,
  image_url TEXT,
  featured INTEGER DEFAULT 0,
  status TEXT DEFAULT 'active',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone_or_email TEXT NOT NULL,
  subject TEXT,
  message TEXT,
  status TEXT DEFAULT 'new',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);`,
      };
    default:
      return {
        domainSummaryVi: `WebApp / Landing Page chuyên biệt cho lĩnh vực ${industry || 'khách hàng'} (Nội dung chính, Lead Form, Quản trị CRUD)`,
        adminModulesVi: [
          'Quản lý Danh mục Nội dung / Sản phẩm / Dịch vụ (CRUD D1 + Upload ảnh R2)',
          'Quản lý Danh sách Khách đăng ký tư vấn / Lead (D1 + đổi trạng thái)',
          'Cấu hình Hero Banner, Hotline/Zalo & Bảng màu hiển thị (KV Cache)',
        ],
        extraTablesSql: `CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  contact_info TEXT NOT NULL,
  interest_topic TEXT,
  note TEXT,
  status TEXT DEFAULT 'new',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);`,
      };
  }
}

/**
 * STAGE 1: Generates the complete, self-contained `demo-<slug>-aistudio-cloudflare.md`
 * combining Client Brief + 100% Pure-Code No-AI Rules + Clean Architecture Cloudflare Template
 * + Client Contextual Backend Login + 6-Pillar QA Audit Guardrails.
 */
export function generateAiStudioCloudflareDemoMd(params: AiStudioDemoBlueprintParams): string {
  const {
    record,
    formData,
    catalog,
    credentials,
    infra,
    includeZeroLlmRule = true,
    includeQaChecklist = true,
    includeGithubActionsWorkflow = true,
    baseDomain = 'duyvo.win',
  } = params;

  const slug = sanitizeCloudflareProjectSlug(params.projectSlug);
  const d1Name = infra?.d1Name?.trim() || `${slug}-db`;
  const d1Id = infra?.d1Id?.trim() || '<D1_DATABASE_ID>';
  const kvId = infra?.kvId?.trim() || '<KV_NAMESPACE_ID>';
  const r2Bucket = infra?.r2Bucket?.trim() || `${slug}-r2`;
  const hasRealCfIds = Boolean(infra?.d1Id?.trim() && infra?.kvId?.trim());
  const urlMap = resolveDemoVsProductionUrls({
    formData,
    projectSlug: slug,
    baseDomain,
    explicitDemoUrl: infra?.demoLiveUrl,
  });
  const adaptiveStack = resolveAdaptiveCloudflareStack({
    formData,
    projectSlug: slug,
    infra,
    domainFeatures: params.domainFeatures,
    baseDomain,
    refinementHub: params.refinementHub,
    overrideAddonIds: params.selectedCloudflareAddons,
  });

  const brandName = (formData.brandName || formData.fullName || slug).trim();
  const websiteTypeLabel = resolveWebsiteTypeLabel(catalog, formData.websiteType, 'vi');
  const primaryGoalLabel = resolvePrimaryGoalLabel(catalog, formData.primaryGoal, 'vi');
  const timelineLabel = resolveTimelineLabel(catalog, formData.timeline, 'vi');
  const visualStyleLabel = resolveVisualStyleLabel(catalog, formData.visualStyle, 'vi');
  const designBudgetLabel = resolveDesignBudgetLabel(catalog, formData.designBudget, 'vi');
  const maintBudgetLabel = resolveMaintenanceBudgetLabel(catalog, formData.maintenanceBudget, 'vi');
  const domainSummary = resolveDomainSummary(catalog, formData, 'vi');
  const featureLabels = resolveFeatureLabels(catalog, formData.features, 'vi');
  const aiSubtasks = resolveAiAutomationTaskLabels(formData.aiAutomationTasks || [], 'vi');
  const estimate = computeInstantPackageEstimate(formData, 'vi');
  const domainSchema = buildDomainDataSchemaSql(formData.websiteType, formData.industry);

  const colorList =
    formData.brandColors.length > 0
      ? formData.brandColors.map((hex) => resolveColorDisplayName(catalog, hex, 'vi')).join(' · ')
      : 'Đề xuất bảng màu hài hòa theo ngành nghề (Độ tương phản chuẩn WCAG AA)';

  const primaryHex = formData.brandColors[0] || '#0B192C';
  const accentHex = formData.brandColors[1] || '#C8102E';

  const validRefLinks = formData.referenceLinks
    .filter((l) => l.url.trim().length > 0)
    .map((l) => `- ${l.url.trim()}${l.note?.trim() ? ` — ${l.note.trim()}` : ''}`);

  const assetLines = (record.uploadedAssetsMeta || []).map(
    (a, idx) =>
      `- Ảnh ${idx + 1}: \`${a.name}\` (${a.sizeKB || Math.round(a.size / 1024)} KB${
        a.fileUrl ? ` · URL: ${a.fileUrl}` : ''
      }${a.extractedColors?.length ? ` · Màu nhận diện: ${a.extractedColors.join(', ')}` : ''})`
  );

  const compiledFeatures = adaptiveStack.compiledFeatures;
  const selectedDomainFeatures = compiledFeatures.selectedItems;

  // Deduplicate domainSchema.extraTablesSql if a compiled feature already provides the same table name
  const compiledTableSet = new Set(compiledFeatures.d1TableNames);
  const filteredDomainExtraSql = domainSchema.extraTablesSql
    .split(/\n\s*\n/)
    .filter((block) => {
      const tablesInBlock = extractSqlTableNames(block);
      if (tablesInBlock.length === 0) return true;
      return !tablesInBlock.some((t) => compiledTableSet.has(t));
    })
    .join('\n\n')
    .trim();

  const moduleTreeLines: string[] =
    compiledFeatures.modules.length > 0
      ? [
          '│   ├── modules/                     # MODULAR MONOLITH — MỖI TÍNH NĂNG ĐÃ CHỌN LÀ 1 MODULE ĐỘC LẬP',
          ...compiledFeatures.modules.flatMap((mod, idx) => {
            const isLast = idx === compiledFeatures.modules.length - 1;
            const branch = isLast ? '└──' : '├──';
            const pad = isLast ? '    ' : '│   ';
            return [
              `│   │   ${branch} ${mod.folderName}/           # ${mod.featureTitle} [${mod.cfBindings.join(', ')}]`,
              `│   │   ${pad}├── domain/          # Entity, Value Object & Domain Rules 100% thuần`,
              `│   │   ${pad}├── application/     # Use Cases & Repository Ports (Interface)`,
              `│   │   ${pad}├── infrastructure/  # Cloudflare D1/KV${mod.cfBindings.includes('R2') ? '/R2' : ''} Adapter implements Port`,
              `│   │   ${pad}└── presentation/    # React UI Components + Worker Route Handlers`,
            ];
          }),
        ]
      : [
          '│   ├── modules/                     # MODULAR MONOLITH (Chuẩn bị sẵn cấu trúc mở rộng tính năng)',
          '│   │   └── catalog/                 # Module Danh mục & Liên hệ lõi',
          '│   │       ├── domain/              # Entity & Validation thuần',
          '│   │       ├── application/         # Use Cases & Repository Port',
          '│   │       ├── infrastructure/      # D1/KV Repository Adapter',
          '│   │       └── presentation/        # React UI + Worker Routes',
        ];

  const lines: string[] = [
    `# BẢN THIẾT KẾ 1-SHOT DỰNG DEMO FULL-STACK CLOUDFLARE — ${brandName.toUpperCase()}`,
    `> **File:** \`${buildDemoBlueprintFilename(slug)}\` | **Mã hồ sơ:** \`${record.requestCode}\` | **Slug Cloudflare:** \`${slug}\``,
    `> **Luồng Tốc Hành 4 Chạm:** \`Copy file .md → AI Studio → Push GitHub → Cloudflare Workers Builds → Demo WebApp Live\``,
    `> **Hạ tầng Cloudflare Tự động Cấu hình theo Dự án:** \`${adaptiveStack.stackSummaryLine}\``,
    `> **Chế độ:** 100% Code Thuần (Deterministic — 0 AI Token) · Modular Monolith + Clean Architecture`,
    '',
    '---',
    '',
    '## 0. MỤC TIÊU TỐC HÀNH 1 LƯỢT (ZERO BACK-AND-FORTH: AI STUDIO → GITHUB → CLOUDFLARE → LIVE)',
    '',
    'Hãy xuất ra **một repository hoàn chỉnh, sạch sẽ, đẩy thẳng từ AI Studio lên GitHub và kết nối Cloudflare Workers Builds là chạy LIVE ngay ở lần deploy đầu tiên**:',
    '1. **Chạy mượt ở 2 chế độ mà không cần sửa lại mã nguồn:**',
    `   - *Chế độ Preview trong AI Studio / Local:* Nếu chưa có binding \`env.DB\` / \`env.KV\`${adaptiveStack.needsR2 ? ' / `env.R2`' : ''}, tự động kích hoạt In-Memory / Local fallback sạch sẽ để xem trước giao diện và test UX tức thì.`,
    `   - *Chế độ Cloudflare Production (\`GitHub → Cloudflare Workers Builds\`):* Tự động dùng thật \`env.DB\` (D1), \`env.KV\` (KV)${adaptiveStack.needsR2 ? ', `env.R2` (R2)' : ''} và các dịch vụ Cloudflare bổ sung bên dưới; **bắt buộc viết hàm \`ensureD1Schema(env.DB)\` chạy idempotent (\`CREATE TABLE IF NOT EXISTS\` + seed mẫu 1 lần) ngay ở request đầu tiên** để đẩy GitHub lên Cloudflare là chạy thật ngay không bị lỗi thiếu bảng!`,
    '2. **Bảo vệ chống lỗi Deploy (Zero-Crash Binding Guard):** Mọi dịch vụ bổ sung (Turnstile, Queue, Email, Stream, DO) đều đi qua lớp Adapter riêng trong `src/worker/adapters/` — nếu Admin chưa gắn secret/binding ở lần deploy đầu thì hệ thống tự lùi về phương án dự phòng an toàn (không bao giờ trả lỗi 500).',
    '3. **Sinh kèm file `CLOUDFLARE_DEPLOY.md` trong thư mục gốc repo:** Tóm tắt đúng 4 bước ngắn gọn để Admin kết nối GitHub repo vào Cloudflare Dashboard → gắn bindings cần thiết → nạp `ADMIN_TOKEN` → mở link Demo.',
    '',
    '---',
    '',
  ];

  if (includeZeroLlmRule) {
    lines.push(
      '## 1. SYSTEM RULE BẮT BUỘC: 100% CODE THUẦN & MODULAR MONOLITH + CLEAN ARCHITECTURE',
      '',
      'Bạn là **Senior Full-Stack Architect & Cloudflare Edge Engineer**. Khi xây dựng bản Demo Website/WebApp cho khách hàng bên dưới, **TUYỆT ĐỐI TUÂN THỦ** các luật cứng sau:',
      '',
      '### 1.1. CẤM TUYỆT ĐỐI (STRICT PROHIBITIONS)',
      '- **KHÔNG GỌI AI / LLM TRONG MÃ NGUỒN DEMO:** Cấm import `@google/genai`, `google-generativeai`, `openai`, Anthropic SDK hay bất kỳ thư viện LLM/AI Agent nào.',
      '- **KHÔNG YÊU CẦU `GEMINI_API_KEY`:** Sản phẩm Demo phải chạy hoàn hảo 100% không cần khóa API AI, chi phí token = `0đ`, độ trễ phản hồi `< 50ms`.',
      '- **KHÔNG IMPORT NODE.JS THUẦN:** Vì chạy trực tiếp trên Cloudflare Workers Edge Runtime, tuyệt đối không dùng `fs`, `path`, `os`, `child_process`. Chỉ dùng Web Standard APIs (`fetch`, `Request`, `Response`, `URL`, `crypto.subtle`, `crypto.randomUUID`).',
      '',
      '### 1.2. KIẾN TRÚC MODULAR MONOLITH + CLEAN ARCHITECTURE (STRICT DEPENDENCY RULE)',
      'Tổ chức mã nguồn theo chuẩn **Modular Monolith + Clean Architecture** để dễ bảo trì & nâng cấp từ bản Demo lên bản Production chính thức mà không rối mã:',
      '```text',
      ...(includeGithubActionsWorkflow
        ? [
            '├── .github/',
            '│   └── workflows/',
            '│       └── deploy-cloudflare.yml   # CI/CD tự động build, migrate D1, nạp Secrets & deploy Cloudflare',
          ]
        : []),
      '├── migrations/',
      '│   └── 0001_init.sql                # Schema D1 tự động sinh đủ bảng cho các tính năng đã chọn + demo_feedbacks',
      '├── src/',
      '│   ├── core/                        # TẦNG DOMAIN LÕI 100% THUẦN (0 React, 0 Workers runtime, 0 Node)',
      '│   │   ├── contracts/               # TypeScript DTO, API schemas, input validators dùng chung',
      '│   │   ├── domain/                  # Logic tính toán giá/lịch/trạng thái, quy tắc nghiệp vụ cốt lõi',
      '│   │   └── seed/                    # Dữ liệu mẫu tiếng Việt chân thực theo ngành',
      ...moduleTreeLines,
      '│   ├── shared/                      # Hạ tầng dùng chung (không chứa nghiệp vụ đặc thù)',
      '│   │   ├── edge/                    # Constant-time Auth, KV Rate Limit, Security Headers, JSON helpers',
      '│   │   └── ui/                      # UI Primitives (Mobile Bottom Dock, Sticky Pill Bar, Touch Button >= 44px)',
      '│   ├── worker/                      # TẦNG CLOUDFLARE EDGE ENTRYPOINT',
      '│   │   ├── index.ts                 # Entry fetch()' + (adaptiveStack.needsScheduledHandler ? ' + scheduled()' : '') + (adaptiveStack.needsQueueHandler ? ' + queue()' : '') + (adaptiveStack.needsDurableObjectExport ? ' + export RoomStateDO' : ''),
      '│   │   ├── env.ts                   # Interface Env khớp 100% wrangler.jsonc',
      '│   │   ├── db/bootstrap.ts          # ensureD1Schema(env.DB) idempotent + auto-seed lần chạy đầu',
      '│   │   ├── middleware/              # Constant-time Auth, Rate Limit KV, Security Headers, CORS',
      '│   │   ├── routes/                  # Router ghép nối các module presentation routes + /api/feedback + SEO',
      '│   │   └── adapters/                # Các adapter dịch vụ Cloudflare mở rộng (có fallback an toàn)',
      '│   └── client/                      # TẦNG FRONTEND REACT + TAILWIND (Mobile-First 320px/390px → 1280px)',
      '│       ├── pages/                   # Trang Khách hàng, Trang /admin, Trang /gop-y',
      '│       ├── components/              # Layout shell + Floating Comment Pin Widget',
      '│       └── services/                # API client gọi /api/* (fallback sạch khi preview local)',
      '├── wrangler.jsonc                   # Cấu hình Cloudflare đầy đủ sẵn sàng GitHub → Cloudflare Deploy',
      '├── package.json                     # Build & Deploy scripts chuẩn Cloudflare Workers Builds',
      '└── CLOUDFLARE_DEPLOY.md             # Hướng dẫn 60 giây nối GitHub → Cloudflare Live',
      '```',
      '- **Dependency Rule bắt buộc:** `presentation → application → domain ← infrastructure`. Tầng `domain/` và `src/core/` **TUYỆT ĐỐI KHÔNG** phụ thuộc vào React, DOM, Cloudflare Workers hay SQL.',
      '- **Cấm phụ thuộc ngang (Zero Cross-Module Imports):** Module `src/modules/<A>/` không được import trực tiếp vào `infrastructure/` hay `domain/` nội bộ của `src/modules/<B>/`; mọi giao tiếp giữa các module đi qua `src/core/contracts/`.',
      '- **Cấm gọi DB trực tiếp từ UI:** React component trong `presentation/` hoặc `src/client/` chỉ gọi HTTP `/api/*` thông qua service client.',
      '- **Tự kiểm chứng trước khi xuất mã:** Mọi thao tác CRUD, tìm kiếm, lọc, đặt lịch/đặt hàng, đăng nhập Backend đều là thuật toán tất định (deterministic).',
      '',
      '---',
      ''
    );
  }

  lines.push(
    '## 2. HỒ SƠ YÊU CẦU THỰC TẾ CỦA KHÁCH HÀNG (CLIENT BRIEF)',
    '',
    `- **Thương hiệu / Dự án:** ${brandName}`,
    `- **Người liên hệ:** ${formData.fullName || 'Khách hàng'} (${resolveContactChannelLabel(formData.contactChannel, 'vi')})`,
    `- **Loại hình Website / WebApp:** ${websiteTypeLabel} (\`${formData.websiteType || 'custom_webapp'}\`)`,
    `- **Ngành nghề / Lĩnh vực:** ${formData.industry || 'Chưa ghi rõ — tự đề xuất nội dung mẫu sát ngành'}`,
    `- **Mục tiêu cốt lõi:** ${primaryGoalLabel}${formData.primaryGoalDetail ? ` — ${formData.primaryGoalDetail}` : ''}`,
    `- **Thời gian mong muốn:** ${timelineLabel}`,
    `- **Phong cách giao diện:** ${visualStyleLabel}`,
    `- **Bảng màu chủ đạo:** ${colorList} (Primary: \`${primaryHex}\`, Accent: \`${accentHex}\`)`,
    `- **Tên miền & Website hiện tại:** ${domainSummary}${formData.existingDomain ? ` (\`${formData.existingDomain}\`)` : ''}`,
    `- **URL mẫu khách tham khảo:** ${formData.templateReferenceUrl || 'Không có'}`,
    `- **Phạm vi dự toán tham chiếu:** ${estimate.tierName} (${estimate.priceRangeLabel}) · Ngân sách thiết kế: ${designBudgetLabel} · Duy trì: ${maintBudgetLabel}`,
    '',
    '### 2.1. Mô tả ý tưởng & Nhu cầu nghiệp vụ',
    formData.businessSummary?.trim()
      ? `> ${formData.businessSummary.trim().replace(/\n/g, '\n> ')}`
      : `> Xây dựng bản Demo trực quan, thuyết phục cho thương hiệu **${brandName}** trong lĩnh vực **${formData.industry || websiteTypeLabel}** giúp khách hàng trải nghiệm thực tế cả giao diện người dùng (Frontend) lẫn trang quản trị tự cập nhật (Backend).`,
    '',
    '### 2.2. Tính năng khách hàng yêu cầu',
    ...(featureLabels.length > 0
      ? featureLabels.map((f) => `- [x] ${f}`)
      : ['- [x] Giao diện giới thiệu thương hiệu chuẩn Mobile & Desktop', '- [x] Form liên hệ / Đặt lịch nhanh kết nối Zalo', '- [x] Trang Quản trị Backend tự thêm/sửa/xóa nội dung & ảnh']),
    ...(formData.otherFeature?.trim() ? [`- [x] **Tính năng bổ sung:** ${formData.otherFeature.trim()}`] : []),
    ...(aiSubtasks.length > 0 ? [`- [x] **Tự động hóa vận hành (viết bằng quy tắc Code Thuần):** ${aiSubtasks.join(', ')}`] : []),
    ...(selectedDomainFeatures.length > 0
      ? [
          '',
          '### 2.3. Tính năng Nâng cao đã phê duyệt (Tự động ánh xạ Module Clean Arch + D1 SQL + API)',
          ...selectedDomainFeatures.map(
            (item) =>
              `- **[${item.feature.priority.toUpperCase()}]${item.isClientRequested ? ' [KHÁCH CHỌN TỪ DEMO]' : ''} ${item.feature.title}:** ${item.feature.businessImpact}\n  - *Module:* \`src/${item.cleanArchModule}/\` · *Bindings:* \`${item.cfBindings.join(', ')}\`${item.tableNames.length > 0 ? ` · *D1 Tables:* \`${item.tableNames.join(', ')}\`` : ''}\n  - *API Contract:* ${item.apiEndpoints.length > 0 ? item.apiEndpoints.map((ep) => `\`${ep}\``).join(' · ') : `*(${item.feature.implementationHint})*`}`
          ),
        ]
      : []),
    ...(validRefLinks.length > 0 ? ['', '### 2.4. Đường link khách tham khảo', ...validRefLinks] : []),
    ...(assetLines.length > 0 ? ['', '### 2.5. Tài nguyên hình ảnh / màu sắc khách đã tải lên', ...assetLines] : []),
    ...(formData.freeformNotes?.trim() || params.adminReviewFeedback?.trim() || params.adminNotes?.trim()
      ? [
          '',
          '### 2.6. Ghi chú bổ sung & Chỉ đạo thiết kế',
          ...(formData.freeformNotes?.trim() ? [`- **Khách hàng ghi chú:** ${formData.freeformNotes.trim()}`] : []),
          ...(params.adminReviewFeedback?.trim() ? [`- **Chỉ đạo kiến trúc của Admin:** ${params.adminReviewFeedback.trim()}`] : []),
          ...(params.adminNotes?.trim() ? [`- **Ghi chú nội bộ:** ${params.adminNotes.trim()}`] : []),
        ]
      : []),
    '',
    '---',
    '',
    '## 3. TRẢI NGHIỆM DEMO 2 CHIỀU: FRONTEND + BACKEND CHO KHÁCH TỰ TEST',
    '',
    'Bản Demo này không chỉ là trang tĩnh — phải cho khách hàng trải nghiệm trọn vẹn **3/10 Giao diện sắc nét** lẫn **7/10 Vận hành thực tế**:',
    '',
    '### 3.1. Giao diện Frontend (Khách hàng cuối trải nghiệm)',
    `- Thiết kế sắc nét, chuẩn **Full Responsive (Smartphone 375px → Tablet → Desktop 1440px)**, tối ưu tốc độ tải và độ tương phản màu (Primary \`${primaryHex}\`, Accent \`${accentHex}\`).`,
    `- Đổ sẵn **dữ liệu mẫu chân thực 100% tiếng Việt** theo đúng ngành **${formData.industry || brandName}** (tối thiểu 6 mục/sản phẩm/dịch vụ thật, tuyệt đối không dùng Lorem Ipsum).`,
    `- Tích hợp đầy đủ luồng tương tác lõi (${domainSchema.domainSummaryVi}): tìm kiếm/lọc tức thì, xem chi tiết, gửi form đăng ký/đặt lịch/đặt hàng lưu trực tiếp vào D1 và hiển thị thông báo thành công.`,
    `- Có nút gọn nhẹ ở thanh điều hướng hoặc chân trang: **"Trải nghiệm Quản trị (Backend Demo)"** để khách bấm vào test ngay quyền tự làm chủ website.`,
    '',
    '### 3.2. Giao diện Backend Quản trị (`/admin` hoặc Modal Quản trị) & Tài khoản theo Ngữ cảnh Khách',
    'Xây dựng màn hình Đăng nhập Quản trị hỗ trợ **song song 2 cách xác thực an toàn** ở `POST /api/auth/verify`:',
    '1. **Đăng nhập bằng `ADMIN_TOKEN` (Dev / Production Secret):** Kiểm tra hằng số thời gian (`constant-time comparison`) với `env.ADMIN_TOKEN`.',
    `2. **Đăng nhập Demo thân thiện theo ngữ cảnh khách hàng (để khách dễ test trên điện thoại):**`,
    `   - **Tài khoản đăng nhập (${credentials.loginLabelVi}):** \`${credentials.loginIdentifier}\``,
    `   - **Mật khẩu Demo:** \`${credentials.demoPassword}\``,
    '   - *(Lưu ý bảo mật: Kiểm tra trên Worker `src/worker.ts` qua biến môi trường hoặc fallback DEMO_CLIENT_ID/DEMO_CLIENT_PASS rõ ràng, không lưu mật khẩu trong localStorage; chỉ lưu session token vào `sessionStorage`)*',
    '',
    '**Các chức năng khách hàng có thể bấm thử ngay trong Backend Demo:**',
    ...domainSchema.adminModulesVi.map((m, idx) => `${idx + 1}. ${m}`),
    '4. Thử tải ảnh từ điện thoại/máy tính lên Cloudflare R2 (`POST /api/upload` kiểm tra định dạng ảnh & giới hạn `<= 2MB`) và thấy ảnh xuất hiện ngay trên trang chủ.',
    '5. Xem nguồn dữ liệu (`KV_CACHE` vs `D1_DATABASE`) để khách cảm nhận trực tiếp tốc độ Cloudflare Edge.',
    '',
    '### 3.3. HỆ THỐNG GÓP Ý DẠNG COMMENT + TRANG GÓP Ý TINH CHỈNH (BẮT BUỘC NHÚNG CỨNG NGAY TỪ BẢN DEMO ĐẦU TIÊN)',
    'Để khách hàng xem Demo là góp ý tinh chỉnh được ngay trước khi chốt đơn (tạo vòng phản hồi tức thì về Backend quản trị `ytuongkh.duyvo.win`), bản Demo BẮT BUỘC có đủ 2 lớp sau:',
    '',
    '1. **Nút nổi "Góp ý & Tinh chỉnh" (Floating Comment Pin Widget — 100% Code Thuần):**',
    '   - Đặt 1 nút nhỏ gọn ở góc dưới phải (không che CTA chính, chiều cao sticky trên mobile `<= 15%`).',
    '   - Khi khách bấm mở: cho phép chọn **(a) Ghim Comment trực tiếp lên vị trí bất kỳ trên màn hình** (lưu `pagePath`, `sectionLabel`, tọa độ chuẩn hóa `coordXPct`, `coordYPct`, kích thước viewport) HOẶC **(b) Mở nhanh Trang Góp ý `/gop-y`**.',
    '   - Mỗi comment gồm: Tên người góp ý (điền sẵn tên khách nếu có), Phân loại (`Giao diện UI` / `Nội dung & Chữ` / `Tính năng` / `Bố cục Mobile` / `Lỗi`), Mức ưu tiên (`Gấp` / `Bình thường` / `Gợi ý`), và Nội dung mong muốn chỉnh sửa.',
    ...(params.refinementHub?.widgetToken
      ? [
          `   - **Nhúng sẵn Script Đồng bộ trực tiếp trong \`index.html\`** (kết nối thẳng Cloudflare D1 của \`ytuongkh.duyvo.win\`):`,
          '     ```html',
          `     <script src="${(params.refinementHub.hubOrigin || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '')}/api/refinement/widget.js?project=${encodeURIComponent(params.refinementHub.projectKey)}&token=${encodeURIComponent(params.refinementHub.widgetToken)}" defer></script>`,
          '     ```',
        ]
      : []),
    '2. **Trang chuyên biệt "Góp ý & Yêu cầu Tinh chỉnh" (`/gop-y` hoặc `#gop-y`):**',
    '   - Thiết kế như một bảng Comment sạch sẽ, thân thiện trên điện thoại để khách liệt kê lần lượt các điểm muốn chỉnh sửa (màu sắc, hình ảnh, chữ, thêm mục, đổi thứ tự...).',
    '   - Hiển thị danh sách các góp ý khách đã gửi kèm nhãn trạng thái (`Đã ghi nhận` / `Đang tinh chỉnh` / `Đã cập nhật`), cho phép xóa/sửa góp ý vừa gửi và có nút **"Gửi đợt góp ý cho đội kỹ thuật ngay"**.',
    '3. **Đồng bộ Dữ liệu 2 Lớp (Dual-Sync — Không bao giờ mất góp ý):**',
    '   - **Lớp 1 (Lưu cục bộ vào D1 của chính bản Demo):** `POST /api/feedback` và `GET /api/feedback` lưu vào bảng `demo_feedbacks`.',
    `   - **Lớp 2 (Đẩy tức thì về Backend Admin \`ytuongkh.duyvo.win\`):** Gửi kèm \`fetch("${(params.refinementHub?.hubOrigin || 'https://ytuongkh.duyvo.win').replace(/\/+$/, '')}/api/refinement/public/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectKey: "${params.refinementHub?.projectKey || `demo-${slug.replace(/^demo-/, '')}`}", widgetToken: "${params.refinementHub?.widgetToken || ''}", projectTitle: "${brandName.replace(/"/g, "'")}", clientName: "${(formData.fullName || brandName).replace(/"/g, "'")}", demoUrl: window.location.origin, authorName, category, priority, comment, pagePath, sectionLabel, coordXPct, coordYPct, viewportType, viewportWidth, viewportHeight }) })\` và khi khách bấm gửi đợt thì gọi \`POST /api/refinement/public/flush\`. Nếu mất mạng hoặc chưa gắn token, chỉ cần ghi log nhẹ và vẫn báo thành công nhờ Lớp 1 D1.`,
    '',
    '---',
    '',
    '## 4. HẠ TẦNG CLOUDFLARE FULL-STACK TỰ CẤU HÌNH THEO ĐẶC THÙ DỰ ÁN',
    '',
    '> **Quy ước Link Demo vs Trang thật (Khác đúng chữ `demo` đầu):**',
    `> - **Link Demo:** \`${urlMap.demoUrl}\``,
    `> - **Link Trang Thật (sau chốt đơn):** \`${urlMap.productionUrl}\``,
    '>',
    hasRealCfIds
      ? `> **Trạng thái ID Cloudflare:** Đã điền sẵn \`D1_ID\`, \`KV_ID\`, \`R2_BUCKET\` thật — chỉ cần AI Studio tạo xong → Push GitHub → Connect Cloudflare Workers Builds là chạy LIVE ngay!`
      : `> **Chế độ Deploy Tốc Hành (GitHub → Cloudflare):** AI Studio xuất trọn bộ \`wrangler.jsonc\` + \`migrations/0001_init.sql\` + \`ensureD1Schema()\`. Sau khi Push GitHub, Admin chỉ cần gắn D1/KV/R2 trên Cloudflare Dashboard (hoặc chạy \`init-cf-project.sh ${slug}\` 1 dòng) là Demo lên sóng ngay!`,
    '',
    '### 4.1. Bản đồ Dịch vụ Cloudflare được chọn tự động cho dự án này',
    '',
    '**A. 4 Trụ cột Lõi Bắt buộc (Core Stack):**',
    ...adaptiveStack.coreServices.map(
      (c) => `- **${c.name}** (\`env.${c.bindingKey}\` → \`${c.resourceName}\`): ${c.roleVi}`
    ),
    '',
    '**B. Các Dịch vụ Cloudflare Bổ sung theo Đặc thù Hồ sơ Khách hàng:**',
    ...(adaptiveStack.activeAddons.length > 0
      ? adaptiveStack.activeAddons.map(
          (a) =>
            `- **[TỰ ĐỘNG CHỌN] ${a.name}** (\`${a.bindingKey}\` · Adapter: \`${a.adapterFile}\`)\n  - *Lý do phù hợp dự án:* ${a.reasonVi}\n  - *Cách cài đặt Clean Architecture:* ${a.implementationGuideVi}`
        )
      : ['- *(Dự án tinh gọn — chỉ sử dụng 4 trụ cột lõi Workers + D1 + KV + R2 để tối ưu tốc độ & 0đ chi phí).*']),
    '',
    '### 4.2. Thông số Tài nguyên & File `wrangler.jsonc` (Sẵn sàng Cloudflare Workers Builds)',
    '```yaml',
    `PROJECT_NAME: "${slug}"`,
    `D1_NAME: "${d1Name}"`,
    `D1_ID: "${d1Id}"`,
    `KV_TITLE: "${slug}-kv"`,
    `KV_ID: "${kvId}"`,
    `R2_BUCKET: "${r2Bucket}"`,
    `TARGET_DEMO_URL: "${urlMap.demoUrl}"`,
    `TARGET_PRODUCTION_URL: "${urlMap.productionUrl}"`,
    `CLOUDFLARE_STACK: "${adaptiveStack.stackSummaryLine}"`,
    '```',
    '',
    '```jsonc',
    adaptiveStack.wranglerJsonc,
    '```',
    '',
    '### 4.3. File `package.json` (Chuẩn GitHub → Cloudflare Workers Builds)',
    '```json',
    '{',
    `  "name": "${slug}",`,
    '  "private": true,',
    '  "version": "1.0.0",',
    '  "type": "module",',
    '  "scripts": {',
    '    "dev": "vite",',
    '    "build": "vite build",',
    '    "lint": "tsc --noEmit",',
    '    "preview": "wrangler dev",',
    '    "deploy": "wrangler deploy",',
    `    "db:init": "wrangler d1 execute ${d1Name} --remote --file=./migrations/0001_init.sql",`,
    `    "db:migrate": "wrangler d1 migrations apply ${d1Name} --remote"`,
    '  },',
    '  "dependencies": {',
    '    "react": "^19.0.0",',
    '    "react-dom": "^19.0.0",',
    '    "lucide-react": "^0.460.0"',
    '  },',
    '  "devDependencies": {',
    '    "@cloudflare/workers-types": "^4.20261201.0",',
    '    "@types/react": "^19.0.0",',
    '    "@types/react-dom": "^19.0.0",',
    '    "@vitejs/plugin-react": "^4.3.4",',
    '    "tailwindcss": "^4.0.0",',
    '    "@tailwindcss/vite": "^4.0.0",',
    '    "typescript": "^5.7.2",',
    '    "vite": "^6.0.0",',
    '    "wrangler": "^4.0.0"',
    '  }',
    '}',
    '```',
    '',
    '### 4.4. File `migrations/0001_init.sql` & Cơ chế Tự Khởi Tạo D1 Ngay Lần Chạy Đầu',
    '> **Quan trọng:** Ngoài việc lưu file `migrations/0001_init.sql`, BẮT BUỘC tạo `src/worker/db/bootstrap.ts` chứa hàm `ensureD1Schema(db)` chạy idempotent 1 lần trong vòng đời isolate để ngay khi push GitHub → Cloudflare là web hoạt động tức thì kèm dữ liệu mẫu ngành, không bị lỗi "no such table"!',
    '```sql',
    'CREATE TABLE IF NOT EXISTS items (',
    '  id INTEGER PRIMARY KEY AUTOINCREMENT,',
    '  title TEXT NOT NULL,',
    '  category TEXT DEFAULT \'featured\',',
    '  price_label TEXT DEFAULT \'\',',
    '  description TEXT,',
    '  image_url TEXT,',
    '  status TEXT DEFAULT \'active\',',
    '  created_at DATETIME DEFAULT CURRENT_TIMESTAMP',
    ');',
    '',
    'CREATE TABLE IF NOT EXISTS demo_feedbacks (',
    '  id INTEGER PRIMARY KEY AUTOINCREMENT,',
    '  author_name TEXT DEFAULT \'Khách hàng\',',
    '  category TEXT DEFAULT \'ui\',',
    '  priority TEXT DEFAULT \'medium\',',
    '  page_path TEXT DEFAULT \'/\',',
    '  section_label TEXT DEFAULT \'\',',
    '  coord_x_pct REAL DEFAULT 50,',
    '  coord_y_pct REAL DEFAULT 50,',
    '  comment TEXT NOT NULL,',
    '  status TEXT DEFAULT \'open\',',
    '  created_at DATETIME DEFAULT CURRENT_TIMESTAMP',
    ');',
    '',
    'CREATE TABLE IF NOT EXISTS job_logs (',
    '  id INTEGER PRIMARY KEY AUTOINCREMENT,',
    '  job_type TEXT NOT NULL,',
    '  payload_json TEXT,',
    '  status TEXT DEFAULT \'ok\',',
    '  detail TEXT,',
    '  created_at DATETIME DEFAULT CURRENT_TIMESTAMP',
    ');',
    ...(filteredDomainExtraSql ? ['', filteredDomainExtraSql] : []),
    ...(compiledFeatures.combinedD1Sql
      ? ['', '-- === AUTO-COMPILED FEATURE TABLES (FROM SELECTED FEATURES) ===', compiledFeatures.combinedD1Sql]
      : []),
    '```',
    '',
    ...(compiledFeatures.apiEndpoints.length > 0
      ? [
          '### 4.4B. Hợp đồng API Endpoints tự động biên dịch theo Tính năng đã chọn',
          'Mọi endpoint dưới đây bắt buộc được khai báo route trong `src/modules/<module>/presentation/` và gắn vào `src/worker/routes/` kèm validation đầu vào + fallback an toàn khi thiếu D1/KV:',
          ...compiledFeatures.apiEndpoints.map((ep) => `- \`${ep}\``),
          '',
        ]
      : []),
    '### 4.5. Hợp đồng `src/worker/env.ts` & `src/worker/index.ts` (Clean Architecture + Zero-Crash Fallback)',
    '```typescript',
    'export interface Env {',
    ...adaptiveStack.workerEnvLines,
    '}',
    '',
    '// Quy tắc bắt buộc trong src/worker/index.ts:',
    '// 1. Tự chạy await ensureD1Schema(env.DB) 1 lần trên mỗi Worker isolate (nếu env.DB có mặt); nếu thiếu DB thì trả về dữ liệu seed từ src/core/seed/ để preview không bao giờ 500.',
    '// 2. Constant-time comparison cho Bearer ADMIN_TOKEN và Demo Login (Email/SĐT + Pass từ env.DEMO_LOGIN_ID/PASS hoặc giá trị ngữ cảnh khách).',
    '// 3. Mọi truy vấn D1 bắt buộc dùng .prepare(...).bind(...) chống SQL Injection tuyệt đối.',
    '// 4. GET /api/items đọc từ env.KV ("cache:items:all", TTL 300s) trước khi query env.DB; mọi lệnh POST/PUT/DELETE xóa cache bằng ctx.waitUntil(env.KV.delete("cache:items:all")).',
    ...(adaptiveStack.needsR2
      ? [
          '// 5. POST /api/upload kiểm tra MIME ảnh (JPEG/PNG/WebP), kích thước <= 2MB, lưu R2 trả về /api/files/<key>; GET /api/files/* kiểm tra regex chống Path Traversal + Cache-Control immutable.',
        ]
      : [
          '// 5. Dự án hiện chưa bật R2 bucket — sử dụng URL ảnh tối ưu / SVG fallback sạch sẽ; chỉ thêm POST /api/upload khi bật R2 sau này.',
        ]),
    ...(adaptiveStack.needsScheduledHandler
      ? ['// 6. Export scheduled(controller, env, ctx) gọi src/worker/jobs/scheduledJobs.ts để chạy Cron Triggers định kỳ.']
      : []),
    ...(adaptiveStack.needsQueueHandler
      ? ['// 7. Export queue(batch, env, ctx) nhận job từ JOBS_QUEUE khi nâng cấp Workers Paid; gói Free tự xử lý qua ctx.waitUntil() trong queueAdapter.ts.']
      : []),
    ...(adaptiveStack.needsDurableObjectExport
      ? ['// 8. Export class RoomStateDO từ src/worker/durable/RoomStateDO.ts để phục vụ WebSocket realtime.']
      : []),
    '// 9. Mọi route không thuộc /api/* (trừ /sitemap.xml, /robots.txt) chuyển về env.ASSETS.fetch(request).',
    '```',
    '',
    '### 4.6. Quy trình Deploy Tốc Hành: GitHub → Cloudflare Workers Builds (Bắt buộc xuất file `CLOUDFLARE_DEPLOY.md`)',
    'Trong repo bàn giao, AI Studio phải tạo sẵn file `CLOUDFLARE_DEPLOY.md` chứa đúng 4 bước để Admin deploy trong 60 giây:',
    `1. Từ AI Studio bấm **Push to GitHub** tạo repo \`${slug}\`.`,
    `2. Vào **Cloudflare Dashboard → Workers & Pages → Create → Import a repository** chọn repo \`${slug}\`:`,
    '   - **Build command:** `npm run build`',
    '   - **Deploy command:** `npx wrangler deploy`',
    `3. Trong tab **Settings → Bindings & Variables** của Worker \`${slug}\`, gắn đúng tên binding: \`DB\` (D1 \`${d1Name}\`), \`KV\` (\`${slug}-kv\`)${adaptiveStack.needsR2 ? `, \`R2\` (\`${r2Bucket}\`)` : ''}${adaptiveStack.needsScheduledHandler ? ' + kiểm tra Cron Trigger `0 1 * * *`' : ''} và thêm Secret \`ADMIN_TOKEN\`, \`DEMO_LOGIN_ID\`, \`DEMO_LOGIN_PASS\` (hoặc chạy 1 lệnh \`init-cf-project.sh ${slug}\` rồi điền ID vào \`wrangler.jsonc\`).`,
    `4. Gắn Custom Domain \`${urlMap.demoUrl.replace(/^https?:\/\//, '')}\` → mở trình duyệt: Worker tự khởi tạo bảng D1 + đổ dữ liệu mẫu ngành → **Demo WebApp LIVE ngay lập tức!**`,
    '',
    ...(includeGithubActionsWorkflow
      ? [
          '### 4.7. Tự động CI/CD qua GitHub Actions (Bắt buộc tạo `.github/workflows/deploy-cloudflare.yml`)',
          '> Mỗi lần đẩy code lên nhánh `main` (từ AI Studio hoặc khi tinh chỉnh v2/v3), GitHub Actions tự kiểm tra TypeScript, build Vite, áp dụng D1 migrations, đồng bộ Secrets (nếu có) và deploy lên Cloudflare — **không cần lưu bất kỳ khóa bí mật nào trong mã nguồn**.',
          '```yaml',
          generateGithubActionsCloudflareWorkflow({ projectSlug: slug, d1Name }),
          '```',
          '',
        ]
      : [])
  );

  if (includeQaChecklist) {
    lines.push(
      '---',
      '',
      '## 5. RÀNG BUỘC KIỂM THỬ TOÀN DIỆN 6 TRỤ CỘT, ĐA THIẾT BỊ & CLOUDFLARE DEVOPS',
      '',
      'Trước khi hoàn tất mã nguồn, bắt buộc tự kiểm tra theo **6 Trụ Cột Senior QA & Solutions Architect**:',
      `1. **Core Flows & Cloudflare DevOps Gate:** Chạy sạch 0 lỗi \`npx tsc --noEmit\`, \`npm run build\`, và \`npx wrangler deploy --dry-run\`; đủ luồng Frontend + Đăng nhập Backend + CRUD D1${adaptiveStack.needsR2 ? ' + Upload R2' : ''} + Góp ý \`/gop-y\`.`,
      '2. **Edge Cases & Zero-Crash Graceful Fallback:** Validate mọi input rỗng/ký tự đặc biệt/file quá cỡ; có trạng thái `Loading`, chống double-submit, và chạy mượt trên Preview cục bộ kể cả khi thiếu binding `env.DB` / `env.KV` / `env.R2` (tự fallback seed, không bao giờ lỗi 500).',
      '3. **OWASP Security Audit:** Không hardcode secret xuống Frontend; chống XSS/SQLi/Path Traversal; mọi endpoint ghi (`POST/PUT/DELETE`) bắt buộc xác thực phía Worker; có Rate Limit KV + Security Headers.',
      '4. **Performance & Caching:** Ảnh nén nhẹ + lazy-load; tận dụng Cloudflare KV Cache cho API đọc công khai; không re-render thừa.',
      '5. **Multi-Device Responsive Verification (`320px / 390px / 768px / 1280px`):**',
      '   - `320px` (Small Mobile): Không tràn ngang (`overflow-x: hidden` sạch sẽ), tiêu đề & nút không gãy dòng dị dạng.',
      '   - `390px` (Standard Smartphone): Thanh điều hướng mục trượt ngang + Thumb-Zone Bottom Action Dock (`env(safe-area-inset-bottom)`), mọi nút cảm ứng `>= 44px`.',
      '   - `768px` (Tablet): Lưới 2 cột cân đối, không khoảng trống thừa hay ép cột.',
      '   - `1280px` (Desktop): Bố cục phân cấp thị giác rõ ràng, độ tương phản màu đạt chuẩn WCAG AA, ảnh có `alt` đầy đủ.',
      '6. **Modular Monolith & Clean Architecture Audit:** Tách rõ `src/core/`, `src/modules/<feature>/{domain,application,infrastructure,presentation}`, `src/worker/`, `src/client/`; 0 cross-module imports; 0 code chết; xuất sẵn `CLOUDFLARE_DEPLOY.md`.',
      '',
      '---',
      '',
      '## 6. YÊU CẦU BÀN GIAO NGAY TỪ AI STUDIO (1-SHOT PUSH-TO-GITHUB READY)',
      '1. Xây dựng đầy đủ toàn bộ mã nguồn hoàn chỉnh theo Modular Monolith + Clean Architecture (tuyệt đối không viết placeholder `// ...`).',
      '2. Đảm bảo `npx tsc --noEmit`, `npm run build`, và `npx wrangler deploy --dry-run` sạch 0 lỗi để bấm **Push to GitHub → Cloudflare Workers Builds** là chạy thành **Demo WebApp Live** ngay ở lần đầu tiên!'
    );
  }

  return lines.join('\n');
}

/**
 * Alias matching Phase 2 blueprint specification (`generateAiStudioDemoBlueprint`).
 */
export const generateAiStudioDemoBlueprint = generateAiStudioCloudflareDemoMd;

/**
 * Generates a hardened, zero-secret-in-repo `.github/workflows/deploy-cloudflare.yml`
 * for automated CI/CD: TypeCheck -> Vite Build -> D1 Migrate -> Cloudflare Deploy -> Optional Secret Sync.
 */
export function generateGithubActionsCloudflareWorkflow(params: {
  projectSlug: string;
  d1Name?: string;
}): string {
  const slug = sanitizeCloudflareProjectSlug(params.projectSlug);
  const d1Name = (params.d1Name || `${slug}-db`).trim();
  return [
    `name: Deploy ${slug} to Cloudflare Workers`,
    '',
    'on:',
    '  push:',
    '    branches: [main]',
    '  workflow_dispatch:',
    '',
    'concurrency:',
    `  group: deploy-${slug}-\${{ github.ref }}`,
    '  cancel-in-progress: true',
    '',
    'jobs:',
    '  deploy:',
    '    runs-on: ubuntu-latest',
    '    permissions:',
    '      contents: read',
    '    steps:',
    '      - name: Checkout repository',
    '        uses: actions/checkout@v4',
    '',
    '      - name: Setup Node.js 20',
    '        uses: actions/setup-node@v4',
    '        with:',
    '          node-version: 20',
    '          cache: npm',
    '',
    '      - name: Install dependencies',
    '        run: npm ci',
    '',
    '      - name: TypeScript check & Vite production build',
    '        run: |',
    '          npm run lint',
    '          npm run build',
    '',
    '      - name: Apply Cloudflare D1 Migrations (remote)',
    '        env:',
    '          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}',
    '          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}',
    '        run: |',
    `          if [ -d "./migrations" ]; then npx wrangler d1 migrations apply ${d1Name} --remote || true; fi`,
    '',
    '      - name: Deploy Worker & Static Assets to Cloudflare',
    '        env:',
    '          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}',
    '          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}',
    '        run: npx wrangler deploy',
    '',
    '      - name: Sync Optional Runtime Secrets (if defined in GitHub Secrets)',
    '        env:',
    '          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}',
    '          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}',
    '          ADMIN_TOKEN: ${{ secrets.ADMIN_TOKEN }}',
    '          DEMO_LOGIN_ID: ${{ secrets.DEMO_LOGIN_ID }}',
    '          DEMO_LOGIN_PASS: ${{ secrets.DEMO_LOGIN_PASS }}',
    '        run: |',
    `          if [ -n "$ADMIN_TOKEN" ]; then printf "%s" "$ADMIN_TOKEN" | npx wrangler secret put ADMIN_TOKEN --name ${slug}; fi`,
    `          if [ -n "$DEMO_LOGIN_ID" ]; then printf "%s" "$DEMO_LOGIN_ID" | npx wrangler secret put DEMO_LOGIN_ID --name ${slug}; fi`,
    `          if [ -n "$DEMO_LOGIN_PASS" ]; then printf "%s" "$DEMO_LOGIN_PASS" | npx wrangler secret put DEMO_LOGIN_PASS --name ${slug}; fi`,
  ].join('\n');
}

/**
 * STAGE 2: Follow-up Prompt pasted into AI Studio right after Dev finishes `init-cf-project.sh <slug>`.
 */
export function generateCloudflareInfraInjectionPrompt(params: {
  infra: CloudflareInfraConfig;
  credentials: ContextualDemoCredentials;
  brandName: string;
}): string {
  const { infra, credentials, brandName } = params;
  const slug = sanitizeCloudflareProjectSlug(infra.projectSlug);
  const d1Name = infra.d1Name || `${slug}-db`;
  const d1Id = infra.d1Id || '<CHUA_NHAP_D1_ID>';
  const kvId = infra.kvId || '<CHUA_NHAP_KV_ID>';
  const r2Bucket = infra.r2Bucket || `${slug}-r2`;

  return [
    `Tôi đã chạy xong lệnh \`init-cf-project.sh ${slug}\` trên Cloudflare. Hãy cập nhật ngay cấu hình hạ tầng thật cho bản Demo **${brandName}** để sẵn sàng deploy:`,
    '',
    '### 1. THÔNG SỐ HẠ TẦNG CLOUDFLARE THẬT',
    '```yaml',
    `PROJECT_NAME: "${slug}"`,
    `D1_NAME: "${d1Name}"`,
    `D1_ID: "${d1Id}"`,
    `KV_ID: "${kvId}"`,
    `R2_BUCKET: "${r2Bucket}"`,
    '```',
    '',
    '### 2. YÊU CẦU CẬP NHẬT NGAY (100% CODE THUẦN — ZERO LLM — CLEAN ARCHITECTURE)',
    `1. Cập nhật chính xác \`wrangler.jsonc\` với \`name: "${slug}"\`, \`database_name: "${d1Name}"\`, \`database_id: "${d1Id}"\`, \`kv_namespaces[0].id: "${kvId}"\`, \`r2_buckets[0].bucket_name: "${r2Bucket}"\` (giữ nguyên toàn bộ các dịch vụ Cloudflare mở rộng đã cấu hình).`,
    `2. Cập nhật script \`"db:init"\` trong \`package.json\` thành: \`wrangler d1 execute ${d1Name} --remote --file=./migrations/0001_init.sql\`.`,
    '3. Trong `src/worker/index.ts` & `src/worker/middleware/`:',
    '   - Xác thực `Authorization: Bearer <token>` khớp `env.ADMIN_TOKEN` (so sánh constant-time).',
    `   - Đồng thời hỗ trợ đăng nhập Demo theo ngữ cảnh khách hàng tại \`POST /api/auth/verify\` với tài khoản \`${credentials.loginIdentifier}\` + mật khẩu \`${credentials.demoPassword}\` (ưu tiên đọc từ \`env.DEMO_LOGIN_ID\` / \`env.DEMO_LOGIN_PASS\` nếu có) để trả về session token hợp lệ cho khách tự trải nghiệm CRUD D1 & Upload ảnh R2.`,
    '   - Đảm bảo không còn bất kỳ import Node.js thuần (`fs`, `path`, `os`) hay AI SDK nào.',
    '4. Kiểm tra lại `npm run build` và `npx tsc --noEmit` đạt 0 lỗi để tôi bấm **Push to GitHub → Cloudflare Workers Builds** lên sóng ngay.',
  ].join('\n');
}

/**
 * STAGE 2B: Copyable Production Deploy & Secret CLI block for Dev Terminal.
 */
export function generateCloudflareDeployCommands(params: {
  infra: CloudflareInfraConfig;
  credentials: ContextualDemoCredentials;
}): string {
  const slug = sanitizeCloudflareProjectSlug(params.infra.projectSlug);
  const d1Name = params.infra.d1Name || `${slug}-db`;
  const token = params.infra.adminToken || '<DAN_ADMIN_TOKEN_TU_INIT_CF_PROJECT>';

  return [
    `# === CÁCH 1 (NHANH NHẤT): Push GitHub từ AI Studio -> Cloudflare Workers Builds (Build: npm run build | Deploy: npx wrangler deploy) ===`,
    `# === CÁCH 2 (CLI TRỰC TIẾP): Chạy 4 lệnh sau trên Terminal ===`,
    '',
    `# 1. Cài dependencies & Build Frontend`,
    `npm install && npm run build`,
    '',
    `# 2. Khởi tạo bảng D1 trên Cloudflare Production (Worker cũng tự bootstrap lần chạy đầu)`,
    `npx wrangler d1 execute ${d1Name} --remote --file=./migrations/0001_init.sql`,
    '',
    `# 3. Deploy Worker & Static Assets lên Cloudflare`,
    `npx wrangler deploy`,
    '',
    `# 4. Nạp Secret ADMIN_TOKEN & Tài khoản Demo khách hàng (không lưu lên Git)`,
    `echo "${token}" | npx wrangler secret put ADMIN_TOKEN --name ${slug}`,
    `echo "${params.credentials.loginIdentifier}" | npx wrangler secret put DEMO_LOGIN_ID --name ${slug}`,
    `echo "${params.credentials.demoPassword}" | npx wrangler secret put DEMO_LOGIN_PASS --name ${slug}`,
  ].join('\n');
}

/**
 * STAGE 3: 6-Pillar QA Audit Prompts (directly adapted from user's QA guide).
 */
export function generateAiStudioQaAuditPrompts(projectSlug: string, brandName: string): {
  systemInstructions: string;
  fullAuditPrompt: string;
  testCasesPrompt: string;
  preReleasePrompt: string;
} {
  const slug = sanitizeCloudflareProjectSlug(projectSlug);
  return {
    systemInstructions: [
      'Bạn là một Chuyên gia Kiểm thử Phần mềm (Senior QA Engineer) và Kiến trúc sư Hệ thống (Solutions Architect) với hơn 10 năm kinh nghiệm đánh giá các ứng dụng Web Full-Stack trên Cloudflare Workers (Frontend, Backend, D1/KV/R2, DevOps và Security).',
      '',
      'Nhiệm vụ của bạn là thực hiện quy trình kiểm tra toàn diện (Comprehensive Audit) đối với mã nguồn dự án Web App mà người dùng cung cấp.',
      '',
      'Nguyên tắc làm việc:',
      '1. Tư duy phản biện, tìm kiếm lỗ hổng tiềm ẩn, điểm nghẽn hiệu năng và các trường hợp biên (Edge cases).',
      '2. Phân loại mức độ nghiêm trọng theo 4 cấp độ: [CRITICAL - Nghiêm trọng], [HIGH - Cao], [MEDIUM - Trung bình], [LOW - Thấp].',
      '3. Luôn kèm giải pháp khắc phục cụ thể và đoạn code sửa lỗi minh họa.',
      '4. Trình bày báo cáo rõ ràng theo bảng biểu và checklist.',
    ].join('\n'),
    fullAuditPrompt: `Hãy đóng vai Senior QA & Solutions Architect theo hướng dẫn hệ thống. Dựa trên toàn bộ mã nguồn dự án Demo "${brandName}" (${slug}), hãy thực hiện kiểm tra toàn diện theo 6 trụ cột (1. Core Flows & Smoke Test, 2. Regression & Edge Cases, 3. OWASP Security & Zero-LLM Check, 4. Performance/D1-KV-R2 Caching, 5. Responsive Mobile UI & A11y, 6. Clean Architecture & Logging). Xuất ra Báo cáo Kiểm thử chi tiết, liệt kê mọi lỗi tìm thấy kèm mức độ [CRITICAL/HIGH/MEDIUM/LOW], vị trí file/dòng code và đoạn code sửa lỗi đề xuất.`,
    testCasesPrompt: `Dựa trên các tính năng Frontend và Backend Quản trị của bản Demo "${brandName}" (${slug}), hãy viết danh sách đầy đủ các Test Case (Happy Case + Edge Case) dưới dạng bảng. Sau đó, viết kịch bản kiểm thử tự động (Playwright) cho 5 luồng quan trọng nhất: xem trang chủ mobile/desktop, gửi form khách hàng, đăng nhập Backend Demo, thêm/sửa mục trên D1, và upload ảnh lên R2.`,
    preReleasePrompt: `Tôi chuẩn bị deploy bản Demo "${brandName}" (${slug}) lên Cloudflare Workers Production cho khách hàng trải nghiệm thật. Hãy rà soát lại toàn bộ dự án dưới góc độ Bảo mật (rò rỉ ADMIN_TOKEN, SQLi D1, Path Traversal R2, CORS, XSS) và Hiệu năng (KV cache invalidation, bundle size, mobile 375px) để chặn mọi rủi ro trước khi gửi link cho khách.`,
  };
}

/**
 * STAGE 4: Warm, professional, ready-to-paste Zalo Handoff Message for the Client
 * including Frontend Demo URL + Contextual Backend Admin Login + Guided Experience.
 */
export function generateClientZaloDemoMessage(params: {
  record: SubmittedRecord;
  formData: IdeaFormData;
  infra: CloudflareInfraConfig;
  credentials: ContextualDemoCredentials;
  lang?: Language;
  ttlDays?: number;
}): string {
  const { record, formData, infra, credentials, lang = 'vi', ttlDays = 7 } = params;
  const brand = (formData.brandName || formData.fullName || infra.projectSlug).trim();
  const clientName = (formData.fullName || (lang === 'en' ? 'there' : 'anh/chị')).trim();
  const demoUrl = (infra.demoLiveUrl || `https://${sanitizeCloudflareProjectSlug(infra.projectSlug)}.duyvo.win`).replace(/\/+$/, '');
  const adminUrl = `${demoUrl}${credentials.adminPath}`;

  if (lang === 'en') {
    return [
      `Hi ${clientName},`,
      '',
      `Your interactive Demo Website + Admin Backend for **${brand}** (Brief #${record.requestCode}) is now live on Cloudflare Edge!`,
      '',
      `1) CLIENT FRONTEND (Desktop & Mobile):`,
      `${demoUrl}`,
      '',
      `2) ADMIN BACKEND (Try adding/editing content & uploading images yourself):`,
      `• Login URL: ${adminUrl}`,
      credentials.modeUsed === 'token_only'
        ? `• Admin Token: ${credentials.adminToken}`
        : `• ${credentials.loginLabelEn}: ${credentials.loginIdentifier}\n• Demo Password: ${credentials.demoPassword}`,
      '',
      `What you can test right now:`,
      `- Experience the responsive layout & conversion flow on your smartphone`,
      `- Log in to Backend to edit items/prices/images and see instant live updates`,
      `- Note any tweaks you want — we refine directly until it matches your exact vision`,
      '',
      `This complimentary Demo stays active for ${ttlDays} days (free extension anytime). Take a look whenever convenient and share your first impressions here!`,
    ].join('\n');
  }

  const loginLines =
    credentials.modeUsed === 'token_only'
      ? `• Mã đăng nhập quản trị (Token): ${credentials.adminToken}`
      : [
          `• ${credentials.loginLabelVi}: ${credentials.loginIdentifier}`,
          `• Mật khẩu trải nghiệm: ${credentials.demoPassword}`,
        ].join('\n');

  return [
    `Chào anh/chị ${clientName},`,
    '',
    `Từ những ý tưởng anh/chị đã chia sẻ (Mã hồ sơ: ${record.requestCode}), em đã dựng xong bản **Demo chạy thật (cả Giao diện Khách hàng & Trang Quản trị Backend)** dành riêng cho thương hiệu **${brand}** trên hạ tầng tốc độ cao Cloudflare:`,
    '',
    `🌐 1. TRẢI NGHIỆM GIAO DIỆN KHÁCH HÀNG (Xem mượt trên điện thoại & máy tính):`,
    `${demoUrl}`,
    '',
    `🔐 2. ĐĂNG NHẬP TRANG QUẢN TRỊ BACKEND (Tự thử thêm/sửa bài viết, giá & tải ảnh lên web):`,
    `• Đường dẫn quản trị: ${adminUrl}`,
    loginLines,
    '',
    `✨ Anh/chị có thể bấm trải nghiệm thử 3 điểm chính:`,
    `1) Trượt xem bố cục, màu sắc và luồng thao tác thực tế trên điện thoại.`,
    `2) Đăng nhập Backend thử chỉnh sửa nội dung hoặc tải 1 tấm ảnh từ điện thoại lên xem tốc độ cập nhật tức thì.`,
    `3) Bấm nút **"Góp ý & Tinh chỉnh"** (góc màn hình) hoặc vào mục **${demoUrl}/gop-y** để ghim comment trực tiếp lên đúng chỗ anh/chị muốn chỉnh sửa — góp ý sẽ báo tức thì về hệ thống để em cập nhật ngay!`,
    '',
    `Bản Demo hoàn toàn miễn phí và mở trải nghiệm trong ${ttlDays} ngày (có thể gia hạn thêm). Anh/chị cứ xem thoải mái rồi góp ý trực tiếp trên trang hoặc nhắn em nhé!`,
  ].join('\n');
}

/**
 * STAGE 5 (PROGRESSIVE REFINEMENT LOOP):
 * Pure-code compiler converting real client comments (from Cloudflare D1 Pin-to-Comment,
 * Demo /gop-y page, Firestore demoFeedbacks, and Admin Zalo notes) into a ready-to-paste
 * AI Studio Refinement Blueprint `.md` (`refine-demo-<slug>-v<N>-aistudio.md`).
 */
export function generateAiStudioRefinementMd(params: {
  record: SubmittedRecord;
  formData: IdeaFormData;
  projectSlug: string;
  demoLiveUrl: string;
  productionUrl: string;
  roundNumber: number;
  feedbackItems: UnifiedClientFeedbackItem[];
  adminDirective?: string;
}): string {
  const {
    record,
    formData,
    projectSlug,
    demoLiveUrl,
    productionUrl,
    roundNumber,
    feedbackItems,
    adminDirective = '',
  } = params;
  const slug = sanitizeCloudflareProjectSlug(projectSlug);
  const brand = (formData.brandName || formData.fullName || slug).trim();
  const safeRound = Math.max(2, Math.floor(roundNumber || 2));

  const priorityRank = (p: UnifiedClientFeedbackItem['priority']) =>
    p === 'high' ? 0 : p === 'medium' ? 1 : 2;
  const sorted = [...feedbackItems].sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority));

  const priorityLabelVi = (p: UnifiedClientFeedbackItem['priority']) =>
    p === 'high' ? 'P0 - GẤP / ƯU TIÊN CAO' : p === 'medium' ? 'P1 - CẦN CHỈNH' : 'P2 - GỢI Ý TỐI ƯU';

  const sourceLabelVi = (s: UnifiedClientFeedbackItem['source']) =>
    s === 'd1_pin'
      ? 'Comment ghim trực tiếp trên Demo'
      : s === 'firestore_demo'
        ? 'Phản hồi từ Trang Demo'
        : 'Ghi chú tổng hợp từ Admin/Zalo';

  const lines: string[] = [
    `# YÊU CẦU TINH CHỈNH DEMO ĐỢT v${safeRound} — ${brand.toUpperCase()} (\`${slug}\`)`,
    '',
    `> **Mã hồ sơ khách hàng:** \`${record.requestCode}\` · **Khách hàng:** ${formData.fullName || brand}`,
    `> **Link Demo hiện tại:** ${demoLiveUrl}`,
    `> **Link Trang Thật dự kiến sau chốt đơn:** ${productionUrl}`,
    `> **Tổng số điểm góp ý cần cập nhật đợt v${safeRound}:** ${sorted.length} mục`,
    '',
    '---',
    '',
    '## 1. CHỈ THỊ CHỐNG PHÁ VỠ HỆ THỐNG (ANTI-REGRESSION — BẮT BUỘC)',
    '1. **Chỉnh sửa chính xác theo góp ý khách hàng bên dưới**, KHÔNG tự ý xóa hoặc tái cấu trúc các phần đang chạy ổn định.',
    '2. **Giữ nguyên 100% hạ tầng Cloudflare đã gắn:** `wrangler.jsonc` (`D1`, `KV`, `R2`), `ADMIN_TOKEN`, tài khoản đăng nhập Backend Demo, và bảng `demo_feedbacks`.',
    '3. **Giữ nguyên Module Góp ý & Trang `/gop-y`** để khách tiếp tục nghiệm thu & duyệt chốt đơn sau khi cập nhật đợt này.',
    '4. **Tuyệt đối 100% Code Thuần (ZERO LLM):** Không import `@google/genai`, `openai` hay thư viện Node.js thuần (`fs`, `path`, `os`).',
    '5. **Kiểm tra Responsive 375px + `npm run build` + `tsc --noEmit`** đạt 0 lỗi sau khi sửa xong.',
    '',
    '---',
    '',
    '## 2. DANH SÁCH Ý KIẾN KHÁCH HÀNG & YÊU CẦU TINH CHỈNH (ƯU TIÊN TỪ CAO ĐẾN THẤP)',
    '',
  ];

  if (sorted.length === 0) {
    lines.push(
      '_Chưa có comment tự động nào được chọn — vui lòng bám sát chỉ đạo bổ sung của Admin ở Mục 3 bên dưới._',
      ''
    );
  } else {
    sorted.forEach((item, idx) => {
      const locationParts: string[] = [];
      if (item.pagePath) locationParts.push(`Trang: \`${item.pagePath}\``);
      if (item.sectionLabel) locationParts.push(`Vùng: ${item.sectionLabel}`);
      if (typeof item.coordXPct === 'number' && typeof item.coordYPct === 'number') {
        locationParts.push(`Tọa độ ghim: (${Math.round(item.coordXPct)}%, ${Math.round(item.coordYPct)}%)`);
      }
      if (item.viewportType) locationParts.push(`Thiết bị: ${item.viewportType}`);

      lines.push(
        `### ${String(idx + 1).padStart(2, '0')}. [${priorityLabelVi(item.priority)}] — Loại: ${item.category.toUpperCase()}`,
        `- **Nguồn:** ${sourceLabelVi(item.source)} · **Người gửi:** ${item.authorName || 'Khách hàng'}`,
        ...(locationParts.length > 0 ? [`- **Vị trí trên Demo:** ${locationParts.join(' · ')}`] : []),
        `- **Nội dung góp ý cần xử lý:**`,
        `  > ${item.comment.replace(/\n+/g, '\n  > ')}`,
        ''
      );
    });
  }

  if (adminDirective.trim()) {
    lines.push(
      '---',
      '',
      '## 3. CHỈ ĐẠO KỸ THUẬT BỔ SUNG TỪ ADMIN',
      '',
      adminDirective.trim(),
      ''
    );
  }

  lines.push(
    '---',
    '',
    '## 4. CHECKLIST NGHIỆM THU & DEPLOY LẠI NGAY SAU KHI AI STUDIO SỬA XONG',
    '1. Đối chiếu từng mục góp ý 01 → ' + String(Math.max(1, sorted.length)).padStart(2, '0') + ' đã được xử lý triệt để trên cả Desktop lẫn Mobile 375px.',
    '2. Xuất báo cáo ngắn gọn liệt kê rõ từng mục đã sửa ở file nào để Admin đối chiếu và nhắn Zalo xác nhận với khách.',
    '3. Lệnh cập nhật bản Demo Live trên Terminal:',
    '```bash',
    'npm run build && npx wrangler deploy',
    '```'
  );

  return lines.join('\n');
}

/**
 * Ready-to-send Zalo message notifying the client that their Refinement Round vN is live.
 */
export function generateClientZaloRefinementUpdateMessage(params: {
  formData: IdeaFormData;
  demoLiveUrl: string;
  roundNumber: number;
  feedbackCount: number;
  highlightNotes?: string[];
  lang?: Language;
}): string {
  const {
    formData,
    demoLiveUrl,
    roundNumber,
    feedbackCount,
    highlightNotes = [],
    lang = 'vi',
  } = params;
  const brand = (formData.brandName || formData.fullName || 'Website').trim();
  const clientName = (formData.fullName || (lang === 'en' ? 'there' : 'anh/chị')).trim();
  const safeRound = Math.max(2, Math.floor(roundNumber || 2));

  if (lang === 'en') {
    return [
      `Hi ${clientName},`,
      '',
      `We have just published Refinement Update **v${safeRound}** for the **${brand}** Demo based on your ${feedbackCount || 'latest'} feedback point(s):`,
      ...highlightNotes.slice(0, 5).map((note, idx) => `${idx + 1}. ${note}`),
      '',
      `Please review the live update here:`,
      `${demoLiveUrl}`,
      '',
      `If you want any further tweaks, simply drop a comment directly on the Demo or reply here. Once everything feels spot-on, we are ready to move to the official production domain!`,
    ].join('\n');
  }

  return [
    `Chào anh/chị ${clientName},`,
    '',
    `Em vừa cập nhật xong bản tinh chỉnh **đợt v${safeRound}** cho bản Demo **${brand}** theo đúng ${feedbackCount > 0 ? `${feedbackCount} góp ý` : 'các yêu cầu'} anh/chị vừa gửi:`,
    ...highlightNotes.slice(0, 5).map((note, idx) => `${idx + 1}. ${note}`),
    '',
    `🌐 Anh/chị bấm xem bản cập nhật mới nhất tại đây (nhớ tải lại trang nếu trình duyệt lưu bộ nhớ đệm):`,
    `${demoLiveUrl}`,
    '',
    `Nếu còn điểm nào muốn tinh chỉnh thêm, anh/chị cứ ghim comment ngay trên trang Demo hoặc nhắn em sửa liền. Nếu bản Demo đã ưng ý hoàn toàn, em sẽ tiến hành chuyển sang tên miền chính thức và bàn giao vận hành cho mình nhé!`,
  ].join('\n');
}

/**
 * Default Gemini Web Analysis Task URL for iterative Demo Upgrade Loops
 * (Copy live Demo URL -> Gemini audit -> export upgrade .md -> AI Studio -> Deploy -> Repeat).
 */
export const DEFAULT_GEMINI_UPGRADE_TASK_URL =
  'https://gemini.google.com/app/f3481b8ea9661b4f?hl=vi';

export interface ProgressiveUpgradeRoundRecord {
  roundNumber: number;
  demoUrl: string;
  focusGoal?: string;
  proposalSummary: string;
  completedAt: string;
}

export function buildProgressiveUpgradeFilename(
  projectSlug: string,
  roundNumber: number
): string {
  const clean = sanitizeCloudflareProjectSlug(projectSlug);
  const safeRound = Math.max(1, Math.floor(roundNumber || 1));
  return `upgrade-demo-${clean}-nangcap-${safeRound}-aistudio.md`;
}

/**
 * STAGE 6 (PROGRESSIVE UPGRADE LOOP — STEP A):
 * Pure-code prompt builder sent to the external Gemini Analysis Task
 * (`https://gemini.google.com/app/f3481b8ea9661b4f?hl=vi`) with the live Demo URL,
 * project context, and previous upgrade rounds so each round progressively levels up
 * the website without repeating earlier recommendations.
 */
export function generateGeminiDemoAnalysisPrompt(params: {
  record: SubmittedRecord;
  formData: IdeaFormData;
  projectSlug: string;
  demoLiveUrl: string;
  productionUrl: string;
  roundNumber: number;
  stackSummaryLine?: string;
  focusGoal?: string;
  previousRounds?: ProgressiveUpgradeRoundRecord[];
}): string {
  const {
    record,
    formData,
    projectSlug,
    demoLiveUrl,
    productionUrl,
    roundNumber,
    stackSummaryLine = 'Cloudflare Workers + Assets + D1 + KV + R2',
    focusGoal = '',
    previousRounds = [],
  } = params;

  const slug = sanitizeCloudflareProjectSlug(projectSlug);
  const brand = (formData.brandName || formData.fullName || slug).trim();
  const safeRound = Math.max(1, Math.floor(roundNumber || 1));

  const roundStrategyVi =
    safeRound === 1
      ? 'Tập trung các điểm nâng cấp tạo khác biệt lớn nhất ngay sau bản Demo đầu tiên: Ấn tượng 5 giây đầu (Hero/CTA), độ mạch lạc bố cục Desktop & Mobile 375px, luồng chuyển đổi cốt lõi (đặt lịch/mua hàng/liên hệ) và hoàn thiện luồng Backend quản trị thật.'
      : safeRound === 2
        ? 'Đẩy chất lượng từ mức "Demo tốt" lên mức "Sẵn sàng chốt đơn Production": tối ưu chiều sâu nghiệp vụ 7/10 (tự động hóa, bảo mật, lọc/tìm kiếm, tốc độ phản hồi KV/D1), micro-copy tăng tin cậy, bằng chứng xã hội, và tối ưu SEO/OpenGraph.'
        : `Đào sâu các chi tiết hoàn thiện tinh xảo ở Vòng Nâng cấp #${safeRound}: gỡ bỏ các điểm ma sát còn sót lại, nâng cấp độ mượt thao tác, hiệu năng tải trang, và hoàn thiện chuẩn bàn giao chính thức sang ${productionUrl}.`;

  const lines: string[] = [
    `# PHÂN TÍCH DEMO LIVE & ĐỀ XUẤT NÂNG CẤP VÒNG #${safeRound} — ${brand.toUpperCase()}`,
    '',
    `- **Link Demo đang chạy (Live URL):** ${demoLiveUrl}`,
    `- **Link Trang thật sau chốt đơn:** ${productionUrl}`,
    `- **Mã hồ sơ / Slug:** \`${record.requestCode}\` · \`${slug}\``,
    `- **Thương hiệu / Lĩnh vực:** ${brand}${formData.industry ? ` (${formData.industry})` : ''}`,
    `- **Hạ tầng Cloudflare hiện tại:** ${stackSummaryLine}`,
    ...(formData.businessSummary
      ? [`- **Mô tả bài toán khách hàng:** ${formData.businessSummary.trim()}`]
      : []),
    '',
    `## MỤC TIÊU TRỌNG TÂM CỦA VÒNG NÂNG CẤP #${safeRound}`,
    roundStrategyVi,
    ...(focusGoal.trim() ? ['', `**Ưu tiên riêng của Admin cho vòng này:** ${focusGoal.trim()}`] : []),
  ];

  if (previousRounds.length > 0) {
    lines.push(
      '',
      '## CÁC VÒNG NÂNG CẤP TRƯỚC ĐÃ TRIỂN KHAI (KHÔNG LẶP LẠI — HÃY PHÁT TRIỂN TIẾP)',
      ...previousRounds.map(
        (r) =>
          `- **Nâng cấp #${r.roundNumber}** (${r.completedAt.slice(0, 10)}): ${r.proposalSummary}`
      )
    );
  }

  lines.push(
    '',
    '## YÊU CẦU ĐẦU RA BẮT BUỘC (XUẤT THÀNH 1 FILE MARKDOWN `.md` ĐỂ COPY THẲNG CHO AI STUDIO)',
    'Hãy truy cập/phân tích kỹ đường link Demo đang chạy ở trên và xuất cho tôi **đúng 1 khối Markdown `.md` hoàn chỉnh** để tôi copy dán thẳng sang Google AI Studio nâng cấp:',
    '1. **Chẩn đoán ngắn gọn (5 điểm mạnh & 5 điểm cần nâng cấp nhất ở hiện trạng Vòng #' +
      safeRound +
      ')** trên cả Giao diện 3/10 (Frontend Desktop/Mobile 375px) và Vận hành 7/10 (Backend, D1/KV/R2, chuyển đổi, bảo mật).',
    '2. **Danh sách hạng mục nâng cấp theo thứ tự ưu tiên `[P0 - Bắt buộc]`, `[P1 - Rất nên làm]`, `[P2 - Tối ưu thêm]`**: mỗi mục ghi rõ **Trang/Component ảnh hưởng**, **Vấn đề hiện tại**, **Thay đổi cụ thể cần code**, và **Tiêu chí kiểm chứng (Done Criteria)**.',
    '3. **Ràng buộc kỹ thuật bắt buộc (phải giữ nguyên trong đề xuất):**',
    '   - 100% Code Thuần (ZERO LLM SDK, không dùng Node.js built-ins như `fs`, `path`, `os`).',
    '   - Giữ nguyên kiến trúc Clean Architecture 3 lớp (`src/core/`, `src/worker/`, `src/client/`) và toàn bộ binding Cloudflare trong `wrangler.jsonc` (`D1`, `KV`, `R2`, `ADMIN_TOKEN`).',
    '   - Không phá vỡ các tính năng đang chạy ổn định, tài khoản đăng nhập Backend Demo và Widget Góp ý `/gop-y`.',
    '4. Kết thúc bằng **Tóm tắt 3 dòng giá trị nâng cấp của Vòng #' +
      safeRound +
      '** để tôi lưu lịch sử tiến hóa cho Vòng #' +
      (safeRound + 1) +
      '.'
  );

  return lines.join('\n');
}

/**
 * STAGE 6 (PROGRESSIVE UPGRADE LOOP — STEP C):
 * Pure-code compiler wrapping Gemini's Markdown upgrade proposal into a hardened,
 * anti-regression AI Studio execution blueprint (`upgrade-demo-<slug>-nangcap-<N>-aistudio.md`).
 */
export function generateAiStudioProgressiveUpgradeMd(params: {
  record: SubmittedRecord;
  formData: IdeaFormData;
  projectSlug: string;
  demoLiveUrl: string;
  productionUrl: string;
  roundNumber: number;
  geminiProposalMd: string;
  focusGoal?: string;
  previousRounds?: ProgressiveUpgradeRoundRecord[];
}): string {
  const {
    record,
    formData,
    projectSlug,
    demoLiveUrl,
    productionUrl,
    roundNumber,
    geminiProposalMd,
    focusGoal = '',
    previousRounds = [],
  } = params;

  const slug = sanitizeCloudflareProjectSlug(projectSlug);
  const brand = (formData.brandName || formData.fullName || slug).trim();
  const safeRound = Math.max(1, Math.floor(roundNumber || 1));
  const trimmedProposal = geminiProposalMd.trim();

  const lines: string[] = [
    `# KẾ HOẠCH NÂNG CẤP TIẾN BỘ — VÒNG #${safeRound} — ${brand.toUpperCase()} (\`${slug}\`)`,
    '',
    `> **Mã hồ sơ:** \`${record.requestCode}\` · **Thương hiệu:** ${brand}`,
    `> **Link Demo hiện tại:** ${demoLiveUrl}`,
    `> **Link Trang thật mục tiêu:** ${productionUrl}`,
    `> **Vòng lặp phát triển:** Nâng cấp #${safeRound} (Tiến bộ dần sau bản Demo đang chạy)`,
    ...(focusGoal.trim() ? [`> **Trọng tâm vòng #${safeRound}:** ${focusGoal.trim()}`] : []),
    '',
    '---',
    '',
    '## 1. CHỈ THỊ CHỐNG PHÁ VỠ HỆ THỐNG (ANTI-REGRESSION — BẮT BUỘC)',
    '1. **Thực thi chính xác các hạng mục nâng cấp của Vòng #' +
      safeRound +
      ' bên dưới**, KHÔNG tự ý xóa tính năng hoặc tái cấu trúc ngoài phạm vi các phần đang vận hành ổn định.',
    '2. **Bảo toàn 100% hạ tầng Cloudflare:** giữ nguyên `wrangler.jsonc` (`D1`, `KV`, `R2`, các Add-ons đã cấu hình), `.github/workflows/deploy-cloudflare.yml`, `ADMIN_TOKEN` và tài khoản đăng nhập Backend Demo.',
    '3. **Bảo toàn Widget Góp ý & Trang `/gop-y`** cùng bảng `demo_feedbacks` để khách hàng và Admin tiếp tục nghiệm thu.',
    '4. **Tuyệt đối 100% Code Thuần (ZERO LLM):** Không import `@google/genai`, `openai` hay thư viện Node.js thuần (`fs`, `path`, `os`, `crypto` của Node).',
    '5. **Clean Architecture & DB an toàn:** Logic thuần đặt trong `src/core/`; mọi bổ sung bảng/cột D1 đều dùng `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE` mở rộng an toàn (không `DROP TABLE`).',
    '6. **Kiểm chứng trước khi hoàn tất:** Chạy `tsc --noEmit` và `npm run build` đạt 0 lỗi, kiểm tra Responsive Mobile 375px và Desktop.',
  ];

  if (previousRounds.length > 0) {
    lines.push(
      '',
      '---',
      '',
      '## 2. LỊCH SỬ CÁC VÒNG NÂNG CẤP ĐÃ HOÀN TẤT (GIỮ NGUYÊN THÀNH QUẢ)',
      ...previousRounds.map(
        (r) =>
          `- **Vòng #${r.roundNumber}** (${r.completedAt.slice(0, 10)}): ${r.proposalSummary}`
      )
    );
  }

  lines.push(
    '',
    '---',
    '',
    `## ${previousRounds.length > 0 ? '3' : '2'}. ĐỀ XUẤT NÂNG CẤP CHI TIẾT TỪ GEMINI (VÒNG #${safeRound})`,
    '',
    trimmedProposal
      ? trimmedProposal
      : '_[Chưa dán nội dung đề xuất `.md` từ Gemini — hãy dán phần phân tích nâng cấp từ Gemini vào ô Bước B rồi copy lại file này cho AI Studio.]_',
    '',
    '---',
    '',
    `## ${previousRounds.length > 0 ? '4' : '3'}. QUY TRÌNH DEPLOY & HOÀN TẤT VÒNG NÂNG CẤP #${safeRound}`,
    '1. Sau khi AI Studio cập nhật xong mã nguồn và build xanh (0 lỗi TypeScript/Vite), bấm **Push to GitHub** để **GitHub Actions / Cloudflare Workers Builds** tự động deploy bản mới.',
    '2. Hoặc chạy nhanh trên Terminal (nếu deploy thủ công):',
    '```bash',
    'npm run build && npx wrangler deploy',
    '```',
    `3. Xác nhận bản live mới tại ${demoLiveUrl}, sau đó quay lại Admin bấm **"Hoàn tất Deploy Nâng cấp #${safeRound} → Mở Vòng #${safeRound + 1}"** để tiếp tục vòng nâng cấp tiếp theo nếu cần.`
  );

  return lines.join('\n');
}

/**
 * Provides the exact `init-cf-project.sh` bash script (from user's standard automation tool)
 * so devs can copy or download it directly from the Admin Workbench if setting up a new machine.
 */
export const INIT_CF_PROJECT_BASH_SCRIPT = `#!/bin/bash
set -e

PROJECT_NAME="$1"
if [ -z "$PROJECT_NAME" ]; then
  read -p "Nhập tên dự án mới (viết liền không dấu, vd: trungtam-nhantri): " PROJECT_NAME
fi

PROJECT_NAME=$(echo "$PROJECT_NAME" | tr '[:upper:]' '[:lower:]' | tr ' ' '-' | tr -cd 'a-z0-9-')
if [ -z "$PROJECT_NAME" ]; then
  echo "❌ Tên dự án không hợp lệ!"
  exit 1
fi

D1_NAME="\${PROJECT_NAME}-db"
KV_TITLE="\${PROJECT_NAME}-kv"
R2_BUCKET="\${PROJECT_NAME}-r2"
ADMIN_TOKEN=$(openssl rand -hex 16)

echo "🚀 Đang khởi tạo hạ tầng Cloudflare cho dự án: $PROJECT_NAME"
D1_OUTPUT=$(npx wrangler d1 create "$D1_NAME" 2>&1)
D1_ID=$(echo "$D1_OUTPUT" | python3 -c "import sys, re; text=sys.stdin.read(); m=re.search(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', text); print(m.group(0) if m else '')")
[ -z "$D1_ID" ] && echo "❌ Lỗi D1_ID: $D1_OUTPUT" && exit 1

KV_OUTPUT=$(npx wrangler kv namespace create "$KV_TITLE" 2>&1)
KV_ID=$(echo "$KV_OUTPUT" | python3 -c "import sys, re; text=sys.stdin.read(); m=re.search(r'\\"?id\\"?\\s*[:=]\\s*\\"([0-9a-f]{32})\\"', text); print(m.group(1) if m else '')")
[ -z "$KV_ID" ] && echo "❌ Lỗi KV_ID: $KV_OUTPUT" && exit 1

npx wrangler r2 bucket create "$R2_BUCKET"

mkdir -p "$PROJECT_NAME"
echo "ADMIN_TOKEN=\\"$ADMIN_TOKEN\\"" > "\${PROJECT_NAME}/.dev.vars"
echo "✅ D1 ID: $D1_ID"
echo "✅ KV ID: $KV_ID"
echo "✅ R2 Bucket: $R2_BUCKET"
echo "🔑 ADMIN_TOKEN: $ADMIN_TOKEN"
`;
