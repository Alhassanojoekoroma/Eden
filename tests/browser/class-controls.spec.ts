import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('live Class keeps the selected level and exposes the existing voice controls with the question field ready', async ({ page, baseURL }) => {
  const headers = { origin: new URL(baseURL!).origin };
  const credentials = { email: randomUUID() + '@eden.test', password: randomUUID() + 'Az3!' };
  for (const operation of ['register', 'login']) {
    expect((await page.request.post('/api/v1/access', { headers, data: { operation, ...credentials } })).ok()).toBeTruthy();
  }
  expect((await page.request.put('/api/v1/me/profile', { headers, data: {
    trackCode: 'BECE', subjectCode: 'mathematics', topicId: 'bece-geometry', experience: 'REVISING', consent: true, audioEnabled: false,
  } })).ok()).toBeTruthy();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('eden.voiceGuide.v1', JSON.stringify({ enabled: false })));
  await page.route('**/api/tts', (route) => route.abort());
  await page.goto('/class?level=JSS1&subject=mathematics&topic=fractions&start=1');
  await expect(page.getByRole('heading',{name:'What do you want to learn about fractions?'})).toBeVisible();
  await expect(page.getByTestId('class-board')).toHaveCount(0);
  await page.getByRole('button',{name:/Change topic/}).click();
  await expect(page.locator('select[name=level]')).toHaveValue('JSS1');
  await expect(page.getByTestId('class-board')).toHaveCount(0);
  await page.goto('/class?level=JSS1&subject=mathematics&topic=algebra&start=1');
  await expect(page.getByTestId('class-board')).toBeVisible();
  const dock = page.getByTestId('tutor-dock');
  await expect(dock.getByTestId('tutor-ask-input')).toBeEditable();
  const toggle = dock.getByTestId('tutor-voice-button');
  await expect(toggle).toHaveAttribute('aria-pressed','false');
  await dock.getByRole('button', { name: 'Voice and Buddy settings' }).click();
  await expect(page.getByTestId('tutor-voice-panel')).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed','true');
});
