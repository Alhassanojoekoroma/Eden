"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { withDestination, xpPerLesson, type lessonPaths } from "@/navigation";
import {
  useCallback,
  useEffectEvent,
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
import { transition, type Outcome } from "@/server/engine";
import type { Rubric } from "@/server/content";
import { authoredPlan } from "@/lesson/authored-plan";
import {
  retain,
  sync,
  pendingEvents,
  isRejected,
  type PendingEvent,
} from "./outbox";
import { cacheStudy, enableOfflineStudy, markStudyOwner } from "./study-cache";
import { QuestionNarration, type Narrator } from "./question-narration";
import { celebrate, encouragement, stopCelebration } from "./celebration";
import { SyncStatus } from "./sync-status";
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
  lesson: baseLesson,
  owner,
  formative,
  reviewHref,
  paths,
  initial,
  sampleToken,
  prefs,
  model = false,
  remoteVoice = false,
}: {
  lesson: Lesson;
  owner?: string;
  reviewHref?: string;
  paths?: ReturnType<typeof lessonPaths>;
  formative?: Rubric;
  initial: Saved;
  sampleToken?: string;
  prefs?: VoicePrefs;
  model?: boolean;
  remoteVoice?: boolean;
}) {
  const exit = sampleToken ? "/" : (paths?.overview ?? "/subjects");
  const router = useRouter();
  const interactive = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const [state, setState] = useState(initial.state);
  const course = formative?.course;
  const currentStep = course?.steps[state.stepIndex ?? 0];
  const lesson = currentStep?.lesson ?? baseLesson;
  const passed = !!state.stepPassed || state.completed;
  const durable = Boolean(owner && formative);
  const draftKey = "eden.reauth." + initial.state.id;
  const restoredAnswer = useSyncExternalStore(
    subscribeToHydration,
    () => {
      if (!sampleToken && !initial.state.completed) {
        try {
          const draft = JSON.parse(sessionStorage.getItem(draftKey) || "null");
          if (
            draft?.revision === initial.state.revision &&
            typeof draft.answer === "string" &&
            validInput(lesson, draft.answer, true)
          )
            return draft.answer as string;
        } catch {
          /* Storage can be disabled. The server still has the last saved answer. */
        }
      }
      return initial.state.answer;
    },
    () => initial.state.answer,
  );
  const [editedAnswer, setValue] = useState<string>();
  const value = editedAnswer ?? restoredAnswer;
  const [selected, setSelected] = useState(""),
    [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Plan | undefined>(initial.plan),
    [feedback, setFeedback] = useState(initial.feedback);
  const [explanation, setExplanation] = useState(initial.explanation),
    [showWhy, setShowWhy] = useState(
      Boolean(
        initial.explanation && initial.feedback === "correct" && formative,
      ),
    );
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
  const confirmedOutcome = useRef<Outcome>(initial);
  const snapshot = useRef(state),
    input = useRef({ value, revision: 0 }),
    ticket = useRef(sampleToken);
  const stage = useRef<HTMLDivElement>(null),
    pending = useRef<Pending | null>(null),
    mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    tail = useRef(Promise.resolve());
  const dialogueRequest = useRef<AbortController | null>(null);
  const previewed = useRef<number | null>(null);
  const lastCheck = useRef<string | null>(null);
  const narrator = useRef<Narrator>(null);
  const rewarded = useRef("");
  const [burst, setBurst] = useState("");
  function reward(outcome: Outcome) {
    if (
      outcome.feedback !== "correct" ||
      outcome.state.mode === "EXAM" ||
      !mounted.current
    )
      return;
    const key = outcome.state.id + "/" + outcome.state.revision;
    if (rewarded.current === key) return;
    rewarded.current = key;
    setBurst(key);
    celebrate(
      encouragement(
        (outcome.state.stepIndex ?? 0) + outcome.state.submissions - 1,
        outcome.state.completed,
      ),
      voice,
      prefs,
    );
  }
  const onFinish = useCallback(() => setPlaying(false), []);
  useEffect(() => {
    if (editedAnswer === undefined) input.current.value = restoredAnswer;
  }, [editedAnswer, restoredAnswer]);
  const writeOffline = useEffectEvent(() => {
    if (!owner || !formative) return;
    try {
      cacheStudy({
        owner,
        formative,
        lesson: baseLesson,
        paths,
        prefs,
        initial: { state: snapshot.current, feedback, explanation },
      });
    } catch {
      /* Storage restrictions are also reported when a response is queued. */
    }
  });
  useEffect(() => {
    if (owner && formative && navigator.onLine) {
      markStudyOwner(owner);
      enableOfflineStudy();
    }
  }, [owner, formative]);
  useEffect(() => {
    writeOffline();
  }, [state, owner]);
  function keepDraft() {
    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({
          revision: snapshot.current.revision,
          answer: input.current.value,
        }),
      );
    } catch {
      /* The authenticated attempt can still resume from its saved revision. */
    }
  }
  useEffect(() => {
    mounted.current = true;
    const network = () => setOnline(navigator.onLine);
    network();
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    return () => {
      mounted.current = false;
      dialogueRequest.current?.abort();
      stopCelebration();
      clearTimeout(timer.current);
      deviceSpeech()?.stop();
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
    };
  }, []);
  const interrupt = () => {
    narrator.current?.stop();
    stopCelebration();
    setPlaying(false);
    setPlan(undefined);
    deviceSpeech()?.stop();
  };
  function apply(result: Outcome & { token?: string }, localRevision: number) {
    snapshot.current = result.state;
    if (result.token) ticket.current = result.token;
    if (!sampleToken) {
      // Keep the restored field visible when its temporary copy is cleared.
      if (mounted.current) setValue(input.current.value);
      try {
        sessionStorage.removeItem(draftKey);
      } catch {
        /* Storage may be disabled. */
      }
    }
    if (!mounted.current) return;
    setState(result.state);
    setWarning(null);
    if (result.state.completed || localRevision === input.current.revision) {
      setFeedback(result.feedback);
      if (result.feedback === "correct" && formative) setShowWhy(true);
      setExplanation(result.explanation);
      const alreadyPlaying =
        sampleToken && result.feedback && previewed.current === localRevision;
      if (!alreadyPlaying) {
        setPlan(result.plan);
        setSource(result.source);
        if (result.plan) setHadGuidance(true);
        setPlaying(Boolean(result.plan));
        setPlayId((n) => n + 1);
      }
      if (result.feedback) previewed.current = null;
      if (result.state.completed) {
        setValue(result.state.answer);
        input.current.value = result.state.answer;
        if (sampleToken) router.refresh();
      }
    }
  }
  function predict(before: Snapshot, action: Action) {
    const step = formative!.course?.steps[before.stepIndex ?? 0];
    const { outcome, offerHint } = transition(
      before,
      baseLesson,
      formative!,
      action,
    );
    if (offerHint) {
      outcome.plan = authoredPlan(
        step?.lesson ?? baseLesson,
        step?.rubric ?? formative!,
        outcome.state.stepHints ?? outcome.state.hintCount,
        outcome.state.revision,
        action.kind === "check" ? action.value : undefined,
      );
      outcome.source = "static";
    }
    return outcome;
  }
  function queueLocal(action: Action) {
    if (!owner || !formative) return false;
    try {
      const held = pendingEvents(owner, initial.state.id);
      if (held.some(isRejected)) return false;
      const before = snapshot.current;
      const outcome = predict(before, action);
      retain(owner, before.id, {
        eventId: crypto.randomUUID(),
        expectedRevision: before.revision,
        action,
      });
      if (action.kind === "advance" || action.kind === "restart") {
        input.current = reduceInput(input.current, "");
        setSelected("");
        setHadGuidance(false);
      }
      apply(outcome, input.current.revision);
      if (action.kind === "check") reward(outcome);
      void sync(owner);
      return true;
    } catch (e) {
      setWarning({ code: "LOCAL_QUEUE", message: (e as Error).message });
      return false;
    }
  }
  const restorePending = useEffectEvent(() => {
    if (!owner || !formative) return;
    let before = initial.state;
    for (const job of pendingEvents(owner, before.id)) {
      if (isRejected(job) || job.event.expectedRevision > before.revision)
        break;
      if (job.event.expectedRevision < before.revision) continue;
      const result = predict(before, job.event.action);
      input.current.value = result.state.answer;
      apply(result, input.current.revision);
      before = result.state;
    }
  });
  const confirm = useEffectEvent((e: Event) => {
    const {
      owner: who,
      job,
      result,
    } = (
      e as CustomEvent<{ owner: string; job: PendingEvent; result: Outcome }>
    ).detail;
    if (who !== owner || job.attempt !== initial.state.id) return;
    if (e.type === "eden-rejected") {
      const saved = result ?? confirmedOutcome.current;
      input.current = reduceInput(input.current, saved.state.answer);
      apply(saved, input.current.revision);
      return;
    }
    if (result.state.revision >= confirmedOutcome.current.state.revision)
      confirmedOutcome.current = result;
    if (result.state.revision < snapshot.current.revision) return;
    if (
      JSON.stringify(result.state) !== JSON.stringify(snapshot.current) &&
      result.state.revision === snapshot.current.revision
    ) {
      if (
        result.state.completed !== snapshot.current.completed ||
        result.state.score !== snapshot.current.score ||
        result.state.stepPassed !== snapshot.current.stepPassed
      ) {
        input.current.value = result.state.answer;
        apply(result, input.current.revision);
        setWarning({
          code: "RECONCILED",
          message:
            "The server checked your answer again. Your saved result is shown.",
        });
      }
    }
  });
  useEffect(() => {
    restorePending();
    const confirmed = (e: Event) => confirm(e);
    window.addEventListener("eden-confirmed", confirmed);
    window.addEventListener("eden-rejected", confirmed);
    return () => {
      window.removeEventListener("eden-confirmed", confirmed);
      window.removeEventListener("eden-rejected", confirmed);
    };
  }, [owner, initial.state.id]);
  async function deliver(job: Pending) {
    const path = sampleToken
      ? "/api/v1/sample"
      : "/api/v1/attempts/" + snapshot.current.id + "/events";
    try {
      const dialogue =
        job.event.action.kind === "ask" ? new AbortController() : null;
      if (dialogue) dialogueRequest.current = dialogue;
      const result = await send<Outcome & { token?: string }>(
        path,
        sampleToken ? { token: job.token, event: job.event } : job.event,
        "POST",
        dialogue?.signal,
      );
      pending.current = null;
      apply(result, job.localRevision);
      if (job.event.action.kind === "check") reward(result);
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
    if (snapshot.current.completed || snapshot.current.stepPassed) return;
    lastCheck.current = null;
    if (lesson.widgetType === "angle_sum") setSelected("angle-unknown");
    input.current = reduceInput(input.current, next);
    if (durable) keepDraft();
    retryIntent.current = null;
    setValue(next);
    setFeedback(undefined);
    setShowWhy(false);
    setExplanation(undefined);
    interrupt();
    clearTimeout(timer.current);
    const revision = input.current.revision;
    timer.current = setTimeout(() => {
      if (!validInput(lesson, next, true)) return;
      if (durable) queueLocal({ kind: "edit", value: next });
      else void enqueue({ kind: "edit", value: next }, revision);
    }, 420);
  }
  async function act(action: Action) {
    if (busy) return;
    clearTimeout(timer.current);
    interrupt();
    setShowWhy(action.kind === "worked");
    if (durable && action.kind !== "ask") {
      if (
        action.kind === "check" &&
        (snapshot.current.completed || snapshot.current.stepPassed)
      )
        return;
      if (action.kind === "check") {
        if (lastCheck.current === action.value) return;
        if (queueLocal(action)) lastCheck.current = action.value;
      } else {
        lastCheck.current = null;
        queueLocal(action);
      }
      return;
    }
    if (durable && owner) {
      if (input.current.value !== snapshot.current.answer)
        queueLocal({ kind: "edit", value: input.current.value });
      setBusy(true);
      await sync(owner);
      if (!mounted.current) return;
      if (pendingEvents(owner, snapshot.current.id).length) {
        setBusy(false);
        setWarning({
          code: "TUTOR_OFFLINE",
          message:
            "Reconnect to send a tutor question. Authored hints are available here.",
        });
        return;
      }
    }
    if (sampleToken && formative && action.kind === "check") {
      const local = predict(snapshot.current, action);
      previewed.current = input.current.revision;
      reward(local);
      if (local.feedback === "correct") setShowWhy(true);
      setState(local.state);
      setFeedback(local.feedback);
      setExplanation(local.explanation);
      if (local.plan) {
        setPlan(local.plan);
        setSource("static");
        setPlaying(true);
        setPlayId((n) => n + 1);
      }
    }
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
    setDesk(false);
    if (durable && owner) {
      if (
        !passed &&
        input.current.value !== snapshot.current.answer &&
        !queueLocal({ kind: "edit", value: input.current.value })
      )
        return;
      if (!navigator.onLine) {
        setWarning({
          code: "OFFLINE",
          message:
            "Your exercise is saved on this device. Reconnect to open the lesson overview.",
        });
        return;
      }
      router.push(exit);
      router.refresh();
      return;
    }
    setBusy(true);
    const saved = await enqueue(
      snapshot.current.completed
        ? undefined
        : { kind: "edit", value: input.current.value },
    );
    if (saved) {
      router.push(exit);
      router.refresh();
    } else setBusy(false);
  }
  function inspect(id: string) {
    // Inspecting geometry does not change the answer, but still cancels a pending cue.
    input.current = reduceInput(input.current, input.current.value);
    setSelected(id);
    interrupt();
    clearTimeout(timer.current);
    if (input.current.value !== snapshot.current.answer)
      if (durable) queueLocal({ kind: "edit", value: input.current.value });
      else void enqueue({ kind: "edit", value: input.current.value });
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
          disabled={!interactive || (busy && !durable)}
          onClick={leave}
        >
          <Icon name="close" />
        </button>
        <progress
          aria-label="Lesson completion"
          max={course?.steps.length ?? 1}
          value={(state.stepIndex ?? 0) + Number(passed)}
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
              narrator.current?.stop();
              setVoice(!voice);
            }}
          >
            <Icon name={voice ? "sound" : "mute"} />
          </button>
        )}
        {!sampleToken && state.mode !== "EXAM" && !passed && (
          <button
            className="icon-button guide-toggle"
            type="button"
            aria-label="Ask EDEN tutor"
            aria-expanded={desk}
            disabled={!interactive}
            onClick={() => {
              setPlaying(false);
              deviceSpeech()?.stop();
              narrator.current?.stop();
              setDesk(!desk);
            }}
          >
            <GuideFace />
          </button>
        )}
      </header>
      {desk && !passed && (
        <TutorDesk
          busy={busy}
          model={model}
          speaking={playing && voice}
          guiding={playing}
          enableVoice={() => setVoice(true)}
          onClose={() => setDesk(false)}
          hasReplay={hadGuidance}
          onStop={() => {
            setPlaying(false);
            deviceSpeech()?.stop();
          }}
          onReplay={() => {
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
          if (!busy && !passed && validInput(lesson, value))
            void act({ kind: "check", value });
        }}
      >
        {course && (
          <p className="eyebrow">
            {baseLesson.title} · {(state.stepIndex ?? 0) + 1} /{" "}
            {course.steps.length}
          </p>
        )}
        <h1>{lesson.prompt}</h1>
        {!passed && state.mode !== "EXAM" && (
          <QuestionNarration
            key={lesson.id}
            control={narrator}
            lesson={lesson}
            voice={voice}
            prefs={prefs}
            available={!desk && !plan && !feedback}
          />
        )}
        {course && !state.stepIndex && (
          <p className="step-objective">{course.objective}</p>
        )}
        {lesson.passage && <p className="reading-passage">{lesson.passage}</p>}
        <div className="lesson-stage" ref={stage}>
          <Widget
            key={lesson.id}
            confirmed={
              passed && (state.stepPassed || state.score === 1) === true
            }
            lesson={lesson}
            value={value}
            selected={selected}
            onChange={change}
            onInspect={inspect}
            disabled={!interactive || passed}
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
                    <Icon name="check" size={18} />{" "}
                    {encouragement(
                      (state.stepIndex ?? 0) + state.submissions - 1,
                      state.completed,
                    )}
                    {burst === state.id + "/" + state.revision && (
                      <span
                        className="spark-burst"
                        key={burst}
                        aria-hidden="true"
                      >
                        {Array.from({ length: 8 }, (_, i) => (
                          <i
                            key={i}
                            style={
                              { "--a": i * 45 + "deg" } as React.CSSProperties
                            }
                          />
                        ))}
                      </span>
                    )}
                  </>
                ) : state.completed ? (
                  "Exam submitted. Review your answer."
                ) : (
                  "Try again. " +
                  ((currentStep?.rubric ?? formative)?.hints[0].caption ?? "")
                )}
              </p>
            )
          )}
          {showWhy && explanation && (
            <p className="reason" role="status">
              {explanation}
            </p>
          )}
          {reviewHref && feedback === "incorrect" && (
            <Link className="subtle-link" href={reviewHref}>
              Review this topic
            </Link>
          )}
          {state.completed && !sampleToken && state.mode !== "EXAM" && (
            <section
              className="lesson-milestone"
              aria-label="Completion summary"
            >
              <h2>
                {state.mode === "LEARN"
                  ? "Lesson complete"
                  : "Practice complete"}
              </h2>
              <p>{course?.recap ?? baseLesson.title}</p>
              {state.mode === "LEARN" && (
                <small>
                  {xpPerLesson} XP for the first completion of this lesson.
                </small>
              )}
            </section>
          )}
          {owner && formative && (
            <SyncStatus owner={owner} attempt={state.id} />
          )}
          {warning && (
            <div className="error-line" role="alert">
              <span>{warning.message}</span>{" "}
              {warning.code === "UNAUTHENTICATED" ||
              warning.code === "CONSENT_REQUIRED" ? (
                <Link
                  href={withDestination(
                    warning.code === "UNAUTHENTICATED"
                      ? "/signin"
                      : "/onboarding",
                    "/lesson/" + state.id,
                  )}
                  onClick={keepDraft}
                  prefetch={false}
                >
                  {warning.code === "UNAUTHENTICATED"
                    ? "Sign in again"
                    : "Complete your preferences"}
                </Link>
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
          {state.stepPassed ? (
            <button
              key="advance"
              className="button"
              type="button"
              onClick={(e) => {
                e.preventDefault();
                if (e.detail < 2) void act({ kind: "advance" });
              }}
            >
              Continue
            </button>
          ) : state.completed ? (
            <Link
              className="button"
              href={
                sampleToken ? "/sample/complete" : (paths?.next ?? "/subjects")
              }
              onClick={
                sampleToken
                  ? async (e) => {
                      if (snapshot.current.completed) return;
                      e.preventDefault();
                      await tail.current;
                      if (snapshot.current.completed)
                        router.push("/sample/complete");
                    }
                  : undefined
              }
              prefetch={false}
            >
              Continue
            </Link>
          ) : durable && feedback === "incorrect" ? (
            <button
              key="retry"
              className="button"
              type="button"
              onClick={(e) => {
                e.preventDefault();
                lastCheck.current = null;
                setFeedback(undefined);
                interrupt();
              }}
            >
              Try again
            </button>
          ) : (
            <button
              className="button"
              key="check"
              type="submit"
              disabled={!interactive || busy || !validInput(lesson, value)}
            >
              {busy
                ? state.mode === "EXAM"
                  ? "Submitting…"
                  : "Checking…"
                : state.mode === "EXAM"
                  ? "Submit exam"
                  : "Check"}
            </button>
          )}
          {course &&
            state.mode === "PRACTICE" &&
            !state.completed &&
            state.submissions > 0 && (
              <button
                className="text-button"
                type="button"
                onClick={() => void act({ kind: "restart" })}
              >
                Restart set
              </button>
            )}
          {state.completed && explanation && !course && (
            <button
              type="button"
              className="text-button"
              aria-expanded={showWhy}
              disabled={!interactive}
              onClick={() => setShowWhy(!showWhy)}
            >
              {showWhy ? "Hide explanation" : "Why?"}
            </button>
          )}
          {!passed &&
            state.mode !== "EXAM" &&
            (state.stepHints ?? state.hintCount) < maxHints &&
            (formative || value || state.submissions > 0) && (
              <button
                type="button"
                className="text-button"
                disabled={!interactive || busy}
                onClick={() => void act({ kind: "hint" })}
              >
                Hint
              </button>
            )}
          {!passed &&
            state.mode === "LEARN" &&
            state.submissions - (state.priorSubmissions ?? 0) >= 2 && (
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
