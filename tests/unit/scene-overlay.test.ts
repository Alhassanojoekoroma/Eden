import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { overlayActions, OverlayMarks } from "../../src/components/scene-overlay";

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
