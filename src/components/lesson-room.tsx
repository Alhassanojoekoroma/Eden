"use client";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  reduceInput,
  validInput,
  type Action,
  type Lesson,
  type Snapshot,
  type StudentEvent,
} from "@/lesson/contracts";
import type { Plan } from "@/lesson/visual";
import type { Outcome } from "@/server/engine";
import { Icon } from "./brand";
import { Widget } from "./widget";
import { SpeakingPractice } from "./speaking-practice";
import { Caption, TutorPlayback } from "./tutor-player";
import { deviceSpeech } from "./speech";
import { GuideFace, TutorDesk } from "./tutor-desk";
import type { VoicePrefs } from "./settings";
import { RequestError, send } from "./api";

type Saved = {
  state: Snapshot;
  plan?: Plan;
  source?: "model" | "static";
  feedback?: "correct" | "incorrect";
  explanation?: string;
};
type Pending = { event: StudentEvent; localRevision: number; token?: string };
// The server can draw the exercise before the browser can capture an answer.
const subscribeToHydration = () => () => {};

export function LessonRoom({
  lesson,
  initial,
  sampleToken,
  prefs,
  model = false,
  remoteVoice = false,
}: {
  lesson: Lesson;
  initial: Saved;
  sampleToken?: string;
  prefs?: VoicePrefs;
  model?: boolean;
  remoteVoice?: boolean;
}) {
  const exit = sampleToken ? "/" : "/home";
  const interactive = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const [state, setState] = useState(initial.state),
    [value, setValue] = useState(initial.state.answer);
  const [selected, setSelected] = useState(""),
    [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Plan | undefined>(initial.plan),
    [feedback, setFeedback] = useState(initial.feedback);
  const [explanation, setExplanation] = useState(initial.explanation),
    [showWhy, setShowWhy] = useState(false);
  const [source, setSource] = useState(initial.source);
  const [desk, setDesk] = useState(false),
    [hadGuidance, setHadGuidance] = useState(Boolean(initial.plan));
  const [voice, setVoice] = useState(Boolean(prefs?.audioEnabled)),
    [playing, setPlaying] = useState(false),
    [playId, setPlayId] = useState(0);
  const [warning, setWarning] = useState<{
    code: string;
    message: string;
  } | null>(null);
  const [online, setOnline] = useState(true);
  const retryIntent = useRef<{ action?: Action; revision: number } | null>(
    null,
  );
  const snapshot = useRef(state),
    input = useRef({ value, revision: 0 }),
    ticket = useRef(sampleToken);
  const stage = useRef<HTMLDivElement>(null),
    pending = useRef<Pending | null>(null),
    mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    tail = useRef(Promise.resolve());
  const onFinish = useCallback(() => setPlaying(false), []);
  useEffect(() => {
    mounted.current = true;
    const network = () => setOnline(navigator.onLine);
    network();
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
      deviceSpeech()?.stop();
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
    };
  }, []);
  const interrupt = () => {
    setPlaying(false);
    setPlan(undefined);
    deviceSpeech()?.stop();
  };
  function apply(result: Outcome & { token?: string }, localRevision: number) {
    snapshot.current = result.state;
    if (result.token) ticket.current = result.token;
    if (!mounted.current) return;
    setState(result.state);
    setWarning(null);
    if (result.state.completed || localRevision === input.current.revision) {
      setFeedback(result.feedback);
      setExplanation(result.explanation);
      setPlan(result.plan);
      setSource(result.source);
      if (result.plan) setHadGuidance(true);
      setPlaying(Boolean(result.plan));
      setPlayId((n) => n + 1);
      if (result.state.completed) {
        setValue(result.state.answer);
        input.current.value = result.state.answer;
      }
    }
  }
  async function deliver(job: Pending) {
    const path = sampleToken
      ? "/api/v1/sample"
      : "/api/v1/attempts/" + snapshot.current.id + "/events";
    try {
      const result = await send<Outcome & { token?: string }>(
        path,
        sampleToken ? { token: job.token, event: job.event } : job.event,
      );
      pending.current = null;
      apply(result, job.localRevision);
    } catch (e) {
      if (
        e instanceof RequestError &&
        !["NETWORK", "SERVICE_UNAVAILABLE"].includes(e.code)
      )
        pending.current = null;
      throw e;
    }
  }
  function enqueue(action?: Action, localRevision = input.current.revision) {
    const run = tail.current.then(async () => {
      const previous = pending.current;
      if (previous) await deliver(previous);
      if (
        !action ||
        snapshot.current.completed ||
        (previous &&
          previous.localRevision === localRevision &&
          JSON.stringify(previous.event.action) === JSON.stringify(action))
      )
        return;
      if (
        action.kind === "edit" &&
        (action.value === snapshot.current.answer ||
          localRevision !== input.current.revision)
      )
        return;
      const job: Pending = {
        event: {
          eventId: crypto.randomUUID(),
          expectedRevision: snapshot.current.revision,
          action,
        },
        localRevision,
        token: ticket.current,
      };
      pending.current = job;
      await deliver(job);
    });
    tail.current = run.catch(() => {});
    return run.then(
      () => true,
      (err: RequestError) => {
        if (localRevision === input.current.revision)
          retryIntent.current = { action, revision: localRevision };
        if (mounted.current)
          setWarning({ code: err.code || "NETWORK", message: err.message });
        return false;
      },
    );
  }
  function change(next: string) {
    if (snapshot.current.completed) return;
    if (lesson.widgetType === "angle_sum") setSelected("angle-unknown");
    input.current = reduceInput(input.current, next);
    retryIntent.current = null;
    setValue(next);
    setFeedback(undefined);
    setShowWhy(false);
    setExplanation(undefined);
    interrupt();
    clearTimeout(timer.current);
    const revision = input.current.revision;
    timer.current = setTimeout(() => {
      void enqueue({ kind: "edit", value: next }, revision);
    }, 420);
  }
  async function act(action: Action) {
    if (busy) return;
    clearTimeout(timer.current);
    interrupt();
    setShowWhy(action.kind === "worked");
    setBusy(true);
    if (
      action.kind !== "check" &&
      input.current.value !== snapshot.current.answer &&
      !(await enqueue({ kind: "edit", value: input.current.value }))
    ) {
      setBusy(false);
      return;
    }
    await enqueue(action);
    if (mounted.current) setBusy(false);
  }
  async function leave() {
    clearTimeout(timer.current);
    interrupt();
    setBusy(true);
    const saved = await enqueue(
      snapshot.current.completed
        ? undefined
        : { kind: "edit", value: input.current.value },
    );
    if (saved) window.location.assign(exit);
    else setBusy(false);
  }
  function inspect(id: string) {
    // Inspecting geometry does not change the answer, but still cancels a pending cue.
    input.current = reduceInput(input.current, input.current.value);
    setSelected(id);
    interrupt();
    clearTimeout(timer.current);
    if (input.current.value !== snapshot.current.answer)
      void enqueue({ kind: "edit", value: input.current.value });
  }
  const maxHints = state.mode === "PRACTICE" ? 1 : 3;
  return (
    <main
      id="main"
      className="room"
      data-reduce={prefs?.reducedMotion || false}
    >
      <header className="room-bar">
        <button
          type="button"
          className="icon-button"
          aria-label="Exit lesson"
          disabled={!interactive || busy}
          onClick={leave}
        >
          <Icon name="close" />
        </button>
        <progress
          aria-label="Lesson completion"
          max={1}
          value={state.completed ? 1 : 0}
        />
        {state.mode !== "EXAM" && (
          <button
            className="icon-button"
            aria-label={voice ? "Mute tutor" : "Enable tutor voice"}
            aria-pressed={voice}
            disabled={!interactive}
            onClick={() => {
              setPlaying(false);
              deviceSpeech()?.stop();
              setVoice(!voice);
            }}
          >
            <Icon name={voice ? "sound" : "mute"} />
          </button>
        )}
        {!sampleToken && state.mode !== "EXAM" && !state.completed && (
          <button
            className="icon-button guide-toggle"
            type="button"
            aria-label="Ask EDEN tutor"
            aria-expanded={desk}
            disabled={!interactive}
            onClick={() => {
              setPlaying(false);
              deviceSpeech()?.stop();
              setDesk(!desk);
            }}
          >
            <GuideFace />
          </button>
        )}
      </header>
      {desk && !state.completed && (
        <TutorDesk
          busy={busy}
          model={model}
          onClose={() => setDesk(false)}
          hasReplay={hadGuidance}
          onStop={() => {
            setPlaying(false);
            deviceSpeech()?.stop();
          }}
          onReplay={() => {
            setDesk(false);
            if (plan?.expectedRevision === state.revision) {
              setPlayId((n) => n + 1);
              setPlaying(true);
            } else
              void act({
                kind: "ask",
                text: "Repeat the last hint",
                via: "text",
              });
          }}
          onAsk={(text, via) => act({ kind: "ask", text, via })}
        />
      )}
      <form
        className="lesson-body"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && !state.completed && validInput(lesson, value))
            void act({ kind: "check", value });
        }}
      >
        <h1>{lesson.prompt}</h1>
        <div className="lesson-stage" ref={stage}>
          <Widget
            confirmed={state.score === 1}
            lesson={lesson}
            value={value}
            selected={selected}
            onChange={change}
            onInspect={inspect}
            disabled={!interactive || state.completed}
          />
          {plan && playing && (
            <TutorPlayback
              key={playId}
              plan={plan}
              stage={stage}
              voice={voice}
              prefs={prefs}
              speechAttempt={remoteVoice ? state.id : undefined}
              paused={!playing}
              onFinish={onFinish}
            />
          )}
        </div>
        <div className="lesson-feedback">
          {plan ? (
            <Caption
              source={source}
              plan={plan}
              playing={playing}
              onStop={() => {
                setPlaying(false);
                deviceSpeech()?.stop();
              }}
              onReplay={() => {
                setPlayId((n) => n + 1);
                setPlaying(true);
              }}
            />
          ) : (
            feedback && (
              <p
                role="status"
                className={feedback === "correct" ? "good" : "retry"}
              >
                {feedback === "correct" ? (
                  <>
                    <Icon name="check" size={18} /> Good.
                  </>
                ) : state.completed ? (
                  "Exam submitted. Review your answer."
                ) : (
                  "Try again."
                )}
              </p>
            )
          )}
          {showWhy && explanation && (
            <p className="reason" role="status">
              {explanation}
            </p>
          )}
          {warning && (
            <div className="error-line" role="alert">
              <span>{warning.message}</span>{" "}
              {warning.code === "UNAUTHENTICATED" ? (
                <Link href="/signin">Sign in again</Link>
              ) : [
                  "STALE_LESSON_REVISION",
                  "ATTEMPT_CLOSED",
                  "SAMPLE_EXPIRED",
                ].includes(warning.code) ? (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => window.location.reload()}
                >
                  Reload
                </button>
              ) : (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    const intent = retryIntent.current;
                    void enqueue(intent?.action, intent?.revision);
                  }}
                >
                  Retry
                </button>
              )}
            </div>
          )}
          {!online && (
            <p role="status" className="notice">
              Offline. Your entry stays here until you reconnect.
            </p>
          )}
        </div>
        <div className="lesson-actions">
          {state.completed ? (
            <Link className="button" href={exit}>
              Continue
            </Link>
          ) : (
            <button
              className="button"
              type="submit"
              disabled={!interactive || busy || !validInput(lesson, value)}
            >
              {busy
                ? "Saving…"
                : state.mode === "EXAM"
                  ? "Submit exam"
                  : "Check"}
            </button>
          )}
          {state.completed && explanation && (
            <button
              type="button"
              className="text-button"
              aria-expanded={showWhy}
              disabled={!interactive}
              onClick={() => setShowWhy(!showWhy)}
            >
              Why?
            </button>
          )}
          {!state.completed &&
            state.mode !== "EXAM" &&
            state.hintCount < maxHints &&
            (value || state.submissions > 0) && (
              <button
                type="button"
                className="text-button"
                disabled={!interactive || busy}
                onClick={() => void act({ kind: "hint" })}
              >
                Hint
              </button>
            )}
          {!state.completed &&
            state.mode === "LEARN" &&
            state.submissions >= 2 && (
              <button
                type="button"
                className="text-button"
                disabled={!interactive || busy}
                onClick={() => void act({ kind: "worked" })}
              >
                Show method
              </button>
            )}
        </div>
      </form>
      {state.completed && state.score === 1 && state.mode !== "EXAM" && (
        <SpeakingPractice lesson={lesson} answer={state.answer} prefs={prefs} />
      )}
    </main>
  );
}
