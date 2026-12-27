import { test, expect } from '@playwright/test';
import { waitForHarness } from './_support/harness';

test.describe('Test E — Field persistence (§4 partial)', () => {
  test('weather and notes survive navigation round-trip', async ({ page }) => {
    page.on('dialog', (d) => d.accept());

    // Step 1: create a new lesson
    await page.goto('/');
    await page.getByText('Nova Aula').click();

    // Capture the lesson URL so we can re-navigate. Skip /lesson/new: it creates another lesson.
    await page.waitForURL(/\/lesson\/(?!new$)/);
    const lessonUrl = page.url();

    // Step 2: fill weather and notes
    const clima = page.getByRole('textbox', { name: 'Clima' });
    const notas = page.getByRole('textbox', { name: 'Observações' });

    await clima.fill('Ensolarado 28°C');
    await notas.fill('Teste Playwright E2E');

    // Step 3: wait until the autosave reaches the database
    await waitForHarness(page);
    await expect
      .poll(() =>
        page.evaluate(async (id) => {
          const h = (window as unknown as {
            __e2e: { lessonService: { getById: (id: string) => Promise<{ notes: string | null } | null> } };
          }).__e2e;
          return (await h.lessonService.getById(id))?.notes;
        }, lessonUrl.split('/').pop()!),
      )
      .toBe('Teste Playwright E2E');

    // Step 4: navigate away
    await page.goto('/');
    await expect(page.getByText('Nova Aula')).toBeVisible();

    // Step 5: re-open the same lesson by URL
    await page.goto(lessonUrl);

    // Step 6: assert values persisted
    await expect(page.getByRole('textbox', { name: 'Clima' })).toHaveValue('Ensolarado 28°C');
    await expect(page.getByRole('textbox', { name: 'Observações' })).toHaveValue(
      'Teste Playwright E2E',
    );
  });
});
