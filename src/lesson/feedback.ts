import type { Lesson } from "./contracts";
import type { Rubric } from "@/server/content";
import { atomTotals } from "./science";
import { fractionWidget } from "./fraction-widget";
import { matchesAnswer, rational } from "./answers";

type Observation = { text: string; code?: string };

export const correctFeedback: Record<Lesson["widgetType"], string> = {
  angle_sum: "Your angle completes the full turn.",
  fraction_shading: "Your shaded parts represent the requested fraction.",
  cloze: "Your word fits the sentence.",
  sequence: "You put the steps in the required order.",
  match: "You matched each item to its partner.",
  graph: "Your plotted points satisfy the question.",
  diagram_label: "You identified the marked part.",
  choice: "Your choice fits the clues in the question.",
  entry: "Your response matches the required result.",
  abacus: "You represented the value in the correct columns.",
  balance: "Your operations kept both sides equal.",
  thermometer: "Your thermometer shows the requested temperature.",
  circuit_lab: "Your switch and resistance produce the required current.",
  atom_balance:
    "Your coefficients conserve each element in the smallest whole-number ratio.",
};

// Describe what the submitted widget state proves. A wrong answer alone does
// not establish how the learner arrived at it.
export function wrongAnswer(
  lesson: Lesson,
  rubric: Rubric,
  answer: string,
): Observation {
  const matched = rubric.detectionRules?.find((rule) =>
    lesson.widgetType === "entry"
      ? matchesAnswer(lesson.rule, answer, rule.answer)
      : rule.answer.trim().toLowerCase() === answer.trim().toLowerCase(),
  );
  if (matched) return { code: matched.misconceptionId, text: "Check that step against the question." };
  switch (lesson.widgetType) {
    case "angle_sum": {
      const subtotal = lesson.given.reduce((sum, angle) => sum + angle, 0);
      const total = subtotal + Number(answer);
      return {
        ...(Number(answer) === subtotal && { code: "MISSING_ANGLE_SUM_ERROR" }),
        text: `With your angle, the sectors total ${total}°. Compare that with a full turn.`,
      };
    }
    case "fraction_shading": {
      const count = [...answer].filter((part) => part === "1").length;
      return {
        code: fractionWidget.grade({ parts: lesson.parts, numerator: Number(rubric.expected[0]) }, answer).misconceptionId,
        text: `You shaded ${count} of ${lesson.parts} equal parts. Compare your shaded count with the requested numerator.`,
      };
    }
    case "thermometer":
      return {
        text: `Your thermometer reads ${Number(answer)} °C, ${Number(answer) > Number(rubric.expected[0]) ? "above" : "below"} the requested temperature.`,
      };
    case "circuit_lab": {
      const [closed, resistance] = answer.split(",").map(Number);
      return closed
        ? {
            text: `Your closed circuit carries ${lesson.volts / resistance} A with ${resistance} Ω of resistance.`,
          }
        : {
            code: "CIRCUIT_OPEN",
            text: "Your open switch breaks the conducting path.",
          };
    }
    case "atom_balance": {
      const row = atomTotals(
        lesson.reaction,
        answer.split(",").map(Number),
      ).find((r) => r.left !== r.right);
      return row
        ? {
            code: "ATOM_COUNT",
            text: `For ${row.element}, your coefficients give ${row.left} atoms on the left and ${row.right} on the right.`,
          }
        : {
            code: "COEFFICIENT_RATIO",
            text: "Your atom counts balance. Check whether all three coefficients share a factor.",
          };
    }
    case "entry":
      if (
        lesson.rule === "lowest_fraction" &&
        rubric.expected.some((key) => matchesAnswer("number", answer, key))
      ) {
        return {
          code: "FRACTION_NOT_REDUCED",
          text: "Your fraction has the right value, but the numerator and denominator still share a factor.",
        };
      }
      break;
  }
  return { text: "I’m unsure which step went wrong." };
}

// Examples are separate problems. Withhold a template if its worked numbers
// overlap the current solution. Other widgets keep their authored hint ladder.
export function analogousExample(
  lesson: Lesson,
  rubric: Rubric,
): string | undefined {
  if (lesson.widgetType === "angle_sum") {
    const key = Number(rubric.expected[0]);
    const example = [
      [90, 100, 80, 90],
      [110, 80, 100, 70],
      [120, 60, 100, 80],
    ].find((numbers) => !numbers.includes(key) && 360 - numbers[3] !== key);
    if (!example) return;
    const [a, b, c, remainder] = example;
    return `A different angle problem: three sectors measure ${a}°, ${b}° and ${c}°. They total ${360 - remainder}°. Subtract that total from 360° to find the fourth sector, ${remainder}°. Try the same method on your diagram.`;
  }
  if (lesson.widgetType === "fraction_shading") {
    const target = Number(rubric.expected[0]);
    const pair = [
      [2, 5],
      [3, 7],
      [1, 4],
    ].find(
      ([n, d]) =>
        n !== target && d !== lesson.parts && n * lesson.parts !== target * d,
    );
    if (pair)
      return `A different strip has ${pair[1]} equal parts. To show ${pair[0]}/${pair[1]}, shade ${pair[0]} parts. On your strip, first identify the whole, then count the parts you need.`;
  }
}

function words(text: string) {
  return (
    " " +
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim() +
    " "
  );
}

export function namesSolution(text: string, lesson: Lesson, rubric: Rubric) {
  const tokens = words(text);
  if (
    lesson.widgetType === "angle_sum" ||
    lesson.widgetType === "thermometer" ||
    (lesson.widgetType === "entry" &&
      ["number", "lowest_fraction"].includes(lesson.rule))
  ) {
    const values = text.match(/[+−-]?\d+(?:[.,]\d+)*(?:\s*\/\s*\d+)?/g) ?? [];
    return rubric.expected.some((key) => {
      const expected = rational(key);
      return (
        expected &&
        values.some((value) => {
          const v = rational(value);
          return v && v[0] * expected[1] === expected[0] * v[1];
        })
      );
    });
  }
  const labels = rubric.expected.flatMap((key) => {
    if (lesson.widgetType === "choice" && lesson.optionIds)
      return [key, lesson.options[lesson.optionIds.indexOf(key)] ?? key];
    return [key];
  });
  return labels.some((label) => label.trim() && tokens.includes(words(label)));
}

const strategies: Record<Lesson["widgetType"], string> = {
  angle_sum: "Add the marked sectors and compare the sum with a full turn.",
  fraction_shading:
    "Compare the shaded count with the top number and the total parts with the bottom number.",
  cloze:
    "Read both sides of the gap. Which word fits the subject and the time of the action?",
  sequence: "Which event must happen before another can begin?",
  match: "Compare one pair at a time. What relationship connects them?",
  graph: "Read the horizontal coordinate first, then the vertical coordinate.",
  diagram_label:
    "Look at the marked part. Which option describes its function?",
  choice: "Find one clue in the question and use it to rule out an option.",
  entry:
    "Identify what the question asks for and check your result against the original conditions.",
  abacus:
    "Read the value of each column, beginning with the highlighted place.",
  balance: "Apply the same operation to both sides and check what stays equal.",
  thermometer:
    "Locate the nearest labelled mark and count the smaller divisions from it.",
  circuit_lab:
    "Trace the conducting path, then compare the current before and after changing resistance.",
  atom_balance:
    "Compare the two columns one element at a time. What changes when you adjust a coefficient?",
};

export function safeMethod(lesson: Lesson, rubric: Rubric): string {
  const candidates = [
    analogousExample(lesson, rubric),
    strategies[lesson.widgetType],
    "Work backwards from what the question asks. Check each step against the given information.",
    "Break the task into smaller steps and check each against the prompt.",
  ];
  return candidates.find((text) => text && !namesSolution(text, lesson, rubric)) ?? "Review your working.";
}

export function hintCaption(
  lesson: Lesson,
  rubric: Rubric,
  level: number,
  attempted?: string,
) {
  const hint = rubric.hints[Math.min(Math.max(level, 1), 3) - 1].caption;
  if (level === 1 && attempted && lesson.widgetType === "circuit_lab")
    return attempted.startsWith("0,")
      ? "Trace the loop and look for the break before changing the resistor."
      : "Compare the resistance and current with the values in the question.";
  if (level === 1 && attempted && lesson.widgetType === "thermometer")
    return "Count the small divisions from the nearest labelled mark.";
  if (
    level === 1 &&
    attempted &&
    lesson.widgetType === "entry" &&
    lesson.rule === "lowest_fraction" &&
    rubric.expected.some((key) => matchesAnswer("number", attempted, key))
  )
    return "Find the greatest common factor and divide both parts by it.";
  // A declarative clue on its own can leave an unrecognised error without a next step.
  const needsStrategy =
    level === 1 &&
    attempted &&
    !hint.includes("?") &&
    /^(?:the|this|these|it|angles|volume)\b/i.test(hint) &&
    !wrongAnswer(lesson, rubric, attempted).code;
  return namesSolution(hint, lesson, rubric) || needsStrategy
    ? strategies[lesson.widgetType]
    : hint;
}
