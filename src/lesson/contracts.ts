import { z } from "zod";
import { buddyModeSchema } from "./buddy";
import { wellFormed } from "./answers";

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
  difficulty: z.enum(["foundation", "application", "challenge"]).optional(),
  module: z.string().optional(),
  passage: z.string().max(1800).optional(),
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
  subjectText: z.string().min(1).max(80).optional(),
  after: z.string(),
  options: z.array(z.string().min(1)).min(2).max(6),
});
const choices = z.array(z.string().min(1).max(120)).min(2).max(8);
const choice = z.strictObject({
  ...common,
  widgetType: z.literal("choice"),
  options: choices,
  chain: z.tuple([z.string(), z.string(), z.string()]).optional(),
  optionIds: z.array(z.string().min(1).max(12)).optional(),
});
const sequence = z.strictObject({
  ...common,
  widgetType: z.literal("sequence"),
  tokens: choices,
  cycle: z.boolean().optional(),
});
const labels = z.strictObject({
  ...common,
  widgetType: z.literal("diagram_label"),
  diagram: z.enum(["plant", "water", "circuit", "cell"]),
  focus: z.int().min(0).max(2),
  options: choices,
});
const matching = z.strictObject({
  ...common,
  widgetType: z.literal("match"),
  left: choices,
  options: choices,
});
const graph = z.strictObject({
  ...common,
  widgetType: z.literal("graph"),
  maximum: z.int().min(3).max(10),
  points: z.int().min(1).max(2),
  quadratic: z.tuple([z.int(), z.int(), z.int()]).optional(),
});
const entry = z.strictObject({
  ...common,
  widgetType: z.literal("entry"),
  rule: z.enum([
    "number",
    "lowest_fraction",
    "roots",
    "pair",
    "coefficients",
    "punctuation",
  ]),
  label: z.string().min(1),
  unit: z.string().optional(),
});
const abacus = z.strictObject({
  ...common,
  widgetType: z.literal("abacus"),
  start: z.string().regex(/^\d{7}$/),
  focus: z.int().min(0).max(6),
});
const balance = z.strictObject({
  ...common,
  widgetType: z.literal("balance"),
  coefficient: z.int().min(2).max(12),
  offset: z.int().min(1).max(30),
  right: z.int().min(1).max(150),
});
const thermometer = z.strictObject({ ...common, widgetType:z.literal("thermometer"), start:z.int().min(0).max(50) });
const circuitLab = z.strictObject({ ...common, widgetType:z.literal("circuit_lab"), volts:z.int().min(1).max(12) });
const atomBalance = z.strictObject({ ...common, widgetType:z.literal("atom_balance"), reaction:z.enum(["water","magnesia","rust"]) });
export const lessonSchema = z
  .discriminatedUnion("widgetType", [
    angle,
    fraction,
    cloze,
    choice,
    sequence,
    labels,
    matching,
    graph,
    entry,
    abacus,
    balance,
    thermometer, circuitLab, atomBalance,
  ])
  .superRefine((value, ctx) => {
    const ids = new Set(value.sceneObjects.map((item) => item.id));
    if (
      value.widgetType === "cloze" &&
      value.subjectText &&
      !value.before.endsWith(value.subjectText)
    )
      ctx.addIssue({
        code: "custom",
        message: "The named subject must be present before the word gap.",
      });
    if (
      value.widgetType === "choice" &&
      value.optionIds &&
      (value.optionIds.length !== value.options.length ||
        new Set(value.optionIds).size !== value.optionIds.length)
    )
      ctx.addIssue({
        code: "custom",
        message: "Every choice needs one unique stable ID.",
      });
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
          : value.widgetType === "cloze"
            ? ["subject-word", "time-clue", "answer-input"]
            : ["focus-region", "answer-input"];
    if (
      value.widgetType === "match" &&
      value.left.length !== value.options.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Match lists need the same length.",
      });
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
  z.strictObject({ kind: z.literal("advance") }),
  z.strictObject({ kind: z.literal("restart") }),
  z.strictObject({ kind: z.literal("hint"), again: z.literal(true).optional(), offer: z.enum(["hint", "steps"]).optional() }),
  z.strictObject({ kind: z.literal("dismiss_offer") }),
  z.strictObject({ kind: z.literal("substep"), value: z.string().trim().min(1).max(80) }),
  z.strictObject({ kind: z.literal("worked") }),
  z.strictObject({
    kind: z.literal("ask"),
    text: z.string().trim().min(1).max(240),
    via: z.enum(["text", "voice"]),
  }),
]);
export const eventSchema = z.strictObject({
  buddyMode: buddyModeSchema.optional(),
  eventId: z.uuid(),
  expectedRevision: z.int().nonnegative(),
  action: editSchema,
});
const subjectCodeSchema = z.string().min(1).max(60);
export const trackCodeSchema = z.enum(["NPSE", "BECE", "WASSCE"]);
export const startingCheckSchema = z.strictObject({
  intent: z.literal("starting-check"),
  trackCode: trackCodeSchema,
  subjectCode: subjectCodeSchema,
});
export type StartingCheck = z.infer<typeof startingCheckSchema>;
export const startSchema = z.strictObject({
  lessonVersionId: z.string().min(1).max(100),
  mode: modeSchema,
  key: z.uuid(),
}).or(startingCheckSchema);
export type Action = z.infer<typeof editSchema>;
export const gradeSchema = z.strictObject({
  correct: z.boolean(),
  misconceptionId: z.string().min(1).optional(),
});
export type Grade = z.infer<typeof gradeSchema>;
export type StudentEvent = z.infer<typeof eventSchema>;
export const privacyVersion = "2026-11-v1";
export const profileSchema = z.strictObject({
  trackCode: trackCodeSchema,
  subjectCode: subjectCodeSchema,
  topicId: z.string().max(100),
  experience: z.enum(["STARTING", "REVISING"]),
  consent: z.literal(true),
  audioEnabled: z.boolean().optional(),
  subjectCodes: z.array(subjectCodeSchema).min(1).optional(),
  displayName: z.string().trim().max(40).optional(),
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
    lessons: {
      id: string;
      lessonId: string;
      title: string;
      preview: boolean;
      position: number;
    }[];
  }[];
}[];
export type Snapshot = {
  id: string;
  mode: Mode;
  revision: number;
  answer: string;
  stepIndex?: number;
  stepPassed?: boolean;
  priorSubmissions?: number;
  stepHints?: number;
  hintLevel?: number;
  maxHintLevel?: number;
  buddyOfferClosed?: boolean;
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
  if (lesson.widgetType === "entry")
    return draft ? input.length <= 80 : wellFormed(lesson.rule, input);
  if (lesson.widgetType === "thermometer") return /^(?:0|[1-9]\d?)$/.test(input) && Number(input) <= 50;
  if (lesson.widgetType === "circuit_lab") return /^[01],(?:2|4|8)$/.test(input);
  if (lesson.widgetType === "atom_balance") return /^[1-6],[1-6],[1-6]$/.test(input);
  if (lesson.widgetType === "abacus") return /^\d{7}$/.test(input);
  if (lesson.widgetType === "balance")
    return draft
      ? ["subtract", "subtract,divide"].includes(input)
      : input === "subtract,divide";
  if (lesson.widgetType === "choice" && lesson.optionIds)
    return lesson.optionIds.includes(input);
  if (
    ["cloze", "choice", "diagram_label"].includes(lesson.widgetType) &&
    "options" in lesson
  )
    return lesson.options.includes(input);
  if (lesson.widgetType === "sequence" || lesson.widgetType === "match") {
    const indices = input.split(","),
      count =
        lesson.widgetType === "sequence"
          ? lesson.tokens.length
          : lesson.left.length;
    if (indices.length > count || (!draft && indices.length !== count))
      return false;
    const chosen = indices.filter((i) => i !== "_");
    return (
      (lesson.widgetType !== "match" || indices.length === count) &&
      (draft || chosen.length === count) &&
      (lesson.widgetType !== "sequence" || chosen.length === indices.length) &&
      new Set(chosen).size === chosen.length &&
      chosen.every((i) => /^[0-7]$/.test(i) && Number(i) < count)
    );
  }
  if (lesson.widgetType === "graph") {
    const points = input.split("|");
    return (
      points.length <= lesson.points &&
      (draft || points.length === lesson.points) &&
      points.every(
        (p) =>
          /^\d{1,2},\d{1,2}$/.test(p) &&
          p.split(",").every((n) => Number(n) <= lesson.maximum),
      )
    );
  }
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
