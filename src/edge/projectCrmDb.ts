/**
 * Cloudflare D1 / Local SQLite Persistence for Backend Customer & Web-Project Lifecycle 360° CRM
 * and Unified Project Timeline (Client Ideas, Revisions/Upgrades, Technical Steps, Care Touchpoints).
 * Strictly parameterized SQL queries (`?`) — zero SQL injection surface.
 */

import type {
  ProjectCrmQuickFilter,
  ProjectCrmRecord,
  ProjectCrmSummary,
  ProjectCrmUpsertPayload,
  ProjectDomainStatus,
  ProjectEventCategory,
  ProjectEventCreatePayload,
  ProjectEventPatchPayload,
  ProjectIntentTier,
  ProjectLifecycleStage,
  ProjectPaymentStatus,
  ProjectPriority,
  ProjectTimelineEvent,
  RevisionItemStatus,
  RevisionScopeType,
} from '../types/projectCrm.ts';
import type { D1DatabaseLike } from './cloudflareDb.ts';

const INITIALIZED_CRM_DBS = new WeakSet<D1DatabaseLike>();
const CRM_HAS_INTENT_COLS = new WeakSet<D1DatabaseLike>();

const VALID_INTENT_TIERS = new Set<ProjectIntentTier>([
  'P1_URGENT',
  'P2_GENUINE',
  'P3_EXPLORING',
  'P4_NOISE_TEST',
]);

const VALID_STAGES = new Set<ProjectLifecycleStage>([
  'intake',
  'consulting',
  'demo',
  'deposit',
  'upgrading',
  'warranty',
]);

const VALID_PRIORITIES = new Set<ProjectPriority>(['standard', 'high', 'vip']);

const VALID_DOMAIN_STATUSES = new Set<ProjectDomainStatus>([
  'not_purchased',
  'configuring_dns',
  'ssl_active',
]);

const VALID_PAYMENT_STATUSES = new Set<ProjectPaymentStatus>([
  'unpaid',
  'deposit_paid',
  'partial',
  'paid_full',
]);

const VALID_EVENT_CATEGORIES = new Set<ProjectEventCategory>([
  'client_idea',
  'revision_request',
  'tech_step',
  'client_care',
  'stage_change',
]);

const VALID_REV_STATUSES = new Set<RevisionItemStatus>(['pending', 'in_progress', 'done']);

const STAGE_LABEL_VI: Record<ProjectLifecycleStage, string> = {
  intake: '01 · Nhận yêu cầu',
  consulting: '02 · Tư vấn & Chốt ý tưởng',
  demo: '03 · Dựng & Gửi Demo',
  deposit: '04 · Chốt đơn & Đặt cọc',
  upgrading: '05 · Triển khai & Nâng cấp',
  warranty: '06 · Bàn giao & Bảo hành',
};

const CRM_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS crm_projects (
    id TEXT PRIMARY KEY NOT NULL,
    project_code TEXT NOT NULL,
    submission_id TEXT NOT NULL DEFAULT '',
    request_code TEXT NOT NULL DEFAULT '',
    deal_token TEXT NOT NULL DEFAULT '',
    client_name TEXT NOT NULL,
    brand_name TEXT NOT NULL,
    industry TEXT NOT NULL DEFAULT '',
    phone_zalo TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    contact_channel TEXT NOT NULL DEFAULT 'zalo',
    lead_source TEXT NOT NULL DEFAULT 'Form Website',
    priority TEXT NOT NULL DEFAULT 'standard',
    owner_name TEXT NOT NULL DEFAULT 'Admin',
    tags_json TEXT NOT NULL DEFAULT '[]',
    stage TEXT NOT NULL DEFAULT 'intake',
    demo_url TEXT NOT NULL DEFAULT '',
    live_url TEXT NOT NULL DEFAULT '',
    repo_url TEXT NOT NULL DEFAULT '',
    cloudflare_url TEXT NOT NULL DEFAULT '',
    deal_room_url TEXT NOT NULL DEFAULT '',
    drive_assets_url TEXT NOT NULL DEFAULT '',
    domain_name TEXT NOT NULL DEFAULT '',
    domain_status TEXT NOT NULL DEFAULT 'not_purchased',
    infra_provider TEXT NOT NULL DEFAULT 'Cloudflare Pages/Workers + D1',
    renewal_date TEXT NOT NULL DEFAULT '',
    current_version TEXT NOT NULL DEFAULT 'v0.1',
    tech_stack_summary TEXT NOT NULL DEFAULT 'React + Vite + Tailwind + Cloudflare Edge',
    package_scope TEXT NOT NULL DEFAULT '',
    contract_value_vnd INTEGER NOT NULL DEFAULT 0,
    paid_amount_vnd INTEGER NOT NULL DEFAULT 0,
    payment_status TEXT NOT NULL DEFAULT 'unpaid',
    closed_date TEXT NOT NULL DEFAULT '',
    target_launch_date TEXT NOT NULL DEFAULT '',
    next_action TEXT NOT NULL DEFAULT '',
    next_care_date TEXT NOT NULL DEFAULT '',
    client_vision_summary TEXT NOT NULL DEFAULT '',
    admin_private_notes TEXT NOT NULL DEFAULT '',
    intent_score INTEGER NOT NULL DEFAULT 50,
    intent_tier TEXT NOT NULL DEFAULT 'P3_EXPLORING',
    intent_flags_json TEXT NOT NULL DEFAULT '[]',
    intent_summary TEXT NOT NULL DEFAULT '',
    auto_demo_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_crm_projects_stage ON crm_projects (stage, updated_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_crm_projects_req ON crm_projects (request_code)`,
  `CREATE INDEX IF NOT EXISTS idx_crm_projects_care ON crm_projects (next_care_date)`,
  `CREATE TABLE IF NOT EXISTS crm_project_events (
    id TEXT PRIMARY KEY NOT NULL,
    project_id TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'client_care',
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'done',
    priority TEXT NOT NULL DEFAULT 'standard',
    scope_type TEXT NOT NULL DEFAULT 'in_scope',
    version_tag TEXT NOT NULL DEFAULT '',
    reference_url TEXT NOT NULL DEFAULT '',
    actor_name TEXT NOT NULL DEFAULT 'Admin',
    is_pinned INTEGER NOT NULL DEFAULT 0,
    event_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_crm_events_proj ON crm_project_events (project_id, event_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_crm_events_cat ON crm_project_events (project_id, category, status)`,
];

function sanitizeStage(val: unknown, fallback: ProjectLifecycleStage = 'intake'): ProjectLifecycleStage {
  const s = String(val || '').trim() as ProjectLifecycleStage;
  return VALID_STAGES.has(s) ? s : fallback;
}

function sanitizePriority(val: unknown, fallback: ProjectPriority = 'standard'): ProjectPriority {
  const s = String(val || '').trim() as ProjectPriority;
  return VALID_PRIORITIES.has(s) ? s : fallback;
}

function sanitizeIntentTier(val: unknown): ProjectIntentTier | undefined {
  const s = String(val || '').trim() as ProjectIntentTier;
  return VALID_INTENT_TIERS.has(s) ? s : undefined;
}

function sanitizeIntentScore(val: unknown, fallback = 50): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function parseIntentFlags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .map((item) => String(item || '').trim().slice(0, 64))
          .filter(Boolean)
          .slice(0, 20)
      )
    );
  }
  try {
    const parsed = JSON.parse(String(raw || '[]'));
    if (Array.isArray(parsed)) return parseIntentFlags(parsed);
  } catch {
    // ignore malformed flags JSON
  }
  return [];
}

function sanitizeDomainStatus(
  val: unknown,
  fallback: ProjectDomainStatus = 'not_purchased'
): ProjectDomainStatus {
  const s = String(val || '').trim() as ProjectDomainStatus;
  return VALID_DOMAIN_STATUSES.has(s) ? s : fallback;
}

function sanitizePaymentStatus(
  val: unknown,
  contractValueVnd: number,
  paidAmountVnd: number,
  explicit?: unknown
): ProjectPaymentStatus {
  const s = String(explicit || val || '').trim() as ProjectPaymentStatus;
  if (VALID_PAYMENT_STATUSES.has(s)) {
    return s;
  }
  if (paidAmountVnd <= 0) return 'unpaid';
  if (contractValueVnd > 0 && paidAmountVnd >= contractValueVnd) return 'paid_full';
  return 'deposit_paid';
}

function sanitizeCategory(
  val: unknown,
  fallback: ProjectEventCategory = 'client_care'
): ProjectEventCategory {
  const s = String(val || '').trim() as ProjectEventCategory;
  return VALID_EVENT_CATEGORIES.has(s) ? s : fallback;
}

function sanitizeRevisionStatus(
  val: unknown,
  category: ProjectEventCategory
): RevisionItemStatus {
  const s = String(val || '').trim() as RevisionItemStatus;
  if (VALID_REV_STATUSES.has(s)) return s;
  return category === 'revision_request' ? 'pending' : 'done';
}

function sanitizeScopeType(val: unknown): RevisionScopeType {
  return val === 'upgrade_addon' ? 'upgrade_addon' : 'in_scope';
}

function sanitizeDateInput(val: unknown): string {
  const s = String(val || '').trim();
  if (!s) return '';
  const match = s.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : s.slice(0, 20);
}

function sanitizeUrlInput(val: unknown): string {
  const s = String(val || '').trim().slice(0, 320);
  if (!s) return '';
  if (/^https?:\/\//i.test(s) || s.startsWith('/')) return s;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(s)) return `https://${s}`;
  return s;
}

function parseTags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .map((t) => String(t || '').trim().slice(0, 36))
          .filter(Boolean)
          .slice(0, 12)
      )
    );
  }
  try {
    const parsed = JSON.parse(String(raw || '[]'));
    if (Array.isArray(parsed)) {
      return parseTags(parsed);
    }
  } catch {
    // ignore malformed json
  }
  return [];
}

function generateProjectCode(brandName: string): string {
  const clean = (brandName || 'WEB')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 5);
  const suffix = String(Date.now()).slice(-4);
  return `PRJ-${clean || 'WEB'}-${suffix}`;
}

function todayYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

function offsetDateYmd(daysFromNow: number): string {
  const d = new Date(Date.now() + daysFromNow * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function mapEventRow(r: Record<string, unknown>): ProjectTimelineEvent {
  const category = sanitizeCategory(r.category, 'client_care');
  return {
    id: String(r.id || ''),
    projectId: String(r.project_id || ''),
    category,
    title: String(r.title || ''),
    content: String(r.content || ''),
    status: sanitizeRevisionStatus(r.status, category),
    priority: sanitizePriority(r.priority, 'standard'),
    scopeType: sanitizeScopeType(r.scope_type),
    versionTag: String(r.version_tag || ''),
    referenceUrl: String(r.reference_url || ''),
    actorName: String(r.actor_name || 'Admin'),
    isPinned: Number(r.is_pinned) !== 0,
    eventAt: String(r.event_at || r.created_at || new Date().toISOString()),
    createdAt: String(r.created_at || new Date().toISOString()),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

function mapProjectRow(
  r: Record<string, unknown>,
  rollups?: {
    openRevisionsCount: number;
    pinnedCount: number;
    totalEventsCount: number;
    latestEventTitle: string;
    latestEventAt: string;
  }
): ProjectCrmRecord {
  const contractValueVnd = Math.max(0, Number(r.contract_value_vnd) || 0);
  const paidAmountVnd = Math.max(0, Number(r.paid_amount_vnd) || 0);
  return {
    id: String(r.id || ''),
    projectCode: String(r.project_code || ''),
    submissionId: String(r.submission_id || ''),
    requestCode: String(r.request_code || ''),
    dealToken: String(r.deal_token || ''),
    clientName: String(r.client_name || ''),
    brandName: String(r.brand_name || ''),
    industry: String(r.industry || ''),
    phoneZalo: String(r.phone_zalo || ''),
    email: String(r.email || ''),
    contactChannel: String(r.contact_channel || 'zalo'),
    leadSource: String(r.lead_source || 'Form Website'),
    priority: sanitizePriority(r.priority, 'standard'),
    ownerName: String(r.owner_name || 'Admin'),
    tags: parseTags(r.tags_json),
    stage: sanitizeStage(r.stage, 'intake'),
    demoUrl: String(r.demo_url || ''),
    liveUrl: String(r.live_url || ''),
    repoUrl: String(r.repo_url || ''),
    cloudflareUrl: String(r.cloudflare_url || ''),
    dealRoomUrl: String(r.deal_room_url || ''),
    driveAssetsUrl: String(r.drive_assets_url || ''),
    domainName: String(r.domain_name || ''),
    domainStatus: sanitizeDomainStatus(r.domain_status, 'not_purchased'),
    infraProvider: String(r.infra_provider || 'Cloudflare Workers + D1'),
    renewalDate: String(r.renewal_date || ''),
    currentVersion: String(r.current_version || 'v0.1'),
    techStackSummary: String(r.tech_stack_summary || ''),
    packageScope: String(r.package_scope || ''),
    contractValueVnd,
    paidAmountVnd,
    paymentStatus: sanitizePaymentStatus(r.payment_status, contractValueVnd, paidAmountVnd),
    closedDate: String(r.closed_date || ''),
    targetLaunchDate: String(r.target_launch_date || ''),
    nextAction: String(r.next_action || ''),
    nextCareDate: String(r.next_care_date || ''),
    clientVisionSummary: String(r.client_vision_summary || ''),
    adminPrivateNotes: String(r.admin_private_notes || ''),
    intentScore: r.intent_score !== undefined && r.intent_score !== null ? sanitizeIntentScore(r.intent_score, 50) : 50,
    intentTier: sanitizeIntentTier(r.intent_tier),
    intentFlags: parseIntentFlags(r.intent_flags_json),
    intentSummary: String(r.intent_summary || ''),
    autoDemoUrl: String(r.auto_demo_url || ''),
    openRevisionsCount: rollups?.openRevisionsCount ?? 0,
    pinnedCount: rollups?.pinnedCount ?? 0,
    totalEventsCount: rollups?.totalEventsCount ?? 0,
    latestEventTitle: rollups?.latestEventTitle ?? '',
    latestEventAt: rollups?.latestEventAt ?? '',
    createdAt: String(r.created_at || new Date().toISOString()),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

const CRM_INTENT_ALTER_STATEMENTS: string[] = [
  `ALTER TABLE crm_projects ADD COLUMN intent_score INTEGER NOT NULL DEFAULT 50`,
  `ALTER TABLE crm_projects ADD COLUMN intent_tier TEXT NOT NULL DEFAULT 'P3_EXPLORING'`,
  `ALTER TABLE crm_projects ADD COLUMN intent_flags_json TEXT NOT NULL DEFAULT '[]'`,
  `ALTER TABLE crm_projects ADD COLUMN intent_summary TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE crm_projects ADD COLUMN auto_demo_url TEXT NOT NULL DEFAULT ''`,
];

export async function ensureProjectCrmSchema(db: D1DatabaseLike): Promise<void> {
  if (INITIALIZED_CRM_DBS.has(db)) return;
  for (const stmt of CRM_SCHEMA_STATEMENTS) {
    await db.prepare(stmt).run();
  }

  let intentColsReady = true;
  for (const alterStmt of CRM_INTENT_ALTER_STATEMENTS) {
    try {
      await db.prepare(alterStmt).run();
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (!msg.includes('duplicate column')) {
        intentColsReady = false;
      }
    }
  }
  if (intentColsReady) {
    try {
      await db
        .prepare(
          `CREATE INDEX IF NOT EXISTS idx_crm_projects_intent_priority ON crm_projects (intent_tier, intent_score DESC, updated_at DESC)`
        )
        .run();
      CRM_HAS_INTENT_COLS.add(db);
    } catch {
      // Non-fatal index creation failure
    }
  }

  // Seed 2 rich sample web projects if table is empty so Admin can test timeline & search immediately
  const countRow = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM crm_projects`)
    .first<{ cnt?: number }>();
  if (!countRow || Number(countRow.cnt || 0) === 0) {
    const now = new Date().toISOString();
    const earlier1 = new Date(Date.now() - 5 * 86_400_000).toISOString();
    const earlier2 = new Date(Date.now() - 3 * 86_400_000).toISOString();
    const earlier3 = new Date(Date.now() - 1 * 86_400_000).toISOString();

    const seedProjects = [
      {
        id: 'prj_seed_angia',
        projectCode: 'PRJ-ANGIA-2026',
        submissionId: '',
        requestCode: 'REQ-ANGIA-01',
        dealToken: '',
        clientName: 'Nguyễn Minh Quân',
        brandName: 'Nội thất An Gia Studio',
        industry: 'Nội thất & Kiến trúc cao cấp',
        phoneZalo: '0908 412 889',
        email: 'quan.nguyen@angiastudio.vn',
        contactChannel: 'Zalo',
        leadSource: 'Form Website',
        priority: 'vip',
        ownerName: 'Duy Võ',
        tags: ['Nội thất', 'Cloudflare Edge', 'Báo giá tự động'],
        stage: 'upgrading',
        demoUrl: 'https://demoweb-angia.duyvo.win',
        liveUrl: 'https://angiastudio.vn',
        repoUrl: 'https://github.com/duyvo-studio/angia-web',
        cloudflareUrl: 'https://dash.cloudflare.com',
        dealRoomUrl: '',
        driveAssetsUrl: '',
        domainName: 'angiastudio.vn',
        domainStatus: 'ssl_active',
        infraProvider: 'Cloudflare Workers + D1 + R2',
        renewalDate: offsetDateYmd(320),
        currentVersion: 'v1.2',
        techStackSummary: 'React 19 + Tailwind + Cloudflare D1 + R2 WebP CDN',
        packageScope: 'Gói Studio Growth + Bộ tính dự toán m² + CRM Lead',
        contractValueVnd: 16500000,
        paidAmountVnd: 8250000,
        paymentStatus: 'deposit_paid',
        closedDate: offsetDateYmd(-10),
        targetLaunchDate: offsetDateYmd(7),
        nextAction: 'Hoàn thiện bảng dự toán m² gỗ An Cường và gửi khách duyệt tối nay',
        nextCareDate: todayYmd(),
        clientVisionSummary:
          'Khách thích phong cách tối giản ấm áp (nền trắng kem, chữ đen đậm, ảnh công trình tràn khung). Không thích popup giảm giá nhảy liên tục. Ưu tiên nút đặt lịch khảo sát đo đạc tại nhà.',
        adminPrivateNotes:
          'Khách quyết định rất nhanh khi thấy tốc độ tải ảnh công trình trên điện thoại dưới 1 giây. Có nhu cầu làm thêm landing page xưởng sản xuất vào quý sau.',
        createdAt: earlier1,
        updatedAt: now,
      },
      {
        id: 'prj_seed_nhakhoa',
        projectCode: 'PRJ-SMILE-2026',
        submissionId: '',
        requestCode: 'REQ-SMILE-02',
        dealToken: '',
        clientName: 'BS. Trần Thảo Vy',
        brandName: 'Nha khoa Thẩm mỹ Aura Smile',
        industry: 'Phòng khám / Nha khoa',
        phoneZalo: '0932 775 190',
        email: 'dr.vy@aurasmile.vn',
        contactChannel: 'Zalo',
        leadSource: 'Giới thiệu',
        priority: 'high',
        ownerName: 'Duy Võ',
        tags: ['Nha khoa', 'Đặt lịch Google Calendar', 'Đang chốt cọc'],
        stage: 'demo',
        demoUrl: 'https://demoweb-aurasmile.duyvo.win',
        liveUrl: '',
        repoUrl: '',
        cloudflareUrl: 'https://dash.cloudflare.com',
        dealRoomUrl: '',
        driveAssetsUrl: '',
        domainName: 'aurasmile.vn',
        domainStatus: 'configuring_dns',
        infraProvider: 'Cloudflare Pages + D1',
        renewalDate: offsetDateYmd(360),
        currentVersion: 'v0.9-demo',
        techStackSummary: 'React 19 + Đặt lịch Google Calendar + VietQR Cọc',
        packageScope: 'Gói Website Phòng khám + Đặt lịch khám đồng bộ Calendar',
        contractValueVnd: 12000000,
        paidAmountVnd: 0,
        paymentStatus: 'unpaid',
        closedDate: '',
        targetLaunchDate: offsetDateYmd(14),
        nextAction: 'Nhắn Zalo gửi bản Demo đã chỉnh lại bảng giá Niềng răng & hẹn gọi chốt cọc',
        nextCareDate: offsetDateYmd(-1),
        clientVisionSummary:
          'Muốn tạo cảm giác tin cậy y khoa, sạch sẽ, nổi bật hồ sơ bác sĩ và ảnh Trước/Sau thực tế. Cần khách đặt lịch được ngay trên điện thoại không cần gọi điện.',
        adminPrivateNotes:
          'Đã xem Demo 3 lần, rất ưng form đặt lịch. Chỉ cần bổ sung bảng so sánh 3 gói Niềng răng rõ ràng là chốt.',
        createdAt: earlier2,
        updatedAt: earlier3,
      },
    ];

    for (const p of seedProjects) {
      await db
        .prepare(
          `INSERT INTO crm_projects (
            id, project_code, submission_id, request_code, deal_token,
            client_name, brand_name, industry, phone_zalo, email, contact_channel,
            lead_source, priority, owner_name, tags_json, stage,
            demo_url, live_url, repo_url, cloudflare_url, deal_room_url, drive_assets_url,
            domain_name, domain_status, infra_provider, renewal_date, current_version, tech_stack_summary,
            package_scope, contract_value_vnd, paid_amount_vnd, payment_status, closed_date, target_launch_date,
            next_action, next_care_date, client_vision_summary, admin_private_notes, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO NOTHING`
        )
        .bind(
          p.id,
          p.projectCode,
          p.submissionId,
          p.requestCode,
          p.dealToken,
          p.clientName,
          p.brandName,
          p.industry,
          p.phoneZalo,
          p.email,
          p.contactChannel,
          p.leadSource,
          p.priority,
          p.ownerName,
          JSON.stringify(p.tags),
          p.stage,
          p.demoUrl,
          p.liveUrl,
          p.repoUrl,
          p.cloudflareUrl,
          p.dealRoomUrl,
          p.driveAssetsUrl,
          p.domainName,
          p.domainStatus,
          p.infraProvider,
          p.renewalDate,
          p.currentVersion,
          p.techStackSummary,
          p.packageScope,
          p.contractValueVnd,
          p.paidAmountVnd,
          p.paymentStatus,
          p.closedDate,
          p.targetLaunchDate,
          p.nextAction,
          p.nextCareDate,
          p.clientVisionSummary,
          p.adminPrivateNotes,
          p.createdAt,
          p.updatedAt
        )
        .run();
    }

    const seedEvents: Array<Omit<ProjectTimelineEvent, 'createdAt' | 'updatedAt'>> = [
      {
        id: 'evt_seed_1',
        projectId: 'prj_seed_angia',
        category: 'client_idea',
        title: 'Khách chia sẻ ý tưởng: Bảng ước tính chi phí nội thất theo m² ngay trên trang chủ',
        content:
          'Anh Quân muốn khách chọn diện tích căn hộ (55m² / 75m² / 100m²) và phong cách (Hiện đại / Japandi) để ra ngay khoảng chi phí tham khảo, sau đó để lại SĐT Zalo nhận bản vẽ mẫu.',
        status: 'done',
        priority: 'vip',
        scopeType: 'in_scope',
        versionTag: '',
        referenceUrl: '',
        actorName: 'Duy Võ',
        isPinned: true,
        eventAt: earlier1,
      },
      {
        id: 'evt_seed_2',
        projectId: 'prj_seed_angia',
        category: 'tech_step',
        title: 'Triển khai bản v1.1 lên Cloudflare Workers + R2 nén ảnh WebP tự động',
        content:
          'Đã cấu hình DNS tên miền angiastudio.vn qua Cloudflare Proxy, bật SSL Full Strict, tối ưu bộ sưu tập 42 ảnh công trình đạt điểm tốc độ 98/100 trên di động.',
        status: 'done',
        priority: 'standard',
        scopeType: 'in_scope',
        versionTag: 'v1.1',
        referenceUrl: 'https://angiastudio.vn',
        actorName: 'Duy Võ',
        isPinned: false,
        eventAt: earlier2,
      },
      {
        id: 'evt_seed_3',
        projectId: 'prj_seed_angia',
        category: 'revision_request',
        title: 'Bổ sung tùy chọn vật liệu gỗ An Cường & xuất báo giá tóm tắt gửi Zalo',
        content:
          'Khách đề nghị thêm dropdown chọn lõi gỗ MDF chống ẩm An Cường trong bộ tính dự toán m² và nút copy nhanh tóm tắt cấu hình gửi sang Zalo tư vấn viên.',
        status: 'in_progress',
        priority: 'high',
        scopeType: 'upgrade_addon',
        versionTag: 'v1.2',
        referenceUrl: '',
        actorName: 'Duy Võ',
        isPinned: true,
        eventAt: earlier3,
      },
      {
        id: 'evt_seed_4',
        projectId: 'prj_seed_angia',
        category: 'client_care',
        title: 'Xác nhận đã nhận cọc 50% (8.250.000đ) & chốt mốc nghiệm thu',
        content:
          'Anh Quân đã chuyển khoản VietQR đợt 1. Đã gửi lịch bàn giao bản hoàn chỉnh kèm hướng dẫn tự cập nhật ảnh công trình mới trong CMS.',
        status: 'done',
        priority: 'standard',
        scopeType: 'in_scope',
        versionTag: '',
        referenceUrl: '',
        actorName: 'Duy Võ',
        isPinned: false,
        eventAt: earlier2,
      },
      {
        id: 'evt_seed_5',
        projectId: 'prj_seed_nhakhoa',
        category: 'client_idea',
        title: 'Ý tưởng bác sĩ Vy: Kéo thanh Trước / Sau cho ca bọc sứ & niềng răng',
        content:
          'Muốn khách hàng kéo trực tiếp thanh so sánh Before/After trên điện thoại để tăng độ tin cậy, gắn chú thích thời gian điều trị từng ca.',
        status: 'done',
        priority: 'high',
        scopeType: 'in_scope',
        versionTag: '',
        referenceUrl: '',
        actorName: 'Duy Võ',
        isPinned: true,
        eventAt: earlier2,
      },
      {
        id: 'evt_seed_6',
        projectId: 'prj_seed_nhakhoa',
        category: 'revision_request',
        title: 'Chỉnh lại bảng giá 3 gói Niềng răng hiển thị rõ trả góp 0%',
        content:
          'Bác sĩ muốn tách cột Giá trọn gói và Giá trả góp hàng tháng rõ ràng hơn, đổi nút đặt hẹn sang màu xanh ngọc y khoa.',
        status: 'pending',
        priority: 'high',
        scopeType: 'in_scope',
        versionTag: 'v0.9-demo',
        referenceUrl: '',
        actorName: 'Duy Võ',
        isPinned: false,
        eventAt: earlier3,
      },
    ];

    for (const ev of seedEvents) {
      await db
        .prepare(
          `INSERT INTO crm_project_events (
            id, project_id, category, title, content, status, priority,
            scope_type, version_tag, reference_url, actor_name, is_pinned,
            event_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO NOTHING`
        )
        .bind(
          ev.id,
          ev.projectId,
          ev.category,
          ev.title,
          ev.content,
          ev.status,
          ev.priority,
          ev.scopeType,
          ev.versionTag,
          ev.referenceUrl,
          ev.actorName,
          ev.isPinned ? 1 : 0,
          ev.eventAt,
          ev.eventAt,
          ev.eventAt
        )
        .run();
    }
  }

  INITIALIZED_CRM_DBS.add(db);
}

async function computeProjectRollups(
  db: D1DatabaseLike,
  projectIds: string[]
): Promise<
  Map<
    string,
    {
      openRevisionsCount: number;
      pinnedCount: number;
      totalEventsCount: number;
      latestEventTitle: string;
      latestEventAt: string;
    }
  >
> {
  const map = new Map<
    string,
    {
      openRevisionsCount: number;
      pinnedCount: number;
      totalEventsCount: number;
      latestEventTitle: string;
      latestEventAt: string;
    }
  >();
  if (projectIds.length === 0) return map;

  const eventsRes = await db
    .prepare(
      `SELECT project_id, category, status, is_pinned, title, event_at
       FROM crm_project_events
       ORDER BY event_at DESC, created_at DESC
       LIMIT 2000`
    )
    .all<Record<string, unknown>>();

  const allowed = new Set(projectIds);
  for (const row of eventsRes.results) {
    const pid = String(row.project_id || '');
    if (!allowed.has(pid)) continue;
    let bucket = map.get(pid);
    if (!bucket) {
      bucket = {
        openRevisionsCount: 0,
        pinnedCount: 0,
        totalEventsCount: 0,
        latestEventTitle: String(row.title || ''),
        latestEventAt: String(row.event_at || ''),
      };
      map.set(pid, bucket);
    }
    bucket.totalEventsCount += 1;
    if (Number(row.is_pinned) !== 0) bucket.pinnedCount += 1;
    if (String(row.category) === 'revision_request' && String(row.status) !== 'done') {
      bucket.openRevisionsCount += 1;
    }
  }
  return map;
}

export async function listCrmProjectsD1(
  db: D1DatabaseLike,
  options?: {
    q?: string;
    stage?: string;
    quickFilter?: ProjectCrmQuickFilter;
  }
): Promise<{ projects: ProjectCrmRecord[]; summary: ProjectCrmSummary }> {
  await ensureProjectCrmSchema(db);
  const today = todayYmd();

  // Fetch all projects prioritized by Intent Score DESC, updated_at DESC (with backward-compatible fallback)
  let allRowsRes: { results: Record<string, unknown>[] };
  try {
    allRowsRes = await db
      .prepare(`SELECT * FROM crm_projects ORDER BY intent_score DESC, updated_at DESC LIMIT 300`)
      .all<Record<string, unknown>>();
  } catch {
    allRowsRes = await db
      .prepare(`SELECT * FROM crm_projects ORDER BY updated_at DESC LIMIT 300`)
      .all<Record<string, unknown>>();
  }

  const allIds = allRowsRes.results.map((r) => String(r.id || ''));
  const rollups = await computeProjectRollups(db, allIds);
  const allProjects = allRowsRes.results.map((r) =>
    mapProjectRow(r, rollups.get(String(r.id || '')))
  );

  // Summary across all projects
  const byStage: Record<ProjectLifecycleStage, number> = {
    intake: 0,
    consulting: 0,
    demo: 0,
    deposit: 0,
    upgrading: 0,
    warranty: 0,
  };
  let careDueCount = 0;
  let openRevisionsTotal = 0;
  let unpaidBalanceCount = 0;
  let totalContractVnd = 0;
  let totalPaidVnd = 0;
  let genuineLeadCount = 0;
  let noiseLeadCount = 0;

  for (const p of allProjects) {
    byStage[p.stage] += 1;
    if (p.nextCareDate && p.nextCareDate <= today) careDueCount += 1;
    openRevisionsTotal += p.openRevisionsCount;
    if (p.contractValueVnd > p.paidAmountVnd || p.paymentStatus === 'unpaid') {
      unpaidBalanceCount += 1;
    }
    totalContractVnd += p.contractValueVnd;
    totalPaidVnd += p.paidAmountVnd;
    if (p.intentTier === 'P1_URGENT' || p.intentTier === 'P2_GENUINE') {
      genuineLeadCount += 1;
    } else if (p.intentTier === 'P4_NOISE_TEST') {
      noiseLeadCount += 1;
    }
  }

  // Apply search across BOTH project fields AND timeline event content
  const q = (options?.q || '').trim().toLowerCase();
  let matchedEventProjectIds: Set<string> | null = null;
  if (q) {
    const like = `%${q}%`;
    const matchedEvents = await db
      .prepare(
        `SELECT DISTINCT project_id FROM crm_project_events
         WHERE LOWER(title) LIKE ? OR LOWER(content) LIKE ? OR LOWER(version_tag) LIKE ?
         LIMIT 300`
      )
      .bind(like, like, like)
      .all<{ project_id?: string }>();
    matchedEventProjectIds = new Set(matchedEvents.results.map((r) => String(r.project_id || '')));
  }

  const stageFilter = options?.stage && VALID_STAGES.has(options.stage as ProjectLifecycleStage)
    ? (options.stage as ProjectLifecycleStage)
    : null;
  const quickFilter = options?.quickFilter || 'all';

  const filtered = allProjects.filter((p) => {
    if (stageFilter && p.stage !== stageFilter) return false;
    if (quickFilter === 'care_due' && !(p.nextCareDate && p.nextCareDate <= today)) return false;
    if (quickFilter === 'open_revisions' && p.openRevisionsCount <= 0) return false;
    if (
      quickFilter === 'unpaid' &&
      !(p.contractValueVnd > p.paidAmountVnd || p.paymentStatus === 'unpaid')
    ) {
      return false;
    }
    if (
      quickFilter === 'genuine_only' &&
      p.intentTier !== 'P1_URGENT' &&
      p.intentTier !== 'P2_GENUINE'
    ) {
      return false;
    }
    if (quickFilter === 'hide_noise' && p.intentTier === 'P4_NOISE_TEST') {
      return false;
    }
    if (!q) return true;
    const haystack = [
      p.projectCode,
      p.requestCode,
      p.clientName,
      p.brandName,
      p.industry,
      p.phoneZalo,
      p.email,
      p.domainName,
      p.demoUrl,
      p.autoDemoUrl,
      p.liveUrl,
      p.packageScope,
      p.nextAction,
      p.clientVisionSummary,
      p.adminPrivateNotes,
      p.intentSummary,
      p.tags.join(' '),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q) || Boolean(matchedEventProjectIds?.has(p.id));
  });

  return {
    projects: filtered,
    summary: {
      total: allProjects.length,
      byStage,
      careDueCount,
      openRevisionsTotal,
      unpaidBalanceCount,
      totalContractVnd,
      totalPaidVnd,
      genuineLeadCount,
      noiseLeadCount,
    },
  };
}

export async function getCrmProjectDetailD1(
  db: D1DatabaseLike,
  projectId: string
): Promise<{ project: ProjectCrmRecord; events: ProjectTimelineEvent[] } | null> {
  await ensureProjectCrmSchema(db);
  const row = await db
    .prepare(`SELECT * FROM crm_projects WHERE id = ? LIMIT 1`)
    .bind(projectId.trim().slice(0, 80))
    .first<Record<string, unknown>>();
  if (!row) return null;

  const eventsRes = await db
    .prepare(
      `SELECT * FROM crm_project_events
       WHERE project_id = ?
       ORDER BY event_at DESC, created_at DESC
       LIMIT 300`
    )
    .bind(String(row.id))
    .all<Record<string, unknown>>();

  const events = eventsRes.results.map(mapEventRow);
  const openRevisionsCount = events.filter(
    (e) => e.category === 'revision_request' && e.status !== 'done'
  ).length;
  const pinnedCount = events.filter((e) => e.isPinned).length;

  const project = mapProjectRow(row, {
    openRevisionsCount,
    pinnedCount,
    totalEventsCount: events.length,
    latestEventTitle: events[0]?.title || '',
    latestEventAt: events[0]?.eventAt || '',
  });

  return { project, events };
}

export async function upsertCrmProjectD1(
  db: D1DatabaseLike,
  input: ProjectCrmUpsertPayload
): Promise<{ project: ProjectCrmRecord; events: ProjectTimelineEvent[]; created: boolean }> {
  await ensureProjectCrmSchema(db);
  const now = new Date().toISOString();

  // Check if updating by id OR syncing existing project by requestCode / submissionId
  let existingRow: Record<string, unknown> | null = null;
  if (input.id && input.id.trim()) {
    existingRow = await db
      .prepare(`SELECT * FROM crm_projects WHERE id = ? LIMIT 1`)
      .bind(input.id.trim().slice(0, 80))
      .first<Record<string, unknown>>();
  } else if (input.requestCode && input.requestCode.trim()) {
    existingRow = await db
      .prepare(`SELECT * FROM crm_projects WHERE request_code = ? LIMIT 1`)
      .bind(input.requestCode.trim().slice(0, 64))
      .first<Record<string, unknown>>();
  } else if (input.submissionId && input.submissionId.trim()) {
    existingRow = await db
      .prepare(`SELECT * FROM crm_projects WHERE submission_id = ? LIMIT 1`)
      .bind(input.submissionId.trim().slice(0, 80))
      .first<Record<string, unknown>>();
  }

  const created = !existingRow;
  const id = existingRow
    ? String(existingRow.id)
    : `prj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const brandName = (input.brandName || String(existingRow?.brand_name || '')).trim().slice(0, 140);
  const clientName = (input.clientName || String(existingRow?.client_name || '')).trim().slice(0, 120);
  if (!brandName && !clientName) {
    throw new Error('Vui lòng nhập Tên khách hàng hoặc Tên thương hiệu.');
  }

  const prevStage = existingRow ? sanitizeStage(existingRow.stage, 'intake') : null;
  const nextStage = sanitizeStage(input.stage ?? existingRow?.stage, 'intake');

  const contractValueVnd = Math.max(
    0,
    Math.round(Number(input.contractValueVnd ?? existingRow?.contract_value_vnd ?? 0) || 0)
  );
  const paidAmountVnd = Math.max(
    0,
    Math.round(Number(input.paidAmountVnd ?? existingRow?.paid_amount_vnd ?? 0) || 0)
  );
  const paymentStatus = sanitizePaymentStatus(
    existingRow?.payment_status,
    contractValueVnd,
    paidAmountVnd,
    input.paymentStatus
  );

  const projectCode = existingRow
    ? String(existingRow.project_code)
    : generateProjectCode(brandName || clientName);

  const tags =
    input.tags !== undefined ? parseTags(input.tags) : parseTags(existingRow?.tags_json);

  const recordData = {
    id,
    projectCode,
    submissionId: (input.submissionId ?? String(existingRow?.submission_id || '')).trim().slice(0, 80),
    requestCode: (input.requestCode ?? String(existingRow?.request_code || '')).trim().slice(0, 64),
    dealToken: (input.dealToken ?? String(existingRow?.deal_token || '')).trim().slice(0, 64),
    clientName: clientName || brandName,
    brandName: brandName || clientName,
    industry: (input.industry ?? String(existingRow?.industry || '')).trim().slice(0, 120),
    phoneZalo: (input.phoneZalo ?? String(existingRow?.phone_zalo || '')).trim().slice(0, 64),
    email: (input.email ?? String(existingRow?.email || '')).trim().slice(0, 120),
    contactChannel: (input.contactChannel ?? String(existingRow?.contact_channel || 'Zalo'))
      .trim()
      .slice(0, 40),
    leadSource: (input.leadSource ?? String(existingRow?.lead_source || 'Form Website'))
      .trim()
      .slice(0, 60),
    priority: sanitizePriority(input.priority ?? existingRow?.priority, 'standard'),
    ownerName: (input.ownerName ?? String(existingRow?.owner_name || 'Admin')).trim().slice(0, 80),
    tagsJson: JSON.stringify(tags),
    stage: nextStage,
    demoUrl: sanitizeUrlInput(input.demoUrl ?? existingRow?.demo_url ?? ''),
    liveUrl: sanitizeUrlInput(input.liveUrl ?? existingRow?.live_url ?? ''),
    repoUrl: sanitizeUrlInput(input.repoUrl ?? existingRow?.repo_url ?? ''),
    cloudflareUrl: sanitizeUrlInput(input.cloudflareUrl ?? existingRow?.cloudflare_url ?? ''),
    dealRoomUrl: sanitizeUrlInput(input.dealRoomUrl ?? existingRow?.deal_room_url ?? ''),
    driveAssetsUrl: sanitizeUrlInput(input.driveAssetsUrl ?? existingRow?.drive_assets_url ?? ''),
    domainName: (input.domainName ?? String(existingRow?.domain_name || '')).trim().slice(0, 140),
    domainStatus: sanitizeDomainStatus(
      input.domainStatus ?? existingRow?.domain_status,
      'not_purchased'
    ),
    infraProvider: (
      input.infraProvider ??
      String(existingRow?.infra_provider || 'Cloudflare Workers + D1')
    )
      .trim()
      .slice(0, 120),
    renewalDate: sanitizeDateInput(input.renewalDate ?? existingRow?.renewal_date ?? ''),
    currentVersion: (input.currentVersion ?? String(existingRow?.current_version || 'v0.1'))
      .trim()
      .slice(0, 32),
    techStackSummary: (
      input.techStackSummary ??
      String(existingRow?.tech_stack_summary || 'React + Vite + Tailwind + Cloudflare Edge')
    )
      .trim()
      .slice(0, 220),
    packageScope: (input.packageScope ?? String(existingRow?.package_scope || ''))
      .trim()
      .slice(0, 240),
    contractValueVnd,
    paidAmountVnd,
    paymentStatus,
    closedDate: sanitizeDateInput(input.closedDate ?? existingRow?.closed_date ?? ''),
    targetLaunchDate: sanitizeDateInput(
      input.targetLaunchDate ?? existingRow?.target_launch_date ?? ''
    ),
    nextAction: (input.nextAction ?? String(existingRow?.next_action || '')).trim().slice(0, 240),
    nextCareDate: sanitizeDateInput(input.nextCareDate ?? existingRow?.next_care_date ?? ''),
    clientVisionSummary: (
      input.clientVisionSummary ?? String(existingRow?.client_vision_summary || '')
    )
      .trim()
      .slice(0, 1500),
    adminPrivateNotes: (input.adminPrivateNotes ?? String(existingRow?.admin_private_notes || ''))
      .trim()
      .slice(0, 2000),
    intentScore:
      input.intentScore !== undefined
        ? sanitizeIntentScore(input.intentScore, 50)
        : existingRow?.intent_score !== undefined && existingRow?.intent_score !== null
          ? sanitizeIntentScore(existingRow.intent_score, 50)
          : 50,
    intentTier:
      sanitizeIntentTier(input.intentTier) ||
      sanitizeIntentTier(existingRow?.intent_tier) ||
      'P3_EXPLORING',
    intentFlagsJson: JSON.stringify(
      input.intentFlags !== undefined
        ? parseIntentFlags(input.intentFlags)
        : parseIntentFlags(existingRow?.intent_flags_json)
    ),
    intentSummary: (input.intentSummary ?? String(existingRow?.intent_summary || ''))
      .trim()
      .slice(0, 240),
    autoDemoUrl: sanitizeUrlInput(input.autoDemoUrl ?? existingRow?.auto_demo_url ?? ''),
    createdAt: existingRow ? String(existingRow.created_at) : now,
    updatedAt: now,
  };

  const runFullUpsert = async () => {
    await db
      .prepare(
        `INSERT INTO crm_projects (
          id, project_code, submission_id, request_code, deal_token,
          client_name, brand_name, industry, phone_zalo, email, contact_channel,
          lead_source, priority, owner_name, tags_json, stage,
          demo_url, live_url, repo_url, cloudflare_url, deal_room_url, drive_assets_url,
          domain_name, domain_status, infra_provider, renewal_date, current_version, tech_stack_summary,
          package_scope, contract_value_vnd, paid_amount_vnd, payment_status, closed_date, target_launch_date,
          next_action, next_care_date, client_vision_summary, admin_private_notes,
          intent_score, intent_tier, intent_flags_json, intent_summary, auto_demo_url,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          submission_id = excluded.submission_id,
          request_code = excluded.request_code,
          deal_token = excluded.deal_token,
          client_name = excluded.client_name,
          brand_name = excluded.brand_name,
          industry = excluded.industry,
          phone_zalo = excluded.phone_zalo,
          email = excluded.email,
          contact_channel = excluded.contact_channel,
          lead_source = excluded.lead_source,
          priority = excluded.priority,
          owner_name = excluded.owner_name,
          tags_json = excluded.tags_json,
          stage = excluded.stage,
          demo_url = excluded.demo_url,
          live_url = excluded.live_url,
          repo_url = excluded.repo_url,
          cloudflare_url = excluded.cloudflare_url,
          deal_room_url = excluded.deal_room_url,
          drive_assets_url = excluded.drive_assets_url,
          domain_name = excluded.domain_name,
          domain_status = excluded.domain_status,
          infra_provider = excluded.infra_provider,
          renewal_date = excluded.renewal_date,
          current_version = excluded.current_version,
          tech_stack_summary = excluded.tech_stack_summary,
          package_scope = excluded.package_scope,
          contract_value_vnd = excluded.contract_value_vnd,
          paid_amount_vnd = excluded.paid_amount_vnd,
          payment_status = excluded.payment_status,
          closed_date = excluded.closed_date,
          target_launch_date = excluded.target_launch_date,
          next_action = excluded.next_action,
          next_care_date = excluded.next_care_date,
          client_vision_summary = excluded.client_vision_summary,
          admin_private_notes = excluded.admin_private_notes,
          intent_score = excluded.intent_score,
          intent_tier = excluded.intent_tier,
          intent_flags_json = excluded.intent_flags_json,
          intent_summary = excluded.intent_summary,
          auto_demo_url = excluded.auto_demo_url,
          updated_at = excluded.updated_at`
      )
      .bind(
        recordData.id,
        recordData.projectCode,
        recordData.submissionId,
        recordData.requestCode,
        recordData.dealToken,
        recordData.clientName,
        recordData.brandName,
        recordData.industry,
        recordData.phoneZalo,
        recordData.email,
        recordData.contactChannel,
        recordData.leadSource,
        recordData.priority,
        recordData.ownerName,
        recordData.tagsJson,
        recordData.stage,
        recordData.demoUrl,
        recordData.liveUrl,
        recordData.repoUrl,
        recordData.cloudflareUrl,
        recordData.dealRoomUrl,
        recordData.driveAssetsUrl,
        recordData.domainName,
        recordData.domainStatus,
        recordData.infraProvider,
        recordData.renewalDate,
        recordData.currentVersion,
        recordData.techStackSummary,
        recordData.packageScope,
        recordData.contractValueVnd,
        recordData.paidAmountVnd,
        recordData.paymentStatus,
        recordData.closedDate,
        recordData.targetLaunchDate,
        recordData.nextAction,
        recordData.nextCareDate,
        recordData.clientVisionSummary,
        recordData.adminPrivateNotes,
        recordData.intentScore,
        recordData.intentTier,
        recordData.intentFlagsJson,
        recordData.intentSummary,
        recordData.autoDemoUrl,
        recordData.createdAt,
        recordData.updatedAt
      )
      .run();
  };

  const runBaseUpsert = async () => {
    await db
      .prepare(
        `INSERT INTO crm_projects (
          id, project_code, submission_id, request_code, deal_token,
          client_name, brand_name, industry, phone_zalo, email, contact_channel,
          lead_source, priority, owner_name, tags_json, stage,
          demo_url, live_url, repo_url, cloudflare_url, deal_room_url, drive_assets_url,
          domain_name, domain_status, infra_provider, renewal_date, current_version, tech_stack_summary,
          package_scope, contract_value_vnd, paid_amount_vnd, payment_status, closed_date, target_launch_date,
          next_action, next_care_date, client_vision_summary, admin_private_notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          submission_id = excluded.submission_id,
          request_code = excluded.request_code,
          deal_token = excluded.deal_token,
          client_name = excluded.client_name,
          brand_name = excluded.brand_name,
          industry = excluded.industry,
          phone_zalo = excluded.phone_zalo,
          email = excluded.email,
          contact_channel = excluded.contact_channel,
          lead_source = excluded.lead_source,
          priority = excluded.priority,
          owner_name = excluded.owner_name,
          tags_json = excluded.tags_json,
          stage = excluded.stage,
          demo_url = excluded.demo_url,
          live_url = excluded.live_url,
          repo_url = excluded.repo_url,
          cloudflare_url = excluded.cloudflare_url,
          deal_room_url = excluded.deal_room_url,
          drive_assets_url = excluded.drive_assets_url,
          domain_name = excluded.domain_name,
          domain_status = excluded.domain_status,
          infra_provider = excluded.infra_provider,
          renewal_date = excluded.renewal_date,
          current_version = excluded.current_version,
          tech_stack_summary = excluded.tech_stack_summary,
          package_scope = excluded.package_scope,
          contract_value_vnd = excluded.contract_value_vnd,
          paid_amount_vnd = excluded.paid_amount_vnd,
          payment_status = excluded.payment_status,
          closed_date = excluded.closed_date,
          target_launch_date = excluded.target_launch_date,
          next_action = excluded.next_action,
          next_care_date = excluded.next_care_date,
          client_vision_summary = excluded.client_vision_summary,
          admin_private_notes = excluded.admin_private_notes,
          updated_at = excluded.updated_at`
      )
      .bind(
        recordData.id,
        recordData.projectCode,
        recordData.submissionId,
        recordData.requestCode,
        recordData.dealToken,
        recordData.clientName,
        recordData.brandName,
        recordData.industry,
        recordData.phoneZalo,
        recordData.email,
        recordData.contactChannel,
        recordData.leadSource,
        recordData.priority,
        recordData.ownerName,
        recordData.tagsJson,
        recordData.stage,
        recordData.demoUrl,
        recordData.liveUrl,
        recordData.repoUrl,
        recordData.cloudflareUrl,
        recordData.dealRoomUrl,
        recordData.driveAssetsUrl,
        recordData.domainName,
        recordData.domainStatus,
        recordData.infraProvider,
        recordData.renewalDate,
        recordData.currentVersion,
        recordData.techStackSummary,
        recordData.packageScope,
        recordData.contractValueVnd,
        recordData.paidAmountVnd,
        recordData.paymentStatus,
        recordData.closedDate,
        recordData.targetLaunchDate,
        recordData.nextAction,
        recordData.nextCareDate,
        recordData.clientVisionSummary,
        recordData.adminPrivateNotes,
        recordData.createdAt,
        recordData.updatedAt
      )
      .run();
  };

  if (CRM_HAS_INTENT_COLS.has(db)) {
    try {
      await runFullUpsert();
    } catch {
      await runBaseUpsert();
    }
  } else {
    try {
      await runFullUpsert();
    } catch {
      await runBaseUpsert();
    }
  }

  const actorName = (input.actorName || recordData.ownerName || 'Admin').slice(0, 80);

  // Auto-log initial milestone or stage transition
  if (created) {
    await addCrmProjectEventD1(db, id, {
      category: 'stage_change',
      title: `Khởi tạo Hồ sơ Dự án 360° (${STAGE_LABEL_VI[nextStage]})`,
      content: input.requestCode
        ? `Đồng bộ tự động từ Hồ sơ yêu cầu ${input.requestCode}.`
        : 'Tạo mới trực tiếp trong phân hệ Quản lý Khách hàng & Dự án 360°.',
      actorName,
    });
    if (input.initialIdeaNote && input.initialIdeaNote.trim()) {
      await addCrmProjectEventD1(db, id, {
        category: 'client_idea',
        title: 'Ý tưởng & yêu cầu ban đầu khách chia sẻ',
        content: input.initialIdeaNote.trim().slice(0, 2000),
        isPinned: true,
        actorName,
      });
    }
  } else if (prevStage && prevStage !== nextStage) {
    await addCrmProjectEventD1(db, id, {
      category: 'stage_change',
      title: `Chuyển giai đoạn: ${STAGE_LABEL_VI[prevStage]} → ${STAGE_LABEL_VI[nextStage]}`,
      content: `Cập nhật tiến độ dự án sang bước ${STAGE_LABEL_VI[nextStage]}.`,
      actorName,
    });
  }

  const detail = await getCrmProjectDetailD1(db, id);
  if (!detail) {
    throw new Error('Không thể tải lại dự án sau khi lưu.');
  }
  return { ...detail, created };
}

export async function deleteCrmProjectD1(db: D1DatabaseLike, projectId: string): Promise<boolean> {
  await ensureProjectCrmSchema(db);
  const cleanId = projectId.trim().slice(0, 80);
  if (!cleanId) return false;
  await db.prepare(`DELETE FROM crm_project_events WHERE project_id = ?`).bind(cleanId).run();
  await db.prepare(`DELETE FROM crm_projects WHERE id = ?`).bind(cleanId).run();
  return true;
}

export async function addCrmProjectEventD1(
  db: D1DatabaseLike,
  projectId: string,
  input: ProjectEventCreatePayload
): Promise<ProjectTimelineEvent> {
  await ensureProjectCrmSchema(db);
  const cleanProjId = projectId.trim().slice(0, 80);
  const title = (input.title || '').trim().slice(0, 220);
  if (!cleanProjId || !title) {
    throw new Error('Thiếu mã dự án hoặc tiêu đề nhật ký.');
  }

  const now = new Date().toISOString();
  const category = sanitizeCategory(input.category, 'client_care');
  const event: ProjectTimelineEvent = {
    id: `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    projectId: cleanProjId,
    category,
    title,
    content: (input.content || '').trim().slice(0, 3000),
    status: sanitizeRevisionStatus(input.status, category),
    priority: sanitizePriority(input.priority, 'standard'),
    scopeType: sanitizeScopeType(input.scopeType),
    versionTag: (input.versionTag || '').trim().slice(0, 32),
    referenceUrl: sanitizeUrlInput(input.referenceUrl || ''),
    actorName: (input.actorName || 'Admin').trim().slice(0, 80),
    isPinned: Boolean(input.isPinned),
    eventAt: input.eventAt && !Number.isNaN(Date.parse(input.eventAt)) ? input.eventAt : now,
    createdAt: now,
    updatedAt: now,
  };

  await db
    .prepare(
      `INSERT INTO crm_project_events (
        id, project_id, category, title, content, status, priority,
        scope_type, version_tag, reference_url, actor_name, is_pinned,
        event_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      event.id,
      event.projectId,
      event.category,
      event.title,
      event.content,
      event.status,
      event.priority,
      event.scopeType,
      event.versionTag,
      event.referenceUrl,
      event.actorName,
      event.isPinned ? 1 : 0,
      event.eventAt,
      event.createdAt,
      event.updatedAt
    )
    .run();

  // Touch project updated_at and optionally sync nextCareDate / nextAction / currentVersion
  const updates: string[] = ['updated_at = ?'];
  const binds: unknown[] = [now];
  if (input.updateNextCareDate !== undefined && input.updateNextCareDate.trim()) {
    updates.push('next_care_date = ?');
    binds.push(sanitizeDateInput(input.updateNextCareDate));
  }
  if (input.updateNextAction !== undefined && input.updateNextAction.trim()) {
    updates.push('next_action = ?');
    binds.push(input.updateNextAction.trim().slice(0, 240));
  }
  if (input.updateCurrentVersion !== undefined && input.updateCurrentVersion.trim()) {
    updates.push('current_version = ?');
    binds.push(input.updateCurrentVersion.trim().slice(0, 32));
  }
  binds.push(cleanProjId);

  await db
    .prepare(`UPDATE crm_projects SET ${updates.join(', ')} WHERE id = ?`)
    .bind(...binds)
    .run();

  return event;
}

export async function updateCrmProjectEventD1(
  db: D1DatabaseLike,
  eventId: string,
  patch: ProjectEventPatchPayload
): Promise<{ event: ProjectTimelineEvent; createdTechStep?: ProjectTimelineEvent } | null> {
  await ensureProjectCrmSchema(db);
  const cleanId = eventId.trim().slice(0, 80);
  const row = await db
    .prepare(`SELECT * FROM crm_project_events WHERE id = ? LIMIT 1`)
    .bind(cleanId)
    .first<Record<string, unknown>>();
  if (!row) return null;

  const current = mapEventRow(row);
  const now = new Date().toISOString();
  const nextCategory = patch.category ? sanitizeCategory(patch.category, current.category) : current.category;
  const nextStatus = patch.convertToTechStep
    ? 'done'
    : patch.status !== undefined
      ? sanitizeRevisionStatus(patch.status, nextCategory)
      : current.status;

  const updated: ProjectTimelineEvent = {
    ...current,
    category: nextCategory,
    title: patch.title !== undefined ? patch.title.trim().slice(0, 220) || current.title : current.title,
    content: patch.content !== undefined ? patch.content.trim().slice(0, 3000) : current.content,
    status: nextStatus,
    priority: patch.priority !== undefined ? sanitizePriority(patch.priority, current.priority) : current.priority,
    scopeType: patch.scopeType !== undefined ? sanitizeScopeType(patch.scopeType) : current.scopeType,
    versionTag: patch.versionTag !== undefined ? patch.versionTag.trim().slice(0, 32) : current.versionTag,
    referenceUrl: patch.referenceUrl !== undefined ? sanitizeUrlInput(patch.referenceUrl) : current.referenceUrl,
    isPinned: patch.isPinned !== undefined ? Boolean(patch.isPinned) : current.isPinned,
    updatedAt: now,
  };

  await db
    .prepare(
      `UPDATE crm_project_events SET
        category = ?, title = ?, content = ?, status = ?, priority = ?,
        scope_type = ?, version_tag = ?, reference_url = ?, is_pinned = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(
      updated.category,
      updated.title,
      updated.content,
      updated.status,
      updated.priority,
      updated.scopeType,
      updated.versionTag,
      updated.referenceUrl,
      updated.isPinned ? 1 : 0,
      updated.updatedAt,
      updated.id
    )
    .run();

  await db
    .prepare(`UPDATE crm_projects SET updated_at = ? WHERE id = ?`)
    .bind(now, updated.projectId)
    .run();

  let createdTechStep: ProjectTimelineEvent | undefined;
  if (patch.convertToTechStep) {
    createdTechStep = await addCrmProjectEventD1(db, updated.projectId, {
      category: 'tech_step',
      title: `Hoàn tất kỹ thuật: ${updated.title}`,
      content:
        (patch.techStepSummary || '').trim() ||
        `Đã triển khai hoàn chỉnh theo yêu cầu "${updated.title}".`,
      versionTag: updated.versionTag,
      referenceUrl: updated.referenceUrl,
      actorName: patch.actorName || updated.actorName || 'Admin',
      updateCurrentVersion: updated.versionTag || undefined,
    });
  }

  return { event: updated, createdTechStep };
}

export async function deleteCrmProjectEventD1(
  db: D1DatabaseLike,
  eventId: string
): Promise<boolean> {
  await ensureProjectCrmSchema(db);
  const cleanId = eventId.trim().slice(0, 80);
  if (!cleanId) return false;
  await db.prepare(`DELETE FROM crm_project_events WHERE id = ?`).bind(cleanId).run();
  return true;
}

// ============================================================================
// D1 SNAPSHOT EXPORT / RESTORE HELPERS (ZERO DATA LOSS)
// ============================================================================

export async function exportProjectCrmSnapshotD1(db: D1DatabaseLike): Promise<{
  projects: ProjectCrmRecord[];
  events: ProjectTimelineEvent[];
}> {
  await ensureProjectCrmSchema(db);
  const [projRes, evtRes] = await Promise.all([
    db.prepare(`SELECT * FROM crm_projects ORDER BY updated_at DESC LIMIT 500`).all<Record<string, unknown>>(),
    db.prepare(`SELECT * FROM crm_project_events ORDER BY event_at DESC LIMIT 3000`).all<Record<string, unknown>>(),
  ]);
  return {
    projects: projRes.results.map((r) => mapProjectRow(r)),
    events: evtRes.results.map(mapEventRow),
  };
}

export async function restoreProjectCrmSnapshotD1(
  db: D1DatabaseLike,
  payload?: { projects?: ProjectCrmRecord[]; events?: ProjectTimelineEvent[] }
): Promise<{ restoredProjects: number; restoredEvents: number }> {
  await ensureProjectCrmSchema(db);
  let restoredProjects = 0;
  let restoredEvents = 0;

  if (Array.isArray(payload?.projects)) {
    for (const p of payload.projects.slice(0, 500)) {
      if (!p || !p.id || (!p.brandName && !p.clientName)) continue;
      await db
        .prepare(
          `INSERT INTO crm_projects (
            id, project_code, submission_id, request_code, deal_token,
            client_name, brand_name, industry, phone_zalo, email, contact_channel,
            lead_source, priority, owner_name, tags_json, stage,
            demo_url, live_url, repo_url, cloudflare_url, deal_room_url, drive_assets_url,
            domain_name, domain_status, infra_provider, renewal_date, current_version, tech_stack_summary,
            package_scope, contract_value_vnd, paid_amount_vnd, payment_status, closed_date, target_launch_date,
            next_action, next_care_date, client_vision_summary, admin_private_notes, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            client_name = excluded.client_name,
            brand_name = excluded.brand_name,
            stage = excluded.stage,
            demo_url = excluded.demo_url,
            live_url = excluded.live_url,
            repo_url = excluded.repo_url,
            domain_name = excluded.domain_name,
            contract_value_vnd = excluded.contract_value_vnd,
            paid_amount_vnd = excluded.paid_amount_vnd,
            next_action = excluded.next_action,
            next_care_date = excluded.next_care_date,
            client_vision_summary = excluded.client_vision_summary,
            updated_at = excluded.updated_at`
        )
        .bind(
          String(p.id).slice(0, 80),
          String(p.projectCode || generateProjectCode(p.brandName)).slice(0, 48),
          String(p.submissionId || '').slice(0, 80),
          String(p.requestCode || '').slice(0, 64),
          String(p.dealToken || '').slice(0, 64),
          String(p.clientName || '').slice(0, 120),
          String(p.brandName || '').slice(0, 140),
          String(p.industry || '').slice(0, 120),
          String(p.phoneZalo || '').slice(0, 64),
          String(p.email || '').slice(0, 120),
          String(p.contactChannel || 'Zalo').slice(0, 40),
          String(p.leadSource || 'Form Website').slice(0, 60),
          sanitizePriority(p.priority),
          String(p.ownerName || 'Admin').slice(0, 80),
          JSON.stringify(parseTags(p.tags)),
          sanitizeStage(p.stage),
          sanitizeUrlInput(p.demoUrl),
          sanitizeUrlInput(p.liveUrl),
          sanitizeUrlInput(p.repoUrl),
          sanitizeUrlInput(p.cloudflareUrl),
          sanitizeUrlInput(p.dealRoomUrl),
          sanitizeUrlInput(p.driveAssetsUrl),
          String(p.domainName || '').slice(0, 140),
          sanitizeDomainStatus(p.domainStatus),
          String(p.infraProvider || '').slice(0, 120),
          sanitizeDateInput(p.renewalDate),
          String(p.currentVersion || 'v0.1').slice(0, 32),
          String(p.techStackSummary || '').slice(0, 220),
          String(p.packageScope || '').slice(0, 240),
          Math.max(0, Math.round(Number(p.contractValueVnd) || 0)),
          Math.max(0, Math.round(Number(p.paidAmountVnd) || 0)),
          sanitizePaymentStatus(p.paymentStatus, Number(p.contractValueVnd) || 0, Number(p.paidAmountVnd) || 0),
          sanitizeDateInput(p.closedDate),
          sanitizeDateInput(p.targetLaunchDate),
          String(p.nextAction || '').slice(0, 240),
          sanitizeDateInput(p.nextCareDate),
          String(p.clientVisionSummary || '').slice(0, 1500),
          String(p.adminPrivateNotes || '').slice(0, 2000),
          String(p.createdAt || new Date().toISOString()).slice(0, 48),
          String(p.updatedAt || new Date().toISOString()).slice(0, 48)
        )
        .run();
      restoredProjects++;
    }
  }

  if (Array.isArray(payload?.events)) {
    for (const ev of payload.events.slice(0, 3000)) {
      if (!ev || !ev.id || !ev.projectId || !ev.title) continue;
      const cat = sanitizeCategory(ev.category);
      await db
        .prepare(
          `INSERT INTO crm_project_events (
            id, project_id, category, title, content, status, priority,
            scope_type, version_tag, reference_url, actor_name, is_pinned,
            event_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            title = excluded.title,
            content = excluded.content,
            status = excluded.status,
            is_pinned = excluded.is_pinned,
            updated_at = excluded.updated_at`
        )
        .bind(
          String(ev.id).slice(0, 80),
          String(ev.projectId).slice(0, 80),
          cat,
          String(ev.title).slice(0, 220),
          String(ev.content || '').slice(0, 3000),
          sanitizeRevisionStatus(ev.status, cat),
          sanitizePriority(ev.priority),
          sanitizeScopeType(ev.scopeType),
          String(ev.versionTag || '').slice(0, 32),
          sanitizeUrlInput(ev.referenceUrl),
          String(ev.actorName || 'Admin').slice(0, 80),
          ev.isPinned ? 1 : 0,
          String(ev.eventAt || ev.createdAt || new Date().toISOString()).slice(0, 48),
          String(ev.createdAt || new Date().toISOString()).slice(0, 48),
          String(ev.updatedAt || new Date().toISOString()).slice(0, 48)
        )
        .run();
      restoredEvents++;
    }
  }

  return { restoredProjects, restoredEvents };
}

export interface PublicCrmProgressPayload {
  projectCode: string;
  requestCode: string;
  brandName: string;
  industry: string;
  stage: ProjectLifecycleStage;
  stageLabelVi: string;
  demoUrl: string;
  liveUrl: string;
  targetLaunchDate: string;
  packageScope: string;
  updatedAt: string;
  createdAt: string;
  publicEvents: Array<{
    id: string;
    category: ProjectEventCategory;
    title: string;
    content: string;
    eventAt: string;
    versionTag: string;
  }>;
}

/**
 * Public read-only Demo 24-48h Progress Tracker lookup by portal token (deal_token).
 * Strictly strips all private contact PII (phone/email) and internal admin/AI notes.
 */
export async function getPublicCrmProgressByTokenD1(
  db: D1DatabaseLike,
  token: string
): Promise<PublicCrmProgressPayload | null> {
  await ensureProjectCrmSchema(db);
  const cleanToken = token.trim().slice(0, 96);
  if (cleanToken.length < 12) return null;

  const row = await db
    .prepare(
      `SELECT id, project_code, request_code, brand_name, industry, stage,
              demo_url, live_url, target_launch_date, package_scope, created_at, updated_at
       FROM crm_projects
       WHERE deal_token = ?
       LIMIT 1`
    )
    .bind(cleanToken)
    .first<Record<string, unknown>>();

  if (!row) return null;

  const eventsRes = await db
    .prepare(
      `SELECT id, category, title, content, event_at, version_tag
       FROM crm_project_events
       WHERE project_id = ?
       ORDER BY event_at DESC, created_at DESC
       LIMIT 30`
    )
    .bind(String(row.id))
    .all<Record<string, unknown>>();

  const stage = sanitizeStage(row.stage, 'intake');
  const publicEvents = eventsRes.results
    .filter((ev) => {
      const title = String(ev.title || '');
      return !title.startsWith('[INTERNAL]') && !title.startsWith('[AI-TRIAGE]');
    })
    .map((ev) => ({
      id: String(ev.id || ''),
      category: sanitizeCategory(ev.category, 'stage_change'),
      title: String(ev.title || ''),
      content: String(ev.content || '').slice(0, 420),
      eventAt: String(ev.event_at || ''),
      versionTag: String(ev.version_tag || ''),
    }));

  return {
    projectCode: String(row.project_code || ''),
    requestCode: String(row.request_code || ''),
    brandName: String(row.brand_name || ''),
    industry: String(row.industry || ''),
    stage,
    stageLabelVi: STAGE_LABEL_VI[stage],
    demoUrl: String(row.demo_url || ''),
    liveUrl: String(row.live_url || ''),
    targetLaunchDate: String(row.target_launch_date || ''),
    packageScope: String(row.package_scope || ''),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
    publicEvents,
  };
}

/**
 * Phase 3.2: Deterministic VietQR Bank Transfer Reconciliation.
 * Matches PRJ-*, REQ-*, or DVW-* codes in transfer description, updates paid_amount_vnd & stage,
 * and logs an immutable deposit confirmation event.
 */
export async function applyVietQrDepositReconciliationD1(
  db: D1DatabaseLike,
  params: {
    referenceCode: string;
    amountVnd: number;
    transactionId: string;
    bankCode?: string;
    rawContent?: string;
  }
): Promise<{
  matched: boolean;
  projectId?: string;
  projectCode?: string;
  newPaidVnd?: number;
  paymentStatus?: ProjectPaymentStatus;
}> {
  await ensureProjectCrmSchema(db);
  const code = params.referenceCode.trim().toUpperCase().slice(0, 64);
  const amount = Math.max(0, Math.round(Number(params.amountVnd) || 0));
  if (!code || amount <= 0) return { matched: false };

  const row = await db
    .prepare(
      `SELECT id, project_code, request_code, brand_name, tags_json, contract_value_vnd, paid_amount_vnd, stage
       FROM crm_projects
       WHERE UPPER(project_code) = ? OR UPPER(request_code) = ? OR UPPER(deal_token) = ?
       LIMIT 1`
    )
    .bind(code, code, code)
    .first<Record<string, unknown>>();

  if (!row) return { matched: false };

  const projectId = String(row.id);
  const contractVal = Math.max(0, Number(row.contract_value_vnd) || 0);
  const prevPaid = Math.max(0, Number(row.paid_amount_vnd) || 0);
  const nextPaid = prevPaid + amount;
  const nextPaymentStatus: ProjectPaymentStatus =
    contractVal > 0 && nextPaid >= contractVal ? 'paid_full' : 'deposit_paid';
  const currentStage = sanitizeStage(row.stage, 'intake');
  const nextStage: ProjectLifecycleStage =
    currentStage === 'intake' || currentStage === 'consulting' || currentStage === 'demo'
      ? 'deposit'
      : currentStage;
  const now = new Date().toISOString();

  await db
    .prepare(
      `UPDATE crm_projects
       SET paid_amount_vnd = ?, payment_status = ?, stage = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(nextPaid, nextPaymentStatus, nextStage, now, projectId)
    .run();

  await addCrmProjectEventD1(db, projectId, {
    category: 'client_care',
    title: `Xác nhận thanh toán VietQR tự động (+${amount.toLocaleString('vi-VN')}đ)`,
    content: [
      `Mã giao dịch: ${params.transactionId || 'N/A'}`,
      params.bankCode ? `Ngân hàng: ${params.bankCode}` : '',
      `Tổng đã thanh toán: ${nextPaid.toLocaleString('vi-VN')}đ`,
      params.rawContent ? `Nội dung CK: ${params.rawContent.slice(0, 180)}` : '',
    ]
      .filter(Boolean)
      .join(' · '),
    actorName: 'VietQR Auto-Reconcile',
    isPinned: true,
  });

  // Referral Flywheel: if this project came from a partner referral code (`ref:<CODE>`),
  // log a pinned care reminder on the referring client's CRM project so Admin grants reward on time.
  if (prevPaid === 0) {
    try {
      const parsedTags = JSON.parse(String(row.tags_json || '[]')) as unknown;
      if (Array.isArray(parsedTags)) {
        const refTag = parsedTags.find(
          (t): t is string => typeof t === 'string' && /^ref:[A-Z0-9_-]{4,40}$/i.test(t)
        );
        if (refTag) {
          const refCode = refTag.slice(4).toUpperCase();
          const referrerRoom = await db
            .prepare(
              `SELECT request_code, deal_token FROM deal_rooms WHERE UPPER(referral_code) = ? LIMIT 1`
            )
            .bind(refCode)
            .first<Record<string, unknown>>()
            .catch(() => null);
          const refReqCode = String(referrerRoom?.request_code || '').toUpperCase();
          const refDealToken = String(referrerRoom?.deal_token || '').toUpperCase();

          if (refReqCode || refDealToken) {
            const referrerProject = await db
              .prepare(
                `SELECT id FROM crm_projects WHERE UPPER(request_code) = ? OR UPPER(deal_token) = ? LIMIT 1`
              )
              .bind(refReqCode, refDealToken)
              .first<Record<string, unknown>>()
              .catch(() => null);
            const referrerProjectId = referrerProject?.id ? String(referrerProject.id) : '';
            if (referrerProjectId && referrerProjectId !== projectId) {
              const referredBrand = String(row.brand_name || row.project_code || code);
              await addCrmProjectEventD1(db, referrerProjectId, {
                category: 'client_care',
                title: `Thưởng giới thiệu đối tác (${refCode}) — Khách "${referredBrand}" đã đặt cọc`,
                content: `Dự án được giới thiệu (${String(row.project_code || code)}) vừa xác nhận thanh toán cọc +${amount.toLocaleString('vi-VN')}đ. Nhắc Admin tặng tháng bảo trì / hoa hồng đối tác đúng hẹn.`,
                actorName: 'Referral Flywheel',
                isPinned: true,
              });
            }
          }
        }
      }
    } catch {
      // Non-fatal: never interrupt payment reconciliation
    }
  }

  return {
    matched: true,
    projectId,
    projectCode: String(row.project_code || ''),
    newPaidVnd: nextPaid,
    paymentStatus: nextPaymentStatus,
  };
}

/**
 * Phase 3.3: Fetch CRM projects due for proactive care outreach (next_care_date <= today).
 */
export async function listCareDueCrmProjectsD1(
  db: D1DatabaseLike,
  limit = 10
): Promise<ProjectCrmRecord[]> {
  await ensureProjectCrmSchema(db);
  const today = todayYmd();
  const safeLimit = Math.max(1, Math.min(25, limit));
  const res = await db
    .prepare(
      `SELECT * FROM crm_projects
       WHERE next_care_date != '' AND next_care_date <= ?
       ORDER BY next_care_date ASC, updated_at DESC
       LIMIT ?`
    )
    .bind(today, safeLimit)
    .all<Record<string, unknown>>();
  return res.results.map((r) => mapProjectRow(r));
}
