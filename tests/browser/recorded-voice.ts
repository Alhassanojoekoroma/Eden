import type { Page } from "@playwright/test";

// Return the line in the mock recording so prefetching alone cannot pass a playback check.
export async function recordVoice(page: Page) {
  await page.route("**/tts/tts-manifest.json", route => route.fulfill({ json: {} }));
  await page.route("**/api/tts", route => route.fulfill({
    contentType: "audio/mpeg", body: route.request().postDataJSON().text,
  }));
  await page.addInitScript(() => {
    const lines: string[] = [];
    Object.defineProperty(window, "playedLines", { value: lines });
    Object.defineProperty(window, "Audio", { value: class {
      constructor(private src: string) {}
      onended?: () => void;
      async play() {
        lines.push(await (await fetch(this.src)).text());
        setTimeout(() => this.onended?.(), 120);
      }
      pause() {}
      load() {}
      removeAttribute() {}
    } });
  });
  return () => page.evaluate(() => (window as Window & { playedLines?: string[] }).playedLines || []);
}
