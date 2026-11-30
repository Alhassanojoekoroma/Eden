import assert from "node:assert/strict";
import { test } from "node:test";
import { effectiveBuddyMode, quietOffer, teachingStep, type BuddyMode } from "../../src/lesson/buddy";
import { emptyState, type Action, type Snapshot } from "../../src/lesson/contracts";
import { placePointer } from "../../src/components/scene-overlay";
import { transition } from "../../src/server/engine";
import { angles, fixtures } from "../../src/server/content";
import { namesSolution } from "../../src/lesson/feedback";
import { bank, courses } from "../../src/server/study-library";

function run(mode: BuddyMode, state: Snapshot, action: Action) {
  return transition(state, angles.lesson, angles.rubric, action, undefined, mode).outcome;
}
test("Quiet invites at two and three, honours dismissal on replay, and resets on a new question", () => {
  let state = emptyState("learner", "LEARN");
  for (const offer of [undefined, "hint", "steps"]) {
    const wrong = run("QUIET", state, { kind: "check", value: "40" });
    state = wrong.state;
    assert.equal(wrong.plan, undefined);
    assert.equal(state.hintCount, 0);
    assert.equal(quietOffer("QUIET", state), offer);
  }
  const accepted = run("QUIET", state, { kind: "hint", offer: "steps" });
  assert.ok(accepted.plan);
  assert.doesNotMatch(JSON.stringify(accepted.plan.actions), /\b50\b/);
  assert.equal(quietOffer("QUIET", accepted.state), undefined);
  const dismissed = run("QUIET", state, { kind: "dismiss_offer" });
  assert.equal(quietOffer("QUIET", run("QUIET", JSON.parse(JSON.stringify(dismissed.state)), {kind:"check", value:"41"}).state), undefined);
  const course = courses[0];
  const next = transition({ ...dismissed.state, stepPassed: true }, course.lesson, course.rubric, { kind: "advance" }, undefined, "QUIET");
  assert.equal(next.outcome.state.buddyOfferClosed, false);
  assert.equal(quietOffer("QUIET", next.outcome.state), undefined);
});

test("Off never issues or counts guidance and a stale browser cannot override the account setting", () => {
  let state = emptyState("learner", "LEARN");
  for (let i = 0; i < 6; i++) {
    const out = run("OFF", state, { kind: "check", value: "40" });
    state = out.state;
    assert.equal(out.plan, undefined);
    assert.equal(state.hintCount, 0);
    assert.equal(quietOffer("OFF", state), undefined);
  }
  assert.equal(effectiveBuddyMode("OFF", "GUIDED"), "OFF");
  for (const action of [{kind:"hint"}, {kind:"ask",text:"Help",via:"text"}, {kind:"worked"}] as Action[])
    assert.throws(() => run("OFF", state, action), /Turn on Buddy/);
  assert.ok(run("GUIDED", state, {kind:"check",value:"40"}).plan);
});

test("every interactive question maps its guidance to registered targets and an expected student action", () => {
  const all = [...fixtures, ...bank, ...courses.flatMap((c) => c.rubric.course!.steps)];
  const types = new Set();
  for (const { lesson, rubric } of all) {
    const out = transition({ ...emptyState("q","LEARN"), hintLevel: 1 }, lesson, rubric, {kind:"hint"}).outcome;
    const step = teachingStep(lesson, 1, out.plan!);
    assert.equal(step.questionId, lesson.id);
    assert.ok(step.expectedInteraction && step.explanation && step.targets.length, lesson.id);
    assert.ok(step.targets.every((id) => lesson.sceneObjects.some((t) => t.id === id)), lesson.id);
    assert.equal(namesSolution(step.explanation, lesson, rubric), false, lesson.id);
    types.add(lesson.widgetType);
  }
  assert.ok(types.size >= 14);
});

test("pointer placement stays beside the target, inside the viewport and clear of the active field", () => {
  const view = { x: 0, y: 100, width: 320, height: 440 }, target = { x: 120, y: 235, width: 70, height: 28 };
  const input = { x: 190, y: 200, width: 110, height: 100 };
  const p = placePointer(target, view, input)!;
  assert.equal(p.side, "left");
  assert.ok(p.x >= view.x && p.y >= view.y && p.x + 36 < target.x);
  assert.equal(placePointer({ ...target, y: -100 }, view), undefined);
});
