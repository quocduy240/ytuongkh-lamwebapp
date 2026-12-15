import { expect, test } from '@playwright/test';
import { setupOfflineMocks, waitForMinFormSeconds } from './helpers/mockNetwork';

test.describe('Bước 10 — Instant Personalized Demo Sketch', () => {
  test('quick submit creates nha-khoa sketch with client brand, switches theme, opens /phac-thao/:token with noindex & zero PII', async ({
    page,
  }) => {
    await setupOfflineMocks(page);

    const MOCK_TOKEN = 'Sk3tchT0k3n_NhaKhoaAnhDuong_2026';
    const CLIENT_BRAND = 'Nha Khoa Ánh Dương';
    const CLIENT_PHONE = '0909888777';

    const createdSketches = new Map<
      string,
      {
        token: string;
        requestCode: string;
        slug: string;
        themeId: string;
        overrides: Record<string, unknown>;
        createdAt: string;
        views: number;
      }
    >();
    const patchPayloads: Array<Record<string, unknown>> = [];
    const analyticsPayloads: Array<Record<string, unknown>> = [];

    // Register specific sketch & analytics interceptors (Playwright runs last-registered route first)
    await page.route('**/api/demo-sketch**', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const method = req.method().toUpperCase();

      if (url.pathname === '/api/demo-sketch' && method === 'POST') {
        const body = JSON.parse(req.postData() || '{}') as {
          requestCode: string;
          slug: string;
          themeId: string;
          overrides: Record<string, unknown>;
        };
        const record = {
          token: MOCK_TOKEN,
          requestCode: body.requestCode,
          slug: body.slug,
          themeId: body.themeId,
          overrides: body.overrides || {},
          createdAt: new Date().toISOString(),
          views: 0,
        };
        createdSketches.set(MOCK_TOKEN, record);
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          headers: { 'X-Robots-Tag': 'noindex, nofollow' },
          body: JSON.stringify({
            ok: true,
            token: MOCK_TOKEN,
            url: `/phac-thao/${MOCK_TOKEN}`,
            sketch: record,
          }),
        });
        return;
      }

      const tokenMatch = url.pathname.match(/^\/api\/demo-sketch\/([A-Za-z0-9_-]+)$/);
      if (tokenMatch) {
        const token = tokenMatch[1];
        const existing = createdSketches.get(token);

        if (method === 'GET') {
          if (!existing) {
            await route.fulfill({
              status: 404,
              contentType: 'application/json',
              body: JSON.stringify({ ok: false, error: 'Not found' }),
            });
            return;
          }
          if (url.searchParams.get('countView') === '1') {
            existing.views += 1;
          }
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            headers: { 'X-Robots-Tag': 'noindex, nofollow' },
            body: JSON.stringify({
              ok: true,
              sketch: existing,
              pack: null,
            }),
          });
          return;
        }

        if (method === 'PATCH') {
          const body = JSON.parse(req.postData() || '{}') as { themeId?: string };
          patchPayloads.push(body);
          if (existing && typeof body.themeId === 'string') {
            existing.themeId = body.themeId;
          }
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ ok: true, sketch: existing }),
          });
          return;
        }
      }

      await route.fallback();
    });

    await page.route('**/api/cf/analytics', async (route) => {
      try {
        const body = JSON.parse(route.request().postData() || '{}') as Record<string, unknown>;
        analyticsPayloads.push(body);
      } catch {
        // ignore
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true }),
      });
    });

    const openedAt = Date.now();
    await page.goto('/#bieu-mau', { waitUntil: 'domcontentloaded' });

    // Switch to quick intake mode if desktop defaulted to detailed form
    const quickModeBtn = page.getByTestId('intake-mode-quick');
    if (await quickModeBtn.isVisible().catch(() => false)) {
      await quickModeBtn.click();
    }

    // Fill quick intake with dental clinic description in District 1
    await page.getByTestId('quick-need-new_web').click();
    await page
      .getByTestId('quick-summary-input')
      .fill('Phòng khám nha khoa ở Q.1 — chuyên niềng răng và đặt lịch online');
    await page.getByTestId('quick-fullname-input').fill(CLIENT_BRAND);
    await page.getByTestId('quick-phone-input').fill(CLIENT_PHONE);

    await waitForMinFormSeconds(page, openedAt);
    await page.getByTestId('quick-submit-btn').click();

    // ThankYouView renders immediately (non-blocking)
    await expect(page.getByTestId('thank-you-view')).toBeVisible({ timeout: 10_000 });

    // Sketch card appears with matched `nha-khoa` pack & client's brand name
    const sketchCard = page.getByTestId('thankyou-sketch-card');
    await expect(sketchCard).toBeVisible({ timeout: 10_000 });
    await expect(sketchCard).toHaveAttribute('data-sketch-slug', 'nha-khoa');
    await expect(page.getByTestId('thankyou-sketch-heading')).toContainText(
      `Bản phác thảo cho ${CLIENT_BRAND}`
    );

    const previewRenderer = sketchCard.getByTestId('demo-renderer-root');
    await expect(previewRenderer).toBeVisible();
    await expect(previewRenderer).toContainText(CLIENT_BRAND);

    // Zero client phone number anywhere inside the sketch preview canvas
    const previewText = await previewRenderer.innerText();
    expect(previewText).not.toContain(CLIENT_PHONE);

    // Switch theme in ThankYouView -> triggers PATCH /api/demo-sketch/:token & updates data-theme-id
    await page.getByTestId('thankyou-sketch-theme-luxury_premium').click();
    await expect(previewRenderer).toHaveAttribute('data-theme-id', 'luxury_premium');
    await expect.poll(() => patchPayloads.length).toBeGreaterThanOrEqual(1);
    expect(patchPayloads[0]).toEqual({ themeId: 'luxury_premium' });

    // Open full screen -> /phac-thao/:token
    await page.getByTestId('thankyou-sketch-fullscreen-link').click();
    await expect(page).toHaveURL(new RegExp(`/phac-thao/${MOCK_TOKEN}$`));
    await expect(page.getByTestId('sketch-route-title')).toContainText(
      `Bản phác thảo cho ${CLIENT_BRAND}`
    );

    const fullRenderer = page.getByTestId('demo-renderer-root');
    await expect(fullRenderer).toBeVisible({ timeout: 10_000 });
    await expect(fullRenderer).toHaveAttribute('data-theme-id', 'luxury_premium');
    await expect(fullRenderer).toContainText(CLIENT_BRAND);

    // Verify <meta name="robots" content="noindex, nofollow"> is present
    const robotsContent = await page.locator('meta[name="robots"]').getAttribute('content');
    expect(robotsContent).toContain('noindex');
    expect(robotsContent).toContain('nofollow');

    // Verify zero client phone leaks on the standalone sketch page
    const fullPageText = await page.locator('body').innerText();
    expect(fullPageText).not.toContain(CLIENT_PHONE);

    // Verify token NEVER leaked into any analytics payload
    const serializedAnalytics = JSON.stringify(analyticsPayloads);
    expect(serializedAnalytics).not.toContain(MOCK_TOKEN);
    expect(serializedAnalytics).not.toContain(CLIENT_PHONE);
  });
});
