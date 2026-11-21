import type { Lesson, Mode } from "@/lesson/contracts";
import { type Plan, validatePlan } from "@/lesson/visual";
import type { Rubric } from "./content";
import { AppError } from "./errors";

export type TutorObservation = {
  widget: Lesson["widgetType"];
  mode: Mode;
  revision: number;
  misconception: string;
  caption: string;
  suggested: Plan;
  allowedObjects: Lesson["sceneObjects"];
};
export interface TutorProvider {
  plan(observation: TutorObservation): Promise<unknown>;
}

export function authoredPlan(
  lesson: Lesson,
  rubric: Rubric,
  level: number,
  revision: number,
): Plan {
  const hint = rubric.hints[Math.min(Math.max(level, 1), 3) - 1];
  const actions: Plan["actions"] = [{ type: "speak", text: hint.caption }];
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
  if (!validatePlan(plan, lesson, revision, hint.caption, "LEARN"))
    throw Error("Invalid authored tutor plan");
  return plan;
}

// A model can select among reviewed cues only. No free-form child-facing text or private history.
export const structuredProvider: TutorProvider = {
  async plan(observation) {
    const {
      TUTOR_ENDPOINT: endpoint,
      TUTOR_API_KEY: key,
      TUTOR_MODEL: model,
    } = process.env;
    if (!endpoint || !key || !model || new URL(endpoint).protocol !== "https:")
      throw Error("Provider unavailable");
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(1800),
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
      },
      body: JSON.stringify({
        model,
        max_tokens: 520,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Return the suggested JSON plan. You may shorten its visual sequence. Retain the exact caption, revision and closing pause. Use only the listed objects.",
          },
          { role: "user", content: JSON.stringify(observation) },
        ],
      }),
    });
    if (!response.ok) throw Error("Provider unavailable");
    const body = await response.json();
    const output = body.choices?.[0]?.message?.content;
    if (typeof output !== "string" || output.length > 8000)
      throw Error("Invalid provider response");
    return JSON.parse(output);
  },
};

export async function choosePlan(
  lesson: Lesson,
  rubric: Rubric,
  level: number,
  revision: number,
  mode: Mode,
  provider?: TutorProvider,
) {
  if (mode === "EXAM")
    throw new AppError(
      "TUTOR_DISABLED",
      403,
      "Hints are unavailable in an exam.",
    );
  const suggested = authoredPlan(lesson, rubric, level, revision);
  const caption = rubric.hints[Math.min(level, 3) - 1].caption;
  if (provider) {
    try {
      const raw = await provider.plan({
        widget: lesson.widgetType,
        mode,
        revision,
        misconception: rubric.misconception,
        caption,
        suggested,
        allowedObjects: lesson.sceneObjects,
      });
      const result = validatePlan(raw, lesson, revision, caption, mode);
      // Geometry and symbolic labels must match the authored meaning, including exact paths.
      if (
        result &&
        result.actions.every((a) =>
          suggested.actions.some((s) => sameCue(a, s)),
        )
      )
        return { plan: result, source: "model" as const };
    } catch {
      /* A timeout, invalid plan or provider outage always yields the authored guidance. */
    }
  }
  return { plan: suggested, source: "static" as const };
}
function sameCue(a: Plan["actions"][number], b: Plan["actions"][number]) {
  if (a.type !== b.type) return false;
  if ("targetId" in a && "targetId" in b && a.targetId !== b.targetId)
    return false;
  if ("points" in a && "points" in b)
    return JSON.stringify(a.points) === JSON.stringify(b.points);
  return true;
}
