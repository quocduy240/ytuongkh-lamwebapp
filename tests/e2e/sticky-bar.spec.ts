import { expect, test } from '@playwright/test';
import { setupOfflineMocks } from './helpers/mockNetwork';

test.describe('Mobile sticky action bar context awareness', () => {
  test.beforeEach(async ({ page }) => {
    await setupOfflineMocks(page);
  });

  test('shows only demo CTA at hero and keeps step-next button across tall detailed form', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'Mobile sticky bar only renders on mobile viewport');

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(800);

    const outsideState = page.getByTestId('sticky-outside-state');
    const insideState = page.getByTestId('sticky-inside-state');
    const stickyCta = page.getByTestId('sticky-cta-demo');

    // At hero: only "Nhận Demo 0đ" CTA is active
    await expect(outsideState).toHaveAttribute('aria-hidden', 'false');
    await expect(insideState).toHaveAttribute('aria-hidden', 'true');
    await expect(stickyCta).toBeVisible();

    // Jump to form and switch to Detailed mode
    await stickyCta.click();
    await page.waitForTimeout(1500);

    const fullModeBtn = page.getByTestId('intake-mode-full');
    await expect(fullModeBtn).toBeVisible();
    await fullModeBtn.click();

    // Select a website type so detailed Step 1 expands
    const typeOption = page.getByTestId('website-type-option-company_profile');
    await typeOption.scrollIntoViewIfNeeded();
    await typeOption.click();

    // Measure #bieu-mau vertical span and test +800, +2000, +3500px inside the form
    const formBox = await page.locator('#bieu-mau').evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return {
        topY: window.scrollY + rect.top,
        height: rect.height,
      };
    });

    const stepNextBtn = page.getByTestId('sticky-step-next');

    for (const offset of [800, 2000, 3500]) {
      // Keep target within the form section if the form ends slightly before 3500px
      const maxInsideOffset = Math.max(100, formBox.height - 420);
      const targetScrollY = formBox.topY + Math.min(offset, maxInsideOffset);

      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), targetScrollY);
      await page.waitForTimeout(250);

      await expect(insideState).toHaveAttribute('aria-hidden', 'false');
      await expect(outsideState).toHaveAttribute('aria-hidden', 'true');
      await expect(stepNextBtn).toBeVisible();
    }
  });
});
