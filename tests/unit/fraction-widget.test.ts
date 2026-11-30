import assert from "node:assert/strict";
import { test } from "node:test";
import { fractionWidget as widget } from "../../src/lesson/fraction-widget";

test("fraction grade accepts saved bit strings and starts unanswered even for zero", () => {
  const params = widget.paramsSchema.parse({ parts: 4, numerator: 3 });
  assert.deepEqual(widget.grade(params, widget.initialState(params)), { correct: false });
  assert.deepEqual(widget.grade(params, "1011"), { correct: true });
  assert.deepEqual(widget.grade(params, "1000"), { correct: false, misconceptionId: "FRACTION_PART_COUNT" });
  assert.deepEqual(widget.grade(params, "1100"), { correct: false });
  assert.equal(widget.grade({ parts: 4, numerator: 0 }, "").correct, false);
  assert.equal(widget.grade({ parts: 4, numerator: 0 }, "0000").correct, true);
});

test("each fraction part keeps its target ID and reports its current shading", () => {
  const params = { parts: 3 };
  const parts = (bits: string) => widget.targets(params, bits).filter((t) => t.kind === "part");
  const targets = parts("010");
  assert.deepEqual(targets.map((t) => t.id), ["fraction.part.1", "fraction.part.2", "fraction.part.3"]);
  assert.deepEqual(targets.map((t) => t.value), [false, true, false]);
  assert.deepEqual(parts("").map((t) => t.id), targets.map((t) => t.id));
  assert.equal(widget.describe(params, "010"), "1 of 3 shaded");
});
