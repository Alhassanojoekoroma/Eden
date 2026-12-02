import { config } from "dotenv";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { fixedTutorLines } from "../src/server/tutor-lines";
import { audioKey, createAudioCache, voiceFor } from "../src/server/tutor-tts";

config({ path: ".env.local", quiet: true });
const key = process.env.ELEVENLABS_API_KEY;
if (!key || !voiceFor("female") || !voiceFor("male")) throw Error("Configure the server's ElevenLabs credentials first.");
const directory = join(process.cwd(), "public", "tts");
await mkdir(directory, { recursive: true });
const audio = createAudioCache(directory);
const manifest: Record<string, string> = {};
for (const choice of ["female", "male"] as const) {
  const id = voiceFor(choice)!;
  for (const text of fixedTutorLines) {
    await audio(text, id, key);
    manifest[JSON.stringify([choice, text])] = audioKey(text, id) + ".mp3";
  }
}
const tmp = join(directory, randomUUID() + ".tmp");
await writeFile(tmp, JSON.stringify(manifest, null, 2) + "\n");
await rename(tmp, join(directory, "tts-manifest.json"));
console.info(`Saved ${Object.keys(manifest).length} voice entries.`);
