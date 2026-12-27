import { test, expect } from '@playwright/test';
import { primeAuth, DEFAULT_USER } from './_support/auth';
import { mockCatalog, mockSyncBatch } from './_support/apiMock';
import { waitForHarness, primeCompletedLesson } from './_support/harness';

test.describe('What each screen says and offers in its less common states', () => {
  test('Aulas: a filter with no match offers every lesson, not a "first lesson"', async ({ page }) => {
    await page.goto('/');
    await waitForHarness(page);
    await expect(page.getByText('Criar primeira aula')).toBeVisible();

    await primeCompletedLesson(page, { lesson_title: 'Aula já finalizada' });
    await page.goto('/');
    await expect(page.getByText('Ver todas as aulas')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Criar primeira aula')).toHaveCount(0);

    await page.getByText('Ver todas as aulas').click();
    await expect(page.getByText('Aula já finalizada')).toBeVisible();
  });

  test('Sincronizar: the login notice opens the login screen', async ({ page }) => {
    await page.goto('/sync');
    await page.getByRole('button', { name: 'Faça login para sincronizar com a nuvem' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('Aula finalizada: empty texts are not filled with an example, and nothing can be changed', async ({ page }) => {
    await page.goto('/');
    await waitForHarness(page);
    const id = await primeCompletedLesson(page);
    await page.goto(`/lesson/${id}`);

    await expect(page.getByPlaceholder('Não informado')).toHaveCount(2, { timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Aumentar Início da Aula' })).toHaveCount(0);
  });

  test('Aula em andamento: every counter button says what it changes', async ({ page }) => {
    await page.goto('/');
    await waitForHarness(page);
    const id = await primeCompletedLesson(page, { status: 'IN_PROGRESS' });
    await page.goto(`/lesson/${id}`);

    const counter = page.getByLabel('Meio da Aula: 1', { exact: true });
    await page.getByRole('button', { name: 'Aumentar Meio da Aula' }).click();
    await expect(counter).toBeVisible();
    await page.getByRole('button', { name: 'Diminuir Meio da Aula' }).click();
    await expect(counter).toHaveCount(0);
  });

  test('Aula rejeitada: the reason shows without scrolling', async ({ page }) => {
    await primeAuth(page);
    await mockCatalog(page);
    await mockSyncBatch(page, {});
    await page.goto('/');
    await waitForHarness(page);
    const id = await primeCompletedLesson(page, { sync_status: 'REJECTED', collector_user_id: DEFAULT_USER.id });
    await page.goto(`/lesson/${id}`);

    await expect(page.getByText('Rejeitada pelo servidor')).toBeInViewport({ timeout: 10_000 });
  });
});
