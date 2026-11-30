import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import publishedContract from "../../schemas/tutor_action.schema.json";
import {
  emptyState,
  eventSchema,
  lessonSchema,
  reduceInput,
} from "../../src/lesson/contracts";
import { planSchema, validatePlan } from "../../src/lesson/visual";
import { angles } from "../../src/server/content";
import { evaluate, independentWin, transition } from "../../src/server/engine";
import { authoredPlan, choosePlan } from "../../src/server/tutor";

const { lesson, rubric } = angles;
test("published tutor contract matches the executable schema", () => {
  const structure = Object.fromEntries(
    Object.entries(publishedContract).filter(
      ([key]) => key !== "$id" && key !== "description",
    ),
  );
  assert.deepEqual(structure, z.toJSONSchema(planSchema));
});
test("40° without a matched rule gets a hint and 50° earns a guided completion", () => {
  assert.equal(evaluate(lesson, rubric, "40"), false);
  const wrong = transition(emptyState("a", "LEARN"), lesson, rubric, {
    kind: "check",
    value: "40",
  });
  assert.equal(wrong.outcome.misconceptionId, undefined);
  assert.equal(wrong.outcome.eventType, "unmatched_wrong");
  assert.ok(wrong.outcome.plan);
  const result = transition(wrong.outcome.state, lesson, rubric, {
    kind: "check",
    value: "50",
  }).outcome;
  assert.equal(result.state.score, 1);
  assert.equal(independentWin(result.state), false);
  assert.match(result.explanation!, /310°/);
  assert.throws(() =>
    transition(result.state, lesson, rubric, { kind: "edit", value: "3" }),
  );
});
test("fresh correct work is independent and malformed entries are rejected", () => {
  const start = emptyState("a", "PRACTICE");
  assert.ok(
    independentWin(
      transition(start, lesson, rubric, { kind: "check", value: "50" }).outcome
        .state,
    ),
  );
  for (const value of ["", "-1", "3.5", "500", "no"])
    assert.throws(() => evaluate(lesson, rubric, value));
  assert.equal(reduceInput({ value: "40", revision: 2 }, "50").revision, 3);
});
test("exam edits withhold evaluation; the final submission closes the exam", () => {
  const start = emptyState("a", "EXAM");
  for (const kind of ["hint", "worked"] as const)
    assert.throws(
      () => transition(start, lesson, rubric, { kind }),
      /No hints during an exam/,
    );
  const edit = transition(start, lesson, rubric, {
    kind: "edit",
    value: "40",
  }).outcome;
  assert.equal(edit.feedback, undefined);
  assert.equal(edit.state.score, null);
  const final = transition(edit.state, lesson, rubric, {
    kind: "check",
    value: "40",
  }).outcome;
  assert.equal(final.state.completed, true);
  assert.equal(final.state.score, 0);
  assert.ok(final.explanation);
});
test("practice has one explicit hint; worked steps require two learn attempts", () => {
  const practice = transition(emptyState("a", "PRACTICE"), lesson, rubric, {
    kind: "check",
    value: "40",
  });
  assert.equal(practice.offerHint, false);
  const hint = transition(practice.outcome.state, lesson, rubric, {
    kind: "hint",
  });
  assert.throws(() =>
    transition(hint.outcome.state, lesson, rubric, { kind: "hint" }),
  );
  assert.throws(() =>
    transition(practice.outcome.state, lesson, rubric, { kind: "worked" }),
  );
  assert.throws(() =>
    transition(emptyState("a", "LEARN"), lesson, rubric, { kind: "worked" }),
  );
  assert.ok(
    transition(
      { ...emptyState("a", "LEARN"), submissions: 2 },
      lesson,
      rubric,
      { kind: "worked" },
    ).outcome.explanation,
  );
});
test("strict typed events, versioned lessons and mandatory scene anchors", () => {
  assert.equal(
    eventSchema.safeParse({
      eventId: crypto.randomUUID(),
      expectedRevision: 1,
      action: { kind: "hint" },
      mode: "LEARN",
    }).success,
    false,
  );
  for (const override of [
    { widgetType: "unknown" },
    { sceneObjects: [] },
    { given: [120, 120, 120, 20] },
  ])
    assert.equal(
      lessonSchema.safeParse({ ...lesson, ...override }).success,
      false,
    );
});
test("first visual clue uses a bounded arc, a single caption and yields", () => {
  const p = authoredPlan(lesson, rubric, 1, 2);
  assert.ok(validatePlan(p, lesson, 2, rubric.hints[0].caption, "LEARN"));
  assert.equal(p.actions.at(-1)?.type, "pause_for_student");
  assert.ok(p.actions.some((a) => a.type === "draw_path"));
  assert.doesNotMatch(JSON.stringify(p), /50°|answer key/);
});
test("reject stale, exam, unknown, excessive, arbitrary or answer-revealing cues", () => {
  const p = authoredPlan(lesson, rubric, 1, 2),
    caption = rubric.hints[0].caption;
  for (const [revision, mode] of [
    [1, "LEARN"],
    [2, "EXAM"],
  ] as const)
    assert.equal(validatePlan(p, lesson, revision, caption, mode), null);
  const bads = [
    { type: "point_to", targetId: "unknown", durationMs: 400 },
    { type: "point_to", targetId: "full-turn-arc", durationMs: 8000 },
    { type: "ghost_drag", targetId: "angle-a", durationMs: 500 },
    {
      type: "draw_path",
      targetId: "full-turn-arc",
      points: [
        { x: 1.1, y: 0 },
        { x: 1, y: 1 },
      ],
      durationMs: 400,
    },
    { type: "execute", text: "move focus" },
    {
      type: "set_expression",
      targetId: "answer-input",
      text: "50",
      durationMs: 300,
    },
  ];
  for (const a of bads)
    assert.equal(
      validatePlan(
        { ...p, actions: [p.actions[0], a, p.actions.at(-1)] },
        lesson,
        2,
        caption,
        "LEARN",
      ),
      null,
    );
  assert.equal(
    validatePlan(
      {
        ...p,
        actions: [{ type: "speak", text: "50°" }, ...p.actions.slice(1)],
      },
      lesson,
      2,
      caption,
      "LEARN",
    ),
    null,
  );
});
test("an unavailable or untrusted model falls back to exactly the authored clue", async () => {
  for (const provider of [
    {
      plan: async () => {
        throw Error("timeout");
      },
    },
    { plan: async () => ({ bad: true }) },
  ]) {
    const result = await choosePlan(lesson, rubric, 1, 2, "LEARN", provider);
    assert.equal(result.source, "static");
    assert.equal(result.plan.expectedRevision, 2);
  }
});

test("unresolved requests show a different worked problem and reserve the current solution for a passed step", () => {
  let state = emptyState("example", "LEARN");
  for (const value of ["40", "45"])
    state = transition(state, lesson, rubric, { kind: "check", value }).outcome
      .state;
  const example = transition(state, lesson, rubric, { kind: "worked" }).outcome;
  assert.match(example.explanation!, /different angle problem/);
  assert.doesNotMatch(example.explanation!, /50°|310°/);
  assert.equal(example.state.completed, false);
  const solved = transition(example.state, lesson, rubric, {
    kind: "check",
    value: "50",
  }).outcome;
  assert.equal(solved.explanation, rubric.explanation);
});
