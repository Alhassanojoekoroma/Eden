import type { VoicePrefs } from "./settings";
import { deviceSpeech } from "./speech";
const cheers = [
  "Excellent work!",
  "You got it!",
  "Great reasoning!",
  "Nicely worked out!",
];
export function encouragement(index: number, finished: boolean) {
  return finished && index > 0
    ? "Well done. Lesson complete!"
    : cheers[index % cheers.length];
}
let chime: AudioContext | undefined;
export function stopCelebration() {
  if (chime && chime.state !== "closed") void chime.close().catch(() => {});
  chime = undefined;
}
export function celebrate(message: string, voice: boolean, prefs?: VoicePrefs) {
  stopCelebration();
  if (
    prefs?.hapticsEnabled &&
    !prefs.reducedMotion &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    navigator.vibrate?.(24);
  if (voice) deviceSpeech(prefs)?.speak(message, () => {});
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
