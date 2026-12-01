import { readFileSync } from "node:fs";
import { parse } from "dotenv";

// Do not import DATABASE_URL, AUTH_SECRET or other settings into the isolated database launcher.
const allowed = ["EDEN_TTS_MODE","EDEN_TTS_PROVIDER","ELEVENLABS_API_KEY","ELEVENLABS_VOICE_ID","ELEVENLABS_MODEL_ID","EDEN_LIVE_MODE","ELEVENLABS_AGENT_ID","TTS_ENDPOINT","TTS_API_KEY","TTS_MODEL","TTS_VOICE"];
export function localVoiceEnv() {
  const values = {};
  for (const path of [".env", ".env.local", ".local/development.env"]) {
    try {
      const data = parse(readFileSync(path));
      for (const key of allowed) if (data[key] !== undefined) values[key] = data[key];
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  for (const key of allowed) if (process.env[key] !== undefined) values[key] = process.env[key];
  return values;
}
