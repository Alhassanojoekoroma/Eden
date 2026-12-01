import assert from "node:assert/strict";
import { test } from "node:test";
import type { Lesson } from "../../src/lesson/contracts";
import { geometryVisual } from "../../src/lesson/geometry-visual";
const entry = (prompt:string) => ({widgetType:"entry", prompt}) as Lesson;
test("geometry uses only facts supplied by the question",()=>{
  assert.deepEqual(geometryVisual(entry("Two adjacent angles form a straight line. One is 65°. Find the other in degrees.")),{kind:"straight",known:65});
  assert.deepEqual(geometryVisual(entry("A rectangular garden is 8 m long and 5 m wide. Find its area in square metres.")),{kind:"rectangle",length:8,width:5});
  assert.equal(geometryVisual(entry("Find the area of a triangle.")),undefined);
});
