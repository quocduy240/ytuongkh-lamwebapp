import { describe, expect, it } from 'vitest';
import { handleEdgeApiRequest, serveDynamicLlmsTxt } from '../../src/edge/router';
import {
  buildCorsHeaders,
  buildSecurityHeaders,
  detectAiScraperOrBot,
  validateSafeWebhookUrl,
} from '../../src/edge/security';
import { buildRobotsTxt } from '../../src/edge/seoEngine';
import {
  DEFAULT_EDGE_SEASON_CONFIG,
  resolveActiveSeason,
  sanitizeSeasonalThemeConfig,
} from '../../src/edge/seasonEngine';
import { DEFAULT_SITE_SETTINGS } from '../../src/data/defaultConfig';

describe('Bước 1 Production Security, GEO/AEO (/llms.txt) & Season UX', () => {
  describe('P0-2: /api/health endpoint lockdown', () => {
    it('returns ONLY minimal public fields without Admin Bearer token (zero *Configured leaks)', async () => {
      const req = new Request('https://ytuongkh.duyvo.win/api/health', {
        method: 'GET',
        headers: { 'user-agent': 'Mozilla/5.0' },
      });
      const res = await handleEdgeApiRequest(req, {
        RUNTIME_NAME: 'cloudflare-worker',
        GEMINI_API_KEY: 'secret-test-key',
        ENCRYPTION_MASTER_KEY: 'secret-enc-key',
        TURNSTILE_SECRET_KEY: 'secret-ts-key',
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as Record<string, unknown>;
      expect(body).toEqual({
        online: true,
        runtime: 'cloudflare-worker',
        antiScraperActive: true,
      });
      for (const key of Object.keys(body)) {
        expect(key.toLowerCase()).not.toContain('configured');
      }
    });

    it('rejects forged/invalid Bearer tokens on /api/health and still returns ONLY minimal fields', async () => {
      const req = new Request('https://ytuongkh.duyvo.win/api/health', {
        method: 'GET',
        headers: {
          'user-agent': 'Mozilla/5.0',
          authorization: 'Bearer invalid.jwt.token',
        },
      });
      const res = await handleEdgeApiRequest(req, {
        RUNTIME_NAME: 'cloudflare-worker',
        GEMINI_API_KEY: 'secret-test-key',
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as Record<string, unknown>;
      expect(Object.keys(body).sort()).toEqual(['antiScraperActive', 'online', 'runtime']);
    });

    it('supports HEAD /api/health with 200 and empty body for uptime monitors', async () => {
      const req = new Request('https://ytuongkh.duyvo.win/api/health', {
        method: 'HEAD',
        headers: { 'user-agent': 'UptimeRobot/2.0' },
      });
      const res = await handleEdgeApiRequest(req, { RUNTIME_NAME: 'cloudflare-worker' });
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toBe('');
    });
  });

  describe('P0-3: AI Search bots allowed vs AI Training scrapers blocked', () => {
    it('allows AI Search & citation bots on public GET routes', () => {
      for (const ua of [
        'OAI-SearchBot/1.0 (+https://openai.com/searchbot)',
        'Mozilla/5.0 AppleWebKit/537.36 ChatGPT-User/1.0',
        'PerplexityBot/1.0 (+https://perplexity.ai/perplexitybot)',
        'Mozilla/5.0 AppleWebKit/537.36 ClaudeBot/1.0',
      ]) {
        const result = detectAiScraperOrBot(ua);
        expect(result.blocked).toBe(false);
      }
    });

    it('blocks AI Search bots on mutating API calls when blockAiSearchBots is true', () => {
      for (const ua of ['OAI-SearchBot/1.0', 'ChatGPT-User/1.0', 'PerplexityBot/1.0', 'ClaudeBot/1.0']) {
        const result = detectAiScraperOrBot(ua, { blockAiSearchBots: true });
        expect(result.blocked).toBe(true);
      }
    });

    it('keeps AI Training scrapers blocked on all routes', () => {
      for (const ua of [
        'GPTBot/1.0',
        'CCBot/2.0',
        'Bytespider',
        'Claude-Web/1.0',
        'anthropic-ai',
        'Google-Extended',
        'Amazonbot/0.1',
        'Applebot-Extended',
        'Meta-ExternalAgent/1.1',
      ]) {
        const result = detectAiScraperOrBot(ua);
        expect(result.blocked).toBe(true);
      }
    });

    it('generates robots.txt allowing AI Search bots on public paths, blocking training scrapers, and advertising /llms.txt', () => {
      const robots = buildRobotsTxt(undefined, 'https://ytuongkh.duyvo.win');
      expect(robots).toContain('# LLMs.txt: https://ytuongkh.duyvo.win/llms.txt');
      expect(robots).toContain('User-agent: OAI-SearchBot\nAllow: /');
      expect(robots).toContain('User-agent: ChatGPT-User\nAllow: /');
      expect(robots).toContain('User-agent: PerplexityBot\nAllow: /');
      expect(robots).toContain('User-agent: ClaudeBot\nAllow: /');
      expect(robots).toContain('User-agent: GPTBot\nDisallow: /');
      expect(robots).toContain('User-agent: CCBot\nDisallow: /');
      expect(robots).toContain('User-agent: Bytespider\nDisallow: /');
      expect(robots).toContain('Disallow: /admin');
      expect(robots).toContain('Disallow: /api/');
      expect(robots).toContain('Disallow: /phac-thao/');
      expect(robots).toContain('Sitemap: https://ytuongkh.duyvo.win/sitemap.xml');
    });
  });

  describe('P0-4: Dynamic /llms.txt for GEO/AEO', () => {
    it('serves UTF-8 plain text containing service summary and all 12 industry demo packs without D1 bound', async () => {
      const req = new Request('https://ytuongkh.duyvo.win/llms.txt', { method: 'GET' });
      const res = await serveDynamicLlmsTxt(req, {});
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/plain');
      const body = await res.text();
      expect(body).toContain('DemoWeb0đ');
      expect(body).toContain('https://ytuongkh.duyvo.win');
      for (const slug of [
        'nail-spa',
        'medical-clinic',
        'edtech-academy',
        'organic-store',
        'cafe-fnb',
        'nha-khoa',
        'gym-yoga',
        'garage-oto',
        'ke-toan-luat',
        'noi-that-xay-dung',
        'nong-san-thuc-duong',
        'tiec-cuoi-su-kien',
      ]) {
        expect(body).toContain(`/mau/${slug}`);
      }
    });

    it('supports HEAD /llms.txt with 200 and empty body', async () => {
      const req = new Request('https://ytuongkh.duyvo.win/llms.txt', { method: 'HEAD' });
      const res = await serveDynamicLlmsTxt(req, {});
      expect(res.status).toBe(200);
      expect(await res.text()).toBe('');
    });
  });

  describe('P0-5: SeasonEngine defaults to 4 natural time windows & ambient particles off', () => {
    it('uses time_schedule mode with ambient particles off and manual switch enabled by default', () => {
      expect(DEFAULT_EDGE_SEASON_CONFIG.mode).toBe('time_schedule');
      expect(DEFAULT_EDGE_SEASON_CONFIG.enableAmbientParticles).toBe(false);
      expect(DEFAULT_EDGE_SEASON_CONFIG.allowManualSwitch).toBe(true);

      expect(DEFAULT_SITE_SETTINGS.seasonalTheme?.mode).toBe('time_schedule');
      expect(DEFAULT_SITE_SETTINGS.seasonalTheme?.enableAmbientParticles).toBe(false);
      expect(DEFAULT_SITE_SETTINGS.seasonalTheme?.allowManualSwitch).toBe(true);
    });

    it('normalizes legacy/alias "time_windows" mode to "time_schedule"', () => {
      const sanitized = sanitizeSeasonalThemeConfig({
        mode: 'time_windows' as unknown as 'time_schedule',
      });
      expect(sanitized.mode).toBe('time_schedule');
    });

    it('keeps season stable across 1-minute intervals within a Vietnam daytime window', () => {
      // 08:00 and 08:02 Asia/Ho_Chi_Minh (UTC+7) -> 01:00 and 01:02 UTC
      const t1 = Date.UTC(2026, 4, 10, 1, 0, 0);
      const t2 = Date.UTC(2026, 4, 10, 1, 2, 0);
      const s1 = resolveActiveSeason(DEFAULT_EDGE_SEASON_CONFIG, t1);
      const s2 = resolveActiveSeason(DEFAULT_EDGE_SEASON_CONFIG, t2);
      expect(s1.season).toBe('spring');
      expect(s2.season).toBe('spring');
      expect(s1.mode).toBe('time_schedule');
    });
  });

  describe('Security & Runtime Hardening Regression Guards', () => {
    it('allows same-origin microphone for Web Speech API while blocking cross-origin iframes', () => {
      const htmlHeaders = buildSecurityHeaders(false);
      expect(htmlHeaders['Permissions-Policy']).toContain('microphone=(self)');
      expect(htmlHeaders['Permissions-Policy']).not.toContain('microphone=()');
    });

    it('includes PATCH in CORS Access-Control-Allow-Methods for allowlisted origins', () => {
      const req = new Request('https://ytuongkh.duyvo.win/api/core/orders/ord-1', {
        method: 'OPTIONS',
        headers: { origin: 'https://ytuongkh.duyvo.win' },
      });
      const cors = buildCorsHeaders(req, 'https://ytuongkh.duyvo.win');
      expect(cors['Access-Control-Allow-Origin']).toBe('https://ytuongkh.duyvo.win');
      expect(cors['Access-Control-Allow-Methods']).toContain('PATCH');
    });

    it('blocks bracketed IPv6 loopback, private IPv6, and CGNAT hosts in validateSafeWebhookUrl', () => {
      for (const badUrl of [
        'https://[::1]/hook',
        'https://[fe80::1]/hook',
        'https://[fc00::1]/hook',
        'https://[::ffff:169.254.169.254]/latest',
        'https://100.64.0.1/hook',
        'https://sub.localhost/hook',
      ]) {
        const res = validateSafeWebhookUrl(badUrl, ['[::1]', '100.64.0.1', 'sub.localhost']);
        expect(res.valid).toBe(false);
      }
    });
  });
});
