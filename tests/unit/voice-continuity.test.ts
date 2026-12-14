import assert from "node:assert/strict";
import { test } from "node:test";
import { createStore } from "../../src/tutor/store";
import { VoiceGuide } from "../../src/tutor/voice";

test("Eden keeps one voice through an idle pause and provider recovery", async (t) => {
  const store = createStore({
    mood: "idle",
    speaking: false,
    bubble: null,
    highlights: [],
    connectors: [],
    voiceEnabled: true,
    voiceBlocked: false,
    voiceChoice: "female",
    volume: 1,
    paused: false,
    coaching: false,
  });
  const voice = new VoiceGuide(store, { silentMsPerWord: 1 });
  const played: string[] = [];
  const deviceLines: string[] = [];
  const requested: string[] = [];
  const statuses = [200, 502, 429, 503, 200, 200];
  const synth = {
    getVoices: () => [{ name: "English Female", lang: "en-GB", localService: true }],
    speak(utterance: SpeechSynthesisUtterance) {
      deviceLines.push(utterance.text);
      utterance.onstart?.({} as SpeechSynthesisEvent);
      setImmediate(() => utterance.onend?.({} as SpeechSynthesisEvent));
    },
    cancel() {},
    pause() {},
    resume() {},
  };

  class Recording {
    paused = true;
    onplaying?: () => void;
    onended?: () => void;
    constructor(public src: string) {}
    async play() {
      played.push(this.src);
      this.paused = false;
      this.onplaying?.();
      setImmediate(() => this.onended?.());
    }
    pause() { this.paused = true; }
    removeAttribute() {}
    load() {}
  }

  const stubs = {
    window: { speechSynthesis: synth, location: { pathname: "/lesson/example" } },
    document: { querySelector: () => null },
    Audio: Recording,
    SpeechSynthesisUtterance: class { constructor(public text: string) {} },
  };
  for (const [key, value] of Object.entries(stubs)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    });
  }

  t.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2026, 11, 14) });
  const fetchRecording: typeof fetch = async (url, init) => {
    if (url === "/tts/tts-manifest.json") return Response.json({});
    assert.equal(url, "/api/tts");
    const { text, voice: selected } = JSON.parse(String(init?.body));
    assert.equal(selected, "female");
    requested.push(text);
    const status = statuses.shift();
    assert.ok(status);
    return status === 200
      ? new Response("recording", { headers: { "content-type": "audio/mpeg" } })
      : Response.json({ error: "unavailable" }, { status });
  };
  t.mock.method(globalThis, "fetch", fetchRecording);

  const lines = [
    "Here is the first example.",
    "What do you notice about the diagram?",
    "Look at the marked part.",
    "Consider the two quantities.",
    "Now look at the next example.",
    "The recording is still the same voice.",
  ];
  assert.equal(await voice.speak(lines[0]), "done");
  t.mock.timers.tick(120_000);
  for (const line of lines.slice(1, 4)) {
    assert.equal(await voice.speak(line), "done");
    assert.deepEqual(deviceLines, []);
  }
  // Recovery must be immediate, even after several provider errors.
  assert.equal(await voice.speak(lines[4]), "done");
  t.mock.timers.tick(120_000);
  assert.equal(await voice.speak(lines[5]), "done");
  assert.deepEqual(requested, lines);
  assert.equal(played.length, 3);
  assert.ok(played.every((url) => url.startsWith("blob:")));
  assert.deepEqual(deviceLines, []);
});
