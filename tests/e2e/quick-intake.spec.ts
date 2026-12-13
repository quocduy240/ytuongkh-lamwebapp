import { expect, test } from '@playwright/test';
import { setupOfflineMocks, waitForMinFormSeconds } from './helpers/mockNetwork';

test.describe('Quick intake form (30 seconds)', () => {
  test('shows 3 validation errors on empty submit', async ({ page }) => {
    await setupOfflineMocks(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await page.getByTestId('header-cta').click();
    await page.waitForTimeout(800);

    const quickModeBtn = page.getByTestId('intake-mode-quick');
    await quickModeBtn.click();

    await page.getByTestId('quick-submit-btn').click();

    await expect(page.getByTestId('quick-error-websiteType')).toBeVisible();
    await expect(page.getByTestId('quick-error-fullName')).toBeVisible();
    await expect(page.getByTestId('quick-error-phoneZalo')).toBeVisible();
  });

  test('submits valid quick intake and sends clean payload with intakeMode quick', async ({
    page,
  }) => {
    const mocks = await setupOfflineMocks(page);
    const openedAtMs = Date.now();
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await page.getByTestId('header-cta').click();
    await page.waitForTimeout(800);

    await page.getByTestId('intake-mode-quick').click();
    await page.getByTestId('quick-need-new_web').click();
    await page.getByTestId('quick-fullname-input').fill('Nguyen Van An');
    await page.getByTestId('quick-phone-input').fill('0912345678');

    await waitForMinFormSeconds(page, openedAtMs);
    await page.getByTestId('quick-submit-btn').click();

    await expect(page.getByTestId('thank-you-view')).toBeVisible({ timeout: 15_000 });

    expect(mocks.registerIntakeRequests.length).toBeGreaterThanOrEqual(1);
    const lastReq = mocks.registerIntakeRequests[mocks.registerIntakeRequests.length - 1];
    expect(lastReq.json.intakeMode).toBe('quick');
    expect(lastReq.rawBody).not.toContain('undefined');
  });
});
