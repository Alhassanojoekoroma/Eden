import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseFractionTopic, fractionPath } from "../../src/tutor/fraction-path";
import { findLesson, lessonById } from "../../src/tutor/lessons";
import { validateLesson } from "../../src/tutor/board";

test("broad fraction requests require a choice, each specific lesson validates and resolves by title", () => {
  assert.equal(chooseFractionTopic("Can we study fractions?"), true);
  assert.equal(chooseFractionTopic("fraction"), true);
  for (const item of fractionPath) {
    const lesson = lessonById(item.id)!;
    assert.equal(chooseFractionTopic(lesson.topic), false);
    const valid = validateLesson(lesson);
    assert.ok(valid.ok,valid.ok ? "" : valid.errors.join(", "));
    assert.equal(lesson.steps.filter(step => step.do === "ask").length, 2);
    assert.equal(findLesson(lesson.level,lesson.subject,lesson.topic,{exactClass:true})?.id,lesson.id);
  }
});
