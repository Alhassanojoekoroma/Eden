import { z } from "zod";
import {
  lessonSchema,
  validInput,
  type Lesson,
  type Capability,
} from "@/lesson/contracts";
import original from "../../examples/angles_around_point.lesson.json" with { type: "json" };

const hint = z.strictObject({
  caption: z.string().min(1).max(180),
  target: z.string(),
});
export const stepRubricSchema = z.strictObject({
  expected: z.array(z.string()).min(1),
  misconception: z.string(),
  substep: z.strictObject({ question: z.string().min(1).max(160), answer: z.string().min(1).max(80) }).optional(),
  detectionRules: z.array(z.strictObject({
    answer: z.string().min(1),
    misconceptionId: z.string().min(1),
  })).optional(),
  hints: z.array(hint).length(3),
  explanation: z.string(),
});
export const rubricSchema = stepRubricSchema.extend({
  course: z
    .strictObject({
      objective: z.string().min(5),
      recap: z.string().min(5),
      steps: z
        .array(
          z.strictObject({ lesson: lessonSchema, rubric: stepRubricSchema }),
        )
        .min(3)
        .max(12),
    })
    .optional(),
});
export type Rubric = z.infer<typeof rubricSchema>;
export type Fixture = {
  lesson: Lesson;
  rubric: Rubric;
  track: string;
  subject: string;
  topicId: string;
  topic: string;
  source: string;
};
export function validateFixture(f: Fixture) {
  const lesson = lessonSchema.parse(f.lesson);
  const rubric = rubricSchema.parse(f.rubric);
  for (const h of rubric.hints) {
    const anchor = lesson.sceneObjects.find((obj) => obj.id === h.target);
    if (
      !anchor?.capabilities.includes("point_to") ||
      !anchor.capabilities.includes("highlight")
    )
      throw Error("Invalid hint target");
  }
  if (
    lesson.widgetType === "angle_sum" &&
    String(360 - lesson.given.reduce((a, b) => a + b, 0)) !== rubric.expected[0]
  )
    throw Error("Angle key mismatch");
  if (
    lesson.widgetType === "fraction_shading" &&
    (!/^\d+$/.test(rubric.expected[0]) ||
      Number(rubric.expected[0]) > lesson.parts)
  )
    throw Error("Fraction key out of bounds");
  if (
    lesson.widgetType === "cloze" &&
    !rubric.expected.every((answer) => lesson.options.includes(answer))
  )
    throw Error("Cloze key missing from choices");
  if (
    ["choice", "sequence", "diagram_label", "match", "graph"].includes(
      lesson.widgetType,
    ) &&
    !rubric.expected.every((answer) => validInput(lesson, answer))
  )
    throw Error("Rubric answers must be valid widget input.");
  return f;
}
export const anchor = (
  id: string,
  label: string,
  capabilities: Capability[] = ["point_to", "highlight", "outline"],
) => ({ id, label, role: "diagram-object", capabilities });

export const angles = validateFixture({
  track: original.examTrack,
  subject: original.subject,
  topic: original.topic,
  topicId: "bece-geometry",
  source: "Original EDEN handoff, angles_around_point.lesson.json",
  lesson: lessonSchema.parse({
    id: original.id,
    version: original.version,
    title: "Angles around a point",
    prompt: "Find the missing angle.",
    widgetType: "angle_sum",
    given: original.content.givenAnglesDegrees,
    sceneObjects: original.sceneObjects,
  }),
  rubric: {
    expected: [String(original.validator.correctDegrees)],
    misconception: original.validator.misconceptionCode,
    hints: [
      { caption: "These angles make a full turn.", target: "full-turn-arc" },
      {
        caption: "What do the four known angles add up to?",
        target: "angle-a",
      },
      {
        caption: "The known angles total 310°. What is left of 360°?",
        target: "full-turn-arc",
      },
    ],
    explanation:
      "60° + 70° + 80° + 100° = 310°. A full turn is 360°, so the missing angle is 360° − 310° = 50°.",
  },
});
const fractions = validateFixture({
  track: "NPSE",
  subject: "Mathematics",
  topic: "Equal parts",
  topicId: "npse-fractions",
  source: "Original EDEN development exercise, Equal parts",
  lesson: lessonSchema.parse({
    id: "lesson-npse-fractions-001",
    version: 1,
    title: "Shading fractions",
    prompt: "Shade three quarters of the strip.",
    widgetType: "fraction_shading",
    parts: 4,
    sceneObjects: [
      anchor("equal-parts", "Four equal parts"),
      anchor("answer-input", "Shaded parts"),
    ],
  }),
  rubric: {
    expected: ["3"],
    misconception: "FRACTION_PART_COUNT",
    hints: [
      { caption: "Look at the four equal parts.", target: "equal-parts" },
      {
        caption: "Each part is one quarter. How many do you need?",
        target: "equal-parts",
      },
      { caption: "Count the parts you have shaded.", target: "answer-input" },
    ],
    explanation:
      "Each equal part is one quarter. Shading any three of the four shows three quarters.",
  },
});

function english(
  track: string,
  topicId: string,
  title: string,
  before: string,
  after: string,
  options: string[],
  expected: string,
  hints: Rubric["hints"],
  explanation: string,
) {
  return validateFixture({
    track,
    subject: "English",
    topic: title,
    topicId,
    source: "Original EDEN development exercise, " + title,
    lesson: lessonSchema.parse({
      id: "lesson-" + topicId + "-001",
      version: 1,
      title,
      prompt: "Choose the present-tense verb.",
      widgetType: "cloze",
      before,
      after,
      options,
      sceneObjects: [
        anchor("subject-word", "Sentence subject"),
        anchor("time-clue", "Rest of sentence"),
        anchor("answer-input", "Verb choices"),
      ],
    }),
    rubric: {
      expected: [expected],
      misconception: "SUBJECT_VERB_AGREEMENT",
      hints,
      explanation,
    },
  });
}
const everydayVerbs = english(
  "NPSE",
  "npse-verbs",
  "Everyday verbs",
  "She",
  "to school every day.",
  ["go", "goes", "going"],
  "goes",
  [
    { caption: "Who is doing the action?", target: "subject-word" },
    { caption: "Every day tells us this is a habit.", target: "time-clue" },
    { caption: "Which verb form agrees with she?", target: "answer-input" },
  ],
  "She is singular. In the simple present, go becomes goes: She goes to school every day.",
);
const agreement = english(
  "WASSCE",
  "wassce-agreement",
  "Agreement with neither…nor",
  "Neither the assistants nor the supervisor",
  "available today.",
  ["are", "is", "be"],
  "is",
  [
    { caption: "Find the subject closest to the gap.", target: "subject-word" },
    {
      caption: "Is the supervisor one person or several?",
      target: "subject-word",
    },
    {
      caption: "Choose a verb that agrees with supervisor.",
      target: "answer-input",
    },
  ],
  "With neither…nor, the verb agrees with the nearer subject. The supervisor is singular, so the sentence takes is.",
);

export const fixtures: Fixture[] = [
  angles,
  fractions,
  everydayVerbs,
  agreement,
];
