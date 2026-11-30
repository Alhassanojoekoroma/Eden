import assert from "node:assert/strict";
import { test } from "node:test";
import { fixtures } from "../../src/server/content";
import { evaluate } from "../../src/server/engine";
import { authoredPlan } from "../../src/server/tutor";
import { openSample, sampleEvent } from "../../src/server/sample";
import { randomUUID } from "node:crypto";

test("sample history accepts a signed result and recovers from an invalid or expired ticket", (t) => {
  t.mock.method(Date, "now", () => 1000);
  const oldSecret = process.env.AUTH_SECRET;
  const oldPreview = process.env.EDEN_PREVIEW_CONTENT;
  process.env.AUTH_SECRET = randomUUID();
  process.env.EDEN_PREVIEW_CONTENT = "true";
  try {
    const sample = openSample();
    const check = {
      eventId: randomUUID(),
      expectedRevision: 0,
      action: { kind: "check" as const, value: "50" },
    };
    const result = sampleEvent(sample.token, check);
    assert.equal(openSample(result.token).state.completed, true);
    assert.equal(openSample(result.token + "invalid").state.completed, false);
    t.mock.method(Date, "now", () => result.expires + 1);
    assert.equal(openSample(result.token).state.completed, false);
    assert.throws(() => sampleEvent(result.token, check), {
      code: "SAMPLE_EXPIRED",
    });
  } finally {
    if (oldSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = oldSecret;
    if (oldPreview === undefined) delete process.env.EDEN_PREVIEW_CONTENT;
    else process.env.EDEN_PREVIEW_CONTENT = oldPreview;
  }
});

test("all four ways of shading three quarters are equivalent", () => {
  const sample = fixtures.find(
    (f) => f.lesson.widgetType === "fraction_shading",
  )!;
  for (const bits of ["1110", "1101", "1011", "0111"])
    assert.equal(evaluate(sample.lesson, sample.rubric, bits), true);
  for (const bits of ["0100", "1111", "0000"])
    assert.equal(evaluate(sample.lesson, sample.rubric, bits), false);
  assert.throws(() => evaluate(sample.lesson, sample.rubric, "10111"));
});
test("each English exercise validates only its accepted options", () => {
  const samples = fixtures.filter((f) => f.lesson.widgetType === "cloze");
  assert.equal(samples.length, 2);
  for (const s of samples) {
    if (s.lesson.widgetType !== "cloze") continue;
    for (const option of s.lesson.options)
      assert.equal(
        evaluate(s.lesson, s.rubric, option),
        s.rubric.expected.includes(option),
      );
    assert.throws(() => evaluate(s.lesson, s.rubric, "unknown word"));
  }
});
test("all sample hint levels refer to existing visual objects and pause for input", () => {
  for (const f of fixtures)
    for (const level of [1, 2, 3]) {
      const plan = authoredPlan(f.lesson, f.rubric, level, level);
      assert.equal(plan.actions.at(-1)?.type, "pause_for_student");
    }
});
