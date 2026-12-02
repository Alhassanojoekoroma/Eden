import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAudioCache, createTutorTts, voiceFor } from "../../src/server/tutor-tts";
import { fixedTutorLines, addLessonLines } from "../../src/server/tutor-lines";

test("student narration authenticates, validates and limits before synthesis", async t => {
  const dir = await mkdtemp(join(tmpdir(), "eden-voice-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let user: string | null = null, quota = 60, calls = 0, fail = false;
  const text = "Yes, well done!";
  const upstream: typeof fetch = async (url, init) => {
    calls++;
    assert.equal(String(url), "https://api.elevenlabs.io/v1/text-to-speech/test-id?output_format=mp3_44100_64");
    assert.equal(JSON.parse(String(init?.body)).model_id, "eleven_flash_v2_5");
    if (fail) return new Response("upstream details", { status: 503 });
    assert.equal(JSON.parse(String(init?.body)).text, text);
    return new Response(new Uint8Array([1, 2, 3]), { headers: { "Content-Type": "audio/mpeg" } });
  };
  const deps = {
    session: async () => user,
    withinLimit: async () => quota-- > 0,
    allowed: async (line: string) => fixedTutorLines.has(line),
    env: { ELEVENLABS_API_KEY: "test", ELEVENLABS_VOICE_ID: "test-id" },
    audio: createAudioCache(dir, upstream),
  };
  const request = (line: unknown, voice = "female") => new Request("http://localhost/api/tts", {
    method: "POST", body: JSON.stringify({ text: line, voice }),
  });
  const post = createTutorTts(deps);
  assert.equal((await post(request(text))).status, 401);
  user = "student";
  for (const input of ["", "   ", "x".repeat(401), 12, "Private nickname", "a@b.test", "+232 77 123456"]) {
    assert.equal((await post(request(input))).status, 400);
  }
  assert.equal((await post(request(text, "other"))).status, 400);
  assert.equal(calls, 0);
  const responses = await Promise.all([post(request(text + " private@example.test")), post(request(text))]);
  for (const response of responses) {
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Cache-Control"), "private, max-age=86400");
    assert.equal(response.headers.get("Content-Type"), "audio/mpeg");
    assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [1,2,3]);
  }
  const fromDisk = createTutorTts({ ...deps, audio: createAudioCache(dir, upstream) });
  assert.equal((await fromDisk(request(text, "male"))).status, 200);
  assert.equal(calls, 1);
  fail = true;
  const unavailable = await post(request("Correct. Keep it going!"));
  assert.equal(unavailable.status, 502);
  assert.deepEqual(await unavailable.json(), { error: "tts_unavailable" });
  quota = 0;
  assert.equal((await post(request(text))).status, 429);
  assert.equal(calls, 2);
});

test("voice pairs and trusted authored lines", () => {
  const env = { ELEVENLABS_VOICE_ID_FEMALE: "first", ELEVENLABS_VOICE_ID_MALE: "second" };
  assert.equal(voiceFor("female", env), "first");
  assert.equal(voiceFor("male", env), "second");
  assert.equal(voiceFor("male", { ELEVENLABS_VOICE_ID: "both" }), "both");
  const lines = new Set<string>();
  addLessonLines({ prompt: "Authored question", hints: ["Authored hint"], answer: "Private answer" }, lines);
  assert.deepEqual([...lines], ["Authored question", "Authored hint"]);
});
