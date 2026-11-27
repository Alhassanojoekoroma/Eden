import type { Lesson } from "./contracts";
import { type Plan, validatePlan } from "./visual";
import type { Rubric } from "@/server/content";

export function authoredPlan(
  lesson: Lesson,
  rubric: Rubric,
  level: number,
  revision: number,
  attempted?: string,
): Plan {
  const hint = rubric.hints[Math.min(Math.max(level, 1), 3) - 1];
  let caption = hint.caption;
  if (attempted && level === 1 && lesson.widgetType === "circuit_lab")
    caption = attempted.startsWith("0,") ? "The switch leaves a gap. Trace the loop and look for the break before changing the resistor." : "The path is complete. Compare the resistance and current with the values in the question.";
  if (attempted && level === 1 && lesson.widgetType === "thermometer")
    caption = Number(attempted) > Number(rubric.expected[0]) ? "Your reading is above the requested mark. Count down from the nearest numbered line." : "Your reading is below the requested mark. Count up from the nearest numbered line.";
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
    focus?.capabilities.includes("label")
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
