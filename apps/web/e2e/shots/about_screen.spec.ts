import { expect, SAME_ON_A_PHONE, test } from '../fixtures/test';

// The About page, photographed as it ends. The E2E build carries fixed build values
// (vite.config.ts), so the picture changes neither with each commit nor with each release.

test('the version this build is and the unofficial fan project notice', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, SAME_ON_A_PHONE);
  await page.goto('/#/about');

  await expect(page.getByRole('region', { name: 'This version' })).toContainText('0123456');
  await expect(page.getByRole('region', { name: 'Fan project' })).toContainText(
    'unofficial fan project',
  );
});
