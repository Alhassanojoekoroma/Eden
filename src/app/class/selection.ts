import { LEVELS } from "@/tutor/board";
import { SUBJECTS } from "@/tutor/subjects";

export const levelGroups = [
  { name: "Primary", levels: ["Primary 1", "Primary 2", "Primary 3", "Primary 4", "Primary 5", "Primary 6"] },
  { name: "Junior secondary", levels: ["JSS 1", "JSS 2", "JSS 3"] },
  { name: "Senior secondary", levels: ["SS 1", "SS 2", "SS 3"] },
];

export type ClassChoice = { level: string; subject: string; topic: string };
export type ClassQuery = Partial<Record<keyof ClassChoice, string | string[]>>;

export function readChoice(query: ClassQuery): ClassChoice {
  const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
  const level = first(query.level);
  const subject = first(query.subject);
  return {
    level: LEVELS.find(l => l.id === level || l.label === level)?.label ?? "",
    subject: SUBJECTS.find((s) => s.id === subject || s.name.toLowerCase() === subject.toLowerCase())?.id ?? "",
    topic: first(query.topic),
  };
}

export function classHref(path: "/class" | "/class/board", choice: ClassChoice) {
  const query = new URLSearchParams();
  if (choice.level) query.set("level", choice.level);
  if (choice.subject) query.set("subject", choice.subject);
  if (choice.topic) query.set("topic", choice.topic.trim());
  return path + (query.size ? "?" + query.toString() : "");
}
