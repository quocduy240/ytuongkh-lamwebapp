import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

import {
  computeDealRoomEffectivePricing,
  DEFAULT_DEAL_ROOM_ADDONS,
} from '../../src/types/dealRoom.ts';
import {
  buildZaloContactUrl,
  buildZaloPrefillMessage,
} from '../../src/utils/zaloDeepLink.ts';
import {
  buildDealViewDedupKvKey,
  dispatchLeadAlert,
  formatLeadAlertMessage,
} from '../../src/edge/leadAlertNotifier.ts';
import {
  handleEdgeApiRequest,
  buildHomeSsrCacheKey,
  buildArticleSsrCacheKey,
  buildDemoSsrCacheKey,
  invalidateEdgeSsrCache,
  resolveAuditFirstByteMeta,
  resolveHomeFirstByteSsr,
  resolveArticleFirstByteSeo,
  resolveDemoPackFirstByteSeo,
  serveDynamicRobotsTxt,
  serveDynamicSitemapXml,
  serveDynamicLlmsTxt,
  handleScheduledCron,
} from '../../src/edge/router.ts';

describe('Deal Room 2.0 — Pure Pricing & Add-ons Validation', () => {
  it('calculates base total, deposit, final balance, and extra days with zero add-ons', () => {
    const res = computeDealRoomEffectivePricing({
      totalVnd: 9_500_000,
      depositPct: 40,
      addons: [...DEFAULT_DEAL_ROOM_ADDONS],
      selectedAddonIds: [],
    });
    expect(res.addonsTotalVnd).toBe(0);
    expect(res.effectiveTotalVnd).toBe(9_500_000);
    expect(res.effectiveDepositVnd).toBe(3_800_000);
    expect(res.finalVnd).toBe(5_700_000);
    expect(res.extraDays).toBe(0);
    expect(res.validSelectedIds).toEqual([]);
  });

  it('adds validated add-ons, deduplicates, and ignores unknown/injected IDs', () => {
    const res = computeDealRoomEffectivePricing(
      {
        totalVnd: 10_000_000,
        depositPct: 50,
        addons: [...DEFAULT_DEAL_ROOM_ADDONS],
        selectedAddonIds: [],
      },
      ['bilingual_vi_en', 'zalo_telegram_alerts', 'bilingual_vi_en', 'hacked_negative_price']
    );

    // 2,500,000 + 1,800,000 = 4,300,000
    expect(res.addonsTotalVnd).toBe(4_300_000);
    expect(res.effectiveTotalVnd).toBe(14_300_000);
    expect(res.effectiveDepositVnd).toBe(7_150_000);
    expect(res.finalVnd).toBe(7_150_000);
    expect(res.extraDays).toBe(3); // 2 + 1
    expect(res.validSelectedIds).toEqual(['bilingual_vi_en', 'zalo_telegram_alerts']);
  });
});

describe('Zalo-First Deep-Link & Pre-fill Message Builder', () => {
  it('normalizes Vietnamese phone numbers (0xxx, +84xxx, 84xxx) to https://zalo.me/<digits>', () => {
    expect(buildZaloContactUrl('0908 123 456')).toBe('https://zalo.me/0908123456');
    expect(buildZaloContactUrl('+84 908-123-456')).toBe('https://zalo.me/0908123456');
    expect(buildZaloContactUrl('84908123456')).toBe('https://zalo.me/0908123456');
    expect(buildZaloContactUrl('https://zalo.me/0912345678')).toBe('https://zalo.me/0912345678');
  });

  it('rejects too-short/invalid numbers gracefully', () => {
    expect(buildZaloContactUrl('123')).toBe('');
    expect(buildZaloContactUrl('')).toBe('');
  });

  it('builds natural Vietnamese pre-fill messages for all 3 actions', () => {
    const demoMsg = buildZaloPrefillMessage({
      action: 'demo_request',
      brandName: 'Nha Khoa Minh Tâm',
      requestCode: 'YC-2026-009',
      dealUrl: 'https://ytuongkh.duyvo.win/demo-cua-ban/abc123',
    });
    expect(demoMsg).toMatch(/Nha Khoa Minh Tâm/);
    expect(demoMsg).toMatch(/YC-2026-009/);
    expect(demoMsg).toMatch(/demo-cua-ban\/abc123/);

    const depositMsg = buildZaloPrefillMessage({
      action: 'deposit_confirm',
      brandName: 'Spa Lụa Việt',
      requestCode: 'YC-2026-011',
      amountVnd: 5_200_000,
      selectedAddonTitles: ['Đa ngôn ngữ Việt – Anh chuẩn SEO'],
    });
    expect(depositMsg).toMatch(/Spa Lụa Việt/);
    expect(depositMsg).toMatch(/5\.200\.000/);
    expect(depositMsg).toMatch(/Đa ngôn ngữ Việt – Anh chuẩn SEO/);

    const approveMsg = buildZaloPrefillMessage({
      action: 'deal_approve',
      brandName: 'Cà Phê Đồi Thông',
      requestCode: 'YC-2026-012',
      amountVnd: 12_000_000,
    });
    expect(approveMsg).toMatch(/Cà Phê Đồi Thông/);
    expect(approveMsg).toMatch(/YC-2026-012/);
    expect(approveMsg).toMatch(/12\.000\.000/);
  });
});

describe('Edge Lead Alert Notifier (Web Standard fetch + KV 6h Dedup)', () => {
  it('returns unconfigured cleanly when neither Telegram nor Webhook env is set', async () => {
    const res = await dispatchLeadAlert(
      {},
      {
        eventType: 'new_intake_submission',
        requestCode: 'YC-001',
        brandName: 'Test Brand',
      }
    );
    expect(res.dispatched).toBe(false);
    expect(res.skippedReason).toBe('unconfigured');
    expect(res.telegramSent).toBe(false);
    expect(res.webhookSent).toBe(false);
  });

  it('formats HOT alerts with currency, add-ons, and reference', () => {
    const msg = formatLeadAlertMessage({
      eventType: 'deposit_reported',
      requestCode: 'YC-999',
      brandName: 'Gara Minh Quân',
      clientName: 'Anh Quân',
      totalVnd: 12_000_000,
      depositVnd: 4_800_000,
      selectedAddonTitles: ['Đa ngôn ngữ Việt – Anh chuẩn SEO'],
      depositReference: 'COC YC999',
      dealUrl: 'https://ytuongkh.duyvo.win/?deal=tok_12345678',
    });
    expect(msg.priority).toBe('HOT');
    expect(msg.text).toMatch(/YC-999/);
    expect(msg.text).toMatch(/4\.800\.000/);
    expect(msg.text).toMatch(/COC YC999/);
  });

  it('dispatches to Telegram & Webhook via mocked fetch and deduplicates deal_first_view via KV', async () => {
    const originalFetch = globalThis.fetch;
    const calls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const kvStore = new Map<string, string>();
    const kv = {
      async get(key: string) {
        return kvStore.get(key) ?? null;
      },
      async put(key: string, value: string) {
        kvStore.set(key, value);
      },
    };

    try {
      const env = {
        TELEGRAM_BOT_TOKEN: '123456:TEST_TOKEN',
        TELEGRAM_CHAT_ID: '-100123456',
        WEBHOOK_URL: 'https://hook.eu2.make.com/test-webhook-id',
        KV: kv,
      };
      const token = 'deal_tok_dedup_001';

      const first = await dispatchLeadAlert(env, {
        eventType: 'deal_first_view',
        dealToken: token,
        requestCode: 'YC-501',
        brandName: 'Phòng Khám An Hòa',
        totalVnd: 9_500_000,
      });
      expect(first.dispatched).toBe(true);
      expect(first.telegramSent).toBe(true);
      expect(first.webhookSent).toBe(true);
      expect(calls.length).toBe(2);
      expect(kvStore.has(buildDealViewDedupKvKey(token))).toBe(true);

      const second = await dispatchLeadAlert(env, {
        eventType: 'deal_first_view',
        dealToken: token,
        requestCode: 'YC-501',
        brandName: 'Phòng Khám An Hòa',
        totalVnd: 9_500_000,
      });
      expect(second.dispatched).toBe(false);
      expect(second.skippedReason).toBe('deduplicated');
      expect(calls.length).toBe(2);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('swallows network failures gracefully without ever throwing', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error('Simulated network timeout');
    }) as typeof fetch;

    try {
      const res = await dispatchLeadAlert(
        {
          TELEGRAM_BOT_TOKEN: '123456:TEST_TOKEN',
          TELEGRAM_CHAT_ID: '-100123456',
        },
        {
          eventType: 'deal_approved',
          requestCode: 'YC-502',
          brandName: 'Bếp Xanh',
        }
      );
      expect(res.dispatched).toBe(false);
      expect(res.telegramSent).toBe(false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('Strangler Fig Refactoring — src/edge/router.ts Facade & Sub-Router Dispatch', () => {
  it('keeps src/edge/router.ts strictly under 500 lines and preserves all public exports', () => {
    const routerPath = path.resolve(process.cwd(), 'src/edge/router.ts');
    const lineCount = fs.readFileSync(routerPath, 'utf8').split('\n').length;
    expect(lineCount).toBeLessThan(500);

    // Verify all 13 runtime exports remain intact
    expect(typeof handleEdgeApiRequest).toBe('function');
    expect(typeof buildHomeSsrCacheKey).toBe('function');
    expect(typeof buildArticleSsrCacheKey).toBe('function');
    expect(typeof buildDemoSsrCacheKey).toBe('function');
    expect(typeof invalidateEdgeSsrCache).toBe('function');
    expect(typeof resolveAuditFirstByteMeta).toBe('function');
    expect(typeof resolveHomeFirstByteSsr).toBe('function');
    expect(typeof resolveArticleFirstByteSeo).toBe('function');
    expect(typeof resolveDemoPackFirstByteSeo).toBe('function');
    expect(typeof serveDynamicRobotsTxt).toBe('function');
    expect(typeof serveDynamicSitemapXml).toBe('function');
    expect(typeof serveDynamicLlmsTxt).toBe('function');
    expect(typeof handleScheduledCron).toBe('function');
  });

  it('dispatches requests cleanly across all 5 sub-routers and returns 404 for unknown routes', async () => {
    const makeReq = (pathname: string, method = 'GET') =>
      new Request(`https://ytuongkh.duyvo.win${pathname}`, {
        method,
        headers: {
          'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0',
        },
      });

    // 1. healthAndSeoRoutes -> GET /api/health
    const healthRes = await handleEdgeApiRequest(makeReq('/api/health'), {});
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as { online?: boolean };
    expect(healthJson.online).toBe(true);

    // 2. dealAndPaymentRoutes -> GET /api/deals/public/case-studies & /api/deal-room/ alias
    const caseRes = await handleEdgeApiRequest(makeReq('/api/deals/public/case-studies'), {});
    expect(caseRes.status).toBe(200);
    const caseAliasRes = await handleEdgeApiRequest(
      makeReq('/api/deal-room/public/case-studies'),
      {}
    );
    expect(caseAliasRes.status).toBe(200);

    // 3. cmsAndCoreRoutes -> GET /api/demo-packs
    const packsRes = await handleEdgeApiRequest(makeReq('/api/demo-packs'), {});
    expect(packsRes.status).toBe(200);
    const packsJson = (await packsRes.json()) as { ok?: boolean; items?: unknown[] };
    expect(packsJson.ok).toBe(true);
    expect(Array.isArray(packsJson.items) && packsJson.items.length >= 12).toBe(true);

    // 4. refinementAndCrmRoutes -> GET /api/crm/public/progress/:token (returns 503 when D1 unbound)
    const crmRes = await handleEdgeApiRequest(
      makeReq('/api/crm/public/progress/trk_1234567890abcdef'),
      {}
    );
    expect(crmRes.status).toBe(503);

    // 5. factoryRoutes -> GET /api/agent/telemetry (admin-protected route returns 401/403, proving dispatch)
    const telemetryRes = await handleEdgeApiRequest(makeReq('/api/agent/telemetry'), {});
    expect([401, 403]).toContain(telemetryRes.status);

    // 6. Unknown route -> 404
    const notFoundRes = await handleEdgeApiRequest(makeReq('/api/non-existent-route-xyz'), {});
    expect(notFoundRes.status).toBe(404);
  });
});
