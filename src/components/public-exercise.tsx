"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { emptyState, validInput, type Lesson } from "@/lesson/contracts";
import { authoredPlan } from "@/lesson/authored-plan";
import { transition } from "@/server/engine";
import type { Rubric } from "@/server/content";
import { Widget } from "./widget";
import { TutorPlayback, Caption } from "./tutor-player";
import { Icon } from "./brand";
import { deviceSpeech } from "./speech";
import { narrationFor } from "./question-narration";
import type { Plan } from "@/lesson/visual";
export type PublicDemo = { label: string; lesson: Lesson; rubric: Rubric };

function TryQuestion({ demo }: { demo: PublicDemo }) {
  const { lesson, rubric } = demo;
  const [state, setState] = useState(() => emptyState(lesson.id, "LEARN"));
  const [value, setValue] = useState(""),
    [plan, setPlan] = useState<Plan>(),
    [playing, setPlaying] = useState(false);
  const [voice, setVoice] = useState(false),
    [guide, setGuide] = useState(false);
  const [playId, replay] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const done = useCallback(() => setPlaying(false), []);
  useEffect(
    () => () => {
      deviceSpeech()?.stop();
    },
    [],
  );
  function stop() {
    deviceSpeech()?.stop();
    setPlaying(false);
  }
  function change(v: string) {
    stop();
    setValue(v);
    setPlan(undefined);
  }
  function check() {
    if (state.completed || !validInput(lesson, value)) return;
    stop();
    const { outcome } = transition(state, lesson, rubric, {
      kind: "check",
      value,
    });
    setState(outcome.state);
    if (outcome.feedback === "incorrect") {
      const p = authoredPlan(
        lesson,
        rubric,
        Math.min(3, outcome.state.submissions),
        outcome.state.revision,
      );
      setPlan(p);
      setPlaying(true);
      replay((n) => n + 1);
    }
  }
  return (
    <>
      <div className="demo-title">
        <h3>{lesson.prompt}</h3>
        <button
          className="icon-button"
          type="button"
          aria-pressed={voice}
          aria-label={voice ? "Stop sample narration" : "Read sample question"}
          onClick={() => {
            stop();
            setVoice(!voice);
            setGuide(!voice);
            if (!voice) deviceSpeech()?.speak(narrationFor(lesson), () => {});
          }}
        >
          <Icon name={voice ? "sound" : "mute"} />
        </button>
      </div>
      {guide && <p className="demo-caption">{narrationFor(lesson)}</p>}
      <div className="lesson-stage" ref={stage}>
        <Widget
          lesson={lesson}
          value={value}
          confirmed={state.completed}
          selected=""
          onChange={change}
          onInspect={stop}
          disabled={state.completed}
        />
        {plan && playing && (
          <TutorPlayback
            key={playId}
            stage={stage}
            plan={plan}
            voice={voice}
            paused={false}
            onFinish={done}
          />
        )}
      </div>
      {plan && !state.completed && (
        <Caption
          plan={plan}
          playing={playing}
          onStop={stop}
          onReplay={() => {
            replay((n) => n + 1);
            setPlaying(true);
          }}
        />
      )}
      {state.completed && (
        <p role="status" className="demo-result">
          <strong>Excellent work!</strong> {rubric.explanation}
        </p>
      )}
      <div className="demo-actions">
        <button
          className="button"
          type="button"
          disabled={!state.completed && !validInput(lesson, value)}
          onClick={
            state.completed
              ? () => {
                  stop();
                  setState(emptyState(lesson.id, "LEARN"));
                  setPlan(undefined);
                  setValue("");
                }
              : check
          }
        >
          {state.completed ? "Try again" : "Check answer"}
        </button>
        <button
          className="text-button"
          type="button"
          onClick={() => setGuide(!guide)}
          aria-expanded={guide}
        >
          Question guide
        </button>
      </div>
    </>
  );
}

export function PublicExercise({
  demos,
  label,
}: {
  demos: PublicDemo[];
  label: string;
}) {
  const [index, setIndex] = useState(0);
  return (
    <section className="demo-panel" aria-label={label}>
      <div className="demo-top">
        <span>{label}</span>
        {demos.length > 1 && (
          <div role="group" aria-label="Choose an experiment">
            {demos.map((d, i) => (
              <button
                key={d.label}
                type="button"
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
              >
                {d.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <TryQuestion key={demos[index].lesson.id} demo={demos[index]} />
    </section>
  );
}
