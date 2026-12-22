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

export type RadarLevel = 'L1' | 'L2' | 'L3' | 'L4';

export type LeadAlertEventType =
  | 'deposit_reported'
  | 'deal_approved'
  | 'new_intake_submission'
  | 'deal_first_view'
  | 'golden_moment'
  | 'daily_followup_digest'
  | 'radar_l3_stakeholder'
  | 'radar_l3_starter_kit'
  | 'radar_l4_payment_stall'
  | 'deal_objection';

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
  viewCount?: number;
  totalTimeSec?: number;
  zaloScriptVi?: string;
  digestLines?: string[];
  digestDateKey?: string;
  radarLevel?: RadarLevel;
  stakeholderViews?: number;
  starterKitOrderCode?: string;
  starterKitCreditVnd?: number;
  objectionReason?: string;
  nextFollowupAt?: string;
}

export interface LeadAlertDispatchResult {
  dispatched: boolean;
  skippedReason?: 'deduplicated' | 'unconfigured';
  telegramSent: boolean;
  webhookSent: boolean;
}

const LEAD_ALERT_TIMEOUT_MS = 4000;
const DEAL_VIEW_DEDUP_TTL_SEC = 6 * 60 * 60; // 6 hours
const GOLDEN_MOMENT_DEDUP_TTL_SEC = 12 * 60 * 60; // 12 hours
const RADAR_L3_DEDUP_TTL_SEC = 12 * 60 * 60; // 12 hours
const RADAR_L4_DEDUP_TTL_SEC = 4 * 60 * 60; // 4 hours
const DAILY_DIGEST_DEDUP_TTL_SEC = 20 * 60 * 60; // 20 hours
const LOCAL_DEDUP_SEEN = new Map<string, number>();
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

export function buildGoldenMomentDedupKvKey(dealToken: string): string {
  const safeToken = dealToken.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return `alert:golden_moment:${safeToken}`;
}

export function buildDailyDigestDedupKvKey(dateKey: string): string {
  const safeDate = dateKey.replace(/[^0-9-]/g, '').slice(0, 16) || new Date().toISOString().slice(0, 10);
  return `alert:daily_digest:${safeDate}`;
}

export function buildRadarLevelDedupKvKey(dealToken: string, level: RadarLevel): string {
  const safeToken = dealToken.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return `alert:radar:${level}:${safeToken}`;
}

/**
 * Pure deterministic Golden Moment rule:
 * Trigger when a Deal Room is still active (not yet approved/paid) and the client
 * has viewed it at least 2 times OR spent >= 90 seconds inspecting it.
 */
export function shouldTriggerGoldenMoment(room: {
  status?: string;
  viewCount?: number;
  totalTimeSec?: number;
}): boolean {
  if (room.status !== 'active') return false;
  const views = typeof room.viewCount === 'number' ? room.viewCount : 0;
  const duration = typeof room.totalTimeSec === 'number' ? room.totalTimeSec : 0;
  return views >= 2 || duration >= 90;
}

/**
 * Builds a ready-to-paste Vietnamese Zalo closing script for Admin when a Golden Moment fires.
 */
export function buildGoldenMomentZaloScript(params: {
  clientName?: string;
  brandName?: string;
  requestCode?: string;
  dealUrl?: string;
}): string {
  const client = cleanText(params.clientName, 60) || 'anh/chị';
  const brand = cleanText(params.brandName, 80) || 'thương hiệu mình';
  const code = cleanText(params.requestCode, 32);
  const url = cleanText(params.dealUrl, 240);
  const codePart = code ? ` (mã ${code})` : '';
  const linkPart = url ? ` Link phòng duyệt nhanh: ${url}` : '';
  return `Chào ${client}, em thấy anh/chị vừa xem kỹ bản Demo và báo giá cho ${brand}${codePart}. Anh/chị cần em tinh chỉnh thêm mục nào (màu sắc, nút đặt lịch hay cấu trúc gói) trước khi chốt giữ suất ưu đãi Edge SEO 48h không ạ?${linkPart}`;
}

export function buildStarterKitCreditZaloScript(params: {
  clientName?: string;
  brandName?: string;
  orderCode: string;
  creditVnd?: number;
  dealUrl?: string;
}): string {
  const client = cleanText(params.clientName, 60) || 'anh/chị';
  const brand = cleanText(params.brandName, 80) || 'dự án của mình';
  const code = cleanText(params.orderCode, 32);
  const creditStr = fmtVnd(params.creditVnd || 250_000) || '250.000 đ';
  const linkPart = params.dealUrl ? ` Mở Phòng Chốt Deal: ${cleanText(params.dealUrl, 220)}` : '';
  return `Chào ${client}, cảm ơn anh/chị đã tải gói Starter Kit (${code}) cho ${brand}! Nếu muốn team DemoWeb0đ triển khai trọn gói lên tên miền thật trong 3–5 ngày, bên em HOÀN TRỪ 100% (${creditStr}) phí Starter Kit thẳng vào đợt cọc luôn ạ.${linkPart}`;
}

export function buildPaymentStallZaloScript(params: {
  clientName?: string;
  brandName?: string;
  requestCode?: string;
  depositVnd?: number;
}): string {
  const client = cleanText(params.clientName, 60) || 'anh/chị';
  const brand = cleanText(params.brandName, 80) || 'thương hiệu mình';
  const code = cleanText(params.requestCode, 32);
  const depStr = fmtVnd(params.depositVnd);
  return `Chào ${client}, em thấy anh/chị vừa mở mã VietQR đặt cọc cho ${brand}${code ? ` (${code})` : ''}${depStr ? ` (${depStr})` : ''}. Không biết app ngân hàng có gặp trục trặc gì hoặc anh/chị cần xuất hóa đơn/chia 2 đợt nhẹ hơn không để em hỗ trợ ngay nhé!`;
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

  if (payload.eventType === 'golden_moment') {
    const headline = `🌟 GOLDEN MOMENT — KHÁCH ĐANG CÂN NHẮC CHỐT · ${code}`;
    const views = typeof payload.viewCount === 'number' ? Math.max(0, Math.round(payload.viewCount)) : 0;
    const durationSec =
      typeof payload.totalTimeSec === 'number' ? Math.max(0, Math.round(payload.totalTimeSec)) : 0;
    const zaloScript =
      cleanText(payload.zaloScriptVi, 420) ||
      buildGoldenMomentZaloScript({
        clientName: client,
        brandName: brand,
        requestCode: code,
        dealUrl,
      });
    const lines = [
      headline,
      `• Thương hiệu: ${brand}${client ? ` (${client})` : ''}`,
      `• Mức quan tâm: ${views} lượt xem · ${durationSec} giây trên Deal Room`,
      ...(totalStr ? [`• Giá trị dự kiến: ${totalStr}${depositStr ? ` (Cọc ${depositStr})` : ''}`] : []),
      ...(dealUrl ? [`• Link Deal Room: ${dealUrl}`] : []),
      `• Kịch bản nhắn Zalo chốt đơn (copy dán ngay):`,
      `"${zaloScript}"`,
    ];
    return { priority: 'HOT', headline, text: lines.join('\n') };
  }

  if (payload.eventType === 'daily_followup_digest') {
    const dateKey = cleanText(payload.digestDateKey, 16) || new Date().toISOString().slice(0, 10);
    const items = (payload.digestLines || [])
      .map((l) => cleanText(l, 260))
      .filter(Boolean)
      .slice(0, 15);
    const headline = `📋 BẢN TIN CHỐT ĐƠN & CHĂM SÓC LEAD · ${dateKey} (${items.length} hồ sơ)`;
    const lines = [
      headline,
      ...(items.length > 0 ? items : ['• Hiện chưa có hồ sơ quá hạn chăm sóc.']),
    ];
    return { priority: 'WARM', headline, text: lines.join('\n') };
  }

  if (payload.eventType === 'radar_l3_stakeholder') {
    const views = Math.max(2, Math.round(Number(payload.stakeholderViews || payload.viewCount || 2)));
    const headline = `👥 RADAR L3 · SẾP / ĐỐI TÁC ĐANG CÙNG XEM DEMO (${views} thiết bị) · ${code}`;
    const zaloScript =
      cleanText(payload.zaloScriptVi, 420) ||
      buildGoldenMomentZaloScript({ clientName: client, brandName: brand, requestCode: code, dealUrl });
    const lines = [
      headline,
      `• Thương hiệu: ${brand}${client ? ` (${client})` : ''}`,
      `• Tín hiệu nóng: Đã có ${views} thiết bị riêng biệt mở link chia sẻ để duyệt nội bộ`,
      ...(totalStr ? [`• Khung dự toán: ${totalStr}${depositStr ? ` (Cọc ${depositStr})` : ''}`] : []),
      ...(dealUrl ? [`• Link liên quan: ${dealUrl}`] : []),
      `• Kịch bản nhắn Zalo chốt ngay:`,
      `"${zaloScript}"`,
    ];
    return { priority: 'HOT', headline, text: lines.join('\n') };
  }

  if (payload.eventType === 'radar_l3_starter_kit') {
    const kitCode = cleanText(payload.starterKitOrderCode || code, 32);
    const creditStr = fmtVnd(payload.starterKitCreditVnd || 250_000);
    const headline = `💎 RADAR L3 VIP · KHÁCH ĐÃ MUA STARTER KIT ($10) · ${kitCode}`;
    const zaloScript =
      cleanText(payload.zaloScriptVi, 420) ||
      buildStarterKitCreditZaloScript({
        clientName: client,
        brandName: brand,
        orderCode: kitCode,
        creditVnd: payload.starterKitCreditVnd || 250_000,
        dealUrl,
      });
    const lines = [
      headline,
      `• Thương hiệu: ${brand}${client ? ` (${client})` : ''}`,
      `• Quyền lợi hoàn cọc 100%: ${creditStr} (mã ${kitCode})`,
      ...(dealUrl ? [`• Link tải / Deal Room: ${dealUrl}`] : []),
      `• Kịch bản nhắn Zalo nâng cấp lên gói trọn gói:`,
      `"${zaloScript}"`,
    ];
    return { priority: 'HOT', headline, text: lines.join('\n') };
  }

  if (payload.eventType === 'radar_l4_payment_stall') {
    const headline = `🚨 RADAR L4 KHẨN · KHÁCH MỞ VIETQR NHƯNG CHƯA HOÀN TẤT CK · ${code}`;
    const zaloScript =
      cleanText(payload.zaloScriptVi, 420) ||
      buildPaymentStallZaloScript({
        clientName: client,
        brandName: brand,
        requestCode: code,
        depositVnd: payload.depositVnd,
      });
    const lines = [
      headline,
      `• Thương hiệu: ${brand}${client ? ` (${client})` : ''}`,
      ...(depositStr ? [`• Số tiền cọc đang chờ: ${depositStr}`] : []),
      ...(dealUrl ? [`• Deal Room: ${dealUrl}`] : []),
      `• Kịch bản nhắn Zalo hỗ trợ tức thì:`,
      `"${zaloScript}"`,
    ];
    return { priority: 'HOT', headline, text: lines.join('\n') };
  }

  if (payload.eventType === 'deal_objection') {
    const reason = cleanText(payload.objectionReason, 80) || 'other';
    const nextAt = cleanText(payload.nextFollowupAt, 40);
    const headline = `🧭 KHÁCH CHỌN HƯỚNG XỬ LÝ TẠI DEAL ROOM (${reason}) · ${code}`;
    const lines = [
      headline,
      `• Thương hiệu: ${brand}${client ? ` (${client})` : ''}`,
      `• Lý do / Lựa chọn: ${reason}`,
      ...(nextAt ? [`• Hẹn nhắc lại tự động: ${nextAt}`] : []),
      ...(dealUrl ? [`• Deal Room: ${dealUrl}`] : []),
    ];
    return { priority: 'WARM', headline, text: lines.join('\n') };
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

async function shouldSkipDedupKey(
  env: LeadAlertEnvLike,
  key: string,
  ttlSec: number
): Promise<boolean> {
  if (!key) return false;
  const kv = env.CORE_CACHE_KV || env.KV;
  const now = Date.now();

  if (kv) {
    try {
      const existing = await kv.get(key);
      if (existing) return true;
      await kv.put(key, String(now), { expirationTtl: ttlSec });
      return false;
    } catch {
      // Fallback cleanly to isolate memory map
    }
  }

  const prev = LOCAL_DEDUP_SEEN.get(key);
  if (prev && now - prev < ttlSec * 1000) {
    return true;
  }
  if (LOCAL_DEDUP_SEEN.size > 500) {
    LOCAL_DEDUP_SEEN.clear();
  }
  LOCAL_DEDUP_SEEN.set(key, now);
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

  if (payload.eventType === 'deal_first_view' && payload.dealToken?.trim()) {
    const skipped = await shouldSkipDedupKey(
      env,
      buildDealViewDedupKvKey(payload.dealToken.trim()),
      DEAL_VIEW_DEDUP_TTL_SEC
    );
    if (skipped) {
      return {
        dispatched: false,
        skippedReason: 'deduplicated',
        telegramSent: false,
        webhookSent: false,
      };
    }
  }

  if (payload.eventType === 'golden_moment' && payload.dealToken?.trim()) {
    const skipped = await shouldSkipDedupKey(
      env,
      buildGoldenMomentDedupKvKey(payload.dealToken.trim()),
      GOLDEN_MOMENT_DEDUP_TTL_SEC
    );
    if (skipped) {
      return {
        dispatched: false,
        skippedReason: 'deduplicated',
        telegramSent: false,
        webhookSent: false,
      };
    }
  }

  if (
    (payload.eventType === 'radar_l3_stakeholder' || payload.eventType === 'radar_l3_starter_kit') &&
    (payload.dealToken?.trim() || payload.starterKitOrderCode?.trim())
  ) {
    const tokenKey = (payload.dealToken || payload.starterKitOrderCode || '').trim();
    const skipped = await shouldSkipDedupKey(
      env,
      buildRadarLevelDedupKvKey(tokenKey, 'L3'),
      RADAR_L3_DEDUP_TTL_SEC
    );
    if (skipped) {
      return {
        dispatched: false,
        skippedReason: 'deduplicated',
        telegramSent: false,
        webhookSent: false,
      };
    }
  }

  if (payload.eventType === 'radar_l4_payment_stall' && payload.dealToken?.trim()) {
    const skipped = await shouldSkipDedupKey(
      env,
      buildRadarLevelDedupKvKey(payload.dealToken.trim(), 'L4'),
      RADAR_L4_DEDUP_TTL_SEC
    );
    if (skipped) {
      return {
        dispatched: false,
        skippedReason: 'deduplicated',
        telegramSent: false,
        webhookSent: false,
      };
    }
  }

  if (payload.eventType === 'daily_followup_digest') {
    const dateKey = payload.digestDateKey || new Date().toISOString().slice(0, 10);
    const skipped = await shouldSkipDedupKey(
      env,
      buildDailyDigestDedupKvKey(dateKey),
      DAILY_DIGEST_DEDUP_TTL_SEC
    );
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
