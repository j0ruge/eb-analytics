import { test, expect } from '@playwright/test';

test.describe('Test B — Empty export guard (§5)', () => {
  test('export button is disabled on a fresh app with 0 completed lessons', async ({ page }) => {
    await page.goto('/sync');

    await expect(page.getByText('Aulas Finalizadas:')).toBeVisible();

    await expect(
      page.getByRole('button', { name: 'Exportar Dados (JSON)' }),
    ).toBeDisabled();
  });
});
