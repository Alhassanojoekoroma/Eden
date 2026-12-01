import type { VoicePrefs } from "./settings";
export type SpeechSource = "provider" | "device" | "unavailable" | "blocked" | "limited" | "credentials";
export function speechNotice(source?: SpeechSource) {
  return source === "limited" ? "Daily cloud voice limit reached. Captions remain available." : source === "credentials" ? "Cloud voice credentials were rejected. Check the private ElevenLabs configuration." : source === "blocked" ? "Browser blocked playback. Use Replay to hear Buddy." : source === "unavailable" ? "Cloud voice unavailable. Read the guidance or replay it when the connection returns." : source === "provider" ? "Cloud voice" : "";
}
export interface SpeechOutput {
  speak(text: string, onEnd: () => void, onError?: () => void, onStart?: () => void): void;
  stop(): void;
  pause?(): void;
  resume?(): void;
}
export function deviceSpeech(
  prefs?: Pick<VoicePrefs, "voiceName" | "voiceSpeed">,
): SpeechOutput | undefined {
  if (
    typeof window === "undefined" ||
    !("speechSynthesis" in window) ||
    typeof SpeechSynthesisUtterance === "undefined"
  )
    return;
  return {
    speak(text, end, fail = end, started) {
      try {
        const line = new SpeechSynthesisUtterance(text);
        line.lang = "en";
        line.rate = prefs?.voiceSpeed || 1;
        if (prefs?.voiceName)
          line.voice =
            window.speechSynthesis
              .getVoices()
              .find((v) => v.name === prefs.voiceName) || null;
        line.onend = end;
        line.onerror = fail;
        window.speechSynthesis.resume();
        window.speechSynthesis.speak(line);
        started?.();
      } catch {
        fail();
      }
    },
    pause() { window.speechSynthesis.pause(); },
    resume() { window.speechSynthesis.resume(); },
    stop() {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* Device voice unavailable. */
      }
    },
  };
}
const recentSpeech = new Map<string, Blob>();
export const clearSpeechCache = () => recentSpeech.clear();

export function lessonSpeech(
  id: string,
  revision: number,
  prefs?: Pick<VoicePrefs, "voiceName" | "voiceSpeed">,
  purpose: "hint" | "question" = "hint",
  onSource?: (source: SpeechSource) => void,
  beforeRequest?: () => Promise<void>,
): SpeechOutput {
  return providerSpeech("/api/v1/attempts/" + id + "/speech", { revision, purpose }, id + "/" + revision + "/" + purpose, prefs, onSource, beforeRequest);
}

export function providerSpeech(endpoint: string, payload: object, cacheKey: string, prefs?: Pick<VoicePrefs, "voiceName" | "voiceSpeed">, onSource?: (source: SpeechSource) => void, beforeRequest?: () => Promise<void>): SpeechOutput {
  const controller = new AbortController();
  let player: HTMLAudioElement | undefined, url: string | undefined;
  let paused = false;
  const release = () => { if (url) { URL.revokeObjectURL(url); url = undefined; } };
  return {
    speak(_text, end, fail = end, started) {
      void (async () => {
        try {
          const key = cacheKey;
          let blob = recentSpeech.get(key);
          if (!blob) {
            await beforeRequest?.();
            if (controller.signal.aborted) return;
            const r = await fetch(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
              signal: controller.signal,
            });
            if (!r.ok) {
              const problem = await r.json().catch(() => ({}));
              if (!controller.signal.aborted) {
                onSource?.(problem.code === "VOICE_LIMIT" || r.status === 429 ? "limited" : problem.code === "VOICE_CREDENTIALS" ? "credentials" : "unavailable");
                fail();
              }
              return;
            }
            if (!r.headers.get("content-type")?.startsWith("audio/")) throw Error("Voice unavailable");
            blob = await r.blob();
            if (!controller.signal.aborted && blob.size <= 512000) {
              if (recentSpeech.size >= 4)
                recentSpeech.delete(recentSpeech.keys().next().value!);
              recentSpeech.set(key, blob);
            }
          }
          if (controller.signal.aborted) return;
          url = URL.createObjectURL(blob);
          player = new Audio(url);
          player.playbackRate = prefs?.voiceSpeed || 1;
          player.onended = () => { release(); if (!controller.signal.aborted) end(); };
          player.onerror = () => { release(); if (!controller.signal.aborted) { onSource?.("unavailable"); fail(); } };
          player.onplaying = () => { if (!controller.signal.aborted) { onSource?.("provider"); started?.(); } };
          if (!paused) await player.play();
        } catch (error) {
          release();
          if (!controller.signal.aborted) {
            onSource?.(error instanceof DOMException && error.name === "NotAllowedError" ? "blocked" : "unavailable");
            fail();
          }
        }
      })();
    },
    pause() { paused = true; player?.pause(); },
    resume() { paused = false; if (player && !player.error) void player.play().catch(() => onSource?.("blocked")); },
    stop() {
      controller.abort();
      player?.pause();
      release();
    },
  };
}
