import { mkdirSync, writeFileSync } from "node:fs";
import { voiceRequest, synthesizeVoice } from "../src/server/voice-provider";
// @ts-expect-error Local launcher helper is plain JavaScript.
import { localVoiceEnv } from "./local-voice-env.mjs";

async function main() {
  const env = localVoiceEnv();
  if (env.EDEN_TTS_PROVIDER !== "elevenlabs" || !voiceRequest(env)) {
    console.error("ElevenLabs is not configured. Check EDEN_TTS_MODE, EDEN_TTS_PROVIDER, ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in your private .env.");
    process.exitCode = 1;
    return;
  }
  console.log("ElevenLabs configuration detected. No secrets displayed.");
  if (!process.argv.includes("--sample")) {
    console.log("No API request made. To generate one short paid sample: npm run voice:check -- --sample");
    return;
  }
  const result = await synthesizeVoice("Hello! I am EDEN Buddy. Ready to learn?", new AbortController().signal, voiceRequest(env));
  mkdirSync(".local",{recursive:true});
  writeFileSync(".local/voice-preview.mp3",Buffer.from(await result.arrayBuffer()));
  console.log("Voice sample saved to .local/voice-preview.mp3.");
}
main().catch(() => {
  console.error("Voice test failed. Check the key permissions, voice ID, quota and network. No credentials were printed.");
  process.exitCode = 1;
});
