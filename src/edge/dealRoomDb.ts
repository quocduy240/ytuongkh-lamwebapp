/**
 * Cloudflare D1 / Local SQLite Persistence for Interactive 1-Link Deal Rooms (v2.0),
 * Live Demo Telemetry Beacons, Before/After QA Comparisons, and Public Case-Study Flywheel.
 * Strictly parameterized SQL queries (`?`) with safe backward-compatible column migration.
 */

import {
  computeDealRoomEffectivePricing,
  DEFAULT_DEAL_ROOM_ADDONS,
  type DealRoomAddonOption,
  type DealRoomQaComparison,
  type DealRoomRecord,
  type DealRoomRoiEstimate,
  type DealRoomStatus,
  type DealTelemetryEventRecord,
  type DealTelemetryEventType,
  type PublicCaseStudyItem,
} from '../types/dealRoom.ts';
import type { D1DatabaseLike } from './cloudflareDb.ts';

const INITIALIZED_DEAL_DBS = new WeakSet<D1DatabaseLike>();
const DEAL_ROOM_HAS_V2_COLS = new WeakMap<D1DatabaseLike, boolean>();

const DEAL_ROOM_SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS deal_rooms (
    id TEXT PRIMARY KEY NOT NULL,
    deal_token TEXT UNIQUE NOT NULL,
    request_code TEXT NOT NULL,
    brand_name TEXT NOT NULL,
    client_name TEXT NOT NULL,
    industry TEXT NOT NULL DEFAULT '',
    tier_name TEXT NOT NULL DEFAULT 'Studio Growth',
    total_vnd INTEGER NOT NULL DEFAULT 9500000,
    deposit_pct INTEGER NOT NULL DEFAULT 40,
    deposit_vnd INTEGER NOT NULL DEFAULT 3800000,
    bank_code TEXT NOT NULL DEFAULT 'MB',
    account_number TEXT NOT NULL DEFAULT '0987654321',
    account_name TEXT NOT NULL DEFAULT 'VO THUC DUONG',
    demo_url TEXT NOT NULL DEFAULT '',
    old_site_url TEXT NOT NULL DEFAULT '',
    launch_eta_label TEXT NOT NULL DEFAULT '8 – 14 ngày làm việc',
    offer_expires_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    approved_at TEXT NOT NULL DEFAULT '',
    approved_by_name TEXT NOT NULL DEFAULT '',
    approval_note TEXT NOT NULL DEFAULT '',
    deposit_reference TEXT NOT NULL DEFAULT '',
    qa_comparison_json TEXT NOT NULL DEFAULT '',
    roi_estimate_json TEXT NOT NULL DEFAULT '{}',
    view_count INTEGER NOT NULL DEFAULT 0,
    last_viewed_at TEXT NOT NULL DEFAULT '',
    total_time_sec INTEGER NOT NULL DEFAULT 0,
    client_rating INTEGER NOT NULL DEFAULT 0,
    client_testimonial TEXT NOT NULL DEFAULT '',
    allow_public_case_study INTEGER NOT NULL DEFAULT 0,
    referral_code TEXT NOT NULL DEFAULT '',
    addons_json TEXT NOT NULL DEFAULT '[]',
    selected_addon_ids_json TEXT NOT NULL DEFAULT '[]',
    revision_round_used INTEGER NOT NULL DEFAULT 0,
    revision_round_limit INTEGER NOT NULL DEFAULT 2,
    source_audit_id TEXT NOT NULL DEFAULT '',
    funnel_session_id TEXT DEFAULT '',
    source_article_slug TEXT DEFAULT '',
    starter_kit_order_code TEXT DEFAULT '',
    starter_kit_credit_vnd INTEGER NOT NULL DEFAULT 0,
    stakeholder_views INTEGER NOT NULL DEFAULT 0,
    objection_reason TEXT DEFAULT '',
    next_followup_at TEXT DEFAULT '',
    radar_level TEXT DEFAULT 'L1',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_deal_rooms_req ON deal_rooms (request_code, updated_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_deal_rooms_viewed ON deal_rooms (last_viewed_at DESC)`,
  `CREATE TABLE IF NOT EXISTS deal_telemetry_events (
    id TEXT PRIMARY KEY NOT NULL,
    deal_token TEXT NOT NULL,
    request_code TEXT NOT NULL DEFAULT '',
    brand_name TEXT NOT NULL DEFAULT '',
    event_type TEXT NOT NULL DEFAULT 'view',
    duration_sec INTEGER NOT NULL DEFAULT 0,
    device_hint TEXT NOT NULL DEFAULT 'web',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_deal_telemetry_created ON deal_telemetry_events (created_at DESC)`,
];

const DEAL_ROOM_V2_ALTER_STATEMENTS: string[] = [
  `ALTER TABLE deal_rooms ADD COLUMN addons_json TEXT NOT NULL DEFAULT '[]'`,
  `ALTER TABLE deal_rooms ADD COLUMN selected_addon_ids_json TEXT NOT NULL DEFAULT '[]'`,
  `ALTER TABLE deal_rooms ADD COLUMN revision_round_used INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE deal_rooms ADD COLUMN revision_round_limit INTEGER NOT NULL DEFAULT 2`,
  `ALTER TABLE deal_rooms ADD COLUMN source_audit_id TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE deal_rooms ADD COLUMN funnel_session_id TEXT DEFAULT ''`,
  `ALTER TABLE deal_rooms ADD COLUMN source_article_slug TEXT DEFAULT ''`,
  `ALTER TABLE deal_rooms ADD COLUMN starter_kit_order_code TEXT DEFAULT ''`,
  `ALTER TABLE deal_rooms ADD COLUMN starter_kit_credit_vnd INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE deal_rooms ADD COLUMN stakeholder_views INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE deal_rooms ADD COLUMN objection_reason TEXT DEFAULT ''`,
  `ALTER TABLE deal_rooms ADD COLUMN next_followup_at TEXT DEFAULT ''`,
  `ALTER TABLE deal_rooms ADD COLUMN radar_level TEXT DEFAULT 'L1'`,
];

export async function ensureDealRoomSchema(db: D1DatabaseLike): Promise<void> {
  if (INITIALIZED_DEAL_DBS.has(db)) return;
  for (const stmt of DEAL_ROOM_SCHEMA) {
    await db.prepare(stmt).run();
  }
  let v2Ready = true;
  for (const alterStmt of DEAL_ROOM_V2_ALTER_STATEMENTS) {
    try {
      await db.prepare(alterStmt).run();
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      if (!msg.includes('duplicate column')) {
        // Older or restricted SQLite/D1 instance without ALTER privileges — degrade gracefully
        v2Ready = false;
      }
    }
  }
  DEAL_ROOM_HAS_V2_COLS.set(db, v2Ready);
  INITIALIZED_DEAL_DBS.add(db);
}

export function sanitizeDealRoomAddons(raw: unknown): DealRoomAddonOption[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: DealRoomAddonOption[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < Math.min(raw.length, 12); i++) {
    const item = raw[i] as Partial<DealRoomAddonOption> | null;
    if (!item || typeof item !== 'object') continue;
    const id = String(item.id || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 48);
    const titleVi = String(item.titleVi || '').trim().slice(0, 120);
    if (!id || !titleVi || seen.has(id)) continue;
    seen.add(id);
    cleaned.push({
      id,
      titleVi,
      ...(item.titleEn ? { titleEn: String(item.titleEn).trim().slice(0, 120) } : {}),
      descVi: String(item.descVi || '').trim().slice(0, 260),
      priceVnd: Math.max(0, Math.min(200_000_000, Math.round(Number(item.priceVnd) || 0))),
      etaExtraDays: Math.max(0, Math.min(60, Math.round(Number(item.etaExtraDays) || 0))),
      ...(item.recommended ? { recommended: true } : {}),
    });
  }
  return cleaned;
}

export function sanitizeSelectedAddonIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < Math.min(raw.length, 12); i++) {
    const id = String(raw[i] || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 48);
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * Deterministic 0-token ROI estimator showing clients expected monthly value & payback period.
 */
export function computeDealRoiEstimate(totalVnd: number, industry = ''): DealRoomRoiEstimate {
  const safeTotal = Math.max(3_000_000, Math.round(totalVnd || 9_500_000));
  const lower = industry.toLowerCase();
  const isHighTicket =
    lower.includes('b2b') ||
    lower.includes('nha khoa') ||
    lower.includes('phòng khám') ||
    lower.includes('bất động sản') ||
    lower.includes('nội thất') ||
    lower.includes('clinic') ||
    lower.includes('estate');

  const monthlyLeadsEst = isHighTicket ? 28 : 65;
  const conversionLiftPct = isHighTicket ? 32 : 28;
  const hoursSavedPerMonth = safeTotal >= 12_000_000 ? 48 : 26;
  const avgOrderValue = isHighTicket ? 2_200_000 : 480_000;
  const extraOrders = Math.max(4, Math.round((monthlyLeadsEst * conversionLiftPct) / 100 / 2));
  const monthlyValueVnd = extraOrders * avgOrderValue + hoursSavedPerMonth * 120_000;
  const paybackWeeks = Math.max(
    2,
    Math.min(24, Math.round((safeTotal / Math.max(1, monthlyValueVnd)) * 4.3))
  );

  return {
    monthlyLeadsEst,
    conversionLiftPct,
    hoursSavedPerMonth,
    monthlyValueVnd,
    paybackWeeks,
  };
}

function generateDealToken(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateReferralCode(brandName: string, requestCode: string): string {
  const base = (brandName || requestCode || 'STUDIO')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6);
  const tail = requestCode.replace(/[^A-Z0-9]/gi, '').slice(-4).toUpperCase() || '2026';
  return `VIP-${base || 'WEB'}-${tail}`;
}

function mapDealRoomRow(r: Record<string, unknown>): DealRoomRecord {
  let qaComparison: DealRoomQaComparison | null = null;
  try {
    const raw = String(r.qa_comparison_json || '').trim();
    if (raw) {
      qaComparison = JSON.parse(raw) as DealRoomQaComparison;
    }
  } catch {
    qaComparison = null;
  }

  let roiEstimate: DealRoomRoiEstimate;
  try {
    const parsed = JSON.parse(String(r.roi_estimate_json || '{}')) as Partial<DealRoomRoiEstimate>;
    roiEstimate =
      parsed && typeof parsed.monthlyValueVnd === 'number'
        ? {
            monthlyLeadsEst: Number(parsed.monthlyLeadsEst) || 40,
            conversionLiftPct: Number(parsed.conversionLiftPct) || 28,
            hoursSavedPerMonth: Number(parsed.hoursSavedPerMonth) || 30,
            monthlyValueVnd: Number(parsed.monthlyValueVnd) || 8_500_000,
            paybackWeeks: Number(parsed.paybackWeeks) || 6,
          }
        : computeDealRoiEstimate(Number(r.total_vnd) || 9_500_000, String(r.industry || ''));
  } catch {
    roiEstimate = computeDealRoiEstimate(Number(r.total_vnd) || 9_500_000, String(r.industry || ''));
  }

  let addons: DealRoomAddonOption[] = [];
  try {
    const rawAddons = String(r.addons_json || '').trim();
    if (rawAddons) {
      addons = sanitizeDealRoomAddons(JSON.parse(rawAddons));
    }
  } catch {
    addons = [];
  }

  let selectedAddonIds: string[] = [];
  try {
    const rawSelected = String(r.selected_addon_ids_json || '').trim();
    if (rawSelected) {
      selectedAddonIds = sanitizeSelectedAddonIds(JSON.parse(rawSelected));
    }
  } catch {
    selectedAddonIds = [];
  }

  const rawStatus = String(r.status || 'active');
  const status: DealRoomStatus =
    rawStatus === 'approved' || rawStatus === 'deposit_reported' || rawStatus === 'completed'
      ? rawStatus
      : 'active';

  const revisionRoundUsed = Math.max(0, Math.min(20, Number(r.revision_round_used) || 0));
  const rawLimit = Number(r.revision_round_limit);
  const revisionRoundLimit =
    Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(20, Math.round(rawLimit)) : 2;
  const sourceAuditId = String(r.source_audit_id || '').trim().slice(0, 32);
  const rawRadar = String(r.radar_level || 'L1');
  const radarLevel: 'L1' | 'L2' | 'L3' | 'L4' =
    rawRadar === 'L2' || rawRadar === 'L3' || rawRadar === 'L4' ? rawRadar : 'L1';

  return {
    id: String(r.id || ''),
    dealToken: String(r.deal_token || ''),
    requestCode: String(r.request_code || ''),
    brandName: String(r.brand_name || ''),
    clientName: String(r.client_name || ''),
    industry: String(r.industry || ''),
    tierName: String(r.tier_name || ''),
    totalVnd: Math.max(0, Number(r.total_vnd) || 0),
    depositPct: Math.max(10, Math.min(100, Number(r.deposit_pct) || 40)),
    depositVnd: Math.max(0, Number(r.deposit_vnd) || 0),
    bankCode: String(r.bank_code || 'MB'),
    accountNumber: String(r.account_number || ''),
    accountName: String(r.account_name || ''),
    demoUrl: String(r.demo_url || ''),
    oldSiteUrl: String(r.old_site_url || ''),
    launchEtaLabel: String(r.launch_eta_label || '8 – 14 ngày làm việc'),
    offerExpiresAt: String(r.offer_expires_at || ''),
    status,
    approvedAt: String(r.approved_at || ''),
    approvedByName: String(r.approved_by_name || ''),
    approvalNote: String(r.approval_note || ''),
    depositReference: String(r.deposit_reference || ''),
    qaComparison,
    roiEstimate,
    viewCount: Math.max(0, Number(r.view_count) || 0),
    lastViewedAt: String(r.last_viewed_at || ''),
    totalTimeSec: Math.max(0, Number(r.total_time_sec) || 0),
    clientRating: Math.max(0, Math.min(5, Number(r.client_rating) || 0)),
    clientTestimonial: String(r.client_testimonial || ''),
    allowPublicCaseStudy: Number(r.allow_public_case_study) !== 0,
    referralCode: String(r.referral_code || ''),
    addons: addons.length > 0 ? addons : [...DEFAULT_DEAL_ROOM_ADDONS],
    selectedAddonIds,
    revisionRoundUsed,
    revisionRoundLimit,
    sourceAuditId,
    funnelSessionId: String(r.funnel_session_id || '').trim() || undefined,
    sourceArticleSlug: String(r.source_article_slug || '').trim() || undefined,
    starterKitOrderCode: String(r.starter_kit_order_code || '').trim() || undefined,
    starterKitCreditVnd: Math.max(0, Math.round(Number(r.starter_kit_credit_vnd) || 0)),
    stakeholderViews: Math.max(0, Math.round(Number(r.stakeholder_views) || 0)),
    objectionReason: String(r.objection_reason || '').trim() || undefined,
    nextFollowupAt: String(r.next_followup_at || '').trim() || undefined,
    radarLevel,
    createdAt: String(r.created_at || ''),
    updatedAt: String(r.updated_at || ''),
  };
}

export async function getDealRoomByTokenD1(
  db: D1DatabaseLike,
  dealToken: string
): Promise<DealRoomRecord | null> {
  await ensureDealRoomSchema(db);
  const row = await db
    .prepare(`SELECT * FROM deal_rooms WHERE deal_token = ? LIMIT 1`)
    .bind(dealToken.trim().slice(0, 64))
    .first<Record<string, unknown>>();
  return row ? mapDealRoomRow(row) : null;
}

export async function getDealRoomByRequestCodeD1(
  db: D1DatabaseLike,
  requestCode: string
): Promise<DealRoomRecord | null> {
  await ensureDealRoomSchema(db);
  const row = await db
    .prepare(`SELECT * FROM deal_rooms WHERE request_code = ? ORDER BY updated_at DESC LIMIT 1`)
    .bind(requestCode.trim().slice(0, 48))
    .first<Record<string, unknown>>();
  return row ? mapDealRoomRow(row) : null;
}

export async function upsertDealRoomD1(
  db: D1DatabaseLike,
  input: {
    requestCode: string;
    brandName: string;
    clientName: string;
    industry?: string;
    tierName?: string;
    totalVnd: number;
    depositPct?: number;
    bankCode?: string;
    accountNumber?: string;
    accountName?: string;
    demoUrl?: string;
    oldSiteUrl?: string;
    launchEtaLabel?: string;
    offerHours?: number;
    status?: DealRoomStatus;
    qaComparison?: DealRoomQaComparison | null;
    addons?: DealRoomAddonOption[];
    selectedAddonIds?: string[];
    revisionRoundUsed?: number;
    revisionRoundLimit?: number;
    sourceAuditId?: string;
  }
): Promise<DealRoomRecord> {
  await ensureDealRoomSchema(db);
  const existing = await getDealRoomByRequestCodeD1(db, input.requestCode);
  const now = new Date();
  const nowIso = now.toISOString();

  const totalVnd = Math.max(1_000_000, Math.round(Number(input.totalVnd) || 9_500_000));
  const depositPct = Math.max(
    10,
    Math.min(100, Math.round(Number(input.depositPct ?? existing?.depositPct ?? 40)))
  );
  const depositVnd = Math.round((totalVnd * depositPct) / 100);
  const offerHours = Math.max(12, Math.min(336, Number(input.offerHours) || 48));
  const defaultExpiry = new Date(now.getTime() + offerHours * 3600_000).toISOString();

  const id =
    existing?.id || `deal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const dealToken = existing?.dealToken || generateDealToken();
  const roiEstimate = computeDealRoiEstimate(totalVnd, input.industry ?? existing?.industry ?? '');
  const qaComparison =
    input.qaComparison !== undefined ? input.qaComparison : existing?.qaComparison || null;

  const nextStatus: DealRoomStatus = input.status || existing?.status || 'active';
  const referralCode =
    existing?.referralCode || generateReferralCode(input.brandName, input.requestCode);

  const sanitizedAddons =
    input.addons !== undefined
      ? sanitizeDealRoomAddons(input.addons)
      : existing?.addons && existing.addons.length > 0
        ? existing.addons
        : [...DEFAULT_DEAL_ROOM_ADDONS];
  const sanitizedSelectedIds =
    input.selectedAddonIds !== undefined
      ? sanitizeSelectedAddonIds(input.selectedAddonIds)
      : existing?.selectedAddonIds || [];
  const revisionRoundUsed = Math.max(
    0,
    Math.min(20, Math.round(Number(input.revisionRoundUsed ?? existing?.revisionRoundUsed ?? 0)))
  );
  const revisionRoundLimit = Math.max(
    1,
    Math.min(20, Math.round(Number(input.revisionRoundLimit ?? existing?.revisionRoundLimit ?? 2)))
  );
  const sourceAuditId = (input.sourceAuditId ?? existing?.sourceAuditId ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32);

  await db
    .prepare(
      `INSERT INTO deal_rooms (
        id, deal_token, request_code, brand_name, client_name, industry, tier_name,
        total_vnd, deposit_pct, deposit_vnd, bank_code, account_number, account_name,
        demo_url, old_site_url, launch_eta_label, offer_expires_at, status,
        approved_at, approved_by_name, approval_note, deposit_reference,
        qa_comparison_json, roi_estimate_json, view_count, last_viewed_at, total_time_sec,
        client_rating, client_testimonial, allow_public_case_study, referral_code,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        brand_name = excluded.brand_name,
        client_name = excluded.client_name,
        industry = excluded.industry,
        tier_name = excluded.tier_name,
        total_vnd = excluded.total_vnd,
        deposit_pct = excluded.deposit_pct,
        deposit_vnd = excluded.deposit_vnd,
        bank_code = excluded.bank_code,
        account_number = excluded.account_number,
        account_name = excluded.account_name,
        demo_url = excluded.demo_url,
        old_site_url = excluded.old_site_url,
        launch_eta_label = excluded.launch_eta_label,
        offer_expires_at = excluded.offer_expires_at,
        status = excluded.status,
        qa_comparison_json = excluded.qa_comparison_json,
        roi_estimate_json = excluded.roi_estimate_json,
        updated_at = excluded.updated_at`
    )
    .bind(
      id,
      dealToken,
      input.requestCode.trim().slice(0, 48),
      input.brandName.trim().slice(0, 120) || 'Dự án WebApp',
      input.clientName.trim().slice(0, 120) || 'Quý khách hàng',
      (input.industry ?? existing?.industry ?? '').trim().slice(0, 100),
      (input.tierName ?? existing?.tierName ?? 'Studio Growth').trim().slice(0, 100),
      totalVnd,
      depositPct,
      depositVnd,
      (input.bankCode ?? existing?.bankCode ?? 'MB').trim().slice(0, 24),
      (input.accountNumber ?? existing?.accountNumber ?? '0987654321').trim().slice(0, 36),
      (input.accountName ?? existing?.accountName ?? 'VO THUC DUONG').trim().slice(0, 80),
      (input.demoUrl ?? existing?.demoUrl ?? '').trim().slice(0, 320),
      (input.oldSiteUrl ?? existing?.oldSiteUrl ?? '').trim().slice(0, 320),
      (input.launchEtaLabel ?? existing?.launchEtaLabel ?? '8 – 14 ngày làm việc')
        .trim()
        .slice(0, 80),
      existing?.offerExpiresAt || defaultExpiry,
      nextStatus,
      existing?.approvedAt || '',
      existing?.approvedByName || '',
      existing?.approvalNote || '',
      existing?.depositReference || '',
      qaComparison ? JSON.stringify(qaComparison) : '',
      JSON.stringify(roiEstimate),
      existing?.viewCount || 0,
      existing?.lastViewedAt || '',
      existing?.totalTimeSec || 0,
      existing?.clientRating || 0,
      existing?.clientTestimonial || '',
      existing?.allowPublicCaseStudy ? 1 : 0,
      referralCode,
      existing?.createdAt || nowIso,
      nowIso
    )
    .run();

  // Persist Deal Room 2.0 columns with safe fallback if DB migration hasn't run yet
  if (DEAL_ROOM_HAS_V2_COLS.get(db) !== false) {
    try {
      await db
        .prepare(
          `UPDATE deal_rooms
           SET addons_json = ?,
               selected_addon_ids_json = ?,
               revision_round_used = ?,
               revision_round_limit = ?,
               source_audit_id = ?
           WHERE id = ?`
        )
        .bind(
          JSON.stringify(sanitizedAddons),
          JSON.stringify(sanitizedSelectedIds),
          revisionRoundUsed,
          revisionRoundLimit,
          sourceAuditId,
          id
        )
        .run();
    } catch {
      DEAL_ROOM_HAS_V2_COLS.set(db, false);
    }
  }

  const saved = await getDealRoomByTokenD1(db, dealToken);
  if (!saved) {
    throw new Error('Failed to persist Deal Room.');
  }
  return saved;
}

export async function listDealRoomsD1(db: D1DatabaseLike, limit = 60): Promise<DealRoomRecord[]> {
  await ensureDealRoomSchema(db);
  const res = await db
    .prepare(`SELECT * FROM deal_rooms ORDER BY updated_at DESC LIMIT ?`)
    .bind(Math.max(1, Math.min(150, limit)))
    .all<Record<string, unknown>>();
  return res.results.map(mapDealRoomRow);
}

export async function listRecentDealTelemetryD1(
  db: D1DatabaseLike,
  limit = 25
): Promise<DealTelemetryEventRecord[]> {
  await ensureDealRoomSchema(db);
  const res = await db
    .prepare(`SELECT * FROM deal_telemetry_events ORDER BY created_at DESC LIMIT ?`)
    .bind(Math.max(1, Math.min(80, limit)))
    .all<Record<string, unknown>>();

  return res.results.map((r) => {
    const et = String(r.event_type || 'view');
    const eventType: DealTelemetryEventType =
      et === 'demo_click' ||
      et === 'qa_expand' ||
      et === 'approve' ||
      et === 'deposit_click' ||
      et === 'testimonial'
        ? et
        : 'view';
    return {
      id: String(r.id || ''),
      dealToken: String(r.deal_token || ''),
      requestCode: String(r.request_code || ''),
      brandName: String(r.brand_name || ''),
      eventType,
      durationSec: Math.max(0, Number(r.duration_sec) || 0),
      deviceHint: String(r.device_hint || 'web'),
      createdAt: String(r.created_at || ''),
    };
  });
}

export async function recordDealTelemetryD1(
  db: D1DatabaseLike,
  params: {
    dealToken: string;
    eventType: DealTelemetryEventType;
    durationSec?: number;
    deviceHint?: string;
  }
): Promise<DealRoomRecord | null> {
  await ensureDealRoomSchema(db);
  const room = await getDealRoomByTokenD1(db, params.dealToken);
  if (!room) return null;

  const nowIso = new Date().toISOString();
  const addSec = Math.max(0, Math.min(1800, Math.round(Number(params.durationSec) || 0)));
  const addView = params.eventType === 'view' ? 1 : 0;

  await db
    .prepare(
      `INSERT INTO deal_telemetry_events (
        id, deal_token, request_code, brand_name, event_type, duration_sec, device_hint, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      `dt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      room.dealToken,
      room.requestCode,
      room.brandName,
      params.eventType,
      addSec,
      (params.deviceHint || 'web').slice(0, 40),
      nowIso
    )
    .run();

  await db
    .prepare(
      `UPDATE deal_rooms
       SET view_count = view_count + ?,
           last_viewed_at = ?,
           total_time_sec = total_time_sec + ?,
           updated_at = ?
       WHERE deal_token = ?`
    )
    .bind(addView, nowIso, addSec, nowIso, room.dealToken)
    .run();

  return getDealRoomByTokenD1(db, room.dealToken);
}

async function persistSelectedAddonsSafe(
  db: D1DatabaseLike,
  dealToken: string,
  validSelectedIds: string[],
  effectiveDepositVnd: number
): Promise<void> {
  if (DEAL_ROOM_HAS_V2_COLS.get(db) !== false) {
    try {
      await db
        .prepare(
          `UPDATE deal_rooms
           SET selected_addon_ids_json = ?,
               deposit_vnd = ?
           WHERE deal_token = ?`
        )
        .bind(JSON.stringify(validSelectedIds), effectiveDepositVnd, dealToken)
        .run();
      return;
    } catch {
      DEAL_ROOM_HAS_V2_COLS.set(db, false);
    }
  }
  // Fallback when v2 columns are not yet present in DB: still sync authoritative deposit_vnd
  try {
    await db
      .prepare(`UPDATE deal_rooms SET deposit_vnd = ? WHERE deal_token = ?`)
      .bind(effectiveDepositVnd, dealToken)
      .run();
  } catch {
    // Non-fatal
  }
}

export async function updateDealRoomClientActionD1(
  db: D1DatabaseLike,
  dealToken: string,
  action:
    | {
        type: 'approve';
        signerName: string;
        note?: string;
        selectedAddonIds?: string[];
      }
    | {
        type: 'report_deposit';
        depositReference?: string;
        selectedAddonIds?: string[];
      }
    | {
        type: 'testimonial';
        rating: number;
        testimonial: string;
        allowPublicCaseStudy: boolean;
      }
): Promise<DealRoomRecord | null> {
  await ensureDealRoomSchema(db);
  const room = await getDealRoomByTokenD1(db, dealToken);
  if (!room) return null;

  const nowIso = new Date().toISOString();

  if (action.type === 'approve') {
    // Authoritative server-side pricing recomputation from validated addon IDs
    const nextSelectedIds =
      action.selectedAddonIds !== undefined
        ? sanitizeSelectedAddonIds(action.selectedAddonIds)
        : room.selectedAddonIds || [];
    const pricing = computeDealRoomEffectivePricing(room, nextSelectedIds);

    await db
      .prepare(
        `UPDATE deal_rooms
         SET status = CASE WHEN status = 'completed' THEN 'completed' ELSE 'approved' END,
             approved_at = ?,
             approved_by_name = ?,
             approval_note = ?,
             updated_at = ?
         WHERE deal_token = ?`
      )
      .bind(
        nowIso,
        action.signerName.trim().slice(0, 100) || room.clientName,
        (action.note || '').trim().slice(0, 400),
        nowIso,
        room.dealToken
      )
      .run();

    await persistSelectedAddonsSafe(
      db,
      room.dealToken,
      pricing.validSelectedIds,
      pricing.effectiveDepositVnd
    );

    await recordDealTelemetryD1(db, {
      dealToken: room.dealToken,
      eventType: 'approve',
      deviceHint: 'client_approval',
    });
  } else if (action.type === 'report_deposit') {
    const nextSelectedIds =
      action.selectedAddonIds !== undefined
        ? sanitizeSelectedAddonIds(action.selectedAddonIds)
        : room.selectedAddonIds || [];
    const pricing = computeDealRoomEffectivePricing(room, nextSelectedIds);

    await db
      .prepare(
        `UPDATE deal_rooms
         SET status = CASE WHEN status = 'completed' THEN 'completed' ELSE 'deposit_reported' END,
             deposit_reference = ?,
             updated_at = ?
         WHERE deal_token = ?`
      )
      .bind(
        (action.depositReference || `DA CK ${room.requestCode}`).trim().slice(0, 140),
        nowIso,
        room.dealToken
      )
      .run();

    await persistSelectedAddonsSafe(
      db,
      room.dealToken,
      pricing.validSelectedIds,
      pricing.effectiveDepositVnd
    );

    await recordDealTelemetryD1(db, {
      dealToken: room.dealToken,
      eventType: 'deposit_click',
      deviceHint: 'vietqr_deposit',
    });
  } else if (action.type === 'testimonial') {
    const rating = Math.max(1, Math.min(5, Math.round(Number(action.rating) || 5)));
    await db
      .prepare(
        `UPDATE deal_rooms
         SET client_rating = ?,
             client_testimonial = ?,
             allow_public_case_study = ?,
             updated_at = ?
         WHERE deal_token = ?`
      )
      .bind(
        rating,
        action.testimonial.trim().slice(0, 480),
        action.allowPublicCaseStudy ? 1 : 0,
        nowIso,
        room.dealToken
      )
      .run();

    await recordDealTelemetryD1(db, {
      dealToken: room.dealToken,
      eventType: 'testimonial',
      deviceHint: `${rating}_stars`,
    });
  }

  return getDealRoomByTokenD1(db, room.dealToken);
}

export async function updateDealRoomQaComparisonD1(
  db: D1DatabaseLike,
  dealToken: string,
  qaComparison: DealRoomQaComparison
): Promise<DealRoomRecord | null> {
  await ensureDealRoomSchema(db);
  const nowIso = new Date().toISOString();
  await db
    .prepare(`UPDATE deal_rooms SET qa_comparison_json = ?, updated_at = ? WHERE deal_token = ?`)
    .bind(JSON.stringify(qaComparison), nowIso, dealToken.trim().slice(0, 64))
    .run();
  return getDealRoomByTokenD1(db, dealToken);
}

export async function listPublicCaseStudiesD1(
  db: D1DatabaseLike,
  limit = 6
): Promise<PublicCaseStudyItem[]> {
  await ensureDealRoomSchema(db);
  const res = await db
    .prepare(
      `SELECT id, brand_name, industry, demo_url, qa_comparison_json,
              client_rating, client_testimonial, referral_code, updated_at
       FROM deal_rooms
       WHERE allow_public_case_study = 1 AND client_rating >= 4
       ORDER BY updated_at DESC
       LIMIT ?`
    )
    .bind(Math.max(1, Math.min(12, limit)))
    .all<Record<string, unknown>>();

  return res.results.map((r) => {
    let qa: DealRoomQaComparison | null = null;
    try {
      const raw = String(r.qa_comparison_json || '').trim();
      if (raw) qa = JSON.parse(raw) as DealRoomQaComparison;
    } catch {
      qa = null;
    }
    return {
      id: String(r.id || ''),
      brandName: String(r.brand_name || ''),
      industry: String(r.industry || ''),
      demoUrl: String(r.demo_url || ''),
      demoScore: qa?.demoScore ?? null,
      oldScore: qa?.oldScore ?? null,
      speedGainPct: qa?.speedGainPct ?? null,
      clientRating: Math.max(4, Math.min(5, Number(r.client_rating) || 5)),
      clientTestimonial: String(r.client_testimonial || ''),
      referralCode: String(r.referral_code || ''),
      updatedAt: String(r.updated_at || ''),
    };
  });
}

export type SelfServePackageTier = 'lite_mvp' | 'growth_full';

export async function createOrGetDraftDealFromSketchD1(
  db: D1DatabaseLike,
  input: {
    sketchToken: string;
    requestCode: string;
    brandName: string;
    industry: string;
    packageTier: SelfServePackageTier;
    demoUrl: string;
    sourceAuditId?: string;
    sourceArticleSlug?: string;
    funnelSessionId?: string;
    starterKitOrderCode?: string;
    starterKitCreditVnd?: number;
    bankCode?: string;
    accountNumber?: string;
    accountName?: string;
  }
): Promise<{ dealRoom: DealRoomRecord; created: boolean }> {
  await ensureDealRoomSchema(db);
  const safeReqCode =
    input.requestCode.trim().slice(0, 48) ||
    `SK-${input.sketchToken.slice(0, 8).toUpperCase()}`;

  const existing = await getDealRoomByRequestCodeD1(db, safeReqCode);
  if (existing) {
    if (
      input.starterKitOrderCode &&
      input.starterKitCreditVnd &&
      input.starterKitCreditVnd > 0 &&
      !existing.starterKitOrderCode
    ) {
      const updated = await applyStarterKitCreditToDealD1(
        db,
        existing.dealToken,
        input.starterKitOrderCode,
        input.starterKitCreditVnd
      );
      if (updated) return { dealRoom: updated, created: false };
    }
    return { dealRoom: existing, created: false };
  }

  const isLite = input.packageTier === 'lite_mvp';
  const totalVnd = isLite ? 4_900_000 : 9_500_000;
  const depositPct = 40;
  const creditVnd = Math.max(0, Math.min(totalVnd, Math.round(Number(input.starterKitCreditVnd) || 0)));
  const depositVnd = Math.max(0, Math.round((totalVnd * depositPct) / 100) - creditVnd);
  const tierName = isLite ? 'Lite MVP (Siêu tốc 5 ngày)' : 'Growth Full (Trọn gói Cloudflare Edge)';
  const launchEtaLabel = isLite ? '5 – 7 ngày làm việc' : '8 – 14 ngày làm việc';

  const id = `dr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const dealToken = generateDealToken();
  const nowIso = new Date().toISOString();
  const offerExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
  const roiEstimate = computeDealRoiEstimate(totalVnd, input.industry);
  const referralCode = generateReferralCode(input.brandName, safeReqCode);

  await db
    .prepare(
      `INSERT INTO deal_rooms (
        id, deal_token, request_code, brand_name, client_name, industry, tier_name,
        total_vnd, deposit_pct, deposit_vnd, bank_code, account_number, account_name,
        demo_url, old_site_url, launch_eta_label, offer_expires_at, status,
        qa_comparison_json, roi_estimate_json, referral_code,
        addons_json, selected_addon_ids_json, revision_round_used, revision_round_limit,
        source_audit_id, funnel_session_id, source_article_slug,
        starter_kit_order_code, starter_kit_credit_vnd, stakeholder_views,
        objection_reason, next_followup_at, radar_level,
        created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, '', ?, ?, 'active',
        '', ?, ?,
        ?, '[]', 0, 2,
        ?, ?, ?,
        ?, ?, 0,
        '', '', 'L1',
        ?, ?
      )`
    )
    .bind(
      id,
      dealToken,
      safeReqCode,
      input.brandName.trim().slice(0, 100) || 'Thương hiệu mới',
      input.brandName.trim().slice(0, 100) || 'Quý khách',
      input.industry.trim().slice(0, 80),
      tierName,
      totalVnd,
      depositPct,
      depositVnd,
      (input.bankCode || 'MB').trim().slice(0, 20),
      (input.accountNumber || '0987654321').trim().slice(0, 40),
      (input.accountName || 'VO THUC DUONG').trim().slice(0, 80),
      input.demoUrl.trim().slice(0, 240),
      launchEtaLabel,
      offerExpiresAt,
      JSON.stringify(roiEstimate),
      referralCode,
      JSON.stringify(DEFAULT_DEAL_ROOM_ADDONS),
      (input.sourceAuditId || '').trim().slice(0, 48),
      (input.funnelSessionId || '').trim().slice(0, 64),
      (input.sourceArticleSlug || '').trim().slice(0, 100),
      (input.starterKitOrderCode || '').trim().slice(0, 32),
      creditVnd,
      nowIso,
      nowIso
    )
    .run();

  const createdRoom = await getDealRoomByTokenD1(db, dealToken);
  if (!createdRoom) {
    throw new Error('Failed to create Draft Deal Room.');
  }
  return { dealRoom: createdRoom, created: true };
}

export async function applyStarterKitCreditToDealD1(
  db: D1DatabaseLike,
  dealToken: string,
  orderCode: string,
  creditVnd: number
): Promise<DealRoomRecord | null> {
  await ensureDealRoomSchema(db);
  const room = await getDealRoomByTokenD1(db, dealToken);
  if (!room) return null;
  const safeCredit = Math.max(0, Math.min(room.totalVnd, Math.round(creditVnd)));
  const pricing = computeDealRoomEffectivePricing({
    ...room,
    starterKitCreditVnd: safeCredit,
  });
  const nowIso = new Date().toISOString();
  await db
    .prepare(
      `UPDATE deal_rooms
       SET starter_kit_order_code = ?,
           starter_kit_credit_vnd = ?,
           deposit_vnd = ?,
           radar_level = CASE WHEN radar_level = 'L4' THEN 'L4' ELSE 'L3' END,
           updated_at = ?
       WHERE deal_token = ?`
    )
    .bind(orderCode.trim().toUpperCase().slice(0, 32), safeCredit, pricing.effectiveDepositVnd, nowIso, room.dealToken)
    .run();
  return getDealRoomByTokenD1(db, room.dealToken);
}

export async function incrementDealStakeholderViewsD1(
  db: D1DatabaseLike,
  dealToken: string,
  uniqueDevicesCount: number
): Promise<DealRoomRecord | null> {
  await ensureDealRoomSchema(db);
  const room = await getDealRoomByTokenD1(db, dealToken);
  if (!room) return null;
  const nextCount = Math.max(room.stakeholderViews || 0, Math.round(uniqueDevicesCount));
  const nowIso = new Date().toISOString();
  await db
    .prepare(
      `UPDATE deal_rooms
       SET stakeholder_views = ?,
           radar_level = CASE WHEN ? >= 2 AND radar_level IN ('L1', 'L2') THEN 'L3' ELSE radar_level END,
           updated_at = ?
       WHERE deal_token = ?`
    )
    .bind(nextCount, nextCount, nowIso, room.dealToken)
    .run();
  return getDealRoomByTokenD1(db, room.dealToken);
}

export type DealObjectionReason = 'split_lite_mvp' | 'share_boss' | 'remind_7d';

export async function recordDealObjectionD1(
  db: D1DatabaseLike,
  dealToken: string,
  reason: DealObjectionReason
): Promise<DealRoomRecord | null> {
  await ensureDealRoomSchema(db);
  const room = await getDealRoomByTokenD1(db, dealToken);
  if (!room) return null;
  const nowIso = new Date().toISOString();
  const nextFollowupAt =
    reason === 'remind_7d'
      ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      : room.nextFollowupAt || '';

  if (reason === 'split_lite_mvp' && room.status === 'active' && room.totalVnd > 4_900_000) {
    const liteTotal = 4_900_000;
    const credit = Math.min(liteTotal, room.starterKitCreditVnd || 0);
    const liteDeposit = Math.max(0, Math.round((liteTotal * room.depositPct) / 100) - credit);
    await db
      .prepare(
        `UPDATE deal_rooms
         SET tier_name = 'Lite MVP (Chia 2 đợt nhẹ)',
             total_vnd = ?,
             deposit_vnd = ?,
             launch_eta_label = '5 – 7 ngày làm việc',
             objection_reason = ?,
             updated_at = ?
         WHERE deal_token = ?`
      )
      .bind(liteTotal, liteDeposit, reason, nowIso, room.dealToken)
      .run();
  } else {
    await db
      .prepare(
        `UPDATE deal_rooms
         SET objection_reason = ?,
             next_followup_at = ?,
             updated_at = ?
         WHERE deal_token = ?`
      )
      .bind(reason, nextFollowupAt, nowIso, room.dealToken)
      .run();
  }

  return getDealRoomByTokenD1(db, room.dealToken);
}

export async function listDueFollowupDealsD1(
  db: D1DatabaseLike,
  nowIso = new Date().toISOString(),
  limit = 20
): Promise<DealRoomRecord[]> {
  await ensureDealRoomSchema(db);
  const res = await db
    .prepare(
      `SELECT * FROM deal_rooms
       WHERE next_followup_at != '' AND next_followup_at <= ? AND status = 'active'
       ORDER BY next_followup_at ASC
       LIMIT ?`
    )
    .bind(nowIso, Math.max(1, Math.min(50, limit)))
    .all<Record<string, unknown>>();
  return (res.results || []).map(mapDealRoomRow);
}

