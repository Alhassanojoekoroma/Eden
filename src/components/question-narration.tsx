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
import { deviceSpeech, lessonSpeech, speechNotice, type SpeechOutput, type SpeechSource } from "./speech";
import type { VoicePrefs } from "./settings";

import { narrationFor, narrationInstructions as instructions } from "@/lesson/narration";
export { narrationFor } from "@/lesson/narration";

export type Narrator = { stop: () => void };
export function QuestionNarration({
  lesson,
  voice,
  automatic,
  available,
  prefs,
  control,
  remote,
  onSpeaking,
  beforeRequest,
}: {
  lesson: Lesson;
  voice: boolean;
  automatic: boolean;
  available: boolean;
  prefs?: VoicePrefs;
  control: Ref<Narrator>;
  remote?: { id: string; revision: number };
  onSpeaking?: (speaking: boolean) => void;
  beforeRequest?: () => Promise<void>;
}) {
  const [status, setStatus] = useState<
    "idle" | "speaking" | "paused" | "unavailable"
  >("idle");
  const [expanded, setExpanded] = useState(false);
  const current = useRef(0);
  const output = useRef<SpeechOutput | undefined>(undefined);
  const [source, setSource] = useState<SpeechSource>();
  function stop() {
    current.current++;
    output.current?.stop();
    output.current = undefined;
    setStatus("idle");
    onSpeaking?.(false);
  }
  useImperativeHandle(control, () => ({ stop }));
  function play() {
    stop();
    const speech = remote
      ? lessonSpeech(remote.id, remote.revision, prefs, "question", setSource, beforeRequest)
      : deviceSpeech(prefs);
    setSource(remote ? undefined : "device");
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
          onSpeaking?.(false);
          setStatus("idle");
        }
      },
      () => {
        if (current.current === id) {
          output.current = undefined;
          onSpeaking?.(false);
          setStatus("unavailable");
        }
      },
      () => { if (current.current === id) onSpeaking?.(true); },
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
                output.current?.pause?.();
                onSpeaking?.(false);
                setStatus("paused");
              } else if (status === "paused") {
                output.current?.resume?.();
                if (!remote) onSpeaking?.(true);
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
      {remote && speechNotice(source) && <small role="status">{speechNotice(source)}</small>}
      {(expanded || status === "unavailable") && (
        <p>
          {status === "unavailable" && !remote ? "Device voice is unavailable. " : ""}
          {instructions[lesson.widgetType]}
        </p>
      )}
    </div>
  );
}
