import type { Rubric } from "@/server/content";
import type { Lesson, Mode } from "./contracts";
import { hintCaption, namesSolution } from "./feedback";
import { ladderHint } from "./hint-ladder";

export type BoardVisual =
  | { kind: "full-turn"; phase: "rule" | "apply" }
  | { kind: "full-turn"; phase: "known" | "remainder"; angles: readonly [number, number, number, number] }
  | { kind: "fraction-strip"; phase: "whole" | "shade" | "equivalent"; parts: number; shaded: number; notation?: string };
export type BoardStep = { title: string; text: string; writing?: string; visual?: BoardVisual };
export type BoardLesson = { label: string; prompt: string; passage?: string; steps: BoardStep[] };

function staysSeparate(step: BoardStep, lesson: Lesson, rubric: Rubric) {
  const visual = step.visual;
  const values = visual?.kind === "fraction-strip" ? [visual.parts, visual.shaded, visual.notation].join(" ") : "";
  return !namesSolution([step.text, step.writing, values].join(" "), lesson, rubric);
}

export function studyBoardFor(lesson: Lesson, rubric: Rubric, mode: Mode, review?: string): BoardLesson | undefined {
  if (mode === "EXAM") return;
  const common = { prompt: lesson.prompt, passage: lesson.passage };
  const steps: BoardStep[] = [];
  if (lesson.widgetType === "angle_sum") {
    const example = [[85, 120, 65, 90], [130, 70, 55, 105], [75, 115, 50, 120]]
      .find(([a,b,c,d]) => !namesSolution([a,b,c,d,360-d].join(" "), lesson, rubric));
    if (example) {
      const [a,b,c,missing] = example;
      const sum = a + b + c;
      steps.push(
        { title: "Start with the rule", text: "The angles around one point make a full turn.", writing: "Full turn = 360\u00b0", visual: { kind: "full-turn", phase: "rule" } },
        { title: "Try a similar problem", text: `In this example the three marked angles are ${a}, ${b} and ${c} degrees. Add them before looking for the missing angle.`, writing: `${a}\u00b0 + ${b}\u00b0 + ${c}\u00b0 = ${sum}\u00b0`, visual: { kind: "full-turn", phase: "known", angles: [a,b,c,missing] } },
        { title: "Find what is left", text: `Subtract the marked total from a full turn. In this example the missing angle is ${missing} degrees.`, writing: `360\u00b0 - ${sum}\u00b0 = ${missing}\u00b0`, visual: { kind: "full-turn", phase: "remainder", angles: [a,b,c,missing] } },
        { title: "Apply it to your question", text: "Add the angles marked on your diagram, then subtract their total from 360 degrees. Check that all the angles add up to one full turn.", visual: { kind: "full-turn", phase: "apply" } },
      );
    }
  }
  if (lesson.widgetType === "fraction_shading") {
    const target = Number(rubric.expected[0]);
    const pairs = [[2,5],[3,5],[4,5],[1,5],[1,4],[3,4],[3,8],[5,8],[7,8]].filter(([n,d]) => n !== target && d !== target && d !== lesson.parts && n * lesson.parts !== target * d);
    const example = pairs.map(([numerator, denominator]): BoardStep[] => {
      const decimal = numerator / denominator;
      return [
        { title: "Count the whole", text: `This example strip has ${denominator} equal parts. The bottom number counts all of them.`, writing: `Denominator = ${denominator}`, visual: { kind: "fraction-strip", phase: "whole", parts: denominator, shaded: 0 } },
        { title: "Shade the selected parts", text: `Shade ${numerator} parts. The top number counts the shaded parts.`, writing: `${numerator} shaded / ${denominator} total`, visual: { kind: "fraction-strip", phase: "shade", parts: denominator, shaded: numerator } },
        { title: "The same amount as a decimal", text: "Divide the top number by the bottom number. The decimal describes the same shaded amount.", writing: `${numerator}/${denominator} = ${decimal}`, visual: { kind: "fraction-strip", phase: "equivalent", parts: denominator, shaded: numerator, notation: String(decimal) } },
        { title: "Apply it to your strip", text: "Count all the equal parts first. Read the top number, then shade that many parts." },
      ];
    }).find((candidate) => candidate.every((step) => staysSeparate(step, lesson, rubric)));
    if (example) steps.push(...example);
  }
  if (lesson.widgetType === "entry" && ["number", "lowest_fraction"].includes(lesson.rule)
    && /\b(?:decimals?|tenths|hundredths)\b/i.test(lesson.title + " " + lesson.prompt)
    && /\b(?:fractions?|tenths|hundredths|place value|writing|write|express|convert)\b/i.test(lesson.title + " " + lesson.prompt)) {
    const sample = [4, 6, 3, 7, 9].map((shaded): BoardStep[] => [
      { title: "Make one whole", text: "Split one whole into ten equal parts. Each part is one tenth.", visual: { kind: "fraction-strip", phase: "whole", parts: 10, shaded: 0 } },
      { title: "Count the tenths", text: `The strip has ${shaded} shaded tenths. Write that count over ten.`, writing: `${shaded}/10`, visual: { kind: "fraction-strip", phase: "shade", parts: 10, shaded } },
      { title: "Write the decimal", text: "Put the tenths in the first place after the decimal point. The same parts stay shaded.", writing: `${shaded}/10 = 0.${shaded}`, visual: { kind: "fraction-strip", phase: "equivalent", parts: 10, shaded, notation: `0.${shaded}` } },
      { title: "Try your question", text: "Decide what counts as one whole. Then find the place value for each part." },
    ]).find((example) => example.every((step) => staysSeparate(step, lesson, rubric)));
    if (sample) steps.push(...sample);
  }
  const authoredExamples: Partial<Record<Lesson["widgetType"], BoardStep[]>> = {
    balance: [
      { title: "Keep both sides equal", text: "Whatever you do to one side of an equation, do the same thing to the other.", writing: "2x + 6 = 20" },
      { title: "Undo the addition", text: "Subtract six from both sides to leave just two lots of x on the left.", writing: "2x + 6 - 6 = 20 - 6  →  2x = 14" },
      { title: "Find one x and check", text: "Divide both sides by two. Check the example in the starting equation: twice seven plus six is twenty.", writing: "x = 7" },
    ],
    graph: [
      { title: "Read the coordinates in order", text: "A point has a horizontal coordinate first and a vertical coordinate second.", writing: "Point = (x, y)" },
      { title: "Plot a different point", text: "Starting at the origin, move four units left and two units up in this example.", writing: "(-4, 2)" },
      { title: "Check the plotted point", text: "Read its distance from the vertical axis first, then its distance from the horizontal axis. Repeat that check for the points in your question." },
    ],
    thermometer: [
      { title: "Find the size of one division", text: "In a different thermometer, there are five equal intervals between 20 and 30 degrees Celsius.", writing: "(30 - 20) ÷ 5 = 2°C per interval" },
      { title: "Count from a labelled mark", text: "In our example, the liquid ends three divisions above the mark labelled twenty.", writing: "20 + 3 × 2 = 26°C" },
      { title: "Use the scale in your question", text: "Find the value of one interval on your thermometer before you count from the nearest labelled mark." },
    ],
    circuit_lab: [
      { title: "Check the path before doing arithmetic", text: "For a simple circuit, an open switch breaks the path. Close the switch so current can flow." },
      { title: "Use a different circuit as an example", text: "In this example, a twelve-volt source drives current through a six-ohm resistor. Divide voltage by resistance.", writing: "I = V ÷ R = 12 ÷ 6 = 2 A" },
      { title: "Use the values in your circuit", text: "Use your given voltage and the resistor value. Change the resistance and compare what happens to the current." },
    ],
  };
  const alternative = authoredExamples[lesson.widgetType];
  if (!steps.length && alternative && alternative.every((step) => !namesSolution([step.title, step.text, step.writing].join(" "), lesson, rubric))) {
    steps.push(...alternative);
  }
  const workedExample = steps.length > 0;
  if (!workedExample) {
    const seen = new Set<string>();
    for (const [index, caption] of [
      hintCaption(lesson, rubric, 1),
      hintCaption(lesson, rubric, 2),
      ladderHint(lesson, rubric, 3, mode, "", false).text,
    ].entries()) {
      const text = caption.trim();
      if (!text || namesSolution(text, lesson, rubric) || seen.has(text)) continue;
      seen.add(text);
      steps.push({ title: ["Use the first clue", "Work through the next step", "Check your method"][index], text });
    }
    if (!steps.length) return;
  }
  if (review) steps.push({ title: "Review the solved question", text: review });
  return { ...common, label: workedExample ? "Worked example from this topic" : "Guided steps for this question", steps };
}
