import type { VoicePrefs } from "./settings";
export interface SpeechOutput {
  speak(text: string, onEnd: () => void, onError?: () => void): void;
  stop(): void;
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
): SpeechOutput {
  const controller = new AbortController();
  let player: HTMLAudioElement | undefined, url: string | undefined;
  const device = deviceSpeech(prefs);
  return {
    speak(text, end) {
      void (async () => {
        try {
          const key = id + "/" + revision;
          let blob = recentSpeech.get(key);
          if (!blob) {
            const r = await fetch("/api/v1/attempts/" + id + "/speech", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ revision }),
              signal: controller.signal,
            });
            if (!r.ok) throw Error("Voice unavailable");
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
          player.onerror = end;
          await player.play();
        } catch {
          if (!controller.signal.aborted) {
            if (device) device.speak(text, end);
            else end();
          }
        }
      })();
    },
    stop() {
      controller.abort();
      player?.pause();
      if (url) URL.revokeObjectURL(url);
      device?.stop();
    },
  };
}
