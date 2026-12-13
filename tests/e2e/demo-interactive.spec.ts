import { expect, test } from '@playwright/test';
import { setupOfflineMocks } from './helpers/mockNetwork';

test.describe('Interactive Demo Flows (Bước 9)', () => {
  test('completes full dental booking at /mau/nha-khoa and logs PII-free demo_interaction', async ({
    page,
  }) => {
    await setupOfflineMocks(page);

    await page.goto('/mau/nha-khoa', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('demo-booking-block')).toBeVisible();

    // Select service, doctor, date, and first available time slot
    await page.getByTestId('booking-service-tay-trang').click();
    await page.getByTestId('booking-staff-bs-thao').click();
    await page.getByTestId('booking-day-2').click();

    const openSlot = page.locator('[data-testid^="booking-slot-"][data-available="true"]').first();
    await expect(openSlot).toBeVisible();
    await openSlot.click();

    // Enter sample guest info (strictly client-side demo only)
    const sampleName = 'Minh Anh Demo';
    const samplePhone = '0900000123';
    await page.getByTestId('booking-name-input').fill(sampleName);
    await page.getByTestId('booking-phone-input').fill(samplePhone);
    await page.getByTestId('booking-confirm-btn').click();

    // Assert confirmation screen with booking code & standard demo notice
    const confirmation = page.getByTestId('booking-confirmation');
    await expect(confirmation).toBeVisible();
    await expect(page.getByTestId('booking-code')).toContainText('-');
    await expect(confirmation).toContainText(
      'Đây là demo — trên web thật, yêu cầu sẽ về Zalo/Admin của bạn.'
    );

    // Verify demo_interaction recorded in localStorage WITHOUT any typed PII
    const rawEvents = await page.evaluate(() =>
      window.localStorage.getItem('ytuongkh_analytics_events_v1') || '[]'
    );
    expect(rawEvents).toContain('"demo_interaction"');
    expect(rawEvents).toContain('nha-khoa:booking:confirm');
    expect(rawEvents).not.toContain(sampleName);
    expect(rawEvents).not.toContain(samplePhone);
  });

  test('adds 2 products to cart and opens DEMO VietQR screen at /mau/nong-san-thuc-duong', async ({
    page,
  }) => {
    await setupOfflineMocks(page);

    await page.goto('/mau/nong-san-thuc-duong', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('demo-product-grid-block')).toBeVisible();

    // Add 2 distinct items (115k + 185k = 300k -> free shipping)
    await page.getByTestId('product-add-gao-lut-tim').click();
    await page.getByTestId('product-add-macca-daklak').click();

    // Open cart drawer and verify formatted total
    await page.getByTestId('demo-cart-open-btn').click();
    const drawer = page.getByTestId('demo-cart-drawer');
    await expect(drawer).toBeVisible();
    await expect(page.getByTestId('demo-cart-total')).toContainText('300');

    // Proceed to VietQR demo screen and assert explicit DEMO SVG QR
    await page.getByTestId('demo-cart-checkout-btn').click();
    await expect(page.getByTestId('demo-vietqr-panel')).toBeVisible();
    await expect(page.getByTestId('demo-vietqr-svg')).toBeVisible();
    await expect(page.getByTestId('demo-vietqr-svg')).toContainText('DEMO QR');
    await expect(page.getByTestId('demo-vietqr-panel')).toContainText('DEMO-0000-0000');

    // Simulate payment confirmation and check demo notice
    await page.getByTestId('demo-vietqr-confirm-btn').click();
    await expect(page.getByTestId('demo-cart-done')).toContainText(
      'Đây là demo — trên web thật, yêu cầu sẽ về Zalo/Admin của bạn.'
    );
  });

  test('calculates live interior cost range at /mau/noi-that-xay-dung', async ({ page }) => {
    await setupOfflineMocks(page);

    await page.goto('/mau/noi-that-xay-dung', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('demo-estimator-block')).toBeVisible();

    const rangeOutput = page.getByTestId('estimator-range-output');
    const initialText = await rangeOutput.textContent();

    // Change area to 120 m2, switch category and finish tier
    await page.getByTestId('estimator-area-input').fill('120');
    await page.getByTestId('estimator-cat-cai-tao-nha-pho').click();
    await page.getByTestId('estimator-finish-cao-cap').click();

    const updatedText = await rangeOutput.textContent();
    expect(updatedText).not.toEqual(initialText);
    expect(updatedText).toContain('₫');

    // Click detail quote CTA and assert demo notice
    await page.getByTestId('estimator-cta-btn').click();
    await expect(page.getByTestId('estimator-confirmation')).toContainText(
      'Đây là demo — trên web thật, yêu cầu sẽ về Zalo/Admin của bạn.'
    );
  });
});
