import { z } from "zod";

export const capability = z.enum([
  "point_to",
  "highlight",
  "outline",
  "draw_path",
  "ghost_drag",
  "label",
  "set_expression",
]);
export const sceneObject = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]{1,70}$/),
  label: z.string().min(1),
  role: z.string().min(1),
  description: z.string().optional(),
  capabilities: z.array(capability).min(1),
});
const common = {
  id: z.string(),
  version: z.int().positive(),
  title: z.string(),
  prompt: z.string(),
  sceneObjects: z.array(sceneObject).min(1).max(20),
};
const angle = z.strictObject({
  ...common,
  widgetType: z.literal("angle_sum"),
  given: z.array(z.int().min(1).max(359)).length(4),
});
const fraction = z.strictObject({
  ...common,
  widgetType: z.literal("fraction_shading"),
  parts: z.int().min(2).max(8),
});
const cloze = z.strictObject({
  ...common,
  widgetType: z.literal("cloze"),
  before: z.string(),
  after: z.string(),
  options: z.array(z.string().min(1)).min(2).max(6),
});
export const lessonSchema = z
  .discriminatedUnion("widgetType", [angle, fraction, cloze])
  .superRefine((value, ctx) => {
    const ids = new Set(value.sceneObjects.map((item) => item.id));
    const required =
      value.widgetType === "angle_sum"
        ? [
            "full-turn-arc",
            "angle-a",
            "angle-b",
            "angle-c",
            "angle-d",
            "angle-unknown",
            "answer-input",
          ]
        : value.widgetType === "fraction_shading"
          ? ["equal-parts", "answer-input"]
          : ["subject-word", "time-clue", "answer-input"];
    if (
      ids.size !== value.sceneObjects.length ||
      required.some((id) => !ids.has(id))
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Scene targets must be unique and include every widget anchor.",
      });
    if (
      value.widgetType === "angle_sum" &&
      value.given.reduce((sum, n) => sum + n, 0) >= 360
    )
      ctx.addIssue({
        code: "custom",
        message: "The missing angle must be positive.",
      });
  });
export type Lesson = z.infer<typeof lessonSchema>;
export type Capability = z.infer<typeof capability>;
export const modeSchema = z.enum(["LEARN", "PRACTICE", "EXAM"]);
export type Mode = z.infer<typeof modeSchema>;
export const editSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("edit"), value: z.string().max(80) }),
  z.strictObject({
    kind: z.literal("check"),
    value: z.string().min(1).max(80),
  }),
  z.strictObject({ kind: z.literal("hint") }),
  z.strictObject({ kind: z.literal("worked") }),
]);
export const eventSchema = z.strictObject({
  eventId: z.uuid(),
  expectedRevision: z.int().nonnegative(),
  action: editSchema,
});
export const startSchema = z.strictObject({
  lessonVersionId: z.string().min(1).max(100),
  mode: modeSchema,
  key: z.uuid(),
});
export type Action = z.infer<typeof editSchema>;
export type StudentEvent = z.infer<typeof eventSchema>;
export const privacyVersion = "2026-11-v1";
export const profileSchema = z.strictObject({
  trackCode: z.enum(["NPSE", "BECE", "WASSCE"]),
  subjectCode: z.string().max(30),
  topicId: z.string().max(100),
  experience: z.enum(["STARTING", "REVISING"]),
  consent: z.literal(true),
});
export type ProfileInput = z.infer<typeof profileSchema>;
export type Catalogue = {
  code: string;
  name: string;
  topics: {
    id: string;
    title: string;
    subjectCode: string;
    subject: string;
    lessons: { id: string; title: string; preview: boolean }[];
  }[];
}[];
export type Snapshot = {
  id: string;
  mode: Mode;
  revision: number;
  answer: string;
  submissions: number;
  hintCount: number;
  worked: boolean;
  completed: boolean;
  score: number | null;
};
export const emptyState = (id: string, mode: Mode): Snapshot => ({
  id,
  mode,
  revision: 0,
  answer: "",
  submissions: 0,
  hintCount: 0,
  worked: false,
  completed: false,
  score: null,
});

export function validInput(lesson: Lesson, input: string, draft = false) {
  if (draft && input === "") return true;
  if (lesson.widgetType === "cloze") return lesson.options.includes(input);
  if (lesson.widgetType === "fraction_shading")
    return new RegExp("^[01]{" + lesson.parts + "}$").test(input);
  return /^\d{1,3}$/.test(input) && Number(input) <= 360;
}

// Local revisions cancel playback immediately, including before a draft reaches the server.
export function reduceInput(
  state: { value: string; revision: number },
  value: string,
) {
  return { value, revision: state.revision + 1 };
}
