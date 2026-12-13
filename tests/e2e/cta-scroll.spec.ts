import { expect, test } from '@playwright/test';
import { setupOfflineMocks } from './helpers/mockNetwork';

test.describe('CTA scroll to #bieu-mau', () => {
  test.beforeEach(async ({ page }) => {
    await setupOfflineMocks(page);
  });

  test('mobile sticky bar CTA scrolls #bieu-mau top into 0..120px', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Mobile sticky bar only renders on mobile viewport');

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    const stickyCta = page.getByTestId('sticky-cta-demo');
    await expect(stickyCta).toBeVisible();
    await stickyCta.click();

    await page.waitForTimeout(2500);

    const top = await page.locator('#bieu-mau').evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThanOrEqual(120);
  });

  test('header CTA scrolls #bieu-mau top into 0..120px', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    const headerCta = page.getByTestId('header-cta');
    await expect(headerCta).toBeVisible();
    await headerCta.click();

    await page.waitForTimeout(2500);

    const top = await page.locator('#bieu-mau').evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThanOrEqual(120);
  });

  test('hero CTA scrolls #bieu-mau top into 0..120px', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    const heroCta = page.getByTestId('hero-cta');
    await expect(heroCta).toBeVisible();
    await heroCta.click();

    await page.waitForTimeout(2500);

    const top = await page.locator('#bieu-mau').evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThanOrEqual(120);
  });
});
