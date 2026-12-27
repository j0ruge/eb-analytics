import { test, expect } from '@playwright/test';
import { waitForHarness } from './_support/harness';

test('creates a professor without CPF', async ({ page }) => {
  await page.goto('/professors/new');
  await waitForHarness(page);

  await page.getByPlaceholder('Digite o nome completo').fill('Professor Sem CPF');
  await page.getByText('Salvar Professor').click();
  // Alert.alert is a no-op on web, so the screen does not navigate by itself.
  await expect(page.getByText('Salvar Professor')).toBeVisible();

  await expect(async () => {
    await page.goto('/professors');
    await expect(page.getByText('Professor Sem CPF')).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 15_000 });
  await expect(page.getByText('CPF: não cadastrado')).toBeVisible();
});
