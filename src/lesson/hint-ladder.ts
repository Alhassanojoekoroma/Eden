import type { Action, Lesson, Mode, Snapshot } from "./contracts";
import type { Rubric } from "@/server/content";
import { namesSolution } from "./feedback";
import { sceneTargets } from "./scene";

export const examHintMessage = "No hints during an exam";
export const hintLevelOf = (s: Snapshot) => Math.max(0, Math.min(3, s.hintLevel ?? s.stepHints ?? s.hintCount));
export function asksForMore(action: Action) {
  return (action.kind === "hint" && action.again === true) ||
    (action.kind === "ask" && /\b(?:i\s+(?:don['’]?t|do not)\s+(?:get it|understand)|i['’]?m stuck)\b/i.test(action.text));
}

const questions: Record<Lesson["widgetType"], string> = {
  angle_sum: "Which marked sectors can you add before finding the missing angle?",
  fraction_shading: "Which number tells you how many equal parts to shade?",
  entry: "Which operation or rule connects the given information to the result?",
  cloze: "Which subject must the missing word agree with?",
  choice: "Which clue would rule out an option?",
  sequence: "Which event needs to happen first?",
  match: "Which property do the items in a pair share?",
  diagram_label: "Which feature of the marked part tells you its function?",
  graph: "Which coordinate tells you where to move horizontally?",
  abacus: "Which column represents the place named in the question?",
  balance: "Which operation can you apply to both sides first?",
  thermometer: "Which labelled mark is closest to the current reading?",
  circuit_lab: "Where could the conducting path be broken?",
  atom_balance: "Which element should you count on both sides first?",
};

export function substepFor(lesson: Lesson, rubric: Rubric) {
  if (rubric.substep) return rubric.substep;
  switch (lesson.widgetType) {
    case "angle_sum": return { question: "What is the sum of the marked angles?", answer: String(lesson.given.reduce((a, b) => a + b, 0)) };
    case "fraction_shading": return { question: "How many equal parts make the whole strip?", answer: String(lesson.parts) };
    case "graph": return { question: "How many points does this graph ask you to plot?", answer: String(lesson.points) };
    case "sequence": return { question: "How many items need to be put in order?", answer: String(lesson.tokens.length) };
    case "match": return { question: "How many pairs will you need?", answer: String(lesson.left.length) };
    case "circuit_lab": return { question: "What voltage does the source supply?", answer: String(lesson.volts) };
    default: return undefined;
  }
}

export function ladderHint(lesson: Lesson, rubric: Rubric, level: number, mode: Mode, state = "", allowSolution = true) {
  if (mode === "EXAM") return { text: examHintMessage };
  const substep = substepFor(lesson, rubric);
  const broad = "What is the question asking you to find?";
  const narrow = questions[lesson.widgetType];
  const practice = "Try the first operation on a simpler example. How could you check that step?";
  const key = rubric.expected[0];
  const label = lesson.widgetType === "choice" && lesson.optionIds
    ? lesson.options[lesson.optionIds.indexOf(key)] ?? key : key;
  let text = broad;
  if (level === 1) text = narrow;
  if (level === 2) text = substep?.question ?? practice;
  if (level >= 3) {
    const worked = substep ? `The intermediate result is ${substep.answer}. ` : "";
    text = mode === "LEARN" && allowSolution
      ? `${worked}The requested result is ${label}. How would you check it against the question?`
      : `${worked}Which step will take you from the given information to the result?`;
  }
  const canReveal = level >= 3 && mode === "LEARN" && allowSolution;
  if (text.length > 180 || (!canReveal && namesSolution(text, lesson, rubric))) {
    text = [narrow, practice, broad, "What will you try next?"].find((t) => !namesSolution(t, lesson, rubric)) ?? "Which step needs another look?";
  }
  const target = level > 0 && lesson.sceneObjects.find((t) => t.id === rubric.hints[Math.min(level, 3) - 1].target);
  const suitable = (t: Lesson["sceneObjects"][number]) => t.capabilities.includes("point_to") &&
    t.capabilities.includes("highlight") && (canReveal || !namesSolution(t.id + " " + t.label, lesson, rubric));
  const focus = level > 0 ? (target && suitable(target) ? target : lesson.sceneObjects.find(suitable)) : undefined;
  const action = focus && sceneTargets(lesson, state).some((t) => t.id === focus.id)
    ? { type: level === 1 ? "point" as const : "highlight" as const, targetId: focus.id } : undefined;
  const question = level >= 2 && substep && (canReveal || !namesSolution(substep.question, lesson, rubric))
    ? substep.question : undefined;
  return { text, action, substepPrompt: question };
}
