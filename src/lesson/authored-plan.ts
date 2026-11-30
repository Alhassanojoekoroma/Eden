import type { Lesson } from "./contracts";
import { type Plan, validatePlan } from "./visual";
import { hintCaption, namesSolution } from "./feedback";
import type { Rubric } from "@/server/content";
import { ladderHint } from "./hint-ladder";
import type { Mode } from "./contracts";
import { z } from "zod";

// A question without a visual cue is a valid first rung. The visual tutor
// keeps its stricter validation for any action that addresses the scene.
const questionOnlyPlan = z.strictObject({
  version: z.literal(1), actionBatchId: z.uuid(), expectedRevision: z.int().nonnegative(),
  actions: z.tuple([
    z.strictObject({ type: z.literal("speak"), text: z.string().min(1).max(180) }),
    z.strictObject({ type: z.literal("pause_for_student") }),
  ]),
});

export function ladderPlan(lesson: Lesson, rubric: Rubric, level: number, revision: number, mode: Mode, state: string, batchId?: string, allowSolution = true): Plan {
  const hint = ladderHint(lesson, rubric, level, mode, state, allowSolution);
  const actions: Plan["actions"] = [{ type: "speak", text: hint.text }];
  if (hint.action) {
    const first = rubric.hints.find((h) => h.target !== hint.action!.targetId &&
      lesson.sceneObjects.some((s) => s.id === h.target && s.capabilities.includes("point_to") &&
        !namesSolution(s.id + " " + s.label, lesson, rubric)));
    if (first) actions.push({ type: "point_to", targetId: first.target, durationMs: 850 });
  }
  if (hint.action) actions.push({
    type: hint.action.type === "point" ? "point_to" : "highlight",
    targetId: hint.action.targetId, durationMs: 780,
  });
  // Keep the existing coordinate teaching aids at the matching ladder rungs.
  if (lesson.widgetType === "graph" && level >= 1 && level <= 2) {
    const frame = lesson.sceneObjects.find((target) => target.id === "graph-frame");
    if (frame && level === 1 && frame.capabilities.includes("draw_path")) {
      actions.push({ type: "draw_path", targetId: frame.id, points: [
        { x: 28 / 246, y: 218 / 246 },
        { x: 145 / 246, y: 218 / 246 },
      ], durationMs: 820 });
    }
    if (frame && level === 2 && frame.capabilities.includes("set_expression") &&
        frame.label === "(x, y)" && !namesSolution(frame.label, lesson, rubric)) {
      actions.push({ type: "set_expression", targetId: frame.id, text: frame.label, durationMs: 900 });
    }
  }
  actions.push({ type: "pause_for_student" });
  const plan = { version: 1 as const, actionBatchId: batchId ?? crypto.randomUUID(), expectedRevision: revision, actions };
  if (actions.length === 2) return questionOnlyPlan.parse(plan);
  if (!validatePlan(plan, lesson, revision, hint.text, mode)) throw Error("Invalid hint ladder plan");
  return plan;
}

export function authoredPlan(
  lesson: Lesson,
  rubric: Rubric,
  level: number,
  revision: number,
  attempted?: string,
): Plan {
  const hint = rubric.hints[Math.min(Math.max(level, 1), 3) - 1];
  const caption = hintCaption(lesson, rubric, level, attempted);
  const actions: Plan["actions"] = [{ type: "speak", text: caption }];
  if (
    lesson.widgetType === "cloze" &&
    lesson.sceneObjects.some((s) => s.id === "word-slot")
  )
    actions.push({ type: "highlight", targetId: "word-slot", durationMs: 500 });
  if (lesson.widgetType === "angle_sum" && hint.target === "full-turn-arc")
    actions.push({ type: "point_to", targetId: "angle-a", durationMs: 480 });
  actions.push(
    { type: "point_to", targetId: hint.target, durationMs: 640 },
    { type: "highlight", targetId: hint.target, durationMs: 540 },
  );
  if (lesson.widgetType === "angle_sum" && hint.target === "full-turn-arc") {
    const points = Array.from({ length: 25 }, (_, n) => {
      const t = (n * Math.PI) / 12 - Math.PI / 2;
      return { x: 0.5 + 0.48 * Math.cos(t), y: 0.5 + 0.48 * Math.sin(t) };
    });
    actions.push({
      type: "draw_path",
      targetId: hint.target,
      points,
      durationMs: 1100,
    });
  }
  const focus = lesson.sceneObjects.find((s) => s.id === hint.target);
  if (
    level === 2 &&
    lesson.widgetType === "sequence" &&
    focus?.capabilities.includes("ghost_drag")
  )
    actions.push({ type: "ghost_drag", targetId: focus.id, durationMs: 850 });
  if (
    level === 2 &&
    lesson.widgetType === "diagram_label" &&
    focus?.capabilities.includes("label") &&
    !namesSolution(focus.label, lesson, rubric)
  )
    actions.push({
      type: "label",
      targetId: focus.id,
      text: focus.label,
      durationMs: 850,
    });
  if (
    lesson.widgetType === "graph" &&
    lesson.sceneObjects.some((s) => s.id === "graph-frame")
  ) {
    if (level === 1)
      actions.push({
        type: "draw_path",
        targetId: "graph-frame",
        points: [
          { x: 28 / 246, y: 218 / 246 },
          { x: 145 / 246, y: 218 / 246 },
        ],
        durationMs: 820,
      });
    if (level === 2)
      actions.push({
        type: "set_expression",
        targetId: "graph-frame",
        text: "(x, y)",
        durationMs: 900,
      });
  }
  actions.push({ type: "pause_for_student" });
  const plan = {
    version: 1 as const,
    actionBatchId: crypto.randomUUID(),
    expectedRevision: revision,
    actions,
  };
  if (!validatePlan(plan, lesson, revision, caption, "LEARN"))
    throw Error("Invalid authored tutor plan");
  return plan;
}
