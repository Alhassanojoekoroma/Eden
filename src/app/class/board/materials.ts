import { lessonSchema } from "@/lesson/contracts";
import { visibleVersions } from "@/server/catalogue";
import { rubricSchema } from "@/server/content";
import { database } from "@/server/db";
import { library } from "@/server/library";
import { studyBoardFor, type BoardLesson, type BoardStep } from "@/lesson/study-board";
import { bank, courses } from "@/server/study-library";
import { subjectOf } from "@/tutor/subjects";
import type { ClassChoice } from "../selection";

export type ClassMaterial = {
  track: "NPSE" | "BECE" | "WASSCE";
  topics: string[];
  board?: BoardLesson;
  source?: { title: string; subject: string; topic: string };
};

const normalize = (text: string) => text.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const contains = (text: string, part: string) => !!part && (" " + text + " ").includes(" " + part + " ");
const stop = new Set(["i", "a", "an", "am", "also", "with", "how", "the", "to", "do", "about", "me", "my", "can", "you", "please", "want", "learn", "help", "teach", "explain", "what", "is", "are"]);
const topicTerms = (text: string) => normalize(text).split(" ").filter((part) => part && !stop.has(part)).map((part) =>
  part === "algebraic" ? "algebra" : part.length > 4 && part.endsWith("s") && !part.endsWith("ss") ? part.slice(0, -1) : part,
);

function relevance(input: string, topic: string, title: string) {
  const query = normalize(input), normalizedTopic = normalize(topic), normalizedTitle = normalize(title);
  if (!query) return 0;
  if (query === normalizedTopic) return 100;
  if (query === normalizedTitle) return 95;
  if (normalizedTopic.length >= 4 && contains(query, normalizedTopic)) return 85;
  if (normalizedTitle.length >= 4 && contains(query, normalizedTitle)) return 80;
  const requested = topicTerms(query);
  if (!requested.length) return 0;
  const fields = [topicTerms(topic), topicTerms(title)];
  if (fields.some((field) => requested.every((word) => field.includes(word)))) {
    return requested.length === 1 ? 60 : 75;
  }
  return 0;
}

function versionId(lesson: { id: string; version: number }) {
  return lesson.id + "-v" + lesson.version;
}

export async function classMaterial(choice: ClassChoice): Promise<ClassMaterial> {
  const track = choice.level.startsWith("Primary") ? "NPSE" : choice.level.startsWith("JSS") ? "BECE" : "WASSCE";
  const rows = [...courses, ...bank, ...library].filter((row) => row.track === track && !row.lesson.id.startsWith("mix-") &&
    (subjectOf(row.subject).id === choice.subject ||
      (row.lesson.module && subjectOf(row.lesson.module).id === choice.subject)));
  if (!rows.length) return { track, topics: [] };
  const allowedIds = [...new Set(rows.flatMap((row) => [
    versionId(row.lesson),
    ...row.rubric.course?.steps.map((step) => versionId(step.lesson)) ?? [],
  ]))];
  const records = await database().lessonVersion.findMany({
    where: { id: { in: allowedIds }, ...visibleVersions() },
    select: { id: true, status: true, definition: true, question: { select: { rubric: true } } },
  });
  const versions = new Map(records.map((row) => [row.id, row]));
  const visible = rows.map((row) => {
    const version = versions.get(versionId(row.lesson));
    if (!version) return;
    const rubric = rubricSchema.safeParse(version.question.rubric);
    if (!rubric.success) return;
    const course = rubric.data.course;
    const exercise = course
      ? course.steps.map((step) => versions.get(versionId(step.lesson))).find((record) => !!record)
      : version;
    if (!exercise) return;
    return { row, version, course, exercise };
  }).filter((row) => row !== undefined);
  const topics = [...new Set(visible.map(({ row }) => row.topic))].slice(0, 8);
  const best = visible
    .map((candidate) => ({ ...candidate, score: relevance(choice.topic, candidate.row.topic, candidate.row.lesson.title) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || Number(!!b.course) - Number(!!a.course))[0];
  if (!best) return { track, topics };

  const parsedLesson = lessonSchema.safeParse(best.exercise.definition);
  const parsedRubric = rubricSchema.safeParse(best.exercise.question.rubric);
  if (!parsedLesson.success || !parsedRubric.success) return { track, topics };
  const lesson = parsedLesson.data;
  const rubric = parsedRubric.data;
  const teaching = studyBoardFor(lesson, rubric, "LEARN");
  const steps: BoardStep[] = [];
  if (best.course) steps.push({ title: "Start with the idea", text: best.course.objective });
  if (teaching) steps.push(...teaching.steps);
  const explanation = rubric.explanation.trim();
  if (explanation) steps.push({ title: "Worked answer to this question", text: explanation });
  if (best.course) steps.push({ title: "Remember this", text: best.course.recap });
  if (!steps.length) return { track, topics };
  const preview = best.version.status === "IN_REVIEW" || best.exercise.status === "IN_REVIEW";
  const topicModule = lesson.module || best.row.lesson.module;
  return {
    track,
    topics,
    board: {
      label: preview ? "EDEN original study material (editorial preview)" : "EDEN original study material",
      prompt: lesson.prompt,
      passage: lesson.passage,
      steps,
    },
    source: { title: best.row.lesson.title, subject: topicModule || best.row.subject, topic: best.row.topic },
  };
}
