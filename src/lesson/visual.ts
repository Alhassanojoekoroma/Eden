import { z } from "zod";
import { type Lesson } from "./contracts";

const target = {
  targetId: z.string().min(1).max(72),
  durationMs: z.int().min(100).max(2400),
};
const point = z.strictObject({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});
export const planSchema = z.strictObject({
  version: z.literal(1).optional(),
  actionBatchId: z.string().min(1).max(80),
  expectedRevision: z.int().nonnegative(),
  actions: z
    .array(
      z.discriminatedUnion("type", [
        z.strictObject({
          type: z.literal("speak"),
          text: z.string().min(1).max(180),
        }),
        z.strictObject({
          type: z.enum(["point_to", "highlight", "outline", "ghost_drag"]),
          ...target,
        }),
        z.strictObject({
          type: z.enum(["label", "set_expression"]),
          ...target,
          text: z.string().min(1).max(80),
        }),
        z.strictObject({
          type: z.literal("draw_path"),
          ...target,
          points: z.array(point).min(2).max(30),
        }),
        z.strictObject({ type: z.literal("pause_for_student") }),
      ]),
    )
    .min(3)
    .max(9),
});
export type Plan = z.infer<typeof planSchema>;
export type VisualAction = Extract<
  Plan["actions"][number],
  { targetId: string }
>;
export function validatePlan(
  raw: unknown,
  lesson: Lesson,
  revision: number,
  caption: string,
  mode: string,
): Plan | null {
  const parsed = planSchema.safeParse(raw);
  if (!parsed.success || mode === "EXAM") return null;
  const plan = parsed.data;
  if (
    plan.expectedRevision !== revision ||
    plan.actions[0].type !== "speak" ||
    plan.actions.at(-1)?.type !== "pause_for_student"
  )
    return null;
  let duration = 0;
  for (const [index, a] of plan.actions.entries()) {
    if (a.type === "speak") {
      if (index !== 0 || a.text !== caption) return null;
      continue;
    }
    if (a.type === "pause_for_student") {
      if (index !== plan.actions.length - 1) return null;
      continue;
    }
    const target = lesson.sceneObjects.find((obj) => obj.id === a.targetId);
    if (!target?.capabilities.includes(a.type)) return null;
    if ("text" in a && a.text !== target.label) return null;
    duration += a.durationMs;
  }
  return duration <= 6000 ? plan : null;
}
