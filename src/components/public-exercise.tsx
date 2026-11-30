"use client";
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { emptyState, validInput, type Action, type Lesson } from "@/lesson/contracts";
import { quietOffer, teachingStep, type BuddyMode } from "@/lesson/buddy";
import { sceneTargets } from "@/lesson/scene";
import { useBuddyPreference } from "./buddy-preference";
import { BuddyControls, BuddyOffer } from "./buddy-controls";
import { SceneOverlay, type OverlayActions } from "./scene-overlay";
import type { VoicePrefs } from "./settings";
import { transition } from "@/server/engine";
import { correctFeedback, wrongAnswer } from "@/lesson/feedback";
import type { Rubric } from "@/server/content";
import { Widget } from "./widget";
import { TutorPlayback, Caption } from "./tutor-player";
import { Icon } from "./brand";
import { deviceSpeech } from "./speech";
import { narrationFor } from "./question-narration";
import type { Plan } from "@/lesson/visual";
export type PublicDemo = { label: string; lesson: Lesson; rubric: Rubric };

type Preferences = { preferenceOwner?: string; prefs?: VoicePrefs };
function TryQuestion({ demo, preferenceOwner, prefs }: { demo: PublicDemo } & Preferences) {
  const { lesson, rubric } = demo;
  const [state, setState] = useState(() => emptyState(lesson.id, "LEARN"));
  const [value, setValue] = useState(""),
    [plan, setPlan] = useState<Plan>(),
    [playing, setPlaying] = useState(false);
  const [voice, setVoice] = useState(false),
    [guide, setGuide] = useState(false);
  const [playId, replay] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const overlay = useRef<OverlayActions>(null);
  const { mode, select } = useBuddyPreference(preferenceOwner, prefs?.buddyMode, prefs?.buddyUpdatedAt);
  const previousMode = useRef(mode);
  const [feedback, setFeedback] = useState<"correct" | "incorrect">();
  const [planMode, setPlanMode] = useState<BuddyMode>();
  const offer = quietOffer(mode, state);
  const targets = useMemo(() => sceneTargets(lesson, value), [lesson, value]);
  const showPlan = plan && mode !== "OFF" && planMode === mode;
  const done = useCallback(() => setPlaying(false), []);
  useEffect(
    () => () => {
      deviceSpeech()?.stop();
    },
    [],
  );
  function stop() {
    overlay.current?.clear();
    deviceSpeech()?.stop();
    setPlaying(false);
  }
  function change(v: string) {
    stop();
    setValue(v);
    setPlan(undefined);
    setFeedback(undefined);
  }
  const resetGuidance = useEffectEvent(() => {
    stop();
    setPlan(undefined);
    setGuide(false);
  });
  useLayoutEffect(() => {
    if (previousMode.current !== mode) resetGuidance();
    previousMode.current = mode;
  }, [mode]);
  function act(action: Action) {
    if (state.completed || (action.kind === "check" && !validInput(lesson, value))) return;
    stop();
    const { outcome } = transition(state, lesson, rubric, action, undefined, mode);
    setState(outcome.state);
    if (outcome.feedback) setFeedback(outcome.feedback);
    setPlan(outcome.plan);
    setPlanMode(mode);
    if (outcome.plan) {
      setPlaying(true);
      replay((n) => n + 1);
    }
  }
  return (
    <>
      <div className="demo-title">
        <h3 data-scene="lesson.question">{lesson.prompt}</h3>
        <BuddyControls mode={mode} select={select} reducedMotion={prefs?.reducedMotion} />
        {mode !== "OFF" && <button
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
        </button>}
      </div>
      {mode !== "OFF" && guide && <p className="demo-caption">{narrationFor(lesson)}</p>}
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
        {mode !== "OFF" && <SceneOverlay ref={overlay} stage={stage} targets={targets} demo={false} reducedMotion={prefs?.reducedMotion} />}
        {showPlan && playing && (
          <TutorPlayback
            key={playId}
            stage={stage}
            overlay={overlay}
            context={teachingStep(lesson, state.hintLevel ?? 0, plan)}
            plan={plan}
            voice={voice}
            paused={false}
            onFinish={done}
          />
        )}
      </div>
      {feedback === "incorrect" && !state.completed && (
        <p role="status">{wrongAnswer(lesson, rubric, state.answer).text}</p>
      )}
      {offer && <BuddyOffer kind={offer} accept={() => act({ kind: "hint", offer })} dismiss={() => act({ kind: "dismiss_offer" })} />}
      {showPlan && !state.completed && (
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
          <strong>{correctFeedback[lesson.widgetType]}</strong>{" "}
          {mode === "GUIDED" && rubric.explanation}
        </p>
      )}
      <div className="demo-actions">
        <button
          className="button"
          data-scene="lesson.check"
          type="button"
          disabled={!state.completed && !validInput(lesson, value)}
          onClick={
            state.completed
              ? () => {
                  stop();
                  setState(emptyState(lesson.id, "LEARN"));
                  setPlan(undefined);
                  setFeedback(undefined);
                  setValue("");
                }
              : () => act({ kind: "check", value })
          }
        >
          {state.completed ? "Try again" : "Check answer"}
        </button>
        {mode !== "OFF" && <button
          className="text-button"
          type="button"
          onClick={() => setGuide(!guide)}
          aria-expanded={guide}
        >
          Question guide
        </button>}
      </div>
    </>
  );
}

export function PublicExercise({
  demos,
  label,
  ...preferences
}: {
  demos: PublicDemo[];
  label: string;
} & Preferences) {
  const [index, setIndex] = useState(0);
  return (
    <section className="demo-panel" data-buddy-scene={demos[index].lesson.id} aria-label={label}>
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
      <TryQuestion key={demos[index].lesson.id} demo={demos[index]} {...preferences} />
    </section>
  );
}
