import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { bank, courses } from "../../src/server/study-library";
import { revisionMock, mockReviewLink } from "../../src/server/revision-mock";
import { library } from "../../src/server/library";
import { mockLibrary } from "../../src/server/mock-content";
import { Widget } from "../../src/components/widget";
import { matchesAnswer, rational } from "../../src/lesson/answers";
import { validInput, emptyState } from "../../src/lesson/contracts";
import { authoredPlan } from "../../src/lesson/authored-plan";
import { evaluate, transition } from "../../src/server/engine";

test("every original bank and revision assessment item renders, marks and anchors all three authored hints", () => {
  for (const row of [...bank, ...revisionMock]) {
    const { lesson: l, rubric } = row;
    const html = renderToStaticMarkup(
      createElement(Widget, {
        lesson: l,
        value: "",
        confirmed: false,
        disabled: false,
        selected: "",
        onInspect() {},
        onChange() {},
      }),
    );
    assert.ok(html.length > 50, l.id);
    assert.equal(validInput(l, ""), false, l.id);
    const key =
      l.widgetType === "fraction_shading"
        ? "1".repeat(+rubric.expected[0]) +
          "0".repeat(l.parts - Number(rubric.expected[0]))
        : rubric.expected[0];
    assert.ok(evaluate(l, rubric, key), l.id);
    for (const [index, h] of rubric.hints.entries()) {
      assert.ok(
        html.includes('data-scene="' + h.target + '"'),
        l.id + " " + h.target,
      );
      assert.equal(
        authoredPlan(l, rubric, index + 1, 5).actions.at(-1)?.type,
        "pause_for_student",
      );
    }
  }
  assert.equal(
    bank.filter((r) => r.lesson.id.startsWith("eden-original-")).length,
    174,
  );
  const ids = new Set([...library, ...courses].map((r) => r.lesson.id));
  for (const m of [...mockLibrary, ...revisionMock]) {
    const id = mockReviewLink(m.lesson.id)?.split("?lesson=")[1] ?? "";
    assert.ok(ids.has(id), m.lesson.id + " recovery lesson " + id);
    assert.ok(!bank.some((b) => b.lesson.prompt === m.lesson.prompt));
  }
});
test("whole courses require distinct markable steps, ordered advancement, and a final eligible win", () => {
  for (const c of courses) {
    let state = emptyState("fixture", "LEARN");
    const steps = c.rubric.course!.steps;
    assert.ok(steps.length >= 3);
    assert.throws(() =>
      transition(state, c.lesson, c.rubric, { kind: "advance" }),
    );
    for (const [i, s] of steps.entries()) {
      const key =
        s.lesson.widgetType === "fraction_shading"
          ? "1".repeat(+s.rubric.expected[0]) +
            "0".repeat(s.lesson.parts - Number(s.rubric.expected[0]))
          : s.rubric.expected[0];
      const { outcome } = transition(state, c.lesson, c.rubric, {
        kind: "check",
        value: key,
      });
      assert.equal(outcome.explanation, s.rubric.explanation);
      assert.equal(outcome.state.completed, i === steps.length - 1);
      state = outcome.state;
      if (!state.completed)
        state = transition(state, c.lesson, c.rubric, { kind: "advance" })
          .outcome.state;
    }
    assert.equal(state.score, 1);
    assert.equal(state.submissions, steps.length);
  }
});
test("strict punctuation, exact decimal and rational notation, negatives, root order and coordinate order", () => {
  for (const n of [
    "",
    "1/0",
    "12,34",
    "0x50",
    "2e3",
    "Infinity",
    "5 kg",
    "1.2.3",
  ])
    assert.equal(rational(n), null, n);
  assert.ok(matchesAnswer("number", "400,000", "400000"));
  assert.ok(matchesAnswer("number", "−0.5", "-1/2"));
  assert.ok(matchesAnswer("number", "2/4", "0.5"));
  assert.ok(!matchesAnswer("number", "0.500000000001", "1/2"));
  assert.ok(matchesAnswer("lowest_fraction", " 3 / 4 ", "3/4"));
  for (const value of ["6/8", "0.75", "3/0"])
    assert.ok(!matchesAnswer("lowest_fraction", value, "3/4"));
  assert.ok(matchesAnswer("roots", "3, −3", "-3,3"));
  for (const value of ["3,3", "3,3,-3", "3", "three, -3"])
    assert.ok(!matchesAnswer("roots", value, "-3,3"));
  assert.ok(matchesAnswer("pair", "(-3, 2)", "-3,2"));
  assert.ok(!matchesAnswer("pair", "2,-3", "-3,2"));
  assert.ok(!matchesAnswer("coefficients", "4,2,4", "2,1,2"));
  for (const value of ["where is your book?", "Where is your book."])
    assert.ok(!matchesAnswer("punctuation", value, "Where is your book?"));
});
test("independent arithmetic checks for all supplied numerical questions and conservation for every supplied equation", () => {
  const nums = (s: string) =>
    [
      ...s
        .replace(/(?<=\d),(?=\d{3}\b)/g, "")
        .replaceAll("−", "-")
        .matchAll(/-?\d+/g),
    ].map((x) => Number(x[0]));
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  for (const f of bank.filter((r) =>
    r.lesson.id.startsWith("eden-original-"),
  )) {
    const i = Number(f.lesson.id.slice(-4)),
      text = f.lesson.prompt,
      n = nums(text),
      expected = f.rubric.expected[0];
    let answer: number | string | undefined;
    if (i <= 6) {
      const pos = [
        "ones",
        "tens",
        "hundreds",
        "thousands",
        "ten-thousands",
        "hundred-thousands",
        "millions",
      ].findLastIndex((p) => text.includes("the " + p + " place"));
      answer = (Math.floor(n[0] / 10 ** pos) % 10) * 10 ** pos;
    } else if (i <= 12) answer = Math.round(n[0] / n[1]) * n[1];
    else if (i <= 18) {
      const g = gcd(n[0], n[1]);
      answer = n[0] / g + "/" + n[1] / g;
    } else if (i <= 26) answer = (n[0] * n[1]) / 100;
    else if (i <= 32) answer = 180 - n[0];
    else if (i <= 42)
      answer = text.includes("perimeter") ? 2 * (n[0] + n[1]) : n[0] * n[1];
    else if (i <= 47) answer = n.reduce(gcd);
    else if (i <= 52) answer = n[1] - n[0];
    else if (i <= 56) answer = n.reduce((a, b) => a * b, 1);
    else if (i <= 66) answer = (n[2] - n[1]) / n[0];
    else if (i <= 72) answer = Math.hypot(n[0], n[1]);
    else if (i <= 77) answer = n[0] * n[2] + n[1];
    else if (i <= 87) {
      const roots = expected.split(",").map(Number);
      assert.equal(roots[0] + roots[1], Math.abs(n[0]));
      assert.equal(roots[0] * roots[1], n[1]);
    } else if (i <= 93) answer = n.join(",");
    else if (i <= 98) answer = n[0] + n[1] * (n[2] - 1);
    else if (i <= 103) answer = 2 * n[3] - n[2];
    if (answer !== undefined)
      assert.equal(String(answer), expected, f.lesson.id);
  }
  const equations = [
    [[{ H: 2 }, { O: 2 }], [{ H: 2, O: 1 }]],
    [[{ N: 2 }, { H: 2 }], [{ N: 1, H: 3 }]],
    [
      [{ C: 1, H: 4 }, { O: 2 }],
      [
        { C: 1, O: 2 },
        { H: 2, O: 1 },
      ],
    ],
    [[{ Mg: 1 }, { O: 2 }], [{ Mg: 1, O: 1 }]],
  ] as Record<string, number>[][][];
  for (const [i, sides] of equations.entries()) {
    const key = bank
      .find((f) => f.lesson.id.endsWith(String(166 + i)))!
      .rubric.expected[0].split(",")
      .map(Number);
    let j = 0;
    const count = sides.map((side) => {
      const totals: Record<string, number> = {};
      for (const formula of side) {
        const c = key[j++];
        for (const [el, n] of Object.entries(formula))
          totals[el] = (totals[el] || 0) + c * n;
      }
      return totals;
    });
    assert.deepEqual(count[0], count[1]);
    assert.equal(key.reduce(gcd), 1);
  }
});
