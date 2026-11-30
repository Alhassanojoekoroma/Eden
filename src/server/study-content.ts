import { z } from "zod";
import original from "../../docs/eden-handoff/EDEN_ORIGINAL_PRACTICE.json" with { type: "json" };
import { lessonSchema, validInput, type Lesson } from "@/lesson/contracts";
import {
  anchor,
  rubricSchema,
  validateFixture,
  type Fixture,
  type Rubric,
} from "./content";
import { evaluate } from "./engine";

const staging = z.object({
  schemaVersion: z.literal("1.0"),
  questionCount: z.int().positive(),
  passages: z.array(z.object({ id: z.string(), text: z.string().min(10) })),
  questions: z.array(
    z.object({
      id: z.string().regex(/^eden-original-\d{4}$/),
      level: z.enum(["NPSE", "BECE", "WASSCE"]),
      subject: z.string(),
      module: z.string().optional(),
      topic: z.string(),
      difficulty: z.enum(["foundation", "application", "challenge"]),
      type: z.enum([
        "numeric",
        "fraction",
        "single_choice",
        "ordering",
        "unordered_set",
        "ordered_pair",
        "ordered_coefficients",
        "short_text",
      ]),
      sourceType: z.literal("eden_original"),
      reviewStatus: z.literal("editorial_review_required"),
      prompt: z.string().min(5),
      explanation: z.string().min(5),
      hint: z.string().min(5),
      answer: z.union([z.string(), z.array(z.string())]),
      options: z
        .array(z.object({ id: z.string(), text: z.string() }))
        .optional(),
      tokens: z.array(z.string()).optional(),
      passageId: z.string().optional(),
      validation: z
        .object({
          requireReduced: z.boolean().optional(),
          caseSensitive: z.boolean().optional(),
          punctuationSensitive: z.boolean().optional(),
        })
        .optional(),
    }),
  ),
});
const input = staging.parse(original);
if (input.questionCount !== input.questions.length)
  throw Error("Starter question count mismatch");
export type Context = {
  track: string;
  subject: string;
  topic: string;
  module?: string;
};
export type StudyRow = Fixture & { position: number };
export const bank: StudyRow[] = [];
export const courses: StudyRow[] = [];
const unique = new Map<string, StudyRow>();
const prompts = new Set<string>();
export const slug = (v: string) =>
  v
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
type Widget = Lesson extends infer L
  ? L extends Lesson
    ? Omit<L, "id" | "version" | "title" | "prompt" | "sceneObjects">
    : never
  : never;
export function item(
  ctx: Context,
  id: string,
  prompt: string,
  widget: Widget,
  key: string,
  why: string,
  hint: string | [string,string,string],
  difficulty: "foundation" | "application" | "challenge" = "application",
  target = "focus-region",
) {
  const normalized = [ctx.track, ctx.subject, ctx.topic, prompt]
    .map(slug)
    .join("/");
  if (unique.has(id) || prompts.has(normalized))
    throw Error("Duplicate original exercise: " + id);
  const sceneObjects = [
    anchor("focus-region", "Exercise clue"),
    anchor("answer-input", "Your response"),
  ];
  if (widget.widgetType === "choice" && widget.chain)
    sceneObjects.push(
      anchor("energy-arrow", "Energy transfer from plant to consumer"),
    );
  if (widget.widgetType === "sequence" && widget.cycle)
    sceneObjects.push(anchor("cycle-stage", "Egg stage"));
  if (widget.widgetType === "graph")
    sceneObjects.push(
      anchor("graph-frame", "(x, y)", [
        "point_to",
        "draw_path",
        "set_expression",
      ]),
    );
  if (widget.widgetType === "fraction_shading")
    sceneObjects.push(anchor("equal-parts", "Equal parts"));
  const version = ["eden-original-0135", "eden-original-0153"].includes(id)
    ? 2
    : 1;
  const lesson = lessonSchema.parse({
    id,
    version,
    title: prompt,
    prompt,
    difficulty,
    module: ctx.module,
    ...widget,
    sceneObjects,
  });
  if (
    lesson.widgetType === "choice" &&
    (new Set(lesson.options).size !== lesson.options.length ||
      !validInput(lesson, key))
  )
    throw Error("Invalid options: " + id);
  const rubric: Rubric = {
    expected: [key],
    misconception: slug(ctx.topic).toUpperCase(),
    explanation: why,
    hints: [
      { caption: typeof hint === "string" ? hint : hint[0], target },
      { caption: typeof hint === "string" ? secondHint(lesson, ctx.topic) : hint[1], target },
      {
        caption: typeof hint === "string" ? "Check each part of your response against the question." : hint[2],
        target: "answer-input",
      },
    ],
  };
  const f = {
    ...ctx,
    topicId: slug(
      [ctx.track, ctx.subject, ctx.module, ctx.topic].filter(Boolean).join("-"),
    ),
    position: 100,
    source: "EDEN original · " + id + " · local editorial preview",
    lesson,
    rubric,
  };
  validateFixture(f);
  const witness =
    lesson.widgetType === "fraction_shading"
      ? "1".repeat(Number(key)) + "0".repeat(lesson.parts - Number(key))
      : key;
  if (!evaluate(lesson, rubric, witness))
    throw Error("Answer does not pass its own marking rule: " + id);
  prompts.add(normalized);
  unique.set(id, f);
  bank.push(f);
  return id;
}
function secondHint(l: Lesson, topic: string) {
  if (l.widgetType === "abacus")
    return "Read each digit with its column name. Keep a zero in every empty place.";
  if (l.widgetType === "balance")
    return "Undo the added term before you divide the coefficient of x.";
  if (l.widgetType === "sequence")
    return "Choose the beginning, then decide which stage or word can follow it.";
  if (l.widgetType === "graph")
    return "At an x-intercept the vertical coordinate is zero.";
  if (l.widgetType === "entry" && l.rule === "roots")
    return "Substitute each proposed root into the equation.";
  if (l.widgetType === "entry" && l.rule === "lowest_fraction")
    return "Can the numerator and denominator still be divided by the same whole number?";
  return (
    "Use the clue about " + topic.toLowerCase() + " to check your first choice."
  );
}
export function choice(
  ctx: Context,
  id: string,
  prompt: string,
  choices: string[],
  why: string,
  hint: string,
  difficulty: "foundation" | "application" | "challenge" = "application",
) {
  const opts = choices.map((label, i) => ({ label, id: "c" + i }));
  const split = [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % opts.length;
  const ordered = [...opts.slice(split), ...opts.slice(0, split)];
  return item(
    ctx,
    "eden-study-" + id,
    prompt,
    {
      widgetType: "choice",
      options: ordered.map((o) => o.label),
      optionIds: ordered.map((o) => o.id),
    },
    "c0",
    why,
    hint,
    difficulty,
  );
}
export const ref = (n: number) => "eden-original-" + String(n).padStart(4, "0");
export function makeCourse(
  ctx: Context,
  id: string,
  title: string,
  objective: string,
  recap: string,
  refs: (string | number)[],
  mixed = false,
) {
  const steps = refs.map((refId) => {
    const key = typeof refId === "number" ? ref(refId) : refId;
    const row = unique.get(key);
    if (
      !row ||
      row.track !== ctx.track ||
      (!mixed && row.subject !== ctx.subject)
    )
      throw Error("Bad course reference: " + id + " / " + key);
    return { lesson: row.lesson, rubric: row.rubric };
  });
  if (new Set(steps.map((s) => s.lesson.id)).size !== steps.length)
    throw Error("Repeated exercise in " + id);
  const lesson = {
    ...steps[0].lesson,
    id: (mixed ? "mix-" : "course-") + id,
    title,
    version: Math.max(...steps.map((s) => s.lesson.version)),
  };
  const rubric = rubricSchema.parse({
    ...steps[0].rubric,
    course: { objective, recap, steps },
  });
  if (courses.some((c) => c.lesson.id === lesson.id))
    throw Error("Repeated course: " + id);
  courses.push({
    ...ctx,
    topicId: slug(
      [ctx.track, ctx.subject, ctx.module, ctx.topic].filter(Boolean).join("-"),
    ),
    position: 100 + courses.length,
    source: "EDEN original guided sequence · " + id,
    lesson,
    rubric,
  });
}
for (const q of input.questions) {
  const ctx = {
    track: q.level,
    subject: q.subject === "Integrated Science" ? "Science" : q.subject,
    topic: q.topic,
    module: q.module,
  };
  let key = Array.isArray(q.answer) ? q.answer.join(",") : q.answer;
  let widget: Widget;
  if (q.type === "single_choice") {
    const opts = q.options!;
    widget = {
      widgetType: "choice",
      options: opts.map((o) => o.text),
      optionIds: opts.map((o) => o.id),
    };
  } else if (q.type === "ordering") {
    widget = {
      widgetType: "sequence",
      tokens: q.tokens!,
      cycle: q.id === ref(153),
    };
    key = (q.answer as string[]).map((x) => q.tokens!.indexOf(x)).join(",");
  } else {
    const rules = {
      numeric: "number",
      fraction: "lowest_fraction",
      short_text: "punctuation",
      unordered_set: "roots",
      ordered_pair: "pair",
      ordered_coefficients: "coefficients",
    } as const;
    const rule = rules[q.type];
    widget = {
      widgetType: "entry",
      rule,
      label: {
        number: "Your answer",
        lowest_fraction: "Fraction in lowest terms",
        punctuation: "Corrected sentence",
        roots: "Both roots, separated by a comma",
        pair: "Coordinates (x, y)",
        coefficients: "Coefficients, separated by commas",
      }[rule],
    };
  }
  if (q.id === ref(135) && widget.widgetType === "choice")
    widget.chain = ["Grass", "Grasshopper", "Frog"];
  if (q.passageId) {
    const passage = input.passages.find((p) => p.id === q.passageId);
    if (!passage) throw Error("Missing passage: " + q.id);
    widget.passage = passage.text;
  }
  // Clarify the intended relationship in two connectives items where other choices can join clauses.
  const prompt =
    q.id === ref(111)
      ? "Choose the word that shows contrast: I wanted to play, ___ it was raining."
      : q.id === ref(127)
        ? "Choose the connective that signals a consequence: The road was flooded. ___, we took another route."
        : q.prompt;
  item(
    ctx,
    q.id,
    prompt,
    widget,
    key,
    q.explanation,
    q.hint,
    q.difficulty,
    q.id === ref(135)
      ? "energy-arrow"
      : q.id === ref(153)
        ? "cycle-stage"
        : "focus-region",
  );
}
