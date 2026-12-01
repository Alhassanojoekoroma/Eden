import type { VoicePrefs } from "./settings";
import { deviceSpeech, type SpeechOutput } from "./speech";
export { encouragement } from "@/lesson/encouragement";
let chime: AudioContext | undefined;
let speech: SpeechOutput | undefined;
export function stopCelebration() {
  speech?.stop(); speech=undefined;
  if (chime && chime.state !== "closed") void chime.close().catch(() => {});
  chime = undefined;
}
export function celebrate(message: string, voice: boolean, prefs?: VoicePrefs, cloud?: SpeechOutput) {
  stopCelebration();
  if (
    prefs?.hapticsEnabled &&
    !prefs.reducedMotion &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    navigator.vibrate?.(24);
  if (voice) {
    speech=cloud ?? deviceSpeech(prefs);
    speech?.speak(message, () => {speech=undefined;});
  }
  else if (prefs?.celebrationSound && typeof AudioContext !== "undefined") {
    try {
      const ctx = new AudioContext();
      chime = ctx;
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        at = ctx.currentTime;
      osc.frequency.setValueAtTime(523.25, at);
      osc.frequency.setValueAtTime(659.25, at + 0.08);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.055, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.23);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(at + 0.24);
      osc.onended = () => {
        if (chime === ctx) stopCelebration();
      };
    } catch {
      stopCelebration();
    }
  }
}
