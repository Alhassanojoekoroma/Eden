import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyState, type Action, type Snapshot } from "../../src/lesson/contracts";
import { ladderHint } from "../../src/lesson/hint-ladder";
import { ladderPlan } from "../../src/lesson/authored-plan";
import type { Lesson } from "../../src/lesson/contracts";
import { angles } from "../../src/server/content";
import { transition } from "../../src/server/engine";
import { changeMock, mockInput } from "../../src/server/mocks";

const check = (s: Snapshot, action: Action) => transition(s, angles.lesson, angles.rubric, action).outcome;
test("the first hint asks one question and failed checks or requests for more increase the level once", () => {
  let out = check(emptyState("q", "LEARN"), { kind: "hint" });
  assert.equal(out.state.hintLevel, 0);
  assert.deepEqual(out.plan?.actions.map((a) => a.type), ["speak", "pause_for_student"]);
  for (const [i, action] of ([
    { kind: "check", value: "37" }, { kind: "ask", text: "I don’t get it", via: "text" },
    { kind: "hint", again: true }, { kind: "hint", again: true },
  ] as Action[]).entries()) {
    out = check(JSON.parse(JSON.stringify(out.state)), action);
    assert.equal(out.state.hintLevel, Math.min(3, i + 1));
    if (i === 0) assert.ok(out.plan?.actions.some((a) => a.type === "point_to"));
  }
});

test("the server grades the intermediate value before lowering the level", () => {
  const start = { ...emptyState("q", "LEARN"), hintLevel: 2 };
  const wrong = check(start, { kind: "substep", value: "100" });
  assert.equal(wrong.substepCorrect, false);
  assert.equal(wrong.state.hintLevel, 3);
  const right = check(wrong.state, { kind: "substep", value: "310" });
  assert.equal(right.substepCorrect, true);
  assert.equal(right.state.hintLevel, 2);
  assert.equal(right.state.submissions, 0);
  assert.equal(right.state.completed, false);
});

test("an advanced question resets its level and previous assistance", () => {
  const step = { lesson: angles.lesson, rubric: angles.rubric };
  const rubric = { ...angles.rubric, course: { objective: "Work on angles", recap: "Review", steps: [step, step, step] } };
  const s = { ...emptyState("q", "LEARN"), stepPassed: true, hintLevel: 3, maxHintLevel: 3 };
  const out = transition(s, angles.lesson, rubric, { kind: "advance" }).outcome;
  assert.equal(out.state.hintLevel, 0);
  assert.equal(out.state.maxHintLevel, 0);
  assert.equal(out.state.stepIndex, 1);
});

test("the final value is available only at level three in learn mode, including all serialized tutor actions", () => {
  for (const mode of ["LEARN", "PRACTICE"] as const) {
    for (const level of [0, 1, 2, 3]) {
      const out = check({ ...emptyState("q", mode), hintLevel: level }, { kind: "hint" });
      assert.equal(/\b50\b/.test(JSON.stringify([out.plan?.actions, out.substepPrompt])), level === 3 && mode === "LEARN");
    }
  }
  const worked = check({ ...emptyState("q", "LEARN"), submissions: 3, hintLevel: 3 }, { kind: "worked" });
  assert.doesNotMatch(worked.explanation!, /\b50\b/);
});

test("exam and timed mock servers reject tutor actions with the fixed exam message", async () => {
  assert.deepEqual(ladderHint(angles.lesson, angles.rubric, 3, "EXAM"), { text: "No hints during an exam" });
  for (const action of [{ kind: "hint" }, { kind: "worked" }, { kind: "substep", value: "310" },
    { kind: "ask", text: "I don't get it", via: "text" }] as Action[]) {
    assert.throws(() => check(emptyState("exam", "EXAM"), action), { message: "No hints during an exam" });
    await assert.rejects(changeMock("learner", "mock", mockInput.parse(action)), { message: "No hints during an exam" });
  }
});

test("graph ladder keeps authored coordinate cues without revealing the requested point", () => {
  const graph: Lesson = {
    id: "graph-test", version: 1, title: "Plot coordinates", prompt: "Plot the requested point.",
    widgetType: "graph", maximum: 6, points: 1,
    sceneObjects: [{ id: "graph-frame", label: "(x, y)", role: "graph", capabilities: ["point_to", "highlight", "draw_path", "set_expression"] }],
  };
  const rubric = { ...angles.rubric, expected: ["2,3"] };
  const first = ladderPlan(graph, rubric, 1, 1, "LEARN", "", undefined, false);
  const second = ladderPlan(graph, rubric, 2, 2, "LEARN", "", undefined, false);
  assert.ok(first.actions.some((action) => action.type === "draw_path"));
  assert.ok(second.actions.some((action) => action.type === "set_expression" && action.text === "(x, y)"));
  assert.doesNotMatch(JSON.stringify([first.actions, second.actions]), /2,3/);
});
