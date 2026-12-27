import { test, expect, type Page } from '@playwright/test';
import { primeAuth, DEFAULT_USER } from './_support/auth';
import { waitForHarness, primeCompletedLesson } from './_support/harness';

// Spec 006 US6 / FR-008 — own + anonymous when logged in, everything when logged out.

const MINE = 'Aula minha';
const OTHER = 'Aula de outro coletor';
const ANONYMOUS = 'Aula sem login';

async function seedAndReload(page: Page) {
  await page.goto('/');
  await waitForHarness(page);
  const seeds = [
    [MINE, DEFAULT_USER.id],
    [OTHER, 'other-user'],
    [ANONYMOUS, null],
  ] as const;
  for (const [lesson_title, collector_user_id] of seeds) {
    await primeCompletedLesson(page, { lesson_title, collector_user_id, status: 'IN_PROGRESS' });
  }
  await page.reload();
  await expect(page.getByText(ANONYMOUS)).toBeVisible({ timeout: 10_000 });
}

test.describe('Spec 006 — Home filtered by collector', () => {
  test('logged in: hides lessons from other collectors', async ({ page }) => {
    await primeAuth(page);
    await seedAndReload(page);

    await expect(page.getByText(MINE)).toBeVisible();
    await expect(page.getByText(OTHER)).toHaveCount(0);
  });

  test('logged in: the export count matches the lessons that go into the file', async ({ page }) => {
    await primeAuth(page);
    await page.goto('/');
    await waitForHarness(page);
    for (const collector_user_id of [DEFAULT_USER.id, 'other-user', null]) {
      await primeCompletedLesson(page, { collector_user_id, status: 'COMPLETED' });
    }

    const exported = await page.evaluate(async (user) => {
      const h = (window as unknown as {
        __e2e: {
          exportService: { __buildEnvelopeForTest: (u: typeof user) => Promise<{ collections: unknown[] }> };
        };
      }).__e2e;
      return (await h.exportService.__buildEnvelopeForTest(user)).collections.length;
    }, DEFAULT_USER);
    expect(exported).toBe(2);

    await page.goto('/sync');
    await expect(page.getByText('Aulas Finalizadas:').locator('..')).toHaveText('Aulas Finalizadas:2', { timeout: 10_000 });
  });

  test('logged out: shows every lesson on the device', async ({ page }) => {
    await seedAndReload(page);

    await expect(page.getByText(MINE)).toBeVisible();
    await expect(page.getByText(OTHER)).toBeVisible();
  });
});
