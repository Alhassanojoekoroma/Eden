import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import ts from "typescript";

// Run the real narration module in Chromium without mounting a tutor UI.
// The application has its own lesson and navigation coverage.
const browserSources = ["store", "voice"].map(name =>
  ts.transpileModule(
    readFileSync(new URL(`../../src/tutor/${name}.ts`, import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
  ).outputText,
).join("\n");

const line = "Look at the marked angles.";
const nextLine = "Now count the angles around the point.";
const pagePath = "/voice-playback-test";
const scenarioList = ["provider", "slow", "unavailable", "blocked", "offline", "exam"] as const;

for (const width of [1280, 390]) {
  for (const scenario of scenarioList) {
    test(`tutor voice ${scenario} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      const calls: { text: string; voice: string }[] = [];
      const file = "a".repeat(64) + ".mp3";
      await page.route("**/tts/tts-manifest.json", route => route.fulfill({
        json: scenario === "offline" ? { [JSON.stringify(["female", line])]: file } : {},
      }));
      await page.route("**/api/tts", async route => {
        calls.push(route.request().postDataJSON());
        if (scenario === "slow") await new Promise(resolve => setTimeout(resolve, 5000));
        if (scenario === "unavailable" && calls.length === 1) {
          await route.fulfill({ status: 502, json: { error: "tts_unavailable" } });
        } else {
          await route.fulfill({ contentType: "audio/mpeg", body: Buffer.from([1, 2, 3]) });
        }
      });
      await page.addInitScript(({ scenario }) => {
        localStorage.setItem("eden.voiceGuide.v1", JSON.stringify({ enabled: true, voice: "female", volume: 0.4 }));
        let plays = 0;
        class StubAudio {
          volume = 1;
          paused = true;
          onplaying?: () => void;
          onended?: () => void;
          constructor(public src: string) {}
          async play() {
            document.body.dataset.voicePlays = String(++plays);
            if (scenario === "blocked" && plays === 1) throw new DOMException("Tap first", "NotAllowedError");
            document.body.dataset.voiceClip = this.src;
            document.body.dataset.voiceVolume = String(this.volume);
            this.paused = false;
            this.onplaying?.();
            setTimeout(() => this.onended?.(), 150);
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
        Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {
          constructor(public text: string) {}
        } });
      }, { scenario });
      await page.route("**" + pagePath, route => route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><main ${scenario === "exam" ? 'data-tutor-silent="true"' : ""}>
          <button id="first">Read first reply</button>
          <button id="next">Read next reply</button>
          <button id="resume" hidden>Resume audio</button>
          <output id="result"></output>
        </main>`,
      }));
      await page.goto(pagePath);
      await page.addScriptTag({
        type: "module",
        content: browserSources + `
          const store = createStore({ voiceEnabled: true, voiceBlocked: false, paused: false, voiceChoice: 'female', volume: 1 });
          const guide = new VoiceGuide(store);
          const result = document.querySelector('#result');
          const resume = document.querySelector('#resume');
          store.subscribe(() => { resume.hidden = !store.get().voiceBlocked; });
          resume.onclick = () => guide.resumeBlocked();
          const read = async (text) => {
            result.textContent = 'Reading';
            result.textContent = await guide.speak(text);
          };
          document.querySelector('#first').onclick = () => read(${JSON.stringify(line)});
          document.querySelector('#next').onclick = () => read(${JSON.stringify(nextLine)});
          document.body.dataset.ready = 'true';
        `,
      });
      const body = page.locator("body");
      await expect(body).toHaveAttribute("data-ready", "true");
      await page.getByRole("button", { name: "Read first reply" }).click();
      const result = page.locator("#result");
      const expected = scenario === "exam" ? "cancelled" : "done";

      if (scenario === "blocked") {
        const resume = page.getByRole("button", { name: "Resume audio" });
        await expect(resume).toBeVisible();
        await resume.click();
        await expect(body).toHaveAttribute("data-voice-plays", "2");
      }
      await expect(result).toHaveText(expected, { timeout: 12_000 });
      await expect(page.locator("[data-device-line]")).toHaveCount(0);

      if (scenario === "exam") {
        expect(calls).toEqual([]);
        await expect(page.locator("[data-voice-plays]")).toHaveCount(0);
      } else if (scenario === "unavailable") {
        await expect(page.locator("[data-voice-plays]")).toHaveCount(0);
        const now = await page.evaluate(() => Date.now());
        await page.clock.setFixedTime(now + 120_000);
        await page.getByRole("button", { name: "Read next reply" }).click();
        await expect(body).toHaveAttribute("data-voice-clip", /^blob:/);
        await expect(result).toHaveText("done");
        expect(calls).toEqual([{ text: line, voice: "female" }, { text: nextLine, voice: "female" }]);
      } else {
        await expect(body).toHaveAttribute("data-voice-clip", scenario === "offline" ? "/tts/" + file : /^blob:/);
        await expect(body).toHaveAttribute("data-voice-volume", "0.4");
        expect(calls).toEqual(scenario === "offline" ? [] : [{ text: line, voice: "female" }]);
      }
      await expect(page.locator("[data-device-line]")).toHaveCount(0);
    });
  }
}
