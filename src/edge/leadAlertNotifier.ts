/**
 * Edge Realtime Hot-Lead Alert Notifier (100% Pure Web Standards, Zero Node built-ins)
 *
 * Dispatches background notifications via `ctx.waitUntil()` to:
 *  - Telegram Bot API (when `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` are set)
 *  - Outbound Webhook (`WEBHOOK_URL`, validated by `validateSafeWebhookUrl`)
 *
 * Strictly non-blocking: 4000ms AbortController timeout, swallows all delivery errors,
 * and deduplicates `deal_first_view` per token for 6 hours via Cloudflare KV.
 */

import { validateSafeWebhookUrl } from './security.ts';

export type LeadAlertEventType =
  | 'deposit_reported'
  | 'deal_approved'
  | 'new_intake_submission'
  | 'deal_first_view';

export interface LeadAlertEnvLike {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  WEBHOOK_URL?: string;
  APP_URL?: string;
  CORE_CACHE_KV?: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  };
  KV?: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  };
}

export interface LeadAlertExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

export interface LeadAlertPayload {
  eventType: LeadAlertEventType;
  requestCode?: string;
  brandName?: string;
  clientName?: string;
  industry?: string;
  contactChannel?: string;
  dealToken?: string;
  dealUrl?: string;
  totalVnd?: number;
  depositVnd?: number;
  selectedAddonTitles?: string[];
  depositReference?: string;
  demoUrl?: string;
  intentScore?: number;
  intentTier?: 'P1_URGENT' | 'P2_GENUINE' | 'P3_EXPLORING' | 'P4_NOISE_TEST';
  intentSummary?: string;
}

export interface LeadAlertDispatchResult {
  dispatched: boolean;
  skippedReason?: 'deduplicated' | 'unconfigured';
  telegramSent: boolean;
  webhookSent: boolean;
}

const LEAD_ALERT_TIMEOUT_MS = 4000;
const DEAL_VIEW_DEDUP_TTL_SEC = 6 * 60 * 60; // 6 hours
const LOCAL_DEAL_VIEW_SEEN = new Map<string, number>();
const VND_FMT = new Intl.NumberFormat('vi-VN');

function cleanText(val: string | undefined, maxLen = 120): string {
  return String(val || '')
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function fmtVnd(val: number | undefined): string {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return '';
  return `${VND_FMT.format(Math.round(val))} đ`;
}

export function buildDealViewDedupKvKey(dealToken: string): string {
  const safeToken = dealToken.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return `alert:deal_view:${safeToken}`;
}

export function formatLeadAlertMessage(payload: LeadAlertPayload): {
  priority: 'HOT' | 'WARM';
  headline: string;
  text: string;
} {
  const code = cleanText(payload.requestCode, 32) || 'N/A';
  const brand = cleanText(payload.brandName, 90) || 'Dự án WebApp';
  const client = cleanText(payload.clientName, 80);
  const industry = cleanText(payload.industry, 80);
  const channel = cleanText(payload.contactChannel, 40);
  const dealUrl = cleanText(payload.dealUrl, 260);
  const depositRef = cleanText(payload.depositReference, 120);
  const totalStr = fmtVnd(payload.totalVnd);
  const depositStr = fmtVnd(payload.depositVnd);
  const addons = (payload.selectedAddonTitles || [])
    .map((t) => cleanText(t, 60))
    .filter(Boolean)
    .slice(0, 6);

  if (payload.eventType === 'deposit_reported') {
    const headline = `🔥🔥 ĐÃ BÁO CHUYỂN CỌC · ${code}`;
    const lines = [
      headline,
      `• Thương hiệu: ${brand}${client ? ` (${client})` : ''}`,
      ...(depositStr ? [`• Số tiền cọc: ${depositStr}${totalStr ? ` / Tổng ${totalStr}` : ''}`] : []),
      ...(addons.length > 0 ? [`• Add-ons đã chọn: ${addons.join(', ')}`] : []),
      ...(depositRef ? [`• Mã tham chiếu CK: ${depositRef}`] : []),
      ...(dealUrl ? [`• Deal Room: ${dealUrl}`] : []),
    ];
    return { priority: 'HOT', headline, text: lines.join('\n') };
  }

  if (payload.eventType === 'deal_approved') {
    const headline = `🔥 ĐÃ DUYỆT BÁO GIÁ · ${code}`;
    const lines = [
      headline,
      `• Thương hiệu: ${brand}${client ? ` (${client})` : ''}`,
      ...(totalStr ? [`• Tổng giá trị chốt: ${totalStr}${depositStr ? ` (Cọc ${depositStr})` : ''}`] : []),
      ...(addons.length > 0 ? [`• Add-ons đã chọn: ${addons.join(', ')}`] : []),
      ...(dealUrl ? [`• Deal Room: ${dealUrl}`] : []),
    ];
    return { priority: 'HOT', headline, text: lines.join('\n') };
  }

  if (payload.eventType === 'deal_first_view') {
    const headline = `👀 KHÁCH ĐANG XEM DEAL ROOM · ${code}`;
    const lines = [
      headline,
      `• Thương hiệu: ${brand}${client ? ` (${client})` : ''}`,
      ...(totalStr ? [`• Báo giá: ${totalStr}`] : []),
      ...(dealUrl ? [`• Link: ${dealUrl}`] : []),
    ];
    return { priority: 'HOT', headline, text: lines.join('\n') };
  }

  // new_intake_submission
  const demoUrl = cleanText(payload.demoUrl, 260);
  const intentSummary = cleanText(payload.intentSummary, 220);
  const hasScore = typeof payload.intentScore === 'number' && Number.isFinite(payload.intentScore);
  const tierBadge =
    payload.intentTier === 'P1_URGENT'
      ? `🔥 P1 VIP (${hasScore ? `${Math.round(payload.intentScore!)}/100` : 'VIP'})`
      : payload.intentTier === 'P2_GENUINE'
        ? `⚡ P2 KHÁCH THẬT (${hasScore ? `${Math.round(payload.intentScore!)}/100` : 'HIGH'})`
        : '';
  const priority: 'HOT' | 'WARM' =
    payload.intentTier === 'P1_URGENT' || payload.intentTier === 'P2_GENUINE' ? 'HOT' : 'WARM';
  const headline = tierBadge
    ? `${tierBadge} · YÊU CẦU DEMO ${code}`
    : `⚡ YÊU CẦU DEMO MỚI · ${code}`;
  const lines = [
    headline,
    `• Thương hiệu: ${brand}${client ? ` (${client})` : ''}`,
    ...(industry ? [`• Ngành hàng: ${industry}`] : []),
    ...(channel ? [`• Kênh ưu tiên: ${channel}`] : []),
    ...(intentSummary ? [`• Đánh giá hành vi: ${intentSummary}`] : []),
    ...(demoUrl ? [`• Link Demo sống: ${demoUrl}`] : []),
    ...(dealUrl ? [`• Link Deal Room / CRM: ${dealUrl}`] : []),
  ];
  return { priority, headline, text: lines.join('\n') };
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LEAD_ALERT_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function shouldSkipDealFirstView(
  env: LeadAlertEnvLike,
  dealToken: string | undefined
): Promise<boolean> {
  const safeToken = (dealToken || '').trim();
  if (!safeToken) return false;
  const key = buildDealViewDedupKvKey(safeToken);
  const kv = env.CORE_CACHE_KV || env.KV;
  const now = Date.now();

  if (kv) {
    try {
      const existing = await kv.get(key);
      if (existing) return true;
      await kv.put(key, String(now), { expirationTtl: DEAL_VIEW_DEDUP_TTL_SEC });
      return false;
    } catch {
      // Fallback cleanly to isolate memory map
    }
  }

  const prev = LOCAL_DEAL_VIEW_SEEN.get(key);
  if (prev && now - prev < DEAL_VIEW_DEDUP_TTL_SEC * 1000) {
    return true;
  }
  if (LOCAL_DEAL_VIEW_SEEN.size > 500) {
    LOCAL_DEAL_VIEW_SEEN.clear();
  }
  LOCAL_DEAL_VIEW_SEEN.set(key, now);
  return false;
}

/**
 * Dispatches hot-lead alerts to Telegram Bot API and/or validated outbound Webhook.
 * Never throws; returns delivery flags for observability & testing.
 */
export async function dispatchLeadAlert(
  env: LeadAlertEnvLike,
  payload: LeadAlertPayload
): Promise<LeadAlertDispatchResult> {
  const telegramToken = (env.TELEGRAM_BOT_TOKEN || '').trim();
  const telegramChatId = (env.TELEGRAM_CHAT_ID || '').trim();
  const webhookUrlRaw = (env.WEBHOOK_URL || '').trim();
  const hasTelegram = Boolean(telegramToken && telegramChatId);
  const webhookCheck = webhookUrlRaw
    ? validateSafeWebhookUrl(webhookUrlRaw)
    : { valid: false as const, parsedUrl: undefined };
  const safeWebhookUrl =
    webhookCheck.valid && webhookCheck.parsedUrl ? webhookCheck.parsedUrl.toString() : '';

  if (!hasTelegram && !safeWebhookUrl) {
    return {
      dispatched: false,
      skippedReason: 'unconfigured',
      telegramSent: false,
      webhookSent: false,
    };
  }

  if (payload.eventType === 'deal_first_view') {
    const skipped = await shouldSkipDealFirstView(env, payload.dealToken);
    if (skipped) {
      return {
        dispatched: false,
        skippedReason: 'deduplicated',
        telegramSent: false,
        webhookSent: false,
      };
    }
  }

  const formatted = formatLeadAlertMessage(payload);
  let telegramSent = false;
  let webhookSent = false;

  const jobs: Promise<void>[] = [];

  if (hasTelegram) {
    jobs.push(
      (async () => {
        try {
          const endpoint = `https://api.telegram.org/bot${encodeURIComponent(telegramToken)}/sendMessage`;
          const res = await fetchWithTimeout(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: telegramChatId,
              text: formatted.text,
              disable_web_page_preview: true,
            }),
          });
          telegramSent = res.ok;
        } catch {
          telegramSent = false;
        }
      })()
    );
  }

  if (safeWebhookUrl) {
    jobs.push(
      (async () => {
        try {
          const res = await fetchWithTimeout(safeWebhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              source: 'demoweb0d_lead_alert',
              eventType: payload.eventType,
              priority: formatted.priority,
              headline: formatted.headline,
              text: formatted.text,
              requestCode: payload.requestCode || '',
              brandName: payload.brandName || '',
              totalVnd: payload.totalVnd ?? null,
              depositVnd: payload.depositVnd ?? null,
              sentAt: new Date().toISOString(),
            }),
          });
          webhookSent = res.ok;
        } catch {
          webhookSent = false;
        }
      })()
    );
  }

  await Promise.allSettled(jobs);
  return {
    dispatched: telegramSent || webhookSent,
    telegramSent,
    webhookSent,
  };
}

/**
 * Schedules a non-blocking hot-lead alert on Cloudflare Workers `ctx.waitUntil()` (or fire-and-forget locally).
 */
export function scheduleLeadAlert(
  ctx: LeadAlertExecutionContextLike | undefined,
  env: LeadAlertEnvLike,
  payload: LeadAlertPayload
): void {
  const promise = dispatchLeadAlert(env, payload).catch(() => undefined);
  if (ctx && typeof ctx.waitUntil === 'function') {
    try {
      ctx.waitUntil(promise);
      return;
    } catch {
      // Fall through silently
    }
  }
  void promise;
}
