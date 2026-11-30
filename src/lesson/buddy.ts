import { z } from "zod";
import type { Action, Lesson, Snapshot } from "./contracts";
import type { Plan } from "./visual";

export const buddyModeSchema = z.enum(["GUIDED", "QUIET", "OFF"]);
export type BuddyMode = z.infer<typeof buddyModeSchema>;

export function effectiveBuddyMode(saved: BuddyMode, requested?: BuddyMode): BuddyMode {
  if (saved === "OFF" || requested === "OFF") return "OFF";
  return saved === "QUIET" || requested === "QUIET" ? "QUIET" : "GUIDED";
}

export function isTutorRequest(action: Action) {
  return ["ask", "hint", "worked", "substep"].includes(action.kind);
}

export function quietOffer(mode: BuddyMode, state: Snapshot) {
  if (mode !== "QUIET" || state.mode === "EXAM" || state.completed || state.stepPassed || state.buddyOfferClosed) return;
  const wrong = state.submissions - (state.priorSubmissions ?? 0);
  if (wrong >= 3) return "steps";
  if (wrong === 2) return "hint";
}

const interactions: Record<Lesson["widgetType"], string> = {
  angle_sum: "Enter the missing angle.", fraction_shading: "Shade or clear an equal part.",
  cloze: "Choose the word for the gap.", choice: "Choose an option.", sequence: "Place the items in order.",
  match: "Pair the related items.", diagram_label: "Place a label on the marked part.",
  graph: "Plot a point on the graph.", entry: "Enter a response.", abacus: "Set the digits in the columns.",
  balance: "Apply an operation to the equation.", thermometer: "Adjust the temperature.",
  circuit_lab: "Change the switch or resistance.", atom_balance: "Adjust a coefficient.",
};

export function teachingStep(lesson: Lesson, level: number, plan: Plan) {
  const caption = plan.actions.find((action) => action.type === "speak");
  return {
    questionId: lesson.id, step: level, explanation: caption?.text ?? "",
    targets: plan.actions.flatMap((action) => "targetId" in action ? [action.targetId] : []),
    expectedInteraction: interactions[lesson.widgetType],
  };
}
