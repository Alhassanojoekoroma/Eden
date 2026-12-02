import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

type Choice = "female" | "male";
type Env = Record<string, string | undefined>;

export function voiceFor(choice: Choice, env: Env = process.env) {
  const pair = env.ELEVENLABS_VOICE_ID_FEMALE && env.ELEVENLABS_VOICE_ID_MALE;
  return pair ? env[choice === "female" ? "ELEVENLABS_VOICE_ID_FEMALE" : "ELEVENLABS_VOICE_ID_MALE"] : env.ELEVENLABS_VOICE_ID;
}

export function audioKey(text: string, voiceId: string) {
  return createHash("sha256").update(JSON.stringify([text, voiceId])).digest("hex");
}

export function stripContacts(text: string) {
  return text.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "")
    .replace(/(?<!\w)\+?\d[\d\s().-]{5,}\d(?!\w)/g, "").replace(/\s+/g, " ").trim();
}

export function createAudioCache(directory: string, fetcher: typeof fetch = fetch) {
  const inflight = new Map<string, Promise<Buffer>>();
  return async function audioFor(text: string, voiceId: string, key: string) {
    const hash = audioKey(text, voiceId);
    const path = join(directory, hash + ".mp3");
    try {
      const audio = await readFile(path);
      if (audio.length) return { audio, cached: true };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    const pending = inflight.get(hash);
    if (pending) return { audio: await pending, cached: true };
    const create = async () => {
      const response = await fetcher("https://api.elevenlabs.io/v1/text-to-speech/" + encodeURIComponent(voiceId) + "?output_format=mp3_44100_64", {
        method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000),
        headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({ text, model_id: "eleven_flash_v2_5" }),
      });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/")) throw Error("tts_unavailable");
      const audio = Buffer.from(await response.arrayBuffer());
      if (!audio.length) throw Error("tts_unavailable");
      await mkdir(directory, { recursive: true });
      const tmp = path + "." + randomUUID() + ".tmp";
      try {
        await writeFile(tmp, audio);
        await rename(tmp, path);
      } finally { await rm(tmp, { force: true }); }
      return audio;
    };
    const job = create();
    inflight.set(hash, job);
    try { return { audio: await job, cached: false }; }
    finally { inflight.delete(hash); }
  };
}

interface RouteDeps {
  session: () => Promise<string | null>;
  allowed: (text: string) => Promise<boolean>;
  withinLimit: (user: string) => Promise<boolean>;
  audio: ReturnType<typeof createAudioCache>;
  env?: Env;
}

export function createTutorTts(deps: RouteDeps) {
  const reject = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
  return async (req: Request) => {
    const started = Date.now();
    const user = await deps.session();
    if (!user) return reject(401, "sign_in_required");
    const body = await req.json().catch(() => null);
    if (typeof body?.text !== "string" || body.text.length > 400 || !["female", "male"].includes(body.voice)) return reject(400, "invalid_line");
    const text = stripContacts(body.text);
    if (!text) return reject(400, "invalid_line");
    if (!(await deps.withinLimit(user))) return reject(429, "voice_limit");
    if (!(await deps.allowed(text))) return reject(400, "unrecognised_line");
    const env = deps.env ?? process.env;
    const id = voiceFor(body.voice, env);
    if (!env.ELEVENLABS_API_KEY || !id) return reject(502, "tts_unavailable");
    try {
      const { audio, cached } = await deps.audio(text, id, env.ELEVENLABS_API_KEY);
      if (env.NODE_ENV === "development") console.info(`tts ok 200 ${Date.now() - started} ${audio.length} cached=${cached}`);
      return new Response(new Uint8Array(audio), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=86400" } });
    } catch { return reject(502, "tts_unavailable"); }
  };
}
