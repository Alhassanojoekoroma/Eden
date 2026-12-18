import { recordVoice } from "./recorded-voice";
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('the separate Class Study Board narrates and reveals steps without Next clicks', async ({ page, baseURL }) => {
  const headers = { origin: new URL(baseURL!).origin };
  const credentials = { email: randomUUID() + '@eden.test', password: randomUUID() + 'Az3!' };
  for (const operation of ['register', 'login']) {
    const result = await page.request.post('/api/v1/access', { headers, data: { operation, ...credentials } });
    expect(result.ok()).toBeTruthy();
  }
  const profile = await page.request.put('/api/v1/me/profile', { headers, data: {
    trackCode: 'BECE', subjectCode: 'mathematics', topicId: 'bece-geometry', experience: 'REVISING', consent: true, audioEnabled: true,
  } });
  expect(profile.ok()).toBeTruthy();
  await page.setViewportSize({ width: 390, height: 844 });
  const played = await recordVoice(page);
  await page.addInitScript(() => localStorage.setItem('eden.voiceGuide.v1', JSON.stringify({ enabled: true })));
  await page.goto('/class/board?level=Primary+6&subject=math&topic=Place+Value');
  const steps = page.getByRole('list', { name: 'Class board steps' });
  const items = steps.getByRole('listitem');
  await expect(items.first()).toBeVisible();
  const firstLine = await items.first().locator("p").last().innerText();
  await expect(items.nth(1)).toBeVisible({ timeout: 18_000 });
  await expect(page.getByRole('button', { name: 'Next step', exact: true })).toHaveCount(0);
  await expect.poll(async () => (await played()).length).toBeGreaterThanOrEqual(2);
  const lines = await played();
  expect(lines).toContain(firstLine.trim());
  expect(lines).toContain((await items.nth(1).locator("p").last().innerText()).trim());
  const worked = page.getByRole('button', { name: 'Show worked answer' });
  await expect(worked).toBeVisible({ timeout: 30_000 });
  await expect(steps).not.toContainText('Worked answer to this question');
  await worked.click();
  await expect(steps).toContainText('Worked answer to this question');
});
