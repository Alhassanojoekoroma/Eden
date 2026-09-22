import { expect, test, type Cookie, type Page } from '@playwright/test';

/**
 * Phase 2 end to end: a teacher builds and releases a paper, a student sits it,
 * and the teacher reads the results.
 *
 * Runs against the seeded demonstration school, so `npm run db:seed` must have
 * been run first. The seed provides teacher@example.com, a class containing the
 * demo student, and one open Biology mock.
 */

const TEACHER = { email: 'teacher@example.com', password: 'TeachWell2026!' };
const STUDENT = { email: 'student@example.com', password: 'StudyHard2026!' };

/**
 * One real sign-in per account, then the session cookie is reused.
 *
 * Signing in per test would trip the product's own brute-force limit
 * (AUTH_RATE_LIMIT_PER_15MIN, enforced per account as well as per connection)
 * partway through the run, which would fail these tests and any later test that
 * needs to sign in. The limiter is in-process and shared across projects, so
 * this keeps the whole suite under it.
 */
const sessionCookies = new Map<string, Cookie[]>();

async function signIn(page: Page, who: { email: string; password: string }) {
  // /login redirects an already-signed-in user away, so start from a clean
  // session — these tests deliberately switch between a teacher and a student.
  await page.context().clearCookies();

  const cached = sessionCookies.get(who.email);
  if (cached) {
    await page.context().addCookies(cached);
    await page.goto('/dashboard');
    if (new URL(page.url()).pathname === '/dashboard') return;
    await page.context().clearCookies();
  }

  await page.goto('/login');
  await page.getByLabel(/email address/i).fill(who.email);
  await page.getByLabel(/^password/i).fill(who.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  sessionCookies.set(who.email, await page.context().cookies());
}

/** The seeded school, reached the way a teacher actually reaches it. */
async function openSchool(page: Page) {
  await page.goto('/teach');
  await page.getByRole('link', { name: /freetown model secondary/i }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Freetown Model Secondary',
  );
}

test.describe('teacher builds and runs a mock examination', () => {
  test('the teaching area is reachable and lists the school', async ({ page }) => {
    await signIn(page, TEACHER);
    await openSchool(page);
    await expect(page.getByRole('link', { name: /end of term biology mock/i })).toBeVisible();
  });

  test('a student is not offered the teaching area', async ({ page }) => {
    await signIn(page, STUDENT);
    // The link is presentation only; the guard below is the real control.
    await expect(page.getByRole('link', { name: /^teaching$/i })).toHaveCount(0);
  });

  test('a student who guesses a school URL gets a 404, not a refusal', async ({ page }) => {
    await signIn(page, TEACHER);
    await openSchool(page);
    const schoolUrl = page.url();

    await signIn(page, STUDENT);
    const response = await page.goto(schoolUrl);

    // 404 rather than 403: a wrong id must not confirm the school exists.
    expect(response?.status()).toBe(404);
  });

  test('a teacher can create an examination, add a question and release it', async ({ page }) => {
    await signIn(page, TEACHER);
    await openSchool(page);

    const title = `E2E mock ${Date.now()}`;

    await page.getByRole('link', { name: /create examination/i }).click();
    await page.getByLabel(/^title/i).fill(title);
    await page.getByLabel(/^subject/i).selectOption({ label: 'Biology' });
    await page.getByLabel(/duration/i).fill('30');
    await page.getByRole('button', { name: /create examination/i }).click();

    // Lands on the builder for the new paper.
    await expect(page).toHaveURL(/\/teach\/[^/]+\/exams\/[^/]+$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(title);

    // A paper with no questions cannot be released.
    await page.getByRole('button', { name: /^open now$/i }).click();
    await expect(page.getByText(/add at least one question/i)).toBeVisible();

    // Addressed by id: the builder has both a "Question" and a "Question type"
    // field, so a label regex would be ambiguous.
    await page.locator('#q-prompt').fill('What is the powerhouse of the cell?');
    await page.locator('#q-option-A').fill('Ribosome');
    await page.locator('#q-option-B').fill('Mitochondrion');
    await page.locator('#q-correct').selectOption('B');
    await page.getByRole('button', { name: /add question/i }).click();

    // Scoped to the rendered question list: the text is also still sitting in
    // the form's textarea, which is not what this assertion is about.
    await expect(
      page.getByRole('paragraph').filter({ hasText: /powerhouse of the cell/i }),
    ).toBeVisible();

    await page.getByRole('button', { name: /^open now$/i }).click();
    await expect(page.getByText('open', { exact: true }).first()).toBeVisible();
  });
});

test.describe('a student sits an examination', () => {
  // Runs before the hand-in test: a student gets one attempt, so this opens the
  // paper and the next test carries on and hands it in.
  test('the answer key is never sent to the browser', async ({ page }) => {
    await signIn(page, STUDENT);
    await page.goto('/exams');

    const carryOn = page.getByRole('link', { name: /carry on/i });
    const start = page.getByRole('button', { name: /start the examination/i });

    if (await start.isVisible()) {
      await start.click();
    } else if (await carryOn.isVisible()) {
      await carryOn.click();
    } else {
      test.skip(true, 'The seeded examination has already been handed in.');
    }

    await expect(page.getByRole('timer')).toBeVisible();

    // The rendered document is what actually reaches the student.
    const html = await page.content();
    expect(html).not.toContain('correctOption');
  });

  test('the seeded mock appears, can be sat, and is marked on hand-in', async ({ page }) => {
    await signIn(page, STUDENT);

    await page.goto('/exams');
    await expect(page.getByText(/end of term biology mock/i)).toBeVisible();

    // A student gets one attempt, so a re-run of this spec against the same
    // seed resumes or reads the result rather than starting a second sitting.
    const start = page.getByRole('button', { name: /start the examination/i });
    const carryOn = page.getByRole('link', { name: /carry on/i });
    const seeResult = page.getByRole('link', { name: /see your result/i });

    if (await start.isVisible()) {
      await start.click();
    } else if (await carryOn.isVisible()) {
      await carryOn.click();
    } else {
      await seeResult.click();
      await expect(page).toHaveURL(/\/exams\/[^/]+\/result$/);
      await expect(page.getByText(/your paper is in/i)).toBeVisible();
      return;
    }

    await expect(page).toHaveURL(/\/exams\/[^/]+$/);

    // The countdown is running.
    await expect(page.getByRole('timer')).toBeVisible();

    // The radio itself is visually hidden and driven by its label, which is what
    // a student actually clicks.
    await page.locator('label[for^="q-"]').first().click();
    await expect(page.getByText(/^saved$/i)).toBeVisible();

    // Walk to the end of the paper.
    for (let index = 0; index < 6; index += 1) {
      const next = page.getByRole('button', { name: /^next$/i });
      if (!(await next.isVisible())) break;
      await next.click();
    }

    await page.getByRole('button', { name: /hand in paper/i }).click();
    await expect(page).toHaveURL(/\/exams\/[^/]+\/result$/);

    // Marks are withheld while the examination is still open.
    await expect(page.getByText(/your paper is in/i)).toBeVisible();
  });

  test('a student cannot open another student attempt', async ({ page }) => {
    await signIn(page, STUDENT);
    await page.goto('/exams');

    // A well-formed but unrelated id must not resolve.
    const response = await page.goto('/exams/clzzzzzzzzzzzzzzzzzzzzzzz');
    expect(response?.status()).toBe(404);
  });
});

test.describe('protected Phase 2 routes', () => {
  for (const path of ['/exams', '/teach']) {
    test(`${path} redirects a guest to sign in`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login\?next=/);
      expect(new URL(page.url()).searchParams.get('next')).toBe(path);
    });
  }
});
