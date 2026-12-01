import type { Lesson } from "./contracts";
import { fractionWidget } from "./fraction-widget";
import { geometryVisual } from "./geometry-visual";
import type { SceneTarget } from "./widget-base";

export function sceneTargets(lesson: Lesson, state: string): SceneTarget[] {
  const targets = new Map<string, SceneTarget>(lesson.sceneObjects.map((item) =>
    [item.id, { id: item.id, kind: item.role, label: item.label }]));
  targets.set("lesson.question", { id: "lesson.question", kind: "question", label: "Question" });
  targets.set("lesson.check", { id: "lesson.check", kind: "button", label: "Check answer" });
  const visual = geometryVisual(lesson);
  if (visual) {
    targets.set("geometry.known", { id: "geometry.known", kind: "diagram", label: visual.kind === "straight" ? "Given angle" : "Length" });
    targets.set("geometry.partner", { id: "geometry.partner", kind: "diagram", label: visual.kind === "straight" ? "Other angle" : "Width" });
  }
  if (lesson.widgetType === "fraction_shading") {
    for (const target of fractionWidget.targets({ parts: lesson.parts }, state)) targets.set(target.id, target);
  }
  return [...targets.values()];
}
