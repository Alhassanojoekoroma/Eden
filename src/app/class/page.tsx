import { StudentShell } from "@/components/student-shell";
import { pageUser } from "@/server/session";
import { LEVELS } from "@/tutor/board";
import { findLesson } from "@/tutor/lessons";
import { subjectOf } from "@/tutor/subjects";
import { ClassEntry } from "./entry-form";
import { classHref, readChoice, type ClassQuery } from "./selection";

export default async function ClassPage({ searchParams }: { searchParams: Promise<ClassQuery & { start?: string }> }) {
  const query = await searchParams;
  const choice = readChoice(query);
  const autoStart = query.start === "1";
  const selectedLevel = LEVELS.find(l => l.label === choice.level);
  const guideLesson = autoStart ? findLesson(selectedLevel?.id, choice.subject || undefined, choice.topic, { exactClass: !!selectedLevel && !!choice.subject }) : null;
  const requestedLevel = Array.isArray(query.level) ? query.level[0] : query.level;
  const initial = {
    level: LEVELS.find((l) => l.id === requestedLevel || l.label === requestedLevel)?.id ?? guideLesson?.level ?? "JSS1",
    subject: choice.subject ? subjectOf(choice.subject).name : guideLesson?.subject ?? "Mathematics",
    topic: choice.topic,
  };
  const destination = classHref("/class", initial) + (autoStart ? "&start=1" : "");
  const { id } = await pageUser(destination);
  return (
    <StudentShell active="/class">
      <ClassEntry key={destination + id} initial={initial} autoStart={autoStart} owner={id} />
    </StudentShell>
  );
}
