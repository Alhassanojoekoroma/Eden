import {
  validInput,
  type Action,
  type Lesson,
  type Snapshot,
} from "@/lesson/contracts";
import type { Plan } from "@/lesson/visual";
import type { Rubric } from "./content";
import { AppError } from "./errors";

export type Outcome = {
  state: Snapshot;
  feedback?: "correct" | "incorrect";
  misconception?: string;
  plan?: Plan;
  explanation?: string;
  source?: "model" | "static";
};
export function evaluate(lesson: Lesson, rubric: Rubric, answer: string) {
  if (!validInput(lesson, answer))
    throw new AppError("INVALID_ANSWER", 422, "Choose a valid answer.");
  if (lesson.widgetType === "angle_sum")
    return (
      Number(answer) === 360 - lesson.given.reduce((total, n) => total + n, 0)
    );
  if (lesson.widgetType === "fraction_shading")
    return answer.split("1").length - 1 === Number(rubric.expected[0]);
  return rubric.expected.some(
    (word) => word.toLowerCase().trim() === answer.toLowerCase().trim(),
  );
}
export function transition(
  previous: Snapshot,
  lesson: Lesson,
  rubric: Rubric,
  action: Action,
): { outcome: Outcome; offerHint: boolean } {
  if (
    previous.mode === "EXAM" &&
    (action.kind === "hint" ||
      action.kind === "worked" ||
      action.kind === "ask")
  )
    throw new AppError(
      "TUTOR_DISABLED",
      403,
      "Hints are unavailable in an exam.",
    );
  if (previous.completed)
    throw new AppError("ATTEMPT_CLOSED", 409, "This attempt is complete.");
  const state = { ...previous, revision: previous.revision + 1 };
  const outcome: Outcome = { state };
  let offerHint = false;
  switch (action.kind) {
    case "edit":
      if (!validInput(lesson, action.value, true))
        throw new AppError("INVALID_ANSWER", 422, "Choose a valid answer.");
      state.answer = action.value;
      break;
    case "check": {
      const correct = evaluate(lesson, rubric, action.value);
      state.answer = action.value;
      state.submissions++;
      outcome.feedback = correct ? "correct" : "incorrect";
      if (correct || previous.mode === "EXAM") {
        state.completed = true;
        state.score = Number(correct);
        outcome.explanation = rubric.explanation;
      } else {
        outcome.misconception = rubric.misconception;
        offerHint = previous.mode === "LEARN" && previous.hintCount < 3;
      }
      break;
    }
    case "ask":
      if (previous.mode === "PRACTICE" && previous.hintCount >= 1)
        throw new AppError(
          "HINT_LIMIT",
          429,
          "This practice attempt has already used its hint.",
        );
      offerHint = true;
      break;
    case "hint":
      if (previous.hintCount >= (previous.mode === "PRACTICE" ? 1 : 3))
        throw new AppError(
          "HINT_LIMIT",
          429,
          "You have used the hints for this attempt.",
        );
      offerHint = true;
      break;
    case "worked":
      if (previous.mode !== "LEARN" || previous.submissions < 2)
        throw new AppError(
          "WORKED_UNAVAILABLE",
          403,
          "Try the question again first.",
        );
      state.worked = true;
      outcome.explanation = rubric.explanation;
      break;
  }
  if (offerHint) state.hintCount = Math.min(3, state.hintCount + 1);
  return { outcome, offerHint };
}
export function independentWin(state: Snapshot) {
  return (
    state.score === 1 &&
    state.submissions === 1 &&
    state.hintCount === 0 &&
    !state.worked
  );
}
