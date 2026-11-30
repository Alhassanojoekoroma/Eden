"use client";
import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import type { Lesson } from "@/lesson/contracts";
import { Icon } from "./brand";
import { deviceSpeech } from "./speech";
import type { VoicePrefs } from "./settings";

const instructions: Record<Lesson["widgetType"], string> = {
  angle_sum:
    "Look at the sectors around the centre. Enter the size of the unmarked sector in degrees.",
  fraction_shading:
    "Tap the equal parts to shade them. Tap a shaded part again to clear it.",
  cloze:
    "Read the sentence on both sides of the gap. Move a word into the gap and read the sentence again.",
  sequence:
    "Arrange the tiles in order. You can tap to add a tile or drag it into position.",
  match:
    "Select a term and its partner. Check that every pair describes the same relationship.",
  graph:
    "Move the coordinates and mark each point on the axes. The horizontal coordinate comes first.",
  diagram_label:
    "Look inside the dotted outline. Tap a label or drag it to the label space.",
  choice:
    "Read each possibility and compare it with the clue in the question before you choose.",
  entry:
    "Work out the relationship in the question, then enter your response in the field.",
  abacus:
    "Each column has a different place value. Change its digit and watch the beads.",
  balance:
    "Try an operation on both sides of the balance and observe what stays equal.",
  thermometer:
    "A thermometer measures temperature. Move the slider and compare the liquid level with the numbered scale.",
  circuit_lab:
    "Trace the path from the cell. Try the switch and resistor and watch the current in amperes.",
  atom_balance:
    "A coefficient multiplies a whole formula. Adjust the numbers and compare the rows in the atom table.",
};
export function narrationFor(lesson: Lesson) {
  return lesson.prompt + " " + instructions[lesson.widgetType];
}
export type Narrator = { stop: () => void };
export function QuestionNarration({
  lesson,
  voice,
  automatic,
  available,
  prefs,
  control,
}: {
  lesson: Lesson;
  voice: boolean;
  automatic: boolean;
  available: boolean;
  prefs?: VoicePrefs;
  control: Ref<Narrator>;
}) {
  const [status, setStatus] = useState<
    "idle" | "speaking" | "paused" | "unavailable"
  >("idle");
  const [expanded, setExpanded] = useState(false);
  const current = useRef(0);
  const output = useRef<ReturnType<typeof deviceSpeech>>(undefined);
  function stop() {
    current.current++;
    output.current?.stop();
    output.current = undefined;
    setStatus("idle");
  }
  useImperativeHandle(control, () => ({ stop }));
  function play() {
    stop();
    const speech = deviceSpeech(prefs);
    if (!speech) {
      setStatus("unavailable");
      return;
    }
    const id = current.current;
    output.current = speech;
    setStatus("speaking");
    speech.speak(
      narrationFor(lesson),
      () => {
        if (current.current === id) {
          output.current = undefined;
          setStatus("idle");
        }
      },
      () => {
        if (current.current === id) {
          output.current = undefined;
          setStatus("unavailable");
        }
      },
    );
  }
  const endReading = useEffectEvent(stop);
  const autoPlay = useEffectEvent(() => {
    if (available) play();
  });
  useEffect(() => {
    const timer = voice && automatic ? setTimeout(() => autoPlay(), 30) : undefined;
    return () => {
      clearTimeout(timer);
      endReading();
    };
  }, [voice, automatic, lesson.id]);
  return (
    <div className="question-guide">
      <button
        type="button"
        className="text-button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        Question guide
      </button>
      {voice && available && (
        <div className="narration-tools">
          <button
            type="button"
            className="icon-button"
            aria-label={
              status === "speaking"
                ? "Pause question"
                : status === "paused"
                  ? "Resume question"
                  : "Replay question"
            }
            onClick={() => {
              if (status === "speaking") {
                window.speechSynthesis?.pause();
                setStatus("paused");
              } else if (status === "paused") {
                window.speechSynthesis?.resume();
                setStatus("speaking");
              } else play();
            }}
          >
            <Icon name={status === "speaking" ? "pause" : "replay"} size={16} />
          </button>
          {(status === "speaking" || status === "paused") && (
            <button type="button" className="text-button" onClick={stop}>
              Stop reading
            </button>
          )}
        </div>
      )}
      {(expanded || status === "unavailable") && (
        <p>
          {status === "unavailable" ? "Device voice is unavailable. " : ""}
          {instructions[lesson.widgetType]}
        </p>
      )}
    </div>
  );
}
