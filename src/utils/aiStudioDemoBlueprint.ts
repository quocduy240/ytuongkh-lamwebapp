/**
 * 100% PURE DETERMINISTIC ENGINE (ZERO-LLM / ZERO AI SDK / ZERO NODE BUILT-INS)
 *
 * Converts collected client intake briefs into:
 *  1) `demo-<project-slug>-aistudio-cloudflare.md` — Full-Stack Clean Architecture +
 *     Zero-LLM + 6-Pillar QA Audit specification ready for Google AI Studio.
 *  2) Parallel Cloudflare provisioning CLI (`init-cf-project <slug>`) + Regex auto-parser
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
  includeZeroLlmRule?: boolean;
  includeQaChecklist?: boolean;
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
 * Deterministic slug normalizer matching Cloudflare Workers & `init-cf-project` rules:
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
  const clean = sanitizeCloudflareProjectSlug(projectSlug);
  return `demo-${clean}-aistudio-cloudflare.md`;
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
 * from pasted `init-cf-project` terminal logs OR `CLOUDFLARE_BLUEPRINT.md`.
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
    baseDomain = 'duyvo.win',
  } = params;

  const slug = sanitizeCloudflareProjectSlug(params.projectSlug);
  const d1Name = infra?.d1Name?.trim() || `${slug}-db`;
  const d1Id = infra?.d1Id?.trim() || `<D1_ID_SE_CAP_NHAT_SAU_LENH_INIT_CF_PROJECT>`;
  const kvId = infra?.kvId?.trim() || `<KV_ID_SE_CAP_NHAT_SAU_LENH_INIT_CF_PROJECT>`;
  const r2Bucket = infra?.r2Bucket?.trim() || `${slug}-r2`;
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

  const selectedDomainFeatures = (params.domainFeatures || []).filter((f) => f.selected);

  const lines: string[] = [
    `# BẢN THIẾT KẾ XÂY DỰNG DEMO FULL-STACK CLOUDFLARE — ${brandName.toUpperCase()}`,
    `> **File:** \`${buildDemoBlueprintFilename(slug)}\` | **Mã hồ sơ:** \`${record.requestCode}\` | **Slug Cloudflare:** \`${slug}\``,
    `> **Chế độ sinh file:** 100% Code Thuần (Deterministic — 0 AI Token) · **Hạ tầng đích:** Cloudflare Workers + Static Assets + D1 + KV + R2`,
    '',
    '---',
    '',
  ];

  if (includeZeroLlmRule) {
    lines.push(
      '## 1. SYSTEM RULE BẮT BUỘC: 100% CODE THUẦN (ZERO-LLM / DETERMINISTIC-FIRST)',
      '',
      'Bạn là **Senior Full-Stack Architect & Cloudflare Edge Engineer**. Khi xây dựng bản Demo Website/WebApp cho khách hàng bên dưới, **TUYỆT ĐỐI TUÂN THỦ** các luật cứng sau:',
      '',
      '### 1.1. CẤM TUYỆT ĐỐI (STRICT PROHIBITIONS)',
      '- **KHÔNG GỌI AI / LLM TRONG MÃ NGUỒN DEMO:** Cấm import `@google/genai`, `google-generativeai`, `openai`, Anthropic SDK hay bất kỳ thư viện LLM/AI Agent nào.',
      '- **KHÔNG YÊU CẦU `GEMINI_API_KEY`:** Sản phẩm Demo phải chạy hoàn hảo 100% không cần khóa API AI, chi phí token = `0đ`, độ trễ phản hồi `< 50ms`.',
      '- **KHÔNG IMPORT NODE.JS THUẦN:** Vì chạy trực tiếp trên Cloudflare Workers Edge Runtime, tuyệt đối không dùng `fs`, `path`, `os`, `child_process`. Chỉ dùng Web Standard APIs (`fetch`, `Request`, `Response`, `URL`, `crypto.subtle`, `crypto.randomUUID`).',
      '',
      '### 1.2. TIÊU CHUẨN KIẾN TRÚC SẠCH (CLEAN ARCHITECTURE — TIẾT KIỆM & BỀN VỮNG)',
      '- **Tách lớp rõ ràng (Strict Dependency Direction):**',
      '  - `src/core/` — 100% TypeScript thuần (schema validation, tính toán giá/lịch, chuẩn hóa input, quy tắc nghiệp vụ, không import React/DOM hay Workers runtime).',
      '  - `src/worker.ts` — Cloudflare Workers Edge Router (REST API `/api/*`, Auth, D1 SQL tham số hóa `?`, KV Cache read-through + invalidation, R2 upload/serve, fallback `env.ASSETS.fetch(request)`).',
      '  - `src/components/` & `src/pages/` — Giao diện React + Tailwind CSS hiện đại, Full Responsive (ưu tiên trải nghiệm mượt mà trên Smartphone), tách biệt rõ **Frontend Khách hàng** và **Backend Quản trị (`/admin`)**.',
      '- **Tự kiểm chứng trước khi xuất mã:** Mọi thao tác CRUD, tìm kiếm, lọc, đặt lịch/đặt hàng, đăng nhập Backend, upload ảnh R2 đều là thuật toán tất định (deterministic), lặp lại kết quả 100% nhất quán ngay cả khi ngắt mạng tới mọi nhà cung cấp AI.',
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
          '### 2.3. Tính năng chuyên sâu đã được Quản trị viên phê duyệt đưa vào Demo',
          ...selectedDomainFeatures.map(
            (feat) => `- **[${feat.priority.toUpperCase()}] ${feat.title}:** ${feat.businessImpact} *(Gợi ý kỹ thuật: ${feat.implementationHint})*`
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
    '---',
    '',
    '## 4. KHUNG HẠ TẦNG CLOUDFLARE FULL-STACK (TƯƠNG THÍCH `init-cf-project`)',
    '',
    '> **Quy trình làm việc song song:** Trong lúc AI Studio đang build ứng dụng theo file này, lập trình viên sẽ chạy lệnh `init-cf-project ' +
      slug +
      '` để khởi tạo thật D1, KV, R2 trên Cloudflare rồi dán ID thật ở bước tiếp theo.',
    '',
    '### 4.1. Thông số tài nguyên Cloudflare',
    '```yaml',
    `PROJECT_NAME: "${slug}"`,
    `D1_NAME: "${d1Name}"`,
    `D1_ID: "${d1Id}"`,
    `KV_TITLE: "${slug}-kv"`,
    `KV_ID: "${kvId}"`,
    `R2_BUCKET: "${r2Bucket}"`,
    `TARGET_DEMO_URL: "${infra?.demoLiveUrl?.trim() || `https://${slug}.${baseDomain}`}"`,
    '```',
    '',
    '### 4.2. File `wrangler.jsonc`',
    '```jsonc',
    '{',
    '  "$schema": "node_modules/wrangler/config-schema.json",',
    `  "name": "${slug}",`,
    '  "main": "src/worker.ts",',
    '  "compatibility_date": "2026-12-01",',
    '  "compatibility_flags": ["nodejs_compat"],',
    '  "assets": {',
    '    "directory": "./dist",',
    '    "binding": "ASSETS",',
    '    "not_found_handling": "single-page-application"',
    '  },',
    '  "d1_databases": [',
    '    {',
    '      "binding": "DB",',
    `      "database_name": "${d1Name}",`,
    `      "database_id": "${d1Id}"`,
    '    }',
    '  ],',
    '  "kv_namespaces": [',
    '    {',
    '      "binding": "KV",',
    `      "id": "${kvId}"`,
    '    }',
    '  ],',
    '  "r2_buckets": [',
    '    {',
    '      "binding": "R2",',
    `      "bucket_name": "${r2Bucket}"`,
    '    }',
    '  ]',
    '}',
    '```',
    '',
    '### 4.3. File `package.json` (Chuẩn Cloudflare Workers + Vite + React 19)',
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
    `    "db:init": "wrangler d1 execute ${d1Name} --remote --file=./schema.sql"`,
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
    '### 4.4. File `schema.sql` (Khởi tạo D1 + Bảng nghiệp vụ theo ngành)',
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
    domainSchema.extraTablesSql,
    '```',
    '',
    '### 4.5. Chuẩn `src/worker.ts` (Clean Architecture + Constant-Time Auth + KV Cache + Safe R2)',
    '```typescript',
    'export interface Env {',
    '  ASSETS: Fetcher;',
    '  DB: D1Database;',
    '  KV: KVNamespace;',
    '  R2: R2Bucket;',
    '  ADMIN_TOKEN: string;',
    '  DEMO_LOGIN_ID?: string;',
    '  DEMO_LOGIN_PASS?: string;',
    '}',
    '',
    '// Yêu cầu triển khai trong src/worker.ts:',
    '// 1. Constant-time comparison cho Bearer ADMIN_TOKEN và kiểm tra Demo Login (Email/SĐT + Pass)',
    '// 2. Mọi truy vấn D1 dùng .prepare(...).bind(...) chống SQL Injection tuyệt đối',
    '// 3. GET /api/items đọc từ env.KV ("cache:items:all", TTL 300s) trước khi query env.DB',
    '// 4. Mọi lệnh POST/PUT/DELETE xóa cache KV bằng ctx.waitUntil(env.KV.delete("cache:items:all"))',
    '// 5. POST /api/upload kiểm tra loại ảnh (JPEG/PNG/WebP), kích thước <= 2MB, lưu R2 trả về /api/files/<key>',
    '// 6. GET /api/files/* kiểm tra regex đường dẫn an toàn chống Path Traversal, set Cache-Control immutable',
    '// 7. Tự động chạy seed dữ liệu mẫu theo ngành nếu bảng trống trong lần truy cập đầu tiên',
    '// 8. Mọi route không phải /api/* chuyển về env.ASSETS.fetch(request)',
    '```',
    ''
  );

  if (includeQaChecklist) {
    lines.push(
      '---',
      '',
      '## 5. RÀNG BUỘC KIỂM THỬ TOÀN DIỆN 6 TRỤ CỘT TRƯỚC KHI XUẤT MÃ',
      '',
      'Trước khi hoàn tất mã nguồn, bắt buộc tự kiểm tra theo **6 Trụ Cột Senior QA & Solutions Architect**:',
      '1. **Core Flows & Smoke Test:** Biên dịch `tsc --noEmit` & `vite build` 0 lỗi; đủ luồng Frontend + Đăng nhập Backend + CRUD + Upload R2.',
      '2. **Edge Cases & Async States:** Validate mọi input rỗng/ký tự đặc biệt/file quá cỡ; có trạng thái `Loading`, chống double-submit (disable nút khi đang gửi), bắt lỗi thân thiện không màn hình trắng.',
      '3. **OWASP Security Audit:** Không hardcode secret xuống Frontend; chống XSS/SQLi/Path Traversal; mọi endpoint ghi (`POST/PUT/DELETE`) bắt buộc qua xác thực phía Worker; riêng form liên hệ/đặt lịch công khai có giới hạn độ dài & rate-limit cơ bản.',
      '4. **Performance & Caching:** Ảnh nén nhẹ + lazy-load; tận dụng Cloudflare KV Cache cho API đọc công khai; không re-render thừa.',
      '5. **UI/UX & Accessibility (Mobile-First):** Không tràn chữ/vỡ layout trên màn hình 375px; mọi nút cảm ứng `>= 44px`; ảnh có `alt` đầy đủ; độ tương phản dễ đọc.',
      '6. **Clean Code & Maintainability:** Chia rõ `src/core/`, `src/worker.ts`, `src/components/`; không code chết; log lỗi rõ ràng ở Backend.',
      '',
      '---',
      '',
      '## 6. YÊU CẦU BÀN GIAO NGAY TỪ AI STUDIO',
      '1. Xây dựng đầy đủ toàn bộ mã nguồn hoàn chỉnh (không viết placeholder `// ...`).',
      '2. Đảm bảo chạy thử mượt trên chế độ Preview (có fallback dữ liệu mẫu khi chạy local chưa gắn D1) và sẵn sàng deploy 1 lệnh lên Cloudflare Workers khi nhận đủ `D1_ID`, `KV_ID`, `R2_BUCKET` ở lượt tiếp theo.'
    );
  }

  return lines.join('\n');
}

/**
 * STAGE 2: Follow-up Prompt pasted into AI Studio right after Dev finishes `init-cf-project <slug>`.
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
    `Tôi đã chạy xong lệnh \`init-cf-project ${slug}\` trên Cloudflare. Hãy cập nhật ngay cấu hình hạ tầng thật cho bản Demo **${brandName}** để sẵn sàng deploy:`,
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
    '### 2. YÊU CẦU CẬP NHẬT NGAY (100% CODE THUẦN — ZERO LLM)',
    `1. Cập nhật chính xác \`wrangler.jsonc\` với \`name: "${slug}"\`, \`database_name: "${d1Name}"\`, \`database_id: "${d1Id}"\`, \`kv_namespaces[0].id: "${kvId}"\`, \`r2_buckets[0].bucket_name: "${r2Bucket}"\`.`,
    `2. Cập nhật script \`"db:init"\` trong \`package.json\` thành: \`wrangler d1 execute ${d1Name} --remote --file=./schema.sql\`.`,
    '3. Trong `src/worker.ts`:',
    '   - Xác thực `Authorization: Bearer <token>` khớp `env.ADMIN_TOKEN` (so sánh constant-time).',
    `   - Đồng thời hỗ trợ đăng nhập Demo theo ngữ cảnh khách hàng tại \`POST /api/auth/verify\` với tài khoản \`${credentials.loginIdentifier}\` + mật khẩu \`${credentials.demoPassword}\` (ưu tiên đọc từ \`env.DEMO_LOGIN_ID\` / \`env.DEMO_LOGIN_PASS\` nếu có) để trả về session token hợp lệ cho khách tự trải nghiệm CRUD D1 & Upload ảnh R2.`,
    '   - Đảm bảo không còn bất kỳ import Node.js thuần (`fs`, `path`, `os`) hay AI SDK nào.',
    '4. Kiểm tra lại `npm run build` và `npx tsc --noEmit` đạt 0 lỗi để tôi push GitHub & chạy `npx wrangler deploy`.',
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
    `# 1. Cài dependencies & Build Frontend`,
    `npm install && npm run build`,
    '',
    `# 2. Khởi tạo bảng D1 trên Cloudflare Production`,
    `npx wrangler d1 execute ${d1Name} --remote --file=./schema.sql`,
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
    `3) Ghi chú lại 1–2 điểm anh/chị muốn tinh chỉnh thêm (bố cục, màu sắc, tính năng vận hành) để em hoàn thiện sát nhất với quy trình thực tế của mình.`,
    '',
    `Bản Demo hoàn toàn miễn phí và mở trải nghiệm trong ${ttlDays} ngày (có thể gia hạn thêm). Anh/chị cứ xem thoải mái rồi nhắn em cảm nhận nhé!`,
  ].join('\n');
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
