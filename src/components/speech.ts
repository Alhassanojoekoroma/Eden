import type { VoicePrefs } from "./settings";
export type SpeechSource = "provider" | "device";
export interface SpeechOutput {
  speak(text: string, onEnd: () => void, onError?: () => void): void;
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
    speak(text, end, fail = end) {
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
): SpeechOutput {
  return providerSpeech("/api/v1/attempts/" + id + "/speech", { revision, purpose }, id + "/" + revision + "/" + purpose, prefs, onSource);
}

export function providerSpeech(endpoint: string, payload: object, cacheKey: string, prefs?: Pick<VoicePrefs, "voiceName" | "voiceSpeed">, onSource?: (source: SpeechSource) => void): SpeechOutput {
  const controller = new AbortController();
  let player: HTMLAudioElement | undefined, url: string | undefined;
  const device = deviceSpeech(prefs);
  return {
    speak(text, end, fail = end) {
      void (async () => {
        try {
          const key = cacheKey;
          let blob = recentSpeech.get(key);
          if (!blob) {
            const r = await fetch(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
              signal: controller.signal,
            });
            if (!r.ok || !r.headers.get("content-type")?.startsWith("audio/")) throw Error("Voice unavailable");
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
          player.onended = end;
          player.onerror = fail;
          await player.play();
          if (!controller.signal.aborted) onSource?.("provider");
        } catch {
          if (!controller.signal.aborted) {
            onSource?.("device");
            if (device) device.speak(text, end, fail);
            else fail();
          }
        }
      })();
    },
    pause() { player?.pause(); device?.pause?.(); },
    resume() { if (player && !player.error) void player.play().catch(() => {}); device?.resume?.(); },
    stop() {
      controller.abort();
      player?.pause();
      if (url) URL.revokeObjectURL(url);
      device?.stop();
    },
  };
}
