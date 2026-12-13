import { expect, test } from '@playwright/test';
import { setupOfflineMocks, waitForMinFormSeconds } from './helpers/mockNetwork';

test.describe('Full 3-step detailed intake form', () => {
  test('scrolls #websiteType-error into viewport when clicking next on Step 1 without selection', async ({
    page,
    isMobile,
  }) => {
    await setupOfflineMocks(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await page.getByTestId('header-cta').click();
    await page.waitForTimeout(1200);

    await page.getByTestId('intake-mode-full').click();
    await page.waitForTimeout(300);

    if (isMobile) {
      await page.getByTestId('sticky-step-next').click();
    } else {
      await page.getByTestId('desktop-step-next').click();
    }

    const errEl = page.getByTestId('website-type-error');
    await expect(errEl).toBeVisible();
    await page.waitForTimeout(1000);

    const metrics = await errEl.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return {
        top: rect.top,
        bottom: rect.bottom,
        viewportHeight: window.innerHeight,
      };
    });

    expect(metrics.top).toBeGreaterThanOrEqual(0);
    expect(metrics.bottom).toBeLessThanOrEqual(metrics.viewportHeight);
  });

  test('completes all 3 steps with empty optional email and reaches thank-you view', async ({
    page,
    isMobile,
  }) => {
    await setupOfflineMocks(page);
    const openedAtMs = Date.now();
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await page.getByTestId('header-cta').click();
    await page.waitForTimeout(1200);

    await page.getByTestId('intake-mode-full').click();
    await page.waitForTimeout(300);

    // Step 1: pick website type and advance to Step 2
    const typeOption = page.getByTestId('website-type-option-company_profile');
    await typeOption.scrollIntoViewIfNeeded();
    await typeOption.click();

    const nextBtn = isMobile
      ? page.getByTestId('sticky-step-next')
      : page.getByTestId('desktop-step-next');
    await nextBtn.click();
    await page.waitForTimeout(500);

    // Step 2: advance directly to Step 3 (no required fields unless domainStatus=have_domain)
    await nextBtn.click();
    await page.waitForTimeout(500);

    // Step 3: fill fullName + phoneZalo, explicitly leave email blank
    const nameInput = page.getByTestId('full-fullname-input');
    await expect(nameInput).toBeVisible();
    await nameInput.fill('Tran Minh Khoi');
    await page.getByTestId('full-phone-input').fill('0987654321');
    await expect(page.getByTestId('full-email-input')).toHaveValue('');

    await waitForMinFormSeconds(page, openedAtMs);
    await page.getByTestId('full-submit-btn').click();

    await expect(page.getByTestId('thank-you-view')).toBeVisible({ timeout: 15_000 });
  });
});
