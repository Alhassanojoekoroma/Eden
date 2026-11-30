import {
  validInput,
  editSchema,
  gradeSchema,
  type Grade,
  type Action,
  type Lesson,
  type Snapshot,
} from "@/lesson/contracts";
import { matchesAnswer } from "@/lesson/answers";
import { isTutorRequest, quietOffer, type BuddyMode } from "@/lesson/buddy";
import { fractionWidget } from "@/lesson/fraction-widget";
import { asksForMore, examHintMessage, hintLevelOf, ladderHint, substepFor } from "@/lesson/hint-ladder";
import { ladderPlan } from "@/lesson/authored-plan";
import { safeMethod, wrongAnswer } from "@/lesson/feedback";
import type { Plan } from "@/lesson/visual";
import type { Rubric } from "./content";
import { AppError } from "./errors";

export type Outcome = {
  state: Snapshot;
  feedback?: "correct" | "incorrect";
  misconception?: string;
  misconceptionId?: string;
  eventType?: "unmatched_wrong";
  substepPrompt?: string;
  substepCorrect?: boolean;
  plan?: Plan;
  explanation?: string;
  source?: "model" | "static";
};
export function evaluate(lesson: Lesson, rubric: Rubric, answer: string) {
  if (!validInput(lesson, answer))
    throw new AppError("INVALID_ANSWER", 422, "Choose a valid answer.");
  if (lesson.widgetType === "entry")
    return rubric.expected.some((key) =>
      matchesAnswer(lesson.rule, answer, key),
    );
  if (lesson.widgetType === "graph" && lesson.quadratic)
    return rubric.expected.some(
      (key) =>
        key.split("|").sort().join("|") === answer.split("|").sort().join("|"),
    );
  if (lesson.widgetType === "angle_sum")
    return (
      Number(answer) === 360 - lesson.given.reduce((total, n) => total + n, 0)
    );
  if (lesson.widgetType === "fraction_shading")
    return fractionWidget.grade({ parts: lesson.parts, numerator: Number(rubric.expected[0]) }, answer).correct;
  return rubric.expected.some(
    (word) => word.toLowerCase().trim() === answer.toLowerCase().trim(),
  );
}
export function transition(
  previous: Snapshot,
  lesson: Lesson,
  rubric: Rubric,
  action: Action,
  eventId?: string,
  buddyMode: BuddyMode = "GUIDED",
): { outcome: Outcome; offerHint: boolean } {
  action = editSchema.parse(action);
  if (
    previous.mode === "EXAM" &&
    (action.kind === "hint" ||
      action.kind === "worked" ||
      action.kind === "ask" || action.kind === "substep")
  )
    throw new AppError(
      "TUTOR_DISABLED",
      403,
      examHintMessage,
    );
  if (previous.completed)
    throw new AppError("ATTEMPT_CLOSED", 409, "This attempt is complete.");
  if (buddyMode === "OFF" && isTutorRequest(action))
    throw new AppError("BUDDY_OFF", 403, "Turn on Buddy to request guidance.");
  const index = previous.stepIndex ?? 0;
  const course = rubric.course;
  const step = course?.steps[index];
  if (step) {
    lesson = step.lesson;
    rubric = step.rubric;
  }
  if (
    previous.stepPassed &&
    action.kind !== "advance" &&
    action.kind !== "restart"
  )
    throw new AppError("STEP_COMPLETE", 409, "Continue to the next exercise.");
  const stepHints = previous.stepHints ?? previous.hintCount;
  const stepChecks = previous.submissions - (previous.priorSubmissions ?? 0);
  const level = hintLevelOf(previous);
  const state = { ...previous, hintLevel: level, revision: previous.revision + 1 };
  const outcome: Outcome = { state };
  let offerHint = false;
  switch (action.kind) {
    case "restart":
      if (!course || state.mode !== "PRACTICE")
        throw new AppError(
          "INVALID_STEP",
          422,
          "Only a practice set can restart.",
        );
      Object.assign(state, {
        stepIndex: 0,
        buddyOfferClosed: false,
        hintLevel: 0,
        maxHintLevel: 0,
        stepPassed: false,
        priorSubmissions: 0,
        stepHints: 0,
        answer: "",
        hintCount: 0,
        submissions: 0,
        worked: false,
      });
      break;
    case "advance":
      if (!course || !previous.stepPassed || index + 1 >= course.steps.length)
        throw new AppError("INVALID_STEP", 422, "Finish this exercise first.");
      Object.assign(state, {
        stepIndex: index + 1,
        buddyOfferClosed: false,
        hintLevel: 0,
        maxHintLevel: 0,
        stepPassed: false,
        worked: false,
        answer: "",
        stepHints: 0,
        priorSubmissions: state.submissions,
      });
      break;
    case "edit":
      if (!validInput(lesson, action.value, true))
        throw new AppError("INVALID_ANSWER", 422, "Choose a valid answer.");
      state.answer = action.value;
      break;
    case "check": {
      const { correct, misconceptionId } = grade(lesson, rubric, action.value);
      state.answer = action.value;
      state.submissions++;
      outcome.feedback = correct ? "correct" : "incorrect";
      if (previous.mode !== "EXAM") state.hintLevel = correct ? Math.max(0, level - 1) : Math.min(3, level + 1);
      if (!correct) {
        if (misconceptionId) {
          outcome.misconceptionId = misconceptionId;
          outcome.misconception = misconceptionId;
        } else {
          outcome.eventType = "unmatched_wrong";
        }
      }
      if (correct || previous.mode === "EXAM") {
        if (course && index + 1 < course.steps.length) state.stepPassed = true;
        else {
          state.completed = true;
          state.score = Number(correct);
        }
        outcome.explanation = rubric.explanation;
      } else {
        offerHint = previous.mode === "LEARN" && buddyMode === "GUIDED";
      }
      break;
    }
    case "dismiss_offer":
      state.buddyOfferClosed = true;
      break;
    case "substep": {
      const substep = substepFor(lesson, rubric);
      if (level < 2 || !substep) throw new AppError("NO_SUBSTEP", 422, "Request a sub-step first.");
      outcome.substepCorrect = action.value.toLowerCase() === substep.answer.trim().toLowerCase();
      state.hintLevel = outcome.substepCorrect ? Math.max(0, level - 1) : Math.min(3, level + 1);
      offerHint = true;
      break;
    }
    case "ask":
    case "hint":
      if (action.kind === "hint" && action.offer) {
        if (quietOffer(buddyMode, previous) !== action.offer)
          throw new AppError("OFFER_EXPIRED", 409, "This hint invitation has ended.");
        state.buddyOfferClosed = true;
      }
      if (previous.mode === "PRACTICE" && stepHints >= 1 && !asksForMore(action) && !(action.kind === "hint" && action.offer))
        throw new AppError("HINT_LIMIT", 429, "This practice attempt has already used its hint.");
      if (asksForMore(action)) state.hintLevel = Math.min(3, level + 1);
      offerHint = true;
      break;
    case "worked":
      if (previous.mode !== "LEARN" || stepChecks < 2)
        throw new AppError(
          "WORKED_UNAVAILABLE",
          403,
          "Try the question again first.",
        );
      state.worked = true;
      outcome.explanation = safeMethod(lesson, rubric);
      break;
  }
  if (offerHint) {
    state.hintCount = Math.min(3, state.hintCount + 1);
    state.stepHints = Math.min(3, stepHints + 1);
    const servedLevel = action.kind === "hint" && action.offer
      ? action.offer === "hint" ? 1 : 2 : state.hintLevel;
    state.maxHintLevel = Math.max(previous.maxHintLevel ?? (stepHints ? level : 0), servedLevel);
    if (action.kind !== "ask" || asksForMore(action)) {
      const reveal = action.kind !== "check" && !(action.kind === "hint" && action.offer);
      outcome.plan = ladderPlan(lesson, rubric, servedLevel, state.revision, state.mode, state.answer, eventId, reveal);
      outcome.source = "static";
      outcome.substepPrompt = ladderHint(lesson, rubric, servedLevel, state.mode, state.answer, reveal).substepPrompt;
    }
  }
  // Legacy sample and offline callers request an external plan only when one is still needed.
  return { outcome, offerHint: offerHint && !outcome.plan };
}
export function grade(lesson: Lesson, rubric: Rubric, answer: string): Grade {
  if (evaluate(lesson, rubric, answer)) return gradeSchema.parse({ correct: true });
  const diagnosis = wrongAnswer(lesson, rubric, answer).code;
  return gradeSchema.parse(diagnosis ? { correct: false, misconceptionId: diagnosis } : { correct: false });
}
export function independentWin(state: Snapshot) {
  return (
    state.score === 1 &&
    state.submissions === (state.stepIndex ?? 0) + 1 &&
    state.hintCount === 0 &&
    !state.worked
  );
}
