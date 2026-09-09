import { expect, test } from '@playwright/test';

/**
 * Critical student flows (Test Plan section 2, cases E2E-01 to E2E-08).
 *
 * These run against the seeded demonstration data, so `npm run db:seed` must
 * have been run first. Nothing here requires an AI provider — the AI cases are
 * covered separately and skip themselves when AI is not configured.
 */

test.describe('E2E-01 — guest opens the home page', () => {
  test('shows the search entry point and the exam desks', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Find the paper');
    await expect(page.getByRole('searchbox', { name: /search past papers/i })).toBeVisible();

    // All four supported examinations are reachable (FR-LIB-01).
    for (const exam of ['NPSE', 'BECE', 'WASSCE', 'Private WASSCE']) {
      await expect(page.getByRole('heading', { name: exam, exact: true })).toBeVisible();
    }
  });

  test('browsing works with no account', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: /sign in/i }).first()).toBeVisible();
    await page.goto('/library');
    await expect(page.getByRole('heading', { name: /choose your examination/i })).toBeVisible();
  });
});

test.describe('E2E-02 — search and filter', () => {
  test('searching from the home page returns matching papers', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => {
      const form = document.querySelector('form[role="search"]');
      return form ? Object.keys(form).some((k) => k.startsWith('__reactProps$')) : false;
    });

    await page.getByRole('searchbox', { name: /search past papers/i }).fill('wassce biology');
    await page.getByRole('button', { name: 'Search', exact: true }).click();

    await expect(page).toHaveURL(/\/papers\?q=wassce\+biology/);
    await expect(page.getByRole('heading', { name: /search past papers/i })).toBeVisible();

    const results = page.getByRole('article');
    await expect(results.first()).toBeVisible();
    await expect(results.first()).toContainText('Biology');
  });

  test('filters are reflected in the URL and narrow the results', async ({ page }) => {
    // Results stream in inside a Suspense boundary, so wait for the first card
    // before counting.
    await page.goto('/papers?exam=WASSCE');
    await page.getByRole('article').first().waitFor();
    const allWassce = await page.getByRole('article').count();

    await page.goto('/papers?exam=WASSCE&year=2023');
    await page.getByRole('article').first().waitFor();
    const wassce2023 = await page.getByRole('article').count();

    expect(wassce2023).toBeGreaterThan(0);
    expect(wassce2023).toBeLessThanOrEqual(allWassce);

    for (const card of await page.getByRole('article').all()) {
      await expect(card).toContainText('2023');
    }
  });

  test('an empty result set explains what to do next', async ({ page }) => {
    await page.goto('/papers?q=zzzznothingmatchesthis');
    await expect(page.getByText(/no papers match that search/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /browse the exam library/i })).toBeVisible();
  });

  test('a hand-edited bad filter degrades to all papers instead of an error', async ({ page }) => {
    await page.goto('/papers?year=abcd&exam=NOT_AN_EXAM');
    await expect(page.getByText(/some filters in that link were not recognised/i)).toBeVisible();
    await expect(page.getByRole('article').first()).toBeVisible();
  });
});

test.describe('E2E-03 / E2E-04 — paper detail and available paper', () => {
  test('an available paper shows its metadata and a download action', async ({ page }) => {
    await page.goto('/papers?exam=WASSCE&subject=biology&year=2023');
    await page.getByRole('link', { name: /open paper/i }).first().click();

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Biology');
    await expect(page.getByText('Examination', { exact: true })).toBeVisible();
    await expect(page.getByText('Year', { exact: true })).toBeVisible();

    // Rights permit downloading, so the action is offered.
    await expect(page.getByRole('link', { name: /download paper/i })).toBeVisible();
  });

  test('the document loads only when the student asks for it', async ({ page }) => {
    await page.goto('/papers?exam=WASSCE&subject=biology&year=2023');
    await page.getByRole('link', { name: /open paper/i }).first().click();

    const loadButton = page.getByRole('button', { name: /load the document/i });
    await expect(loadButton).toBeVisible();
    await page.waitForFunction(() => {
      const button = [...document.querySelectorAll('button')].find((b) =>
        /load the document/i.test(b.textContent ?? ''),
      );
      return button ? Object.keys(button).some((k) => k.startsWith('__reactProps$')) : false;
    });
    await loadButton.click();

    // Storage is not configured in dev, so an honest state must appear —
    // never a blank frame.
    await expect(page.getByText(/no document to show|preparing the document/i)).toBeVisible();
  });
});

test.describe('E2E-05 — restricted content is blocked', () => {
  test('a rights-pending paper offers no download and explains why', async ({ page }) => {
    await page.goto('/papers?exam=WASSCE&subject=chemistry&year=2023');
    await page.getByRole('link', { name: /view details/i }).first().click();

    await expect(page.getByText(/permission pending/i).first()).toBeVisible();
    await expect(page.getByText(/this paper cannot be opened/i)).toBeVisible();
    await expect(page.getByText(/downloading is not available for this paper/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /download paper/i })).toHaveCount(0);
  });

  test('the download API refuses a restricted paper even when called directly', async ({
    page,
    request,
  }) => {
    // Hiding the button is not the control — the server must refuse too.
    await page.goto('/papers?exam=WASSCE&subject=chemistry&year=2023');
    const href = await page
      .getByRole('link', { name: /view details/i })
      .first()
      .getAttribute('href');
    const paperId = href?.split('/').pop();
    expect(paperId).toBeTruthy();

    const response = await request.get(`/api/papers/${paperId}/download`);
    expect(response.status()).toBe(403);

    const body = (await response.json()) as { error?: { code?: string } };
    expect(body.error?.code).toBe('DOWNLOAD_NOT_AUTHORIZED');
  });
});

test.describe('E2E-06 / E2E-07 — registration, session and sign out', () => {
  test('a student can register, stays signed in, and can sign out', async ({ page }) => {
    const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

    await page.goto('/register');
    await page.getByLabel(/your name/i).fill('Test Student');
    await page.getByLabel(/email address/i).fill(email);
    await page.getByLabel(/^password/i).fill('bright orange kite');
    await page.getByRole('button', { name: /create account/i }).click();

    // Signed-in students land on the dashboard inside the app shell.
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Test');

    // The session survives a fresh navigation.
    await page.goto('/me');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Test Student');

    // The app shell replaces the marketing header once signed in.
    await expect(page.getByRole('navigation', { name: 'Main' }).first()).toBeVisible();

    await page.goto('/me/settings');
    await page.getByRole('button', { name: /^sign out$/i }).first().click();
    await expect(page).toHaveURL('/');

    // Protected pages now bounce to sign-in.
    await page.goto('/me');
    await expect(page).toHaveURL(/\/login/);
  });

  test('registration shows a field error for a weak password', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel(/your name/i).fill('Weak Password');
    await page.getByLabel(/email address/i).fill(`weak-${Date.now()}@example.com`);
    await page.getByLabel(/^password/i).fill('password123');
    await page.getByRole('button', { name: /create account/i }).click();

    // Scoped to the form: Next also renders a role="alert" route announcer.
    await expect(page.locator('form').getByRole('alert')).toContainText(/stronger password/i);
    await expect(page).toHaveURL(/\/register/);
  });

  test('signing in with the wrong password shows a safe error', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email address/i).fill('student@example.com');
    await page.getByLabel(/^password/i).fill('definitely not the password');
    await page.getByRole('button', { name: /^sign in$/i }).click();

    const alert = page.locator('form').getByRole('alert');
    await expect(alert).toContainText(/not correct/i);
    // The message must not reveal whether the account exists.
    await expect(alert).not.toContainText(/no such user|unknown account|not registered/i);
  });
});

test.describe('E2E-08 — saving a paper', () => {
  test('a signed-in student can save a paper and see it in My Learning', async ({ page }) => {
    const email = `save-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

    await page.goto('/register');
    await page.getByLabel(/your name/i).fill('Saver');
    await page.getByLabel(/email address/i).fill(email);
    await page.getByLabel(/^password/i).fill('bright orange kite');
    await page.getByRole('button', { name: /create account/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/papers?exam=WASSCE&subject=biology&year=2023');
    await page.getByRole('link', { name: /open paper/i }).first().click();

    const saveButton = page.getByRole('button', { name: /save for later/i });
    await expect(saveButton).toBeVisible();

    // This control needs JavaScript: it queues the save in IndexedDB when the
    // student is offline. Wait for hydration rather than racing it.
    await page.waitForFunction(() => {
      const button = [...document.querySelectorAll('button')].find((b) =>
        /save for later/i.test(b.textContent ?? ''),
      );
      return button ? Object.keys(button).some((k) => k.startsWith('__reactProps$')) : false;
    });

    // The button updates optimistically, so wait for the request itself to
    // land before asserting on the server-rendered list.
    const [saveResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes('/api/me/bookmarks') && response.request().method() === 'POST',
      ),
      saveButton.click(),
    ]);
    expect(saveResponse.status()).toBe(201);
    await expect(page.getByRole('button', { name: /^saved$/i })).toBeVisible();

    await page.goto('/me/bookmarks');
    await expect(page.getByRole('article').first()).toContainText('Biology');
  });
});

test.describe('protected routes', () => {
  const protectedPaths = ['/me', '/me/bookmarks', '/me/settings', '/practice', '/guides', '/study'];

  for (const path of protectedPaths) {
    test(`${path} redirects a guest to sign in`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    });
  }
});
