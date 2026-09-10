import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

/**
 * Automated accessibility scan.
 *
 * The hand-written checks in accessibility-offline.spec.ts cover things a human
 * chose to assert — skip links, focus order, labels, keyboard-only flows. They
 * cannot cover colour contrast, and they only catch what someone thought to
 * test. axe covers the mechanical rules across whole pages, so the two are
 * complementary rather than a replacement for each other.
 *
 * Scoped to WCAG 2.1 A and AA, which is the bar the project claims. Findings are
 * reported with their selectors so a failure names the element rather than just
 * a count.
 */

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const STUDENT = { email: 'student@example.com', password: 'StudyHard2026!' };

/**
 * Session reused across these tests.
 *
 * Signing in per test exhausts the per-IP authentication limit (10 per 15
 * minutes) and starves later specs of sign-ins — which is the rate limiter
 * working correctly, not a bug to configure away. One sign-in, reused.
 */
type Cookies = Awaited<ReturnType<BrowserContext['cookies']>>;
let sessionCookies: Cookies | null = null;

async function signIn(page: Page) {
  if (sessionCookies) {
    await page.context().addCookies(sessionCookies);
    return;
  }

  await page.goto('/login');
  await page.getByLabel(/email address/i).fill(STUDENT.email);
  await page.getByLabel(/password/i).fill(STUDENT.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));

  sessionCookies = await page.context().cookies();
}

/** Formats violations so a failure message is actionable rather than a number. */
function describeViolations(
  violations: Array<{ id: string; impact?: string | null; help: string; nodes: Array<{ target: unknown[] }> }>,
): string {
  return violations
    .map((violation) => {
      const targets = violation.nodes
        .slice(0, 5)
        .map((node) => `      ${JSON.stringify(node.target)}`)
        .join('\n');
      return `  [${violation.impact ?? 'unknown'}] ${violation.id}: ${violation.help}\n${targets}`;
    })
    .join('\n');
}

const PUBLIC_PAGES = ['/', '/library', '/papers', '/login', '/register', '/about/ai', '/offline'];

for (const path of PUBLIC_PAGES) {
  test(`${path} has no automatically-detectable accessibility violations`, async ({ page }) => {
    await page.goto(path);

    const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();

    expect(
      results.violations,
      `Accessibility violations on ${path}:\n${describeViolations(results.violations)}`,
    ).toEqual([]);
  });
}

const SIGNED_IN_PAGES = ['/dashboard', '/me', '/me/settings', '/practice'];

for (const path of SIGNED_IN_PAGES) {
  test(`${path} has no automatically-detectable accessibility violations`, async ({ page }) => {
    await signIn(page);
    await page.goto(path);

    const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();

    expect(
      results.violations,
      `Accessibility violations on ${path}:\n${describeViolations(results.violations)}`,
    ).toEqual([]);
  });
}
