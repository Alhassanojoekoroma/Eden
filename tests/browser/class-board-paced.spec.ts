import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('Class teaches without Next and waits for a learner answer and gives a contextual hint before any worked answer', async ({ page, baseURL }) => {
  test.setTimeout(125_000);
  page.setDefaultTimeout(25_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('eden.voiceGuide.v1', JSON.stringify({ enabled: false })));
  await page.route('**/api/tts', (route) => route.abort());
  const credentials = { email: randomUUID() + '@eden.test', password: randomUUID() + 'Az3!' };
  const headers = { origin: new URL(baseURL!).origin };
  for (const operation of ['register', 'login']) {
    const response = await page.request.post('/api/v1/access', { headers, data: { operation, ...credentials } });
    expect(response.ok()).toBeTruthy();
  }
  const profile = await page.request.put('/api/v1/me/profile', { headers,
    data: { trackCode: 'BECE', subjectCode: 'mathematics', topicId: 'bece-geometry', experience: 'REVISING', consent: true, audioEnabled: false },
  });
  expect(profile.ok()).toBeTruthy();
  await page.goto('/class?level=P5&subject=mathematics&topic=adding+fractions&start=1', { waitUntil: 'domcontentloaded' });
  const board = page.getByTestId('class-board');
  const next = board.getByRole('button', { name: 'Next step', exact: true });
  const input = board.getByTestId('board-input');
  await expect(board.getByTestId('board-teaching-line')).toContainText('A fraction is a part of a whole.');
  await expect(board.locator('[data-shape]')).toHaveCount(0);
  await expect(input).toHaveCount(0);
  await expect(board.getByRole('img', { name: '1 of 4 parts shaded' })).toBeVisible();
  await expect(board.getByTestId('concept-review')).toBeVisible({ timeout: 75_000 });
  await expect(input).toHaveCount(0);
  await board.getByRole('button', { name: /ready to practise/ }).click();
  await expect(input).toBeVisible();
  await expect(next).toHaveCount(0);
  await expect(page.getByTestId('tutor-bubble')).toHaveCount(0);
  await expect(board.getByRole('button', { name: 'Work it out with me' })).toHaveCount(0);
  await expect(board.locator('[data-board-id="t2"]')).toHaveCount(0);

  await page.getByTestId('tutor-ask-input').click();
  const ask = page.getByTestId('tutor-ask-input');
  await ask.fill("I don't know the answer.");
  await ask.press('Enter');
  await expect(board.getByTestId('board-hint')).toContainText('The bottoms are both 5');
  await ask.fill('Enlighten me more.');
  await ask.press('Enter');
  await expect(board.getByTestId('board-hint')).toContainText('what is 2 plus 1');
  await expect(input).toBeVisible();
  await expect(board.locator('[data-board-id="a2"]')).toHaveCount(0);
  await expect(board.getByTestId('board-write').filter({ hasText: '2 + 1 = 3' })).toHaveCount(0);
  await board.getByRole('button', { name: 'Work it out with me' }).click();
  await expect(board.getByTestId('board-write').filter({ hasText: '2 + 1 = 3' })).toBeVisible();
  await expect(board.getByTestId('board-teaching-line')).toContainText('add the tops and keep the bottom');
  await expect(board.locator('[data-board-id="t2"]')).toContainText('Different bottoms');
  await expect(next).toHaveCount(0);
  // A learner who picked JSS 1 must not get the Primary 5 fractions class.
  await page.goto('/class?level=JSS1&subject=mathematics&topic=fractions&start=1', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading',{name:'What do you want to learn about fractions?'})).toBeVisible();
  await expect(page.getByTestId('class-board')).toHaveCount(0);
  await page.getByRole('button',{name:/Change topic/}).click();
  await expect(page.locator('select[name=level]')).toHaveValue('JSS1');
  await expect(page.getByTestId('class-board')).toHaveCount(0);
});
