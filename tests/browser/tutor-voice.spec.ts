import { test, expect } from "@playwright/test";

for (const width of [1280, 390]) {
  for (const scenario of ["provider", "fallback", "timeout", "blocked", "offline", "exam"] as const) {
    test(`tutor voice ${scenario} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      const calls: string[] = [];
      const line = "Voice is on. I'll read things out for you.";
      const filename = "a".repeat(64) + ".mp3";
      await page.route("**/tts/tts-manifest.json", route => route.fulfill({ json: scenario === "offline"
        ? { [JSON.stringify(["female", line])]: filename } : {} }));
      await page.route("**/api/tts", async route => {
        calls.push(route.request().postDataJSON().text);
        if (scenario === "timeout") {
          await new Promise(resolve => setTimeout(resolve, 4300));
          return route.abort().catch(() => {});
        }
        return scenario === "fallback"
          ? route.fulfill({ status: 502, json: { error: "tts_unavailable" } })
          : route.fulfill({ contentType: "audio/mpeg", body: Buffer.from([1,2,3]) });
      });
      await page.addInitScript(({ scenario }) => {
        localStorage.setItem("eden.voiceGuide.v1", JSON.stringify({ enabled: false, voice: "female", volume: 0.4 }));
        let plays = 0;
        class StubAudio {
          volume = 1; paused = true; onplaying?: () => void; onended?: () => void;
          constructor(public src: string) {}
          async play() {
            plays++;
            document.body.dataset.voicePlays = String(plays);
            if (scenario === "blocked" && plays === 1) throw new DOMException("Tap first", "NotAllowedError");
            document.body.dataset.voiceClip = this.src;
            document.body.dataset.voiceVolume = String(this.volume);
            this.paused = false; this.onplaying?.();
            setTimeout(() => this.onended?.(), 250);
          }
          pause() { this.paused = true; }
          load() {}
          removeAttribute() {}
        }
        Object.defineProperty(window, "Audio", { value: StubAudio });
        Object.defineProperty(window, "speechSynthesis", { value: {
          getVoices: () => [{ name: "English Female", lang: "en-GB", localService: true }],
          speak: (u: SpeechSynthesisUtterance) => {
            document.body.dataset.deviceLine = u.text;
            u.onstart?.(new Event("start") as SpeechSynthesisEvent);
            setTimeout(() => u.onend?.(new Event("end") as SpeechSynthesisEvent), 50);
          },
          cancel() {}, pause() {}, resume() {},
        } });
        Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class { constructor(public text: string) {} } });
      }, { scenario });
      await page.goto("/signup");
      if (scenario === "exam") await page.locator("main").evaluate(main => main.setAttribute("data-tutor-silent", "true"));
      const toggle = page.getByTestId("tutor-voice-button");
      await toggle.click();
      if (scenario === "exam") {
        await expect(toggle).toHaveAttribute("aria-pressed", "true");
        await expect(page.getByText(line, { exact: true })).toHaveCount(0);
        expect(calls).toEqual([]);
        return;
      }
      if (scenario === "blocked") {
        await expect(page.getByTestId("tutor-resume-voice")).toBeVisible();
        await page.keyboard.press("Shift");
      }
      if (scenario === "fallback" || scenario === "timeout") await expect(page.locator("body")).toHaveAttribute("data-device-line", line, { timeout: 7500 });
      else {
        await expect(page.locator("body")).toHaveAttribute("data-voice-clip", scenario === "offline" ? "/tts/" + filename : /^blob:/);
        await expect(page.locator("body")).toHaveAttribute("data-voice-volume", "0.4");
        if (scenario === "blocked") await expect(page.locator("body")).toHaveAttribute("data-voice-plays", "2");
      }
      expect(calls).toEqual(scenario === "offline" ? [] : [line]);
    });
  }
}
