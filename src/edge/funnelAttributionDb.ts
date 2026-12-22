import type { D1DatabaseLike } from './cloudflareDb.ts';

export type FunnelEntryChannel =
  | 'seo_article'
  | 'xray_audit'
  | 'compare_audit'
  | 'demo_gallery'
  | 'snapshot_share'
  | 'starter_kit'
  | 'direct';

export type FunnelOutcomeStatus =
  | 'visited'
  | 'sketch_created'
  | 'snapshot_shared'
  | 'starter_kit_paid'
  | 'deal_drafted'
  | 'deal_approved'
  | 'deposit_paid';

export interface FunnelAttributionInput {
  funnelSessionId: string;
  entryChannel?: FunnelEntryChannel;
  industrySlug?: string;
  sourceArticleSlug?: string;
  sourceAuditId?: string;
  sketchToken?: string;
  snapshotId?: string;
  starterKitOrderCode?: string;
  dealToken?: string;
  intentTier?: string;
  outcomeStatus: FunnelOutcomeStatus;
  depositVnd?: number;
}

export interface FunnelAttributionRow {
  id: number;
  funnel_session_id: string;
  entry_channel: string;
  industry_slug: string;
  source_article_slug: string;
  source_audit_id: string;
  sketch_token: string;
  snapshot_id: string;
  starter_kit_order_code: string;
  deal_token: string;
  intent_tier: string;
  outcome_status: string;
  deposit_vnd: number;
  created_at: string;
  updated_at: string;
}

export interface FunnelAttributionSummary {
  totalSessions: number;
  totalEvents: number;
  totalsByOutcome: Record<string, number>;
  totalDepositVnd: number;
  starterKitPaidCount: number;
  byChannel: Array<{
    channel: string;
    events: number;
    sketches: number;
    starterKits: number;
    dealsDrafted: number;
    depositsPaid: number;
    depositVnd: number;
  }>;
  byIndustry: Array<{
    industrySlug: string;
    events: number;
    dealsDrafted: number;
    depositsPaid: number;
    depositVnd: number;
  }>;
  byArticle: Array<{
    articleSlug: string;
    events: number;
    sketches: number;
    dealsDrafted: number;
    depositsPaid: number;
    depositVnd: number;
  }>;
  byIntentTier: Array<{
    intentTier: string;
    events: number;
    depositsPaid: number;
  }>;
  geoSummary: {
    totalPosts: number;
    passedPosts: number;
    avgGeoScore: number;
    topPosts: Array<{
      slug: string;
      title: string;
      industrySlug: string;
      funnelStage: string;
      geoScore: number;
    }>;
  };
}

const OUTCOME_RANK: Record<FunnelOutcomeStatus, number> = {
  visited: 1,
  sketch_created: 2,
  snapshot_shared: 3,
  starter_kit_paid: 4,
  deal_drafted: 5,
  deal_approved: 6,
  deposit_paid: 7,
};

const inMemoryLedger: FunnelAttributionRow[] = [];
let schemaEnsured = false;

function cleanText(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .trim()
    .slice(0, maxLen);
}

export function normalizeFunnelSessionId(raw: unknown): string {
  const cleaned = cleanText(raw, 80).replace(/[^a-zA-Z0-9_-]/g, '');
  if (cleaned.length >= 6) return cleaned;
  return `fs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function ensureFunnelAttributionSchema(db: D1DatabaseLike | null | undefined): Promise<void> {
  if (!db || schemaEnsured) return;
  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS funnel_attribution_ledger (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          funnel_session_id TEXT NOT NULL,
          entry_channel TEXT NOT NULL,
          industry_slug TEXT NOT NULL DEFAULT '',
          source_article_slug TEXT DEFAULT '',
          source_audit_id TEXT DEFAULT '',
          sketch_token TEXT DEFAULT '',
          snapshot_id TEXT DEFAULT '',
          starter_kit_order_code TEXT DEFAULT '',
          deal_token TEXT DEFAULT '',
          intent_tier TEXT DEFAULT 'P3_EXPLORING',
          outcome_status TEXT NOT NULL DEFAULT 'visited',
          deposit_vnd INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
      )
      .run();
    await db
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_attr_session ON funnel_attribution_ledger(funnel_session_id)`,
      )
      .run();
    await db
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_attr_channel_outcome ON funnel_attribution_ledger(entry_channel, outcome_status)`,
      )
      .run();
    await db
      .prepare(
        `CREATE INDEX IF NOT EXISTS idx_attr_article ON funnel_attribution_ledger(source_article_slug)`,
      )
      .run();
    schemaEnsured = true;
  } catch (err) {
    console.warn('[funnelAttributionDb] ensureSchema failed:', err instanceof Error ? err.message : String(err));
  }
}

export async function recordFunnelAttributionD1(
  db: D1DatabaseLike | null | undefined,
  input: FunnelAttributionInput,
): Promise<void> {
  const sessionId = normalizeFunnelSessionId(input.funnelSessionId);
  const entryChannel: FunnelEntryChannel =
    input.entryChannel ||
    (input.sourceArticleSlug
      ? 'seo_article'
      : input.sourceAuditId
        ? 'xray_audit'
        : input.snapshotId
          ? 'snapshot_share'
          : input.starterKitOrderCode
            ? 'starter_kit'
            : 'demo_gallery');
  const industrySlug = cleanText(input.industrySlug, 80);
  const sourceArticleSlug = cleanText(input.sourceArticleSlug, 120);
  const sourceAuditId = cleanText(input.sourceAuditId, 80);
  const sketchToken = cleanText(input.sketchToken, 64);
  const snapshotId = cleanText(input.snapshotId, 64);
  const starterKitOrderCode = cleanText(input.starterKitOrderCode, 64);
  const dealToken = cleanText(input.dealToken, 64);
  const intentTier = cleanText(input.intentTier || 'P3_EXPLORING', 32);
  const outcomeStatus = input.outcomeStatus;
  const depositVnd = Math.max(0, Math.round(Number(input.depositVnd || 0)));
  const nowIso = new Date().toISOString();

  if (!db) {
    const existing = inMemoryLedger.find(
      (r) =>
        r.funnel_session_id === sessionId ||
        (dealToken && r.deal_token === dealToken) ||
        (sketchToken && r.sketch_token === sketchToken),
    );
    if (existing) {
      const currentRank = OUTCOME_RANK[existing.outcome_status as FunnelOutcomeStatus] || 0;
      const nextRank = OUTCOME_RANK[outcomeStatus] || 0;
      if (nextRank >= currentRank) existing.outcome_status = outcomeStatus;
      if (industrySlug && !existing.industry_slug) existing.industry_slug = industrySlug;
      if (sourceArticleSlug && !existing.source_article_slug) existing.source_article_slug = sourceArticleSlug;
      if (sourceAuditId && !existing.source_audit_id) existing.source_audit_id = sourceAuditId;
      if (sketchToken) existing.sketch_token = sketchToken;
      if (snapshotId) existing.snapshot_id = snapshotId;
      if (starterKitOrderCode) existing.starter_kit_order_code = starterKitOrderCode;
      if (dealToken) existing.deal_token = dealToken;
      if (intentTier) existing.intent_tier = intentTier;
      if (depositVnd > existing.deposit_vnd) existing.deposit_vnd = depositVnd;
      existing.updated_at = nowIso;
      return;
    }
    inMemoryLedger.unshift({
      id: inMemoryLedger.length + 1,
      funnel_session_id: sessionId,
      entry_channel: entryChannel,
      industry_slug: industrySlug,
      source_article_slug: sourceArticleSlug,
      source_audit_id: sourceAuditId,
      sketch_token: sketchToken,
      snapshot_id: snapshotId,
      starter_kit_order_code: starterKitOrderCode,
      deal_token: dealToken,
      intent_tier: intentTier,
      outcome_status: outcomeStatus,
      deposit_vnd: depositVnd,
      created_at: nowIso,
      updated_at: nowIso,
    });
    if (inMemoryLedger.length > 500) inMemoryLedger.length = 500;
    return;
  }

  await ensureFunnelAttributionSchema(db);
  try {
    let existing: FunnelAttributionRow | null = null;
    if (dealToken) {
      existing = await db
        .prepare(`SELECT * FROM funnel_attribution_ledger WHERE deal_token = ? ORDER BY id DESC LIMIT 1`)
        .bind(dealToken)
        .first<FunnelAttributionRow>();
    }
    if (!existing && sketchToken) {
      existing = await db
        .prepare(`SELECT * FROM funnel_attribution_ledger WHERE sketch_token = ? ORDER BY id DESC LIMIT 1`)
        .bind(sketchToken)
        .first<FunnelAttributionRow>();
    }
    if (!existing) {
      existing = await db
        .prepare(`SELECT * FROM funnel_attribution_ledger WHERE funnel_session_id = ? ORDER BY id DESC LIMIT 1`)
        .bind(sessionId)
        .first<FunnelAttributionRow>();
    }

    if (existing) {
      const currentRank = OUTCOME_RANK[existing.outcome_status as FunnelOutcomeStatus] || 0;
      const nextRank = OUTCOME_RANK[outcomeStatus] || 0;
      const mergedOutcome = nextRank >= currentRank ? outcomeStatus : existing.outcome_status;
      const mergedIndustry = existing.industry_slug || industrySlug;
      const mergedArticle = existing.source_article_slug || sourceArticleSlug;
      const mergedAudit = existing.source_audit_id || sourceAuditId;
      const mergedSketch = sketchToken || existing.sketch_token;
      const mergedSnapshot = snapshotId || existing.snapshot_id;
      const mergedKit = starterKitOrderCode || existing.starter_kit_order_code;
      const mergedDeal = dealToken || existing.deal_token;
      const mergedIntent =
        intentTier === 'P1_URGENT' || intentTier === 'P1_HOT_VIP'
          ? intentTier
          : existing.intent_tier || intentTier;
      const mergedDeposit = Math.max(Number(existing.deposit_vnd || 0), depositVnd);

      await db
        .prepare(
          `UPDATE funnel_attribution_ledger
           SET industry_slug = ?,
               source_article_slug = ?,
               source_audit_id = ?,
               sketch_token = ?,
               snapshot_id = ?,
               starter_kit_order_code = ?,
               deal_token = ?,
               intent_tier = ?,
               outcome_status = ?,
               deposit_vnd = ?,
               updated_at = ?
           WHERE id = ?`,
        )
        .bind(
          mergedIndustry,
          mergedArticle,
          mergedAudit,
          mergedSketch,
          mergedSnapshot,
          mergedKit,
          mergedDeal,
          mergedIntent,
          mergedOutcome,
          mergedDeposit,
          nowIso,
          existing.id,
        )
        .run();
      return;
    }

    await db
      .prepare(
        `INSERT INTO funnel_attribution_ledger (
          funnel_session_id,
          entry_channel,
          industry_slug,
          source_article_slug,
          source_audit_id,
          sketch_token,
          snapshot_id,
          starter_kit_order_code,
          deal_token,
          intent_tier,
          outcome_status,
          deposit_vnd,
          created_at,
          updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        sessionId,
        entryChannel,
        industrySlug,
        sourceArticleSlug,
        sourceAuditId,
        sketchToken,
        snapshotId,
        starterKitOrderCode,
        dealToken,
        intentTier,
        outcomeStatus,
        depositVnd,
        nowIso,
        nowIso,
      )
      .run();
  } catch (err) {
    console.warn('[funnelAttributionDb] record failed:', err instanceof Error ? err.message : String(err));
  }
}

export async function getFunnelAttributionSummaryD1(
  db: D1DatabaseLike | null | undefined,
): Promise<FunnelAttributionSummary> {
  let rows: FunnelAttributionRow[] = [];
  let geoPosts: Array<{
    slug: string;
    title: string;
    industry_slug?: string;
    funnel_stage?: string;
    geo_score?: number;
  }> = [];

  if (db) {
    await ensureFunnelAttributionSchema(db);
    try {
      const res = await db
        .prepare(`SELECT * FROM funnel_attribution_ledger ORDER BY id DESC LIMIT 1000`)
        .all<FunnelAttributionRow>();
      rows = res.results || [];
    } catch {
      rows = [];
    }
    try {
      const postRes = await db
        .prepare(
          `SELECT slug, title, industry_slug, funnel_stage, geo_score
           FROM core_cms_posts
           ORDER BY geo_score DESC, updated_at DESC
           LIMIT 100`,
        )
        .all<{
          slug: string;
          title: string;
          industry_slug?: string;
          funnel_stage?: string;
          geo_score?: number;
        }>();
      geoPosts = postRes.results || [];
    } catch {
      geoPosts = [];
    }
  } else {
    rows = [...inMemoryLedger];
  }

  const sessions = new Set<string>();
  const totalsByOutcome: Record<string, number> = {};
  let totalDepositVnd = 0;
  let starterKitPaidCount = 0;

  const channelMap = new Map<
    string,
    {
      channel: string;
      events: number;
      sketches: number;
      starterKits: number;
      dealsDrafted: number;
      depositsPaid: number;
      depositVnd: number;
    }
  >();
  const industryMap = new Map<
    string,
    {
      industrySlug: string;
      events: number;
      dealsDrafted: number;
      depositsPaid: number;
      depositVnd: number;
    }
  >();
  const articleMap = new Map<
    string,
    {
      articleSlug: string;
      events: number;
      sketches: number;
      dealsDrafted: number;
      depositsPaid: number;
      depositVnd: number;
    }
  >();
  const intentMap = new Map<string, { intentTier: string; events: number; depositsPaid: number }>();

  for (const row of rows) {
    sessions.add(row.funnel_session_id);
    totalsByOutcome[row.outcome_status] = (totalsByOutcome[row.outcome_status] || 0) + 1;
    const deposit = Number(row.deposit_vnd || 0);
    totalDepositVnd += deposit;
    const hasKit = Boolean(row.starter_kit_order_code) || row.outcome_status === 'starter_kit_paid';
    if (hasKit) starterKitPaidCount += 1;

    const isSketch = Boolean(row.sketch_token) || row.outcome_status === 'sketch_created';
    const isDeal =
      Boolean(row.deal_token) ||
      row.outcome_status === 'deal_drafted' ||
      row.outcome_status === 'deal_approved' ||
      row.outcome_status === 'deposit_paid';
    const isPaid = row.outcome_status === 'deposit_paid' || deposit > 0;

    const chKey = row.entry_channel || 'direct';
    const ch = channelMap.get(chKey) || {
      channel: chKey,
      events: 0,
      sketches: 0,
      starterKits: 0,
      dealsDrafted: 0,
      depositsPaid: 0,
      depositVnd: 0,
    };
    ch.events += 1;
    if (isSketch) ch.sketches += 1;
    if (hasKit) ch.starterKits += 1;
    if (isDeal) ch.dealsDrafted += 1;
    if (isPaid) ch.depositsPaid += 1;
    ch.depositVnd += deposit;
    channelMap.set(chKey, ch);

    if (row.industry_slug) {
      const ind = industryMap.get(row.industry_slug) || {
        industrySlug: row.industry_slug,
        events: 0,
        dealsDrafted: 0,
        depositsPaid: 0,
        depositVnd: 0,
      };
      ind.events += 1;
      if (isDeal) ind.dealsDrafted += 1;
      if (isPaid) ind.depositsPaid += 1;
      ind.depositVnd += deposit;
      industryMap.set(row.industry_slug, ind);
    }

    if (row.source_article_slug) {
      const art = articleMap.get(row.source_article_slug) || {
        articleSlug: row.source_article_slug,
        events: 0,
        sketches: 0,
        dealsDrafted: 0,
        depositsPaid: 0,
        depositVnd: 0,
      };
      art.events += 1;
      if (isSketch) art.sketches += 1;
      if (isDeal) art.dealsDrafted += 1;
      if (isPaid) art.depositsPaid += 1;
      art.depositVnd += deposit;
      articleMap.set(row.source_article_slug, art);
    }

    const tierKey = row.intent_tier || 'P3_EXPLORING';
    const ti = intentMap.get(tierKey) || { intentTier: tierKey, events: 0, depositsPaid: 0 };
    ti.events += 1;
    if (isPaid) ti.depositsPaid += 1;
    intentMap.set(tierKey, ti);
  }

  const totalPosts = geoPosts.length;
  const passedPosts = geoPosts.filter((p) => Number(p.geo_score || 0) >= 80).length;
  const avgGeoScore =
    totalPosts > 0
      ? Math.round(geoPosts.reduce((acc, p) => acc + Number(p.geo_score || 0), 0) / totalPosts)
      : 0;

  return {
    totalSessions: sessions.size,
    totalEvents: rows.length,
    totalsByOutcome,
    totalDepositVnd,
    starterKitPaidCount,
    byChannel: Array.from(channelMap.values()).sort((a, b) => b.events - a.events),
    byIndustry: Array.from(industryMap.values()).sort((a, b) => b.events - a.events),
    byArticle: Array.from(articleMap.values()).sort((a, b) => b.events - a.events),
    byIntentTier: Array.from(intentMap.values()).sort((a, b) => b.events - a.events),
    geoSummary: {
      totalPosts,
      passedPosts,
      avgGeoScore,
      topPosts: geoPosts.slice(0, 12).map((p) => ({
        slug: p.slug,
        title: p.title,
        industrySlug: p.industry_slug || '',
        funnelStage: p.funnel_stage || 'tofu',
        geoScore: Number(p.geo_score || 0),
      })),
    },
  };
}

export function resetInMemoryFunnelAttributionForTest(): void {
  inMemoryLedger.length = 0;
  schemaEnsured = false;
}
