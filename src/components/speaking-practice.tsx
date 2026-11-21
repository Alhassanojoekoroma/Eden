"use client";
import { useState, useEffect } from "react";
import { useDictation } from "./dictation";
import { deviceSpeech } from "./speech";
import type { Lesson } from "@/lesson/contracts";
import type { VoicePrefs } from "./settings";
function Practice({
  sentence,
  prefs,
}: {
  sentence: string;
  prefs?: VoicePrefs;
}) {
  const [words, setWords] = useState(""),
    [notice, setNotice] = useState(""),
    [speaking, setSpeaking] = useState(false);
  const mic = useDictation((t) => {
    setWords(t);
    setNotice("Edit the transcript, then check your words.");
  }, setNotice);
  useEffect(() => () => deviceSpeech()?.stop(), []);
  function compare() {
    const parts = (text: string) =>
      text
        .toLocaleLowerCase("en")
        .replace(/[‘’']/g, "")
        .match(/[\p{L}\p{N}]+/gu) || [];
    const expected = parts(sentence),
      heard = parts(words),
      first = expected.findIndex((w, i) => w !== heard[i]);
    setNotice(
      first >= 0
        ? "Try again from “" + expected[first] + "”."
        : heard.length > expected.length
          ? "Try stopping at the end of the sentence."
          : "Your words match the sentence.",
    );
  }
  return (
    <>
      <p>{sentence}</p>
      <div className="actions">
        <button
          type="button"
          className="text-button"
          onClick={() => {
            if (speaking) {
              deviceSpeech()?.stop();
              setSpeaking(false);
              return;
            }
            mic.cancel();
            const speaker = deviceSpeech(prefs);
            if (!speaker) {
              setNotice("Your device voice is unavailable.");
              return;
            }
            setSpeaking(true);
            speaker.speak(sentence, () => setSpeaking(false));
          }}
        >
          {speaking ? "Stop example" : "Hear example"}
        </button>
        <button
          type="button"
          className="text-button"
          aria-pressed={mic.listening}
          onClick={() => {
            deviceSpeech()?.stop();
            setSpeaking(false);
            mic.toggle();
          }}
        >
          {mic.listening ? "Stop listening" : "Read into microphone"}
        </button>
      </div>
      <small>
        Browser speech may use an online service. EDEN keeps no recording. You
        can also type your words.
      </small>
      <label>
        Your words
        <input
          className="tutor-input"
          value={words}
          maxLength={240}
          onChange={(e) => {
            setWords(e.target.value);
            setNotice("");
          }}
        />
      </label>
      <button
        type="button"
        className="outline-button"
        disabled={!words.trim() || mic.listening}
        onClick={compare}
      >
        Check words
      </button>
      {notice && <p role="status">{notice}</p>}
    </>
  );
}
export function SpeakingPractice({
  lesson,
  answer,
  prefs,
}: {
  lesson: Lesson;
  answer: string;
  prefs?: VoicePrefs;
}) {
  const [open, setOpen] = useState(false);
  const sentence =
    lesson.widgetType === "cloze"
      ? [lesson.before, answer, lesson.after].join(" ")
      : lesson.widgetType === "sequence"
        ? answer
            .split(",")
            .map((i) => lesson.tokens[Number(i)])
            .join(" ")
        : null;
  if (!sentence) return null;
  return (
    <details
      className="speaking-practice"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>Practise reading aloud</summary>
      {open && <Practice sentence={sentence} prefs={prefs} />}
    </details>
  );
}
