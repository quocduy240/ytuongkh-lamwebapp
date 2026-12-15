import { describe, expect, it } from 'vitest';
import {
  detectAdminRoute,
  detectArticleRouteFromPathname,
  detectAuditRoute,
  detectClientPortalToken,
  detectCoreWorkspaceRoute,
  detectCustomDemoId,
  detectDealRoomToken,
  detectDemoPackRoute,
  detectReferralCode,
  detectRouteFromPathname,
  detectSketchRoute,
  detectStandaloneDemoRoute,
} from '../../src/utils/appRouteMatcher';
import workerEntry from '../../src/worker/index';

describe('appRouteMatcher — Pure URL & Pathname Routing Helpers (QW-5)', () => {
  it('detects admin, core workspace, and article routes cleanly', () => {
    expect(detectAdminRoute('/admin')).toBe(true);
    expect(detectAdminRoute('/', '?admin=true')).toBe(true);
    expect(detectAdminRoute('/')).toBe(false);

    expect(detectCoreWorkspaceRoute('/core/cms')).toBe('cms');
    expect(detectCoreWorkspaceRoute('/core')).toBe('commerce');
    expect(detectCoreWorkspaceRoute('/', '?core=orders')).toBe('orders');

    expect(detectArticleRouteFromPathname('/bai-viet')).toEqual({ active: true, slug: null });
    expect(detectArticleRouteFromPathname('/bai-viet/thiet-ke-web-nha-khoa/')).toEqual({
      active: true,
      slug: 'thiet-ke-web-nha-khoa',
    });
  });

  it('detects demo packs, custom previews, deal rooms, client portals, sketches, audits, and referrals', () => {
    expect(detectDemoPackRoute('/mau/nha-khoa', '?theme=corporate_pro')).toEqual({
      slug: 'nha-khoa',
      themeId: 'corporate_pro',
    });
    expect(detectDemoPackRoute('/mau/cafe-fnb', '?theme=invalid')).toEqual({
      slug: 'cafe-fnb',
      themeId: null,
    });

    expect(detectCustomDemoId('/preview/demoweb-abc1234567')).toBe('demoweb-abc1234567');
    expect(detectCustomDemoId('/', '', 'demoweb-aura99.duyvo.win')).toBe('demoweb-aura99');
    expect(detectStandaloneDemoRoute('/demo/minimal_modern')).toBe('minimal_modern');

    expect(detectDealRoomToken('/deal/deal_token_1234')).toBe('deal_token_1234');
    expect(detectClientPortalToken('/client/portal_token_12345678')).toBe('portal_token_12345678');
    expect(detectSketchRoute('/phac-thao/AbCdEfGh1234567890', '?embed=1')).toEqual({
      token: 'AbCdEfGh1234567890',
      embed: true,
    });
    expect(detectAuditRoute('/audit/xray-ab12cd34ef56')).toEqual({
      auditId: 'xray-ab12cd34ef56',
    });
    expect(detectReferralCode('?ref=duyvo_vip')).toBe('DUYVO_VIP');
    expect(detectReferralCode('?ref=article_slug&preset=spa')).toBe('');

    const snap = detectRouteFromPathname('/audit/xray-99887766aabb', '?ref=partner1');
    expect(snap.auditRoute?.auditId).toBe('xray-99887766aabb');
    expect(snap.referralCode).toBe('PARTNER1');
    expect(snap.isAdmin).toBe(false);
  });
});

describe('Worker Anti-Soft-404 Guard (QW-3)', () => {
  const noopCtx = {
    waitUntil: () => {},
    passThroughOnException: () => {},
  };

  it('returns HTTP 404 with X-Robots-Tag: noindex, nofollow for /assets/aistudio/* and .md/.sql/.map files', async () => {
    const blockedUrls = [
      'https://ytuongkh.duyvo.win/assets/aistudio/YTUONGKH_AISTUDIO_INTEGRATION_PLAN_8979a585.md',
      'https://ytuongkh.duyvo.win/README.md',
      'https://ytuongkh.duyvo.win/migrations/0001_init.sql',
      'https://ytuongkh.duyvo.win/assets/index-abc.js.map',
    ];

    for (const target of blockedUrls) {
      const res = await workerEntry.fetch(new Request(target), {}, noopCtx);
      expect(res.status, `Expected 404 for ${target}`).toBe(404);
      expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
      expect(res.headers.get('cache-control')).toContain('no-store');
    }
  });
});
