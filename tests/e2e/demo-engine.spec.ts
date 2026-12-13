import { expect, test } from '@playwright/test';
import { setupOfflineMocks } from './helpers/mockNetwork';

const ALL_SIX_THEMES = [
  'minimal_modern',
  'luxury_premium',
  'nail_spa_beauty',
  'tech_dark',
  'friendly_creative',
  'corporate_pro',
] as const;

test.describe('Demo Engine (/mau/:slug)', () => {
  test('switches all 6 themes without console errors, toggles mobile frame, and prefills #bieu-mau', async ({
    page,
  }) => {
    await setupOfflineMocks(page);

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });

    await page.goto('/mau/nail-spa', { waitUntil: 'domcontentloaded' });

    const rendererRoot = page.getByTestId('demo-renderer-root');
    await expect(rendererRoot).toBeVisible();
    await expect(page.getByTestId('demo-fictional-notice')).toContainText(
      'Mẫu minh họa · thương hiệu hư cấu'
    );

    // Cycle through all 6 theme buttons and assert live theme updates cleanly
    for (const themeId of ALL_SIX_THEMES) {
      const btn = page.getByTestId(`demo-theme-${themeId}`);
      await expect(btn).toBeVisible();
      await btn.click();
      await expect(rendererRoot).toHaveAttribute('data-theme-id', themeId);
    }

    // Switch to mobile viewport frame
    const mobileViewportBtn = page.getByTestId('demo-viewport-mobile');
    await expect(mobileViewportBtn).toBeVisible();
    await mobileViewportBtn.click();
    await expect(rendererRoot).toHaveAttribute('data-viewport', 'mobile');

    // Verify zero console or runtime errors during theme/viewport switches
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);

    // Click "Dùng mẫu này" -> lands on #bieu-mau with websiteType pre-selected as nail_spa
    await page.getByTestId('demo-use-template-btn').click();

    const formSection = page.locator('#bieu-mau');
    await expect(formSection).toBeVisible();

    const selectedCard = page.getByTestId('website-type-card-nail_spa');
    const selectedOption = page.getByTestId('website-type-option-nail_spa');
    const isCardVisible = await selectedCard.isVisible().catch(() => false);
    if (isCardVisible) {
      await expect(selectedCard).toHaveAttribute('aria-pressed', 'true');
    } else {
      await expect(selectedOption).toBeVisible();
      await expect(selectedOption).toHaveAttribute('aria-pressed', 'true');
    }
  });
});
