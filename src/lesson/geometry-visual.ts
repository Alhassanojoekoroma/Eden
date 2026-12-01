import type { Lesson } from "./contracts";

// Only depict facts explicitly present in a supported prompt; never calculate the missing answer.
export function geometryVisual(lesson: Lesson) {
  if (lesson.widgetType !== "entry") return;
  const angle = /^Two adjacent angles form a straight line\. One is (\d{1,3})°\. Find the other in degrees\.$/i.exec(lesson.prompt);
  if (angle && Number(angle[1]) > 0 && Number(angle[1]) < 180)
    return { kind: "straight" as const, known: Number(angle[1]) };
  const rectangle = /^A rectangular garden is (\d+(?:\.\d+)?) m long and (\d+(?:\.\d+)?) m wide\. Find its area in square metres\.$/i.exec(lesson.prompt);
  if (rectangle && Number(rectangle[1]) > 0 && Number(rectangle[2]) > 0)
    return { kind: "rectangle" as const, length: Number(rectangle[1]), width: Number(rectangle[2]) };
}
