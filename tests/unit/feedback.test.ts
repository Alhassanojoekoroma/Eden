import assert from "node:assert/strict";
import { test } from "node:test";
import {
  wrongAnswer,
  hintCaption,
  namesSolution,
} from "../../src/lesson/feedback";
import { angles, fixtures } from "../../src/server/content";
import { bank } from "../../src/server/study-library";
import { emptyState } from "../../src/lesson/contracts";
import { transition } from "../../src/server/engine";
test("feedback describes observed geometry and admits an unknown reasoning error", () => {
  assert.match(wrongAnswer(angles.lesson, angles.rubric, "40").text, /350°/);
  const grammar = fixtures.find((s) => s.lesson.widgetType === "cloze")!;
  const wrong = transition(
    emptyState("q", "LEARN"),
    grammar.lesson,
    grammar.rubric,
    {
      kind: "check",
      value:
        grammar.lesson.widgetType === "cloze"
          ? grammar.lesson.options.find(
              (v) => !grammar.rubric.expected.includes(v),
            )!
          : "",
    },
  ).outcome;
  assert.equal(wrong.misconception, undefined);
  const clue = {
    ...grammar.rubric,
    hints: grammar.rubric.hints.map((h) => ({
      ...h,
      caption: "This is a sentence about a daily habit.",
    })),
  };
  assert.match(
    hintCaption(grammar.lesson, clue, 1, wrong.state.answer),
    /Which word/,
  );
  assert.match(
    wrongAnswer(grammar.lesson, grammar.rubric, wrong.state.answer).text,
    /unsure/,
  );
});
test("unresolved hints with equivalent fractions or a correct option label fall back to a method", () => {
  const numeric = bank.find(
    (s) => s.lesson.widgetType === "entry" && s.lesson.rule === "number",
  )!;
  const fraction = {
    ...numeric.rubric,
    expected: ["1/2"],
    hints: numeric.rubric.hints.map((h) => ({
      ...h,
      caption: "The answer is 0.50.",
    })),
  };
  assert.equal(
    namesSolution("The answer is 0.50.", numeric.lesson, fraction),
    true,
  );
  for (const level of [1, 2, 3])
    assert.doesNotMatch(
      hintCaption(numeric.lesson, fraction, level),
      /0.50|1\/2/,
    );
  const choice = bank.find(
    (s) => s.lesson.widgetType === "choice" && s.lesson.optionIds,
  )!;
  if (choice.lesson.widgetType !== "choice") throw Error("Expected a choice");
  const label =
    choice.lesson.options[
      choice.lesson.optionIds!.indexOf(choice.rubric.expected[0])
    ];
  assert.equal(
    namesSolution("Select " + label + ".", choice.lesson, choice.rubric),
    true,
  );
  const unresolved = transition(
    { ...emptyState("q", "LEARN"), submissions: 2 },
    choice.lesson,
    choice.rubric,
    { kind: "worked" },
  );
  assert.ok(unresolved.outcome.explanation);
  assert.equal(namesSolution(unresolved.outcome.explanation, choice.lesson, choice.rubric), false);
  assert.equal(unresolved.offerHint, false);
});

test("equivalent unreduced fractions receive a specific next step", () => {
  const item = bank.find(
    (s) =>
      s.lesson.widgetType === "entry" &&
      s.lesson.rule === "lowest_fraction" &&
      s.rubric.expected[0] === "3/4",
  )!;
  assert.equal(
    wrongAnswer(item.lesson, item.rubric, "6/8").code,
    "FRACTION_NOT_REDUCED",
  );
  assert.match(
    hintCaption(item.lesson, item.rubric, 1, "6/8"),
    /divide both parts/i,
  );
  assert.equal(wrongAnswer(item.lesson, item.rubric, "1/8").code, undefined);
});

test("Show method after two wrong checks cannot disclose the current solution anywhere in the response", () => {
  const item = bank.find((s) => s.lesson.widgetType === "entry" && s.lesson.rule === "number")!;
  const key = "73291";
  const rubric = {
    ...item.rubric, course: undefined, expected: [key], explanation: "The result is " + key,
    hints: item.rubric.hints.map((h) => ({ ...h, caption: key, target: "answer-" + key })),
  };
  let state = emptyState("question", "LEARN");
  for (const value of ["21", "22"])
    state = transition(state, item.lesson, rubric, { kind: "check", value }).outcome.state;
  const response = transition(state, item.lesson, rubric, { kind: "worked" });
  assert.ok(response.outcome.explanation);
  assert.equal(response.offerHint, false);
  assert.doesNotMatch(JSON.stringify(response), new RegExp(key));
});

test("a wrong answer without a matching rule logs unmatched_wrong and has no diagnosis", () => {
  const item = bank.find((s) => s.lesson.widgetType === "entry" && s.lesson.rule === "number")!;
  const rubric = { ...item.rubric, course: undefined, expected: ["75"], detectionRules: [
    { answer: "25", misconceptionId: "OMITTED_TERM" },
  ] };
  const check = (value: string) => transition(emptyState("q", "LEARN"), item.lesson, rubric, { kind: "check", value }).outcome;
  const unmatched = check("24");
  assert.equal(unmatched.eventType, "unmatched_wrong");
  assert.equal(Object.hasOwn(unmatched, "misconceptionId"), false);
  assert.equal(Object.hasOwn(unmatched, "misconception"), false);
  assert.equal(check("25").misconceptionId, "OMITTED_TERM");
});
