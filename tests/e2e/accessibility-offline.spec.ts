import { expect, test } from '@playwright/test';

/**
 * Accessibility, responsive behaviour, offline and security checks
 * (Test Plan sections 5, 6, 7 and E2E-14).
 */

const PUBLIC_PAGES = [
  '/',
  '/library',
  '/papers',
  '/offline',
  '/login',
  '/register',
  '/about/ai',
  '/about/content-rights',
  '/about/privacy',
];

test.describe('accessibility', () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} has one h1, a skip link and a document language`, async ({ page }) => {
      await page.goto(path);

      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.getByRole('link', { name: /skip to main content/i })).toBeAttached();
      await expect(page.locator('main#main')).toBeVisible();
    });
  }

  test('the skip link is the first thing keyboard focus reaches', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');

    const focused = await page.evaluate(() => document.activeElement?.textContent?.trim());
    expect(focused).toMatch(/skip to main content/i);
  });

  test('every form control on the sign-in page has an accessible name', async ({ page }) => {
    await page.goto('/login');

    for (const input of await page.locator('input:not([type=hidden])').all()) {
      const id = await input.getAttribute('id');
      expect(id, 'every input needs an id to be labelled').toBeTruthy();
      await expect(page.locator(`label[for="${id}"]`)).toHaveCount(1);
    }
  });

  test('filter selects on the search page are labelled', async ({ page }) => {
    await page.goto('/papers');

    const selects = page.locator('select');
    const count = await selects.count();
    expect(count).toBeGreaterThan(0);

    for (let index = 0; index < count; index += 1) {
      const id = await selects.nth(index).getAttribute('id');
      expect(id).toBeTruthy();
      await expect(page.locator(`label[for="${id}"]`)).toHaveCount(1);
    }
  });

  test('the search flow is completable with the keyboard alone', async ({ page }) => {
    await page.goto('/papers');
    const search = page.getByRole('searchbox', { name: /search past papers/i });
    await search.focus();
    await search.fill('biology');
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/q=biology/);
  });

  test('images and icon-only buttons are not left unlabelled', async ({ page }) => {
    await page.goto('/');

    for (const image of await page.locator('img').all()) {
      // An image is either described or explicitly decorative.
      const alt = await image.getAttribute('alt');
      expect(alt).not.toBeNull();
    }

    for (const button of await page.getByRole('button').all()) {
      const name = (await button.textContent())?.trim() ?? '';
      const label = await button.getAttribute('aria-label');
      expect(name.length > 0 || Boolean(label)).toBe(true);
    }
  });
});

test.describe('responsive', () => {
  const sizes = [
    { name: 'narrow phone', width: 320, height: 640 },
    { name: 'standard phone', width: 390, height: 844 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'laptop', width: 1280, height: 800 },
    { name: 'large desktop', width: 1600, height: 1000 },
  ];

  for (const size of sizes) {
    test(`${size.name} (${size.width}px) does not scroll horizontally`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto('/papers?exam=WASSCE');
      await expect(page.getByRole('article').first()).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      // A couple of pixels of rounding is tolerable; a real overflow is not.
      expect(overflow).toBeLessThanOrEqual(2);
    });
  }

  test('filters collapse behind a disclosure on mobile, with no JavaScript needed', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/papers');

    // A native <details>, so it works before hydration completes.
    const disclosure = page.locator('details').filter({ hasText: 'Filters' });
    await expect(disclosure).not.toHaveAttribute('open', '');
    await expect(page.getByText('Show', { exact: true })).toBeVisible();

    await disclosure.locator('summary').click();
    await expect(disclosure).toHaveAttribute('open', '');
    await expect(page.getByLabel('Examination', { exact: true })).toBeVisible();
  });

  test('filters are already expanded on desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/papers');
    await expect(page.getByLabel('Examination', { exact: true })).toBeVisible();
  });

  test('the navigation menu works on mobile, with no JavaScript needed', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const menu = page.locator('header details');
    await expect(page.getByText('Open menu')).toBeVisible();

    await menu.locator('summary').click();
    await expect(menu).toHaveAttribute('open', '');

    const mobileNav = page.getByRole('navigation', { name: /main \(mobile\)/i });
    await expect(mobileNav).toBeVisible();
    await mobileNav.getByRole('link', { name: /exam library/i }).click();

    await expect(page).toHaveURL(/\/library/);
  });
});

test.describe('offline and PWA', () => {
  test('the manifest is served with the expected identity', async ({ request }) => {
    const response = await request.get('/manifest.webmanifest');
    expect(response.ok()).toBe(true);

    const manifest = (await response.json()) as {
      name: string;
      start_url: string;
      display: string;
      icons: unknown[];
    };
    expect(manifest.name).toBe('PastPaper Salone');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.length).toBeGreaterThan(0);
  });

  test('the service worker is served and never cached', async ({ request }) => {
    const response = await request.get('/sw.js');
    expect(response.ok()).toBe(true);
    expect(response.headers()['cache-control']).toContain('no-store');
  });

  test('the offline page states what works and what does not', async ({ page }) => {
    await page.goto('/offline');

    await expect(page.getByText(/works offline/i).first()).toBeVisible();
    await expect(page.getByText(/needs a connection/i).first()).toBeVisible();
    // The spec forbids implying AI works offline.
    await expect(page.getByText(/AI study assistant/i).first()).toBeVisible();
  });

  test('losing the connection shows an offline banner', async ({ page, context }) => {
    await page.goto('/papers');
    // The banner is genuinely client-side, so wait for hydration before
    // simulating the network drop.
    await page.getByRole('article').first().waitFor();
    await page.waitForFunction(() => {
      const el = document.querySelector('form');
      return el ? Object.keys(el).some((k) => k.startsWith('__reactProps$')) : false;
    });
    await context.setOffline(true);

    // The banner reacts to the browser offline event.
    await expect(page.getByRole('status').filter({ hasText: /you are offline/i })).toBeVisible({
      timeout: 15_000,
    });

    await context.setOffline(false);
  });
});

test.describe('security headers and secret exposure', () => {
  test('security headers are present on a page response', async ({ page }) => {
    const response = await page.goto('/');
    const headers = response?.headers() ?? {};

    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['content-security-policy']).toContain("object-src 'none'");
  });

  test('no server secret appears in the page HTML', async ({ page }) => {
    await page.goto('/');
    const html = await page.content();

    expect(html).not.toContain('AUTH_SECRET');
    expect(html).not.toMatch(/sk-ant-/);
    expect(html).not.toMatch(/postgresql:\/\//);
    expect(html).not.toContain('CLOUDINARY_API_SECRET');
  });

  test('no server secret appears in any loaded script bundle', async ({ page }) => {
    const scriptBodies: string[] = [];

    page.on('response', (response) => {
      if (response.url().includes('/_next/static/') && response.url().endsWith('.js')) {
        scriptBodies.push(response.url());
      }
    });

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    for (const url of scriptBodies) {
      const body = await (await page.request.get(url)).text();
      expect(body, url).not.toMatch(/sk-ant-[a-zA-Z0-9]/);
      expect(body, url).not.toMatch(/postgresql:\/\/[^"'\s]*@/);
      expect(body, url).not.toMatch(/AUTH_SECRET\s*[:=]\s*["'][^"']{8,}/);
    }
  });

  test('an unauthenticated call to a protected API is rejected', async ({ request }) => {
    for (const path of ['/api/me/progress', '/api/me/bookmarks', '/api/practice-sets']) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(401);
    }
  });

  test('the AI endpoint rejects an unauthenticated caller before doing any work', async ({
    request,
  }) => {
    const response = await request.post('/api/ai/chat', {
      data: { message: 'Explain osmosis' },
      headers: { origin: 'http://127.0.0.1:3210' },
    });
    expect([401, 403]).toContain(response.status());
  });

  test('a cross-site POST is refused', async ({ request }) => {
    const response = await request.post('/api/auth/login', {
      data: { email: 'student@example.com', password: 'bright orange kite' },
      headers: { origin: 'https://evil.example.com' },
    });
    expect(response.status()).toBe(403);
  });
});

test.describe('error states', () => {
  test('an unknown page shows a useful 404', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/could not find/i);
    await expect(page.getByRole('link', { name: /search past papers/i })).toBeVisible();
  });

  test('an unknown paper id shows the 404 page rather than an error', async ({ page }) => {
    const response = await page.goto('/papers/clzzzzzzzzzzzzzzzzzzzzzzz');
    expect(response?.status()).toBe(404);
  });

  test('API errors return the documented envelope without internal detail', async ({ request }) => {
    const response = await request.get('/api/papers/not-a-valid-id');
    expect(response.status()).toBe(400);

    const body = (await response.json()) as {
      error?: { code?: string; message?: string };
      meta?: { requestId?: string };
    };
    expect(body.error?.code).toBeTruthy();
    expect(body.meta?.requestId).toBeTruthy();
    // No stack traces, SQL or file paths.
    expect(JSON.stringify(body)).not.toMatch(/at .*\(.*:\d+:\d+\)|SELECT |prisma\./i);
  });
});
