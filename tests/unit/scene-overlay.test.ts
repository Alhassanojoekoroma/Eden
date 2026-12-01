import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buddyMarkerSize, overlayActions, OverlayMarks } from "../../src/components/scene-overlay";

test("floating Buddy size adapts to phone, tablet and desktop viewports", () => {
  for (const [width, height, min, max] of [
    [320, 640, 48, 64],
    [390, 844, 48, 64],
    [768, 1024, 64, 80],
    [1024, 768, 64, 80],
    [1440, 900, 80, 96],
  ]) {
    const size = buddyMarkerSize(width, height);
    assert.ok(size >= min && size <= max, `${width}x${height} returned ${size}px`);
  }
});

test("the overlay ignores unknown targets and draws a ring on a registered part", () => {
  const id = "fraction.part.1", warnings: string[] = [];
  let markup = "";
  const actions = overlayActions((target) => target === id, (cue) => {
    markup = cue ? renderToStaticMarkup(createElement(OverlayMarks, {
      cue, boxes: [{ x: 12, y: 16, width: 65, height: 40 }],
    })) : "";
  }, (target) => warnings.push(target));
  actions.point("missing");
  assert.equal(markup, "");
  actions.highlight([id], "ring");
  assert.match(markup, /data-ring="fraction\.part\.1"/);
  const known = markup;
  actions.connect(id, "gone");
  assert.equal(markup, known);
  assert.deepEqual(warnings, ["missing", "gone"]);
  actions.clear();
  assert.equal(markup, "");
});
