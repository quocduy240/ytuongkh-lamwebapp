import { expect, test } from '@playwright/test';
import { setupOfflineMocks, waitForMinFormSeconds } from './helpers/mockNetwork';

test.describe('Analytics funnel & PII privacy', () => {
  test('records form_view, form_start, form_submit_success without storing any PII', async ({
    page,
  }) => {
    await setupOfflineMocks(page);
    const openedAtMs = Date.now();
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const testName = 'Le Thi Bao Mat';
    const testPhone = '0933888999';
    const testEmail = 'secret-pii-check@example.com';

    await page.getByTestId('header-cta').click();
    await page.waitForTimeout(1500);

    await page.getByTestId('intake-mode-quick').click();
    await page.getByTestId('quick-need-ecommerce').click();
    await page.getByTestId('quick-fullname-input').fill(testName);
    await page.getByTestId('quick-phone-input').fill(testPhone);

    await waitForMinFormSeconds(page, openedAtMs);
    await page.getByTestId('quick-submit-btn').click();

    await expect(page.getByTestId('thank-you-view')).toBeVisible({ timeout: 15_000 });

    const rawEvents = await page.evaluate(() =>
      localStorage.getItem('ytuongkh_analytics_events_v1')
    );
    expect(rawEvents).toBeTruthy();

    const parsed = JSON.parse(rawEvents || '[]') as Array<{ eventType?: string }>;
    const eventTypes = new Set(parsed.map((item) => item.eventType));

    expect(eventTypes.has('form_view')).toBe(true);
    expect(eventTypes.has('form_start')).toBe(true);
    expect(eventTypes.has('form_submit_success')).toBe(true);

    const serialized = rawEvents || '';
    expect(serialized).not.toContain(testName);
    expect(serialized).not.toContain(testPhone);
    expect(serialized).not.toContain(testEmail);
  });
});
