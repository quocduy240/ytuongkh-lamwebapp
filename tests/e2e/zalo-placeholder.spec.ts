import { expect, test } from '@playwright/test';
import { setupOfflineMocks } from './helpers/mockNetwork';

test.describe('Placeholder Zalo guard', () => {
  test('renders zero zalo.me links when default placeholder 0908 000 000 is configured', async ({
    page,
  }) => {
    await setupOfflineMocks(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    // Scroll through the page so deferred sections (FAQ, footer, etc.) also mount
    const docHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= docHeight; y += 900) {
      await page.evaluate((pos) => window.scrollTo(0, pos), y);
      await page.waitForTimeout(150);
    }

    const zaloLinksCount = await page.locator('a[href*="zalo.me"]').count();
    expect(zaloLinksCount).toBe(0);
  });
});
