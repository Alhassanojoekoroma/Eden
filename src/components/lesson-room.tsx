"use client";
import { useTutor } from "@/tutor/TutorProvider";
import { learningRequest } from "@/tutor/learning-request";
import { studyBoardFor } from "@/lesson/study-board";
import { StudyBoard } from "./study-board";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { withDestination, xpPerLesson, type lessonPaths } from "@/navigation";
import {
  useCallback,
  useEffectEvent,
  useEffect,
  useRef,
  useMemo,
  useLayoutEffect,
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
import { hintLevelOf, ladderHint } from "@/lesson/hint-ladder";
import { isTutorRequest, quietOffer, teachingStep, type BuddyMode } from "@/lesson/buddy";
import { BuddyControls, BuddyOffer } from "./buddy-controls";
import { useBuddyPreference, syncBuddyMode } from "./buddy-preference";
import {
  retain,
  sync,
  pendingEvents,
  isRejected,
  type PendingEvent,
} from "./outbox";
import { cacheStudy, enableOfflineStudy, markStudyOwner } from "./study-cache";
import { QuestionNarration, type Narrator } from "./question-narration";
import {
  correctFeedback,
  wrongAnswer,
  hintCaption,
} from "@/lesson/feedback";
import { celebrate, encouragement, stopCelebration } from "./celebration";
import { SyncStatus } from "./sync-status";
import { Icon } from "./brand";
import { Widget } from "./widget";
import { SceneOverlay, type OverlayActions } from "./scene-overlay";
import { sceneTargets } from "@/lesson/scene";
import { SpeakingPractice } from "./speaking-practice";
import { Caption, TutorPlayback } from "./tutor-player";
import { deviceSpeech, lessonSpeech, speechNotice, type SpeechSource } from "./speech";
import { TutorDesk } from "./tutor-desk";
import { LiveTutorCall, type LiveStatus } from "./live-tutor-call";
import type { VoicePrefs } from "./settings";
import { RequestError, send } from "./api";

type Saved = {
  state: Snapshot;
  plan?: Plan;
  source?: "model" | "static";
  feedback?: "correct" | "incorrect";
  explanation?: string;
};
type Pending = { event: StudentEvent; localRevision: number; token?: string; epoch: number };
// The server can draw the exercise before the browser can capture an answer.
const subscribeToHydration = () => () => {};

export function LessonRoom({
  lesson: baseLesson,
  owner,
  preferenceOwner = owner,
  formative,
  reviewHref,
  paths,
  initial,
  sampleToken,
  prefs,
  model = false,
  remoteVoice = false,
  liveVoice = false,
}: {
  lesson: Lesson;
  owner?: string;
  preferenceOwner?: string;
  reviewHref?: string;
  paths?: ReturnType<typeof lessonPaths>;
  formative?: Rubric;
  initial: Saved;
  sampleToken?: string;
  prefs?: VoicePrefs;
  model?: boolean;
  remoteVoice?: boolean;
  liveVoice?: boolean;
}) {
  const exit = sampleToken ? "/" : (paths?.overview ?? "/subjects");
  const router = useRouter();
  const interactive = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const [state, setState] = useState(initial.state);
  const { mode: buddyMode, select: saveMode } = useBuddyPreference(preferenceOwner, prefs?.buddyMode, prefs?.buddyUpdatedAt);
  const modeRef = useRef(buddyMode);
  const epoch = useRef(0);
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
      Boolean(initial.explanation && initial.feedback === "correct"),
    );
  const [source, setSource] = useState(initial.source);
  const [listening,setListening] = useState(false);
  const [liveStatus,setLiveStatus] = useState<LiveStatus>("off");
  const liveActive = liveStatus !== "off";
  const [desk, setDesk] = useState(false),
    [hadGuidance, setHadGuidance] = useState(Boolean(initial.plan && buddyMode === "GUIDED"));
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
  const overlay = useRef<OverlayActions>(null);
  const targets = useMemo(() => sceneTargets(lesson, value), [lesson, value]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    tail = useRef(Promise.resolve());
  const dialogueRequest = useRef<AbortController | null>(null);
  const previewed = useRef<number | null>(null);
  const lastCheck = useRef<string | null>(null);
  const narrator = useRef<Narrator>(null);
  const [narrating, setNarrating] = useState(false);
  const [tutorSpeaking, setTutorSpeaking] = useState(false);
  const [hintVoiceSource, setHintVoiceSource] = useState<SpeechSource>();
  const narrationCues = useRef<ReturnType<typeof setTimeout>[]>([]);
  const voiceWrite = useRef<Promise<unknown>>(Promise.resolve());
  function changeVoice(next: boolean) {
    setVoice(next);
    if (!owner) return;
    voiceWrite.current = voiceWrite.current.catch(()=>{}).then(() =>
      send("/api/v1/me/settings", { owner, audioEnabled: next }, "PATCH")
    ).catch((error: Error) => { if (mounted.current) setWarning({ code: "VOICE_SETTINGS", message: error.message }); });
  }
  const beforeSpeech = useCallback(async () => {
    await voiceWrite.current;
    if (owner) await sync(owner);
  }, [owner]);
  const onNarrating = useCallback((active: boolean) => {
    narrationCues.current.splice(0).forEach(clearTimeout);
    setNarrating(active);
    if (active && modeRef.current === "GUIDED") {
      overlay.current?.point("lesson.question");
      const first = targets.find(t => t.id === "focus-region" || t.id === "full-turn-arc" || t.id === "equal-parts" || t.id === "subject-word");
      if (targets.some(t => t.id === "geometry.known")) {
        narrationCues.current.push(setTimeout(() => overlay.current?.point("geometry.known"), 1800),
          setTimeout(() => overlay.current?.point("geometry.partner"), 3600));
      } else if (first) narrationCues.current.push(setTimeout(() => overlay.current?.point(first.id), 2600));
      narrationCues.current.push(setTimeout(() => overlay.current?.point("answer-input"), 5400));
    } else overlay.current?.clear();
  }, [targets]);
  const rewarded = useRef("");
  const [burst, setBurst] = useState("");
  function reward(outcome: Outcome) {
    if (
      liveActive || modeRef.current !== "GUIDED" ||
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
      remoteVoice && !sampleToken ? lessonSpeech(outcome.state.id, outcome.state.revision, prefs, "celebration", setHintVoiceSource, beforeSpeech) : undefined,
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
    const cues = narrationCues.current;
    const network = () => setOnline(navigator.onLine);
    network();
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    return () => {
      mounted.current = false;
      dialogueRequest.current?.abort();
      stopCelebration();
      clearTimeout(timer.current);
      cues.splice(0).forEach(clearTimeout);
      deviceSpeech()?.stop();
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
    };
  }, []);
  const interrupt = () => {
    overlay.current?.clear();
    narrator.current?.stop();
    stopCelebration();
    setPlaying(false);
    setPlan(undefined);
    deviceSpeech()?.stop();
  };
  function cancelBuddy(next: BuddyMode) {
    modeRef.current = next;
    epoch.current++;
    dialogueRequest.current?.abort();
    if (pending.current && isTutorRequest(pending.current.event.action)) pending.current = null;
    retryIntent.current = null;
    previewed.current = null;
    interrupt();
    setDesk(false);
    setHadGuidance(false);
    setBurst("");
    setShowWhy(false);
  }
  const reconcileMode = useEffectEvent(cancelBuddy);
  useLayoutEffect(() => {
    if (modeRef.current !== buddyMode) reconcileMode(buddyMode);
  }, [buddyMode]);
  function selectMode(next: BuddyMode) {
    cancelBuddy(next);
    saveMode(next);
  }
  function allowGuide(action?: Action, sent = epoch.current) {
    return sent === epoch.current && modeRef.current !== "OFF" &&
      (modeRef.current === "GUIDED" || (action && isTutorRequest(action)));
  }
  function apply(result: Outcome & { token?: string }, localRevision: number, action?: Action, sent = epoch.current) {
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
    // An earlier sample edit must not erase the tutor cue for its pending check.
    if (sampleToken && action?.kind !== "check" && previewed.current === localRevision) return;
    setState(result.state);
    setWarning(null);
    if (result.state.completed || localRevision === input.current.revision) {
      if (action?.kind !== "dismiss_offer") setFeedback(result.feedback);
      if (result.feedback === "correct") setShowWhy(modeRef.current === "GUIDED");
      setExplanation(result.explanation);
      const alreadyPlaying =
        sampleToken && result.feedback && previewed.current === localRevision;
      if (!alreadyPlaying) {
        const nextPlan = allowGuide(action, sent) ? result.plan : undefined;
        setPlan(nextPlan);
        setSource(result.source);
        if (nextPlan) setHadGuidance(true);
        setPlaying(Boolean(nextPlan));
        setPlayId((n) => n + 1);
      }
      if (result.feedback) previewed.current = null;
      if (result.state.completed) {
        setValue(result.state.answer);
        input.current.value = result.state.answer;
        // The confirmed sample cookie is consumed by the result page; avoid
        // refreshing this route while Continue is navigating.
      }
    }
  }
  function predict(before: Snapshot, action: Action, eventId?: string, mode = modeRef.current) {
    const { outcome } = transition(
      before,
      baseLesson,
      formative!,
      action,
      eventId,
      mode,
    );
    return outcome;
  }
  function queueLocal(action: Action) {
    if (!owner || !formative) return false;
    try {
      const held = pendingEvents(owner, initial.state.id);
      if (held.some(isRejected)) return false;
      const before = snapshot.current;
      const eventId = crypto.randomUUID();
      const outcome = predict(before, action, eventId);
      retain(owner, before.id, {
        eventId,
        expectedRevision: before.revision,
        buddyMode: modeRef.current,
        action,
      });
      if (action.kind === "advance" || action.kind === "restart") {
        input.current = reduceInput(input.current, "");
        setSelected("");
        setHadGuidance(false);
      }
      apply(outcome, input.current.revision, action);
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
      const result = predict(before, job.event.action, job.event.eventId, job.event.buddyMode ?? "GUIDED");
      input.current.value = result.state.answer;
      apply(result, input.current.revision, job.event.action, -1);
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
      } else {
        snapshot.current = result.state;
        setState(result.state);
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
    let dialogue: AbortController | undefined;
    try {
      if (preferenceOwner && !sampleToken) await syncBuddyMode(preferenceOwner).catch(() => {});
      if (isTutorRequest(job.event.action) && !allowGuide(job.event.action, job.epoch)) {
        pending.current = null;
        return;
      }
      if (job.event.action.kind === "ask") {
        dialogue = new AbortController();
        dialogueRequest.current = dialogue;
      }
      const result = await send<Outcome & { token?: string }>(
        path,
        sampleToken ? { token: job.token, event: job.event } : job.event,
        "POST",
        dialogue?.signal,
      );
      pending.current = null;
      apply(result, job.localRevision, job.event.action, job.epoch);
      if (job.epoch === epoch.current && job.event.action.kind === "check") reward(result);
    } catch (e) {
      if (dialogue?.signal.aborted && owner && mounted.current) {
        pending.current = null;
        // The server may have committed the question before the browser cancelled its reply.
        await syncBuddyMode(owner).catch(() => {});
        const response = await fetch("/api/v1/attempts/" + snapshot.current.id, {
          cache: "no-store", signal: AbortSignal.timeout(5000),
        });
        if (response.ok) {
          const saved: Outcome = await response.json();
          if (mounted.current && saved.state.revision > snapshot.current.revision) {
            snapshot.current = saved.state;
            confirmedOutcome.current = saved;
            setState(saved.state);
          }
        }
        return;
      }
      if (
        e instanceof RequestError &&
        !["NETWORK", "SERVICE_UNAVAILABLE"].includes(e.code)
      )
        pending.current = null;
      throw e;
    } finally {
      if (dialogue && dialogueRequest.current === dialogue) dialogueRequest.current = null;
    }
  }
  function enqueue(action?: Action, localRevision = input.current.revision) {
    const requestedMode = modeRef.current, requestedEpoch = epoch.current;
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
          buddyMode: requestedMode,
          action,
        },
        localRevision,
        epoch: requestedEpoch,
        token: ticket.current,
      };
      pending.current = job;
      await deliver(job);
    });
    tail.current = run.catch(() => {});
    return run.then(
      () => true,
      (err: RequestError) => {
        if (requestedEpoch !== epoch.current && action && isTutorRequest(action)) return false;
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
    timer.current = setTimeout(async () => {
      if (!validInput(lesson, next, true)) return;
      if (dialogueRequest.current) {
        await tail.current;
        if (!mounted.current || revision !== input.current.revision || next === snapshot.current.answer) return;
      }
      if (durable) queueLocal({ kind: "edit", value: next });
      else void enqueue({ kind: "edit", value: next }, revision);
    }, 420);
  }
  async function act(action: Action) {
    if (busy || (modeRef.current === "OFF" && isTutorRequest(action))) return;
    const requestedEpoch = epoch.current;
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
      if (requestedEpoch !== epoch.current) { setBusy(false); return; }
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
      if (local.feedback === "correct") setShowWhy(modeRef.current === "GUIDED");
      setState(local.state);
      setFeedback(local.feedback);
      setExplanation(local.explanation);
      if (local.plan && allowGuide(action, requestedEpoch)) {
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
      if (dialogueRequest.current) {
        dialogueRequest.current.abort();
        await tail.current;
      }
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
  const hintsUsed = state.stepHints ?? state.hintCount;
  const marking = currentStep?.rubric ?? formative;
  const buddyOn = state.mode !== "EXAM" && buddyMode !== "OFF";
  const guided = buddyOn && buddyMode === "GUIDED";
  const offer = quietOffer(buddyMode, state);
  const visiblePlan = buddyOn && (guided || hadGuidance) && !liveActive ? plan : undefined;
  const [substepValue, setSubstepValue] = useState("");
  const substepPrompt = visiblePlan && !passed && hintsUsed > 0 && marking
    ? ladderHint(lesson, marking, hintLevelOf(state), state.mode, state.answer).substepPrompt : undefined;
  const tutor = useTutor();
  const board = useMemo(() => buddyOn && marking
    ? studyBoardFor(lesson, marking, state.mode) : undefined, [buddyOn, lesson, marking, state.mode]);
  const [openBoard, setOpenBoard] = useState<string>();
  const helpTurns = useRef(0);
  const openExample = () => {
    interrupt();
    tutor.stop();
    setOpenBoard(lesson.id);
  };
  const askOnLesson = useEffectEvent(async (question: string, signal?: AbortSignal) => {
    if (!buddyOn || liveActive || busy || signal?.aborted || !mounted.current) return;
    const intent = learningRequest(question);
    if (board && (intent === "board" || (intent === "yes" && helpTurns.current > 1))) {
      openExample();
      return;
    }
    if (intent === "no") { helpTurns.current = 0; return; }
    if (!sampleToken && intent === "other" && !passed) {
      await tutor.guide.discuss(question, { attemptId: state.id, stepIndex: state.stepIndex ?? 0 }, signal);
      return;
    }
    interrupt();
    const turn = intent === "repeat" ? Math.max(1, helpTurns.current) : ++helpTurns.current;
    const angle = lesson.widgetType === "angle_sum";
    const nudge = angle ? (turn === 1
      ? "A full turn is 360 degrees. Which marked sectors do you already know?"
      : "Add only the marked angles. What is left to make one full turn?")
      : marking ? ladderHint(lesson, marking, Math.min(turn, 3), state.mode, state.answer, false).text
      : "Which part of the question do you already know?";
    const line = intent === "question" ? lesson.prompt : nudge +
      (board && turn > 1 ? " Shall we open the Study Board for a different example?" : "");
    await tutor.play([{say: line, mood: "encouraging"}], {keepScreen: true});
  });
  useEffect(() => {
    helpTurns.current = 0;
    const release = tutor.guide.setLearningHandler((text, _ctx, {signal}) =>
      askOnLesson(text, signal));
    return () => { release(); tutor.stop(); };
  }, [tutor, lesson.id, buddyOn, liveActive]);
  const observation =
    feedback === "correct"
      ? correctFeedback[lesson.widgetType]
      : feedback === "incorrect" && marking
        ? wrongAnswer(lesson, marking, state.answer).text
        : undefined;
  function explainAttempt() {
    void act(hintsUsed ? { kind: "hint", again: true } : { kind: "hint" });
  }
  function checkSubstep() {
    if (!substepValue.trim() || busy) return;
    void act({ kind: "substep", value: substepValue.trim() });
    setSubstepValue("");
  }
  return (
    <main
      id="main"
      className="room"
      data-tutor-silent={state.mode === "EXAM" ? true : undefined}
      data-eden-muted={!buddyOn || liveActive || desk}
      data-eden-reduced={prefs?.reducedMotion}
      data-reduce={prefs?.reducedMotion || false}
    >
      {board && openBoard === lesson.id && <StudyBoard board={board} subject={baseLesson.title} close={() => setOpenBoard(undefined)} />}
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
        {buddyOn && (
          <button
            className="icon-button"
            aria-label={voice ? "Mute tutor" : "Enable tutor voice"}
            aria-pressed={voice}
            disabled={!interactive}
            onClick={() => {
              setPlaying(false);
              deviceSpeech()?.stop();
              narrator.current?.stop();
              changeVoice(!voice);
            }}
          >
            <Icon name={voice ? "sound" : "mute"} />
          </button>
        )}
        {state.mode !== "EXAM" && (
          <BuddyControls mode={buddyMode} select={selectMode} expanded={desk} reducedMotion={prefs?.reducedMotion}
            speaking={voice && (tutorSpeaking || narrating || liveStatus === "speaking")} mood={liveStatus === "speaking" ? "speaking" : liveStatus === "thinking" || liveStatus === "connecting" ? "thinking" : liveStatus === "listening" ? "listening" : desk && listening ? "listening" : voice && (tutorSpeaking || narrating) ? "speaking" : busy ? "thinking" : feedback === "correct" && guided ? "celebrating" : feedback === "incorrect" && guided ? "encouraging" : "idle"} onAsk={!sampleToken && !passed && !liveActive ? () => {
              setPlaying(false);
              deviceSpeech()?.stop();
              narrator.current?.stop();
              setDesk(!desk);
            } : undefined} />
        )}
      </header>
      {liveVoice && guided && voice && !state.completed && <LiveTutorCall attemptId={state.id} lessonId={lesson.id} question={lesson.prompt} targets={targets}
        feedback={feedback} passed={passed} enabled={guided && voice && !state.completed}
        onStatus={setLiveStatus} onBegin={()=>{interrupt();setDesk(false);}}
        onPoint={(id)=>{if(!targets.some(t=>t.id===id))return false;overlay.current?.point(id);return true;}}
        onClear={()=>overlay.current?.clear()}/>}
      {buddyOn && desk && !passed && !liveActive && (
        <TutorDesk
          busy={busy}
          model={model}
          speaking={tutorSpeaking && voice}
          guiding={playing || narrating}
          onListening={setListening}
          enableVoice={() => { if (!voice) changeVoice(true); }}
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
        data-buddy-scene={lesson.id}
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
        <h1 data-tutor-id="lesson.question" data-scene="lesson.question">{lesson.prompt}</h1>
        {!passed && buddyOn && (
          <QuestionNarration
            key={lesson.id}
            control={narrator}
            lesson={lesson}
            voice={voice && !liveActive}
            automatic={guided && !liveActive}
            remote={remoteVoice && !sampleToken && guided ? { id: state.id, revision: state.revision } : undefined}
            beforeRequest={beforeSpeech}
            onSpeaking={onNarrating}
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
          {buddyOn && <SceneOverlay key={lesson.id + "/" + (state.stepIndex ?? 0)}
            ref={overlay} stage={stage} targets={targets}
            demo={lesson.widgetType === "fraction_shading" && state.mode !== "EXAM"}
            reducedMotion={prefs?.reducedMotion} />}
          {visiblePlan && playing && !liveActive && (
            <TutorPlayback
              key={playId}
              plan={visiblePlan}
              context={teachingStep(lesson, hintLevelOf(state), visiblePlan)}
              stage={stage}
              overlay={overlay}
              voice={voice}
              prefs={prefs}
              speechAttempt={remoteVoice && !sampleToken && !state.completed ? state.id : undefined}
              beforeRequest={beforeSpeech}
              onSource={setHintVoiceSource}
              onSpeaking={setTutorSpeaking}
              paused={!playing}
              onFinish={onFinish}
            />
          )}
        </div>
        <div className="lesson-feedback">
          {(visiblePlan || feedback === "correct") && remoteVoice && hintVoiceSource && hintVoiceSource !== "provider" && <small role="status">{speechNotice(hintVoiceSource)}</small>}
          {offer && <BuddyOffer kind={offer} busy={busy} accept={() => void act({ kind: "hint", offer })}
            dismiss={() => void act({ kind: "dismiss_offer" })} />}
          {substepPrompt && <div>
            <label>{substepPrompt}<input value={substepValue} maxLength={80} disabled={busy}
              onChange={(e) => setSubstepValue(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); checkSubstep(); } }} /></label>
            <button type="button" className="text-button" disabled={busy || !substepValue.trim()}
              onClick={checkSubstep}>Check sub-step</button>
          </div>}
          {feedback === "incorrect" && visiblePlan && observation && (
            <p className="retry" role="status">
              {observation}
            </p>
          )}
          {visiblePlan ? (
            <Caption
              source={source}
              plan={visiblePlan}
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
                    <Icon name="check" size={18} /> {observation ?? "Correct."}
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
                  [
                    observation,
                    guided && marking && hintCaption(lesson, marking, 1, state.answer),
                  ]
                    .filter(Boolean)
                    .join(" ")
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
                {paths?.startingCheck
                  ? "Starting check complete"
                  : state.mode === "LEARN"
                    ? "Lesson complete"
                    : "Practice complete"}
              </h2>
              <p>
                {paths?.startingCheck
                  ? state.submissions === 1 && state.hintCount === 0
                    ? "You solved the starting question independently. Your roadmap highlights the activity for this skill."
                    : "Continue to the highlighted activity to practise this skill with support."
                  : (course?.recap ?? baseLesson.title)}
              </p>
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
                      e.preventDefault();
                      await tail.current;
                      if (snapshot.current.completed && mounted.current)
                        window.location.assign("/sample/complete");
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
              data-scene="lesson.check"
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
          {passed && explanation && (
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
            buddyOn &&
            (formative || value || state.submissions > 0) && (
              <button
                type="button"
                className="text-button"
                disabled={!interactive || busy}
                onClick={explainAttempt}
              >
                {hintsUsed ? "I don’t get it" : "Hint"}
              </button>
            )}
          {board && !passed && <button type="button" className="text-button" disabled={busy || !interactive} onClick={openExample}>Study Board</button>}
          {!passed &&
            buddyOn && state.mode === "LEARN" &&
            marking &&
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
      {buddyOn && state.completed && state.score === 1 && (
        <SpeakingPractice lesson={lesson} answer={state.answer} prefs={prefs} />
      )}
    </main>
  );
}
