"use client";
import { useEffect, useState } from "react";
import { send } from "./api";
import type { BuddyMode } from "@/lesson/buddy";
export type VoicePrefs = {
  buddyMode?: BuddyMode;
  buddyUpdatedAt?: string;
  audioEnabled: boolean;
  voiceSpeed: number;
  voiceName: string;
  reducedMotion: boolean;
  celebrationSound?: boolean;
  hapticsEnabled?: boolean;
};
export function Settings({ initial }: { initial: VoicePrefs }) {
  const [value, set] = useState(initial),
    [voices, setVoices] = useState<string[]>([]),
    [notice, msg] = useState("");
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const refresh = () =>
      setVoices(
        synth
          .getVoices()
          .filter((v) => v.lang.startsWith("en"))
          .map((v) => v.name),
      );
    refresh();
    synth.addEventListener("voiceschanged", refresh);
    return () => synth.removeEventListener("voiceschanged", refresh);
  }, []);
  return (
    <form
      className="form-stack settings-form"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await send("/api/v1/me/settings", value, "PUT");
          msg("Settings saved.");
        } catch (err) {
          msg((err as Error).message);
        }
      }}
    >
      <label className="checkline">
        <input
          type="checkbox"
          checked={value.audioEnabled}
          onChange={(e) => set({ ...value, audioEnabled: e.target.checked })}
        />
        Read questions and tutor guidance aloud
      </label>
      <label>
        Speech speed
        <select
          value={value.voiceSpeed}
          onChange={(e) =>
            set({ ...value, voiceSpeed: Number(e.target.value) })
          }
        >
          <option value={0.8}>Slower</option>
          <option value={1}>Normal</option>
          <option value={1.2}>Faster</option>
        </select>
      </label>
      <label>
        Device fallback voice
        <select
          value={value.voiceName}
          onChange={(e) => set({ ...value, voiceName: e.target.value })}
        >
          <option value="">Device default</option>
          {[
            ...new Set([
              ...voices,
              ...(value.voiceName ? [value.voiceName] : []),
            ]),
          ].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label className="checkline">
        <input
          type="checkbox"
          checked={value.reducedMotion}
          onChange={(e) => set({ ...value, reducedMotion: e.target.checked })}
        />
        Reduce lesson movement
      </label>
      <label className="checkline">
        <input
          type="checkbox"
          checked={!!value.celebrationSound}
          onChange={(e) =>
            set({ ...value, celebrationSound: e.target.checked })
          }
        />
        Play a sound for correct answers
      </label>
      <label className="checkline">
        <input
          type="checkbox"
          checked={!!value.hapticsEnabled}
          onChange={(e) => set({ ...value, hapticsEnabled: e.target.checked })}
        />
        Vibrate for correct answers on supported devices
      </label>
      <button className="button">Save settings</button>
      {notice && <p role="status">{notice}</p>}
    </form>
  );
}
