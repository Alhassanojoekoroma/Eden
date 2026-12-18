import { recordVoice } from "./recorded-voice";
import { expect, test } from '@playwright/test';

declare global {
  interface Window {
    edenConversationProbe: {
      starts: number;
      aborts: number;
      say: (text: string) => void;
      error: (code: string) => void;
    };
  }
}

for (const width of [390, 1200]) {
  test(`Buddy handles two spoken turns after one Talk tap at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    const played = await recordVoice(page);
    await page.addInitScript(() => {
      const probe: Window['edenConversationProbe'] = window.edenConversationProbe = {
        starts: 0, aborts: 0, say: () => {}, error: () => {},
      };
      localStorage.setItem('eden.voiceGuide.v1', JSON.stringify({ enabled: false, voice: 'female', volume: 1 }));
      Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: class {
        onresult?: (e: { results: { transcript: string }[][] }) => void;
        onend?: () => void;
        onerror?: (e: { error: string }) => void;
        start() {
          probe.starts++;
          probe.say = (text) => { this.onresult?.({ results: [[{ transcript: text }]] }); this.onend?.(); };
          probe.error = (code) => { this.onerror?.({ error: code }); this.onend?.(); };
        }
        abort() { probe.aborts++; this.onend?.(); }
      } });
    });
    await page.goto('/sample');
    await page.getByTestId('tutor-ask-input').click();
    const mic = page.getByTestId('tutor-mic');
    const status = page.getByTestId('tutor-conversation-status');
    await mic.click();
    const starts = () => page.evaluate(() => window.edenConversationProbe.starts);
    await expect.poll(starts).toBe(1);
    await page.evaluate(() => window.edenConversationProbe.error('no-speech'));
    await expect.poll(starts).toBe(2);
    await expect(status).toHaveText(/^Listening[.…]$/);
    await page.evaluate(() => window.edenConversationProbe.say("I don't know the answer to the question."));
    await expect(page.getByTestId('tutor-bubble')).toContainText(/360|angles|turn|sectors/i);
    const first = await page.getByTestId('tutor-bubble').innerText();
    await expect.poll(starts, { timeout: 18_000 }).toBe(3);
    await page.evaluate(() => window.edenConversationProbe.say('Could you enlighten me more, please?'));
    await expect.poll(starts, { timeout: 18_000 }).toBe(4);
    await expect(page.getByTestId('tutor-bubble')).not.toHaveText(first);
    const spoken = await played();
    expect(spoken).toHaveLength(2);
    expect(spoken[1]).toMatch(/Add only the marked angles/);
    expect(spoken.join(' ')).not.toMatch(/sign up|pick a subject|not sure about that/i);
    await expect(mic).toHaveAccessibleName('End voice conversation');
    await mic.click();
    await expect(mic).toHaveAccessibleName('Start voice conversation');
    await expect.poll(() => page.evaluate(() => window.edenConversationProbe.aborts)).toBeGreaterThan(0);
    await expect(status).toBeEmpty();
  });
}
