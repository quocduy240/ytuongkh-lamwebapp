import type { Page } from '@playwright/test';

export interface CapturedRegisterIntakeRequest {
  rawBody: string;
  json: Record<string, unknown>;
}

export interface OfflineMockContext {
  registerIntakeRequests: CapturedRegisterIntakeRequest[];
}

const LOCAL_ORIGINS = new Set(['http://localhost:4173', 'http://127.0.0.1:4173']);

/**
 * Intercepts all external network traffic (Firebase, Turnstile, Google Fonts, etc.)
 * and mocks local `/api/*` endpoints so E2E tests run deterministically offline.
 */
export async function setupOfflineMocks(page: Page): Promise<OfflineMockContext> {
  const registerIntakeRequests: CapturedRegisterIntakeRequest[] = [];

  await page.route('**/*', async (route) => {
    const req = route.request();
    const urlStr = req.url();

    let parsed: URL;
    try {
      parsed = new URL(urlStr);
    } catch {
      await route.continue();
      return;
    }

    // Block all external origins (Firebase, Turnstile, Google Fonts, third-party CDNs)
    if (!LOCAL_ORIGINS.has(parsed.origin)) {
      const corsHeaders = {
        'access-control-allow-origin': parsed.origin ? 'http://localhost:4173' : '*',
        'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'access-control-allow-headers': '*',
        'access-control-allow-credentials': 'true',
      };

      if (req.method().toUpperCase() === 'OPTIONS') {
        await route.fulfill({
          status: 204,
          headers: corsHeaders,
          body: '',
        });
        return;
      }

      if (parsed.hostname.includes('firestore.googleapis.com')) {
        // Immediate deterministic PERMISSION_DENIED with CORS headers so Firestore SDK
        // rejects setDoc cleanly instead of treating a missing CORS header as offline retry.
        await route.fulfill({
          status: 403,
          headers: {
            ...corsHeaders,
            'content-type': 'application/json',
          },
          body: JSON.stringify([
            {
              error: {
                code: 403,
                message: 'Blocked in E2E test',
                status: 'PERMISSION_DENIED',
              },
            },
          ]),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        contentType: 'text/plain',
        body: '',
      });
      return;
    }

    // Do not boot the real Firebase SDK chunk during offline E2E tests
    if (/\/assets\/vendor-firebase[^/]*\.js$/i.test(parsed.pathname)) {
      await route.abort('blockedbyclient');
      return;
    }

    // Mock local backend API routes
    if (parsed.pathname.startsWith('/api/')) {
      const method = req.method().toUpperCase();

      if (parsed.pathname === '/api/crm/public/register-intake' && method === 'POST') {
        const rawBody = req.postData() || '{}';
        let json: Record<string, unknown> = {};
        try {
          json = JSON.parse(rawBody) as Record<string, unknown>;
        } catch {
          json = {};
        }
        registerIntakeRequests.push({ rawBody, json });
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            portalAccessToken: 'test-token',
          }),
        });
        return;
      }

      if (parsed.pathname === '/api/security/prepare-submission' && method === 'POST') {
        let body: Record<string, unknown> = {};
        try {
          body = JSON.parse(req.postData() || '{}') as Record<string, unknown>;
        } catch {
          body = {};
        }
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            piiEncrypted: false,
            storagePhoneZalo: String(body.phoneZalo || ''),
            storageEmail: String(body.email || ''),
            encryptedPii: {},
          }),
        });
        return;
      }

      if (parsed.pathname === '/api/cf/submissions' && method === 'POST') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            record: { id: 'test-submission-id' },
          }),
        });
        return;
      }

      if (parsed.pathname === '/api/cf/bootstrap') {
        // Return ok: false so frontend uses deterministic DEFAULT_SITE_SETTINGS
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: false }),
        });
        return;
      }

      if (parsed.pathname === '/api/health') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            webhookSecretConfigured: false,
          }),
        });
        return;
      }

      if (
        parsed.pathname === '/api/edge/season-state' ||
        parsed.pathname === '/api/edge/seo-config'
      ) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: false }),
        });
        return;
      }

      if (parsed.pathname === '/api/core/public-feed') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            posts: [],
            products: [],
            plugins: [],
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true }),
      });
      return;
    }

    await route.continue();
  });

  return { registerIntakeRequests };
}

/**
 * Ensures the app's anti-bot time-trap threshold (minFormSeconds = 4s) has elapsed
 * naturally without modifying application code.
 */
export async function waitForMinFormSeconds(page: Page, openedAtMs: number): Promise<void> {
  const remainingMs = Math.max(0, 4_300 - (Date.now() - openedAtMs));
  if (remainingMs > 0) {
    await page.waitForTimeout(remainingMs);
  }
}
