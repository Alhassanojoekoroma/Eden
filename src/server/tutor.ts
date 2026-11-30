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

export { authoredPlan } from "@/lesson/authored-plan";
import { authoredPlan } from "@/lesson/authored-plan";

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
  const spoken = suggested.actions[0];
  const caption = spoken.type === "speak" ? spoken.text : "";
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
