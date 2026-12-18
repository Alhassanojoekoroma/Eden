import Link from "next/link";
import { redirect } from "next/navigation";
import { ClassStudyBoard } from "@/components/class-study-board";
import { StudentShell } from "@/components/student-shell";
import { pageUser } from "@/server/session";
import { SubjectBadge } from "@/tutor/SubjectBadge";
import { LEVELS } from "@/tutor/board";
import { findLesson } from "@/tutor/lessons";
import { chooseFractionTopic } from "@/tutor/fraction-path";
import { classLibrary } from "@/tutor/class-library";
import { subjectOf } from "@/tutor/subjects";
import { classHref, readChoice, type ClassQuery } from "../selection";
import styles from "@/components/study-sections.module.css";
import { classMaterial } from "./materials";

const practicals = new Set(["chemistry", "biology", "physics"]);

export default async function ClassBoard({ searchParams }: { searchParams: Promise<ClassQuery> }) {
  const choice = readChoice(await searchParams);
  if (!choice.level || !choice.subject || !choice.topic || choice.topic.length > 120) redirect(classHref("/class", { ...choice, topic: choice.topic.slice(0, 120) }));
  await pageUser(classHref("/class/board", choice));
  if (choice.subject === "math" && chooseFractionTopic(choice.topic)) redirect(classHref("/class", choice) + "&start=1");
  const grade = LEVELS.find(l => l.label === choice.level);
  const scripted = findLesson(grade?.id, choice.subject, choice.topic, { exactClass: true });
  if (scripted && classLibrary.some(l => l.id === scripted.id)) redirect(classHref("/class", scripted) + "&start=1");
  const subject = subjectOf(choice.subject);
  const { track, topics, board, source } = await classMaterial(choice);
  return (
    <StudentShell active="/class">
      <Link className="back-link" href={classHref("/class", choice)}>Change class details</Link>
      <h1>Study Board</h1>
      <div className={styles.tools}>
        <section className={styles.formCard + " " + styles.libraryBoard} aria-label="Your class">
          <div><SubjectBadge subject={subject.name} showName /> · {track}</div>
          {board && source ? (
            <>
              <ClassStudyBoard key={source.title} board={board} />
              <details>
                <summary>{board.label.includes("editorial preview") ? "Editorial preview" : "Lesson source"}</summary>
                <p>{source.title} · {source.subject} · {source.topic}</p>
              </details>
              <Link className="subtle-link" href="/practice?view=bank">Practise in the question bank →</Link>
            </>
          ) : (
            <>
              <div>
                <h2>No matching study material yet</h2>
                <p>EDEN doesn&apos;t have a verified {track} resource for “{choice.topic}” in {subject.name}.</p>
              </div>
              {topics.length > 0 && (
                <nav aria-label="Available topics">
                  <h3>Try a topic EDEN has</h3>
                  <ul>{topics.map((topic) => <li key={topic}><Link href={classHref("/class/board", { ...choice, topic })}>{topic}</Link></li>)}</ul>
                </nav>
              )}
              <div className={styles.actions}>
                {practicals.has(choice.subject) && <Link className="outline-button" href={"/practice/" + choice.subject}>Open {subject.name} practicals</Link>}
                <Link className="outline-button" href="/practice?view=bank">Browse the question bank</Link>
              </div>
            </>
          )}
        </section>
      </div>
    </StudentShell>
  );
}
