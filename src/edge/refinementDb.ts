/**
 * Cloudflare D1 / Local SQLite Persistence for Visual Demo Refinement & Smart Launchpad
 * Strictly parameterized SQL queries (`?` placeholders) — zero string interpolation.
 */

import type {
  RefinementBatch,
  RefinementBatchStatus,
  RefinementFeedbackCategory,
  RefinementFeedbackItem,
  RefinementPriority,
  RefinementProject,
  RefinementSettings,
  RefinementViewportType,
} from '../types/refinement.ts';
import type { D1DatabaseLike } from './cloudflareDb.ts';

const INITIALIZED_REFINEMENT_DBS = new WeakSet<D1DatabaseLike>();

const REFINEMENT_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS refinement_projects (
    project_key TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    client_name TEXT NOT NULL DEFAULT '',
    client_email TEXT NOT NULL DEFAULT '',
    demo_url TEXT NOT NULL DEFAULT '',
    github_repo_url TEXT NOT NULL DEFAULT '',
    cloudflare_worker_url TEXT NOT NULL DEFAULT '',
    aistudio_project_url TEXT NOT NULL DEFAULT '',
    widget_token TEXT NOT NULL,
    current_round INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS refinement_batches (
    id TEXT PRIMARY KEY NOT NULL,
    project_key TEXT NOT NULL,
    round_number INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'collecting',
    item_count INTEGER NOT NULL DEFAULT 0,
    batch_window_minutes INTEGER NOT NULL DEFAULT 15,
    batch_ready_at TEXT NOT NULL,
    consolidated_markdown TEXT NOT NULL DEFAULT '',
    compiled_ai_prompt TEXT NOT NULL DEFAULT '',
    webhook_notified_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_refinement_batches_project_status ON refinement_batches (project_key, status, updated_at DESC)`,
  `CREATE TABLE IF NOT EXISTS refinement_feedback_items (
    id TEXT PRIMARY KEY NOT NULL,
    batch_id TEXT NOT NULL,
    project_key TEXT NOT NULL,
    pin_number INTEGER NOT NULL DEFAULT 1,
    author_name TEXT NOT NULL DEFAULT 'Khách hàng',
    category TEXT NOT NULL DEFAULT 'layout_ui',
    priority TEXT NOT NULL DEFAULT 'normal',
    comment TEXT NOT NULL,
    page_path TEXT NOT NULL DEFAULT '/',
    section_label TEXT NOT NULL DEFAULT '',
    css_selector TEXT NOT NULL DEFAULT '',
    coord_x_pct REAL NOT NULL DEFAULT 50,
    coord_y_pct REAL NOT NULL DEFAULT 20,
    viewport_type TEXT NOT NULL DEFAULT 'desktop',
    viewport_width INTEGER NOT NULL DEFAULT 1440,
    viewport_height INTEGER NOT NULL DEFAULT 900,
    screenshot_data_url TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_refinement_items_batch_pin ON refinement_feedback_items (batch_id, pin_number ASC)`,
  `CREATE TABLE IF NOT EXISTS refinement_settings (
    settings_id TEXT PRIMARY KEY NOT NULL,
    default_batch_window_minutes INTEGER NOT NULL DEFAULT 15,
    auto_trigger_item_count INTEGER NOT NULL DEFAULT 6,
    webhook_url TEXT NOT NULL DEFAULT '',
    auto_copy_prompt INTEGER NOT NULL DEFAULT 1,
    open_tabs_on_launch INTEGER NOT NULL DEFAULT 1,
    default_aistudio_url TEXT NOT NULL DEFAULT 'https://aistudio.google.com/apps',
    updated_at TEXT NOT NULL
  )`,
];

const DEFAULT_SETTINGS: RefinementSettings = {
  defaultBatchWindowMinutes: 15,
  autoTriggerItemCount: 6,
  webhookUrl: '',
  autoCopyPrompt: true,
  openTabsOnLaunch: true,
  defaultAiStudioUrl: 'https://aistudio.google.com/apps',
  updatedAt: new Date(0).toISOString(),
};

const CATEGORY_LABELS_VI: Record<RefinementFeedbackCategory, string> = {
  layout_ui: 'Bố cục & Giao diện',
  content_media: 'Nội dung & Hình ảnh',
  color_type: 'Màu sắc & Kiểu chữ',
  feature_flow: 'Tính năng & Luồng thao tác',
  bug_responsive: 'Lỗi hiển thị / Mobile',
};

const PRIORITY_LABELS_VI: Record<RefinementPriority, string> = {
  low: 'Thấp',
  normal: 'Tiêu chuẩn',
  high: 'Ưu tiên cao',
  urgent: 'Khẩn cấp',
};

export async function ensureRefinementSchema(db: D1DatabaseLike): Promise<void> {
  if (INITIALIZED_REFINEMENT_DBS.has(db)) return;
  for (const sql of REFINEMENT_SCHEMA_STATEMENTS) {
    await db.prepare(sql).run();
  }
  INITIALIZED_REFINEMENT_DBS.add(db);
}

export function sanitizeProjectKey(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return cleaned || 'demo-default';
}

export function sanitizeExternalHttpUrl(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.toString().slice(0, 420);
  } catch {
    return '';
  }
}

function generateWidgetToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function mapRowToProject(row: Record<string, unknown>): RefinementProject {
  return {
    projectKey: String(row.project_key || ''),
    title: String(row.title || row.project_key || ''),
    clientName: String(row.client_name || ''),
    clientEmail: String(row.client_email || ''),
    demoUrl: String(row.demo_url || ''),
    githubRepoUrl: String(row.github_repo_url || ''),
    cloudflareWorkerUrl: String(row.cloudflare_worker_url || ''),
    aistudioProjectUrl: String(row.aistudio_project_url || ''),
    widgetToken: String(row.widget_token || ''),
    currentRound: Math.max(1, Number(row.current_round) || 1),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapRowToItem(row: Record<string, unknown>): RefinementFeedbackItem {
  const cat = String(row.category || 'layout_ui');
  const category: RefinementFeedbackCategory =
    cat === 'content_media' ||
    cat === 'color_type' ||
    cat === 'feature_flow' ||
    cat === 'bug_responsive'
      ? cat
      : 'layout_ui';
  const prio = String(row.priority || 'normal');
  const priority: RefinementPriority =
    prio === 'low' || prio === 'high' || prio === 'urgent' ? prio : 'normal';
  const vp = String(row.viewport_type || 'desktop');
  const viewportType: RefinementViewportType =
    vp === 'mobile' || vp === 'tablet' ? vp : 'desktop';

  return {
    id: String(row.id || ''),
    batchId: String(row.batch_id || ''),
    projectKey: String(row.project_key || ''),
    pinNumber: Math.max(1, Number(row.pin_number) || 1),
    authorName: String(row.author_name || 'Khách hàng'),
    category,
    priority,
    comment: String(row.comment || ''),
    pagePath: String(row.page_path || '/'),
    sectionLabel: String(row.section_label || ''),
    cssSelector: String(row.css_selector || ''),
    coordXPct: Number(row.coord_x_pct) || 50,
    coordYPct: Number(row.coord_y_pct) || 20,
    viewportType,
    viewportWidth: Number(row.viewport_width) || 1440,
    viewportHeight: Number(row.viewport_height) || 900,
    screenshotDataUrl: String(row.screenshot_data_url || ''),
    status: row.status === 'addressed' ? 'addressed' : 'open',
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapRowToBatch(
  row: Record<string, unknown>,
  items: RefinementFeedbackItem[]
): RefinementBatch {
  const st = String(row.status || 'collecting');
  const status: RefinementBatchStatus =
    st === 'ready_for_admin' ||
    st === 'in_progress' ||
    st === 'deployed_verify' ||
    st === 'resolved'
      ? st
      : 'collecting';
  return {
    id: String(row.id || ''),
    projectKey: String(row.project_key || ''),
    roundNumber: Math.max(1, Number(row.round_number) || 1),
    status,
    itemCount: Number(row.item_count) || items.length,
    batchWindowMinutes: Math.max(1, Number(row.batch_window_minutes) || 15),
    batchReadyAt: String(row.batch_ready_at || new Date().toISOString()),
    consolidatedMarkdown: String(row.consolidated_markdown || ''),
    compiledAiPrompt: String(row.compiled_ai_prompt || ''),
    webhookNotifiedAt: String(row.webhook_notified_at || ''),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
    items,
  };
}

export function buildConsolidatedRefinementMarkdown(
  project: RefinementProject,
  roundNumber: number,
  items: RefinementFeedbackItem[]
): string {
  const lines: string[] = [
    `# Tài Liệu Tổng Hợp Tinh Chỉnh Demo — ${project.title}`,
    `- **Mã dự án:** \`${project.projectKey}\` · **Vòng tinh chỉnh:** #${roundNumber}`,
    `- **Khách hàng:** ${project.clientName || 'Khách xem Demo'}${project.clientEmail ? ` (${project.clientEmail})` : ''}`,
    `- **Tổng số điểm góp ý:** ${items.length} điểm ghim trực quan`,
    `- **Link Demo Preview:** ${project.demoUrl || '(Chưa gắn)'}`,
    `- **Link GitHub Repo:** ${project.githubRepoUrl || '(Chưa gắn)'}`,
    `- **Link Cloudflare Worker Live:** ${project.cloudflareWorkerUrl || '(Chưa gắn)'}`,
    `- **Link AI Studio Project:** ${project.aistudioProjectUrl || '(Chưa gắn)'}`,
    '',
    '## Chi Tiết Các Điểm Ghim Góp Ý Của Khách Hàng',
  ];

  if (items.length === 0) {
    lines.push('_Chưa có điểm góp ý nào trong đợt này._');
    return lines.join('\n');
  }

  const ordered = [...items].sort((a, b) => a.pinNumber - b.pinNumber);
  for (const item of ordered) {
    const pinCode = String(item.pinNumber).padStart(2, '0');
    lines.push(
      `### Ghim #${pinCode} · ${CATEGORY_LABELS_VI[item.category]} (${PRIORITY_LABELS_VI[item.priority]})`
    );
    lines.push(
      `- **Vị trí trên giao diện:** ${item.sectionLabel || 'Khu vực trang'} · Tọa độ \`X: ${item.coordXPct.toFixed(1)}%, Y: ${item.coordYPct.toFixed(1)}%\``
    );
    lines.push(
      `- **Màn hình / Đường dẫn:** ${item.viewportType.toUpperCase()} (${item.viewportWidth}×${item.viewportHeight}px) · Trang \`${item.pagePath || '/'}\`${item.cssSelector ? ` · Selector \`${item.cssSelector}\`` : ''}`
    );
    lines.push(`- **Người góp ý:** ${item.authorName} · Lúc ${item.createdAt}`);
    lines.push(`- **Ý kiến nguyên văn:** "${item.comment}"`);
    if (item.screenshotDataUrl) {
      lines.push(`- **Ảnh minh họa đính kèm:** Có (khách tải lên kèm điểm ghim #${pinCode})`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}

// ============================================================================
// SETTINGS
// ============================================================================

export async function getRefinementSettingsD1(db: D1DatabaseLike): Promise<RefinementSettings> {
  await ensureRefinementSchema(db);
  const row = await db
    .prepare(`SELECT * FROM refinement_settings WHERE settings_id = ?`)
    .bind('default')
    .first<Record<string, unknown>>();
  if (!row) {
    return { ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() };
  }
  return {
    defaultBatchWindowMinutes: Math.max(
      1,
      Math.min(240, Number(row.default_batch_window_minutes) || 15)
    ),
    autoTriggerItemCount: Math.max(1, Math.min(30, Number(row.auto_trigger_item_count) || 6)),
    webhookUrl: String(row.webhook_url || ''),
    autoCopyPrompt: Number(row.auto_copy_prompt) !== 0,
    openTabsOnLaunch: Number(row.open_tabs_on_launch) !== 0,
    defaultAiStudioUrl: String(row.default_aistudio_url || 'https://aistudio.google.com/apps'),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export async function saveRefinementSettingsD1(
  db: D1DatabaseLike,
  patch: Partial<RefinementSettings>
): Promise<RefinementSettings> {
  await ensureRefinementSchema(db);
  const current = await getRefinementSettingsD1(db);
  const next: RefinementSettings = {
    defaultBatchWindowMinutes: Math.max(
      1,
      Math.min(
        240,
        Math.round(Number(patch.defaultBatchWindowMinutes ?? current.defaultBatchWindowMinutes) || 15)
      )
    ),
    autoTriggerItemCount: Math.max(
      1,
      Math.min(
        30,
        Math.round(Number(patch.autoTriggerItemCount ?? current.autoTriggerItemCount) || 6)
      )
    ),
    webhookUrl:
      patch.webhookUrl !== undefined
        ? sanitizeExternalHttpUrl(patch.webhookUrl)
        : current.webhookUrl,
    autoCopyPrompt:
      patch.autoCopyPrompt !== undefined ? Boolean(patch.autoCopyPrompt) : current.autoCopyPrompt,
    openTabsOnLaunch:
      patch.openTabsOnLaunch !== undefined
        ? Boolean(patch.openTabsOnLaunch)
        : current.openTabsOnLaunch,
    defaultAiStudioUrl:
      patch.defaultAiStudioUrl !== undefined
        ? sanitizeExternalHttpUrl(patch.defaultAiStudioUrl) || 'https://aistudio.google.com/apps'
        : current.defaultAiStudioUrl,
    updatedAt: new Date().toISOString(),
  };

  await db
    .prepare(
      `INSERT INTO refinement_settings (
        settings_id, default_batch_window_minutes, auto_trigger_item_count,
        webhook_url, auto_copy_prompt, open_tabs_on_launch, default_aistudio_url, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(settings_id) DO UPDATE SET
        default_batch_window_minutes = excluded.default_batch_window_minutes,
        auto_trigger_item_count = excluded.auto_trigger_item_count,
        webhook_url = excluded.webhook_url,
        auto_copy_prompt = excluded.auto_copy_prompt,
        open_tabs_on_launch = excluded.open_tabs_on_launch,
        default_aistudio_url = excluded.default_aistudio_url,
        updated_at = excluded.updated_at`
    )
    .bind(
      'default',
      next.defaultBatchWindowMinutes,
      next.autoTriggerItemCount,
      next.webhookUrl,
      next.autoCopyPrompt ? 1 : 0,
      next.openTabsOnLaunch ? 1 : 0,
      next.defaultAiStudioUrl,
      next.updatedAt
    )
    .run();

  return next;
}

// ============================================================================
// PROJECTS
// ============================================================================

export async function getRefinementProjectD1(
  db: D1DatabaseLike,
  projectKey: string
): Promise<RefinementProject | null> {
  await ensureRefinementSchema(db);
  const key = sanitizeProjectKey(projectKey);
  const row = await db
    .prepare(`SELECT * FROM refinement_projects WHERE project_key = ?`)
    .bind(key)
    .first<Record<string, unknown>>();
  return row ? mapRowToProject(row) : null;
}

export async function ensureRefinementProjectD1(
  db: D1DatabaseLike,
  input: {
    projectKey: string;
    title?: string;
    clientName?: string;
    clientEmail?: string;
    demoUrl?: string;
    githubRepoUrl?: string;
    cloudflareWorkerUrl?: string;
    aistudioProjectUrl?: string;
  }
): Promise<RefinementProject> {
  await ensureRefinementSchema(db);
  const key = sanitizeProjectKey(input.projectKey);
  const existing = await getRefinementProjectD1(db, key);
  if (existing) return existing;

  const settings = await getRefinementSettingsD1(db);
  const now = new Date().toISOString();
  const project: RefinementProject = {
    projectKey: key,
    title: (input.title || key).trim().slice(0, 160),
    clientName: (input.clientName || '').trim().slice(0, 120),
    clientEmail: (input.clientEmail || '').trim().slice(0, 160),
    demoUrl: sanitizeExternalHttpUrl(input.demoUrl),
    githubRepoUrl: sanitizeExternalHttpUrl(input.githubRepoUrl),
    cloudflareWorkerUrl: sanitizeExternalHttpUrl(input.cloudflareWorkerUrl),
    aistudioProjectUrl:
      sanitizeExternalHttpUrl(input.aistudioProjectUrl) || settings.defaultAiStudioUrl,
    widgetToken: generateWidgetToken(),
    currentRound: 1,
    createdAt: now,
    updatedAt: now,
  };

  await db
    .prepare(
      `INSERT INTO refinement_projects (
        project_key, title, client_name, client_email, demo_url,
        github_repo_url, cloudflare_worker_url, aistudio_project_url,
        widget_token, current_round, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(project_key) DO NOTHING`
    )
    .bind(
      project.projectKey,
      project.title,
      project.clientName,
      project.clientEmail,
      project.demoUrl,
      project.githubRepoUrl,
      project.cloudflareWorkerUrl,
      project.aistudioProjectUrl,
      project.widgetToken,
      project.currentRound,
      project.createdAt,
      project.updatedAt
    )
    .run();

  return (await getRefinementProjectD1(db, key)) || project;
}

export async function upsertRefinementProjectD1(
  db: D1DatabaseLike,
  input: {
    projectKey: string;
    title?: string;
    clientName?: string;
    clientEmail?: string;
    demoUrl?: string;
    githubRepoUrl?: string;
    cloudflareWorkerUrl?: string;
    aistudioProjectUrl?: string;
  }
): Promise<RefinementProject> {
  const existing = await ensureRefinementProjectD1(db, input);
  const now = new Date().toISOString();
  const next: RefinementProject = {
    ...existing,
    title: input.title !== undefined ? input.title.trim().slice(0, 160) || existing.title : existing.title,
    clientName:
      input.clientName !== undefined ? input.clientName.trim().slice(0, 120) : existing.clientName,
    clientEmail:
      input.clientEmail !== undefined
        ? input.clientEmail.trim().slice(0, 160)
        : existing.clientEmail,
    demoUrl:
      input.demoUrl !== undefined ? sanitizeExternalHttpUrl(input.demoUrl) : existing.demoUrl,
    githubRepoUrl:
      input.githubRepoUrl !== undefined
        ? sanitizeExternalHttpUrl(input.githubRepoUrl)
        : existing.githubRepoUrl,
    cloudflareWorkerUrl:
      input.cloudflareWorkerUrl !== undefined
        ? sanitizeExternalHttpUrl(input.cloudflareWorkerUrl)
        : existing.cloudflareWorkerUrl,
    aistudioProjectUrl:
      input.aistudioProjectUrl !== undefined
        ? sanitizeExternalHttpUrl(input.aistudioProjectUrl)
        : existing.aistudioProjectUrl,
    updatedAt: now,
  };

  await db
    .prepare(
      `UPDATE refinement_projects
       SET title = ?, client_name = ?, client_email = ?, demo_url = ?,
           github_repo_url = ?, cloudflare_worker_url = ?, aistudio_project_url = ?, updated_at = ?
       WHERE project_key = ?`
    )
    .bind(
      next.title,
      next.clientName,
      next.clientEmail,
      next.demoUrl,
      next.githubRepoUrl,
      next.cloudflareWorkerUrl,
      next.aistudioProjectUrl,
      next.updatedAt,
      next.projectKey
    )
    .run();

  return next;
}

export async function listRefinementProjectsD1(
  db: D1DatabaseLike
): Promise<RefinementProject[]> {
  await ensureRefinementSchema(db);
  const res = await db
    .prepare(`SELECT * FROM refinement_projects ORDER BY updated_at DESC LIMIT 100`)
    .all<Record<string, unknown>>();
  return res.results.map(mapRowToProject);
}

// ============================================================================
// BATCHES & FEEDBACK PINS
// ============================================================================

async function listItemsForBatchD1(
  db: D1DatabaseLike,
  batchId: string
): Promise<RefinementFeedbackItem[]> {
  const res = await db
    .prepare(
      `SELECT * FROM refinement_feedback_items WHERE batch_id = ? ORDER BY pin_number ASC, created_at ASC`
    )
    .bind(batchId)
    .all<Record<string, unknown>>();
  return res.results.map(mapRowToItem);
}

export async function getActiveCollectingBatchD1(
  db: D1DatabaseLike,
  projectKey: string
): Promise<RefinementBatch | null> {
  await ensureRefinementSchema(db);
  const key = sanitizeProjectKey(projectKey);
  const row = await db
    .prepare(
      `SELECT * FROM refinement_batches
       WHERE project_key = ? AND status IN ('collecting', 'ready_for_admin', 'in_progress', 'deployed_verify')
       ORDER BY round_number DESC, updated_at DESC
       LIMIT 1`
    )
    .bind(key)
    .first<Record<string, unknown>>();
  if (!row) return null;
  const items = await listItemsForBatchD1(db, String(row.id));
  return mapRowToBatch(row, items);
}

export async function getRefinementBatchByIdD1(
  db: D1DatabaseLike,
  batchId: string
): Promise<RefinementBatch | null> {
  await ensureRefinementSchema(db);
  const row = await db
    .prepare(`SELECT * FROM refinement_batches WHERE id = ?`)
    .bind(batchId.slice(0, 96))
    .first<Record<string, unknown>>();
  if (!row) return null;
  const items = await listItemsForBatchD1(db, String(row.id));
  return mapRowToBatch(row, items);
}

export async function listRefinementBatchesD1(
  db: D1DatabaseLike,
  limit = 60
): Promise<RefinementBatch[]> {
  await ensureRefinementSchema(db);
  const res = await db
    .prepare(`SELECT * FROM refinement_batches ORDER BY updated_at DESC LIMIT ?`)
    .bind(Math.max(1, Math.min(120, limit)))
    .all<Record<string, unknown>>();

  const batches: RefinementBatch[] = [];
  for (const row of res.results) {
    const items = await listItemsForBatchD1(db, String(row.id));
    batches.push(mapRowToBatch(row, items));
  }
  return batches;
}

export interface AddFeedbackPinInput {
  projectKey: string;
  projectTitle?: string;
  clientName?: string;
  clientEmail?: string;
  demoUrl?: string;
  authorName?: string;
  category?: RefinementFeedbackCategory;
  priority?: RefinementPriority;
  comment: string;
  pagePath?: string;
  sectionLabel?: string;
  cssSelector?: string;
  coordXPct?: number;
  coordYPct?: number;
  viewportType?: RefinementViewportType;
  viewportWidth?: number;
  viewportHeight?: number;
  screenshotDataUrl?: string;
}

export async function addRefinementFeedbackPinD1(
  db: D1DatabaseLike,
  input: AddFeedbackPinInput
): Promise<{
  project: RefinementProject;
  batch: RefinementBatch;
  item: RefinementFeedbackItem;
  autoPromotedToReady: boolean;
}> {
  await ensureRefinementSchema(db);
  const project = await ensureRefinementProjectD1(db, {
    projectKey: input.projectKey,
    title: input.projectTitle,
    clientName: input.clientName,
    clientEmail: input.clientEmail,
    demoUrl: input.demoUrl,
  });
  const settings = await getRefinementSettingsD1(db);
  const nowDate = new Date();
  const nowIso = nowDate.toISOString();
  const windowMinutes = settings.defaultBatchWindowMinutes;
  const readyAtIso = new Date(nowDate.getTime() + windowMinutes * 60 * 1000).toISOString();

  // Look for an open 'collecting' batch for this project
  let collectingRow = await db
    .prepare(
      `SELECT * FROM refinement_batches
       WHERE project_key = ? AND status = 'collecting'
       ORDER BY round_number DESC LIMIT 1`
    )
    .bind(project.projectKey)
    .first<Record<string, unknown>>();

  let batchId = '';
  let roundNumber = project.currentRound;

  if (!collectingRow) {
    // Check highest round number so we advance cleanly after prior rounds
    const maxRow = await db
      .prepare(
        `SELECT MAX(round_number) AS max_round FROM refinement_batches WHERE project_key = ?`
      )
      .bind(project.projectKey)
      .first<{ max_round?: number | null }>();
    const maxRound = Number(maxRow?.max_round || 0);
    roundNumber = maxRound > 0 ? maxRound + 1 : 1;
    batchId = `refb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

    await db
      .prepare(
        `INSERT INTO refinement_batches (
          id, project_key, round_number, status, item_count, batch_window_minutes,
          batch_ready_at, consolidated_markdown, compiled_ai_prompt, webhook_notified_at,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        batchId,
        project.projectKey,
        roundNumber,
        'collecting',
        0,
        windowMinutes,
        readyAtIso,
        '',
        '',
        '',
        nowIso,
        nowIso
      )
      .run();

    await db
      .prepare(`UPDATE refinement_projects SET current_round = ?, updated_at = ? WHERE project_key = ?`)
      .bind(roundNumber, nowIso, project.projectKey)
      .run();
  } else {
    batchId = String(collectingRow.id);
    roundNumber = Math.max(1, Number(collectingRow.round_number) || 1);
  }

  const existingItems = await listItemsForBatchD1(db, batchId);
  const nextPinNumber =
    existingItems.length > 0 ? Math.max(...existingItems.map((i) => i.pinNumber)) + 1 : 1;

  const safeScreenshot =
    typeof input.screenshotDataUrl === 'string' &&
    /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(input.screenshotDataUrl) &&
    input.screenshotDataUrl.length <= 450_000
      ? input.screenshotDataUrl
      : '';

  const validCategory: RefinementFeedbackCategory =
    input.category === 'content_media' ||
    input.category === 'color_type' ||
    input.category === 'feature_flow' ||
    input.category === 'bug_responsive'
      ? input.category
      : 'layout_ui';

  const validPriority: RefinementPriority =
    input.priority === 'low' || input.priority === 'high' || input.priority === 'urgent'
      ? input.priority
      : 'normal';

  const validViewport: RefinementViewportType =
    input.viewportType === 'mobile' || input.viewportType === 'tablet'
      ? input.viewportType
      : 'desktop';

  const item: RefinementFeedbackItem = {
    id: `rpin_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    batchId,
    projectKey: project.projectKey,
    pinNumber: nextPinNumber,
    authorName: (input.authorName || project.clientName || 'Khách hàng').trim().slice(0, 80),
    category: validCategory,
    priority: validPriority,
    comment: input.comment.trim().slice(0, 1500),
    pagePath: (input.pagePath || '/').trim().slice(0, 180),
    sectionLabel: (input.sectionLabel || '').trim().slice(0, 140),
    cssSelector: (input.cssSelector || '').trim().slice(0, 180),
    coordXPct: Math.max(0, Math.min(100, Number(input.coordXPct) || 50)),
    coordYPct: Math.max(0, Math.min(100, Number(input.coordYPct) || 20)),
    viewportType: validViewport,
    viewportWidth: Math.max(280, Math.min(4000, Math.round(Number(input.viewportWidth) || 1440))),
    viewportHeight: Math.max(320, Math.min(4000, Math.round(Number(input.viewportHeight) || 900))),
    screenshotDataUrl: safeScreenshot,
    status: 'open',
    createdAt: nowIso,
  };

  await db
    .prepare(
      `INSERT INTO refinement_feedback_items (
        id, batch_id, project_key, pin_number, author_name, category, priority, comment,
        page_path, section_label, css_selector, coord_x_pct, coord_y_pct,
        viewport_type, viewport_width, viewport_height, screenshot_data_url, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      item.id,
      item.batchId,
      item.projectKey,
      item.pinNumber,
      item.authorName,
      item.category,
      item.priority,
      item.comment,
      item.pagePath,
      item.sectionLabel,
      item.cssSelector,
      item.coordXPct,
      item.coordYPct,
      item.viewportType,
      item.viewportWidth,
      item.viewportHeight,
      item.screenshotDataUrl,
      item.status,
      item.createdAt
    )
    .run();

  const allItems = [...existingItems, item];
  const autoPromotedToReady = allItems.length >= settings.autoTriggerItemCount;
  const nextStatus: RefinementBatchStatus = autoPromotedToReady ? 'ready_for_admin' : 'collecting';
  const consolidatedMd = buildConsolidatedRefinementMarkdown(project, roundNumber, allItems);

  await db
    .prepare(
      `UPDATE refinement_batches
       SET status = ?, item_count = ?, batch_window_minutes = ?, batch_ready_at = ?,
           consolidated_markdown = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(
      nextStatus,
      allItems.length,
      windowMinutes,
      autoPromotedToReady ? nowIso : readyAtIso,
      consolidatedMd,
      nowIso,
      batchId
    )
    .run();

  const updatedBatch = (await getRefinementBatchByIdD1(db, batchId))!;
  return {
    project: { ...project, currentRound: roundNumber, updatedAt: nowIso },
    batch: updatedBatch,
    item,
    autoPromotedToReady,
  };
}

export async function deleteRefinementFeedbackPinD1(
  db: D1DatabaseLike,
  pinId: string,
  projectKey: string
): Promise<RefinementBatch | null> {
  await ensureRefinementSchema(db);
  const key = sanitizeProjectKey(projectKey);
  const row = await db
    .prepare(`SELECT batch_id FROM refinement_feedback_items WHERE id = ? AND project_key = ?`)
    .bind(pinId.slice(0, 96), key)
    .first<{ batch_id?: string }>();
  if (!row?.batch_id) return null;

  const batch = await getRefinementBatchByIdD1(db, row.batch_id);
  if (!batch || batch.status !== 'collecting') return batch;

  await db
    .prepare(`DELETE FROM refinement_feedback_items WHERE id = ? AND project_key = ?`)
    .bind(pinId.slice(0, 96), key)
    .run();

  const remaining = await listItemsForBatchD1(db, batch.id);
  const project = await getRefinementProjectD1(db, key);
  const nowIso = new Date().toISOString();
  const consolidatedMd = project
    ? buildConsolidatedRefinementMarkdown(project, batch.roundNumber, remaining)
    : '';

  await db
    .prepare(
      `UPDATE refinement_batches
       SET item_count = ?, consolidated_markdown = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(remaining.length, consolidatedMd, nowIso, batch.id)
    .run();

  return getRefinementBatchByIdD1(db, batch.id);
}

export async function flushRefinementBatchNowD1(
  db: D1DatabaseLike,
  projectKey: string
): Promise<RefinementBatch | null> {
  await ensureRefinementSchema(db);
  const key = sanitizeProjectKey(projectKey);
  const row = await db
    .prepare(
      `SELECT * FROM refinement_batches
       WHERE project_key = ? AND status = 'collecting' AND item_count > 0
       ORDER BY round_number DESC LIMIT 1`
    )
    .bind(key)
    .first<Record<string, unknown>>();
  if (!row) return null;

  const nowIso = new Date().toISOString();
  const batchId = String(row.id);
  await db
    .prepare(
      `UPDATE refinement_batches
       SET status = 'ready_for_admin', batch_ready_at = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(nowIso, nowIso, batchId)
    .run();

  return getRefinementBatchByIdD1(db, batchId);
}

/**
 * Checks all 'collecting' batches whose sliding window has elapsed (`batch_ready_at <= now`)
 * and promotes them to 'ready_for_admin'. Also returns batches that are ready and have not
 * yet dispatched their one-time webhook notification.
 */
export async function sweepMaturedRefinementBatchesD1(db: D1DatabaseLike): Promise<{
  newlyMatured: RefinementBatch[];
  pendingWebhookNotification: RefinementBatch[];
}> {
  await ensureRefinementSchema(db);
  const nowIso = new Date().toISOString();

  const expiredRows = await db
    .prepare(
      `SELECT id FROM refinement_batches
       WHERE status = 'collecting' AND item_count > 0 AND batch_ready_at <= ?`
    )
    .bind(nowIso)
    .all<{ id: string }>();

  const newlyMatured: RefinementBatch[] = [];
  for (const r of expiredRows.results) {
    await db
      .prepare(
        `UPDATE refinement_batches SET status = 'ready_for_admin', updated_at = ? WHERE id = ?`
      )
      .bind(nowIso, r.id)
      .run();
    const b = await getRefinementBatchByIdD1(db, r.id);
    if (b) newlyMatured.push(b);
  }

  const unnotifiedRows = await db
    .prepare(
      `SELECT id FROM refinement_batches
       WHERE status = 'ready_for_admin' AND item_count > 0 AND webhook_notified_at = ''`
    )
    .all<{ id: string }>();

  const pendingWebhookNotification: RefinementBatch[] = [];
  for (const r of unnotifiedRows.results) {
    const b = await getRefinementBatchByIdD1(db, r.id);
    if (b) pendingWebhookNotification.push(b);
  }

  return { newlyMatured, pendingWebhookNotification };
}

export async function markBatchWebhookNotifiedD1(
  db: D1DatabaseLike,
  batchId: string
): Promise<void> {
  await ensureRefinementSchema(db);
  const nowIso = new Date().toISOString();
  await db
    .prepare(`UPDATE refinement_batches SET webhook_notified_at = ?, updated_at = ? WHERE id = ?`)
    .bind(nowIso, nowIso, batchId.slice(0, 96))
    .run();
}

export async function updateRefinementBatchStateD1(
  db: D1DatabaseLike,
  batchId: string,
  patch: {
    status?: RefinementBatchStatus;
    compiledAiPrompt?: string;
    consolidatedMarkdown?: string;
  }
): Promise<RefinementBatch | null> {
  await ensureRefinementSchema(db);
  const existing = await getRefinementBatchByIdD1(db, batchId);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const nextStatus = patch.status ?? existing.status;
  const nextPrompt = patch.compiledAiPrompt ?? existing.compiledAiPrompt;
  const nextConsolidated = patch.consolidatedMarkdown ?? existing.consolidatedMarkdown;

  await db
    .prepare(
      `UPDATE refinement_batches
       SET status = ?, compiled_ai_prompt = ?, consolidated_markdown = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(nextStatus, nextPrompt, nextConsolidated, nowIso, existing.id)
    .run();

  if (nextStatus === 'deployed_verify' || nextStatus === 'resolved') {
    await db
      .prepare(`UPDATE refinement_feedback_items SET status = 'addressed' WHERE batch_id = ?`)
      .bind(existing.id)
      .run();
  }

  return getRefinementBatchByIdD1(db, existing.id);
}
