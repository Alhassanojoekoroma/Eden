import Link from "next/link";
import { pageUser } from "@/server/session";
import { subjectsFor } from "@/server/roadmap";
import { database } from "@/server/db";
import { visibleVersions } from "@/server/catalogue";
import {
  startingCheckFilter,
  startingCheckRequests,
  startingLessonFor,
} from "@/server/attempts";
import { StudentShell } from "@/components/student-shell";
import { SubjectArt } from "@/components/study-art";
import { lessonPaths, subjectPath, xpPerLesson } from "@/navigation";
import { Launch } from "@/components/launch";
export default async function Home() {
  const { id } = await pageUser();
  const { profile, track, subjects } = await subjectsFor(id);
  const selected = subjects.filter((s) => s.selected),
    eligible = {
      ...visibleVersions(),
      lesson: {
        topic: {
          trackCode: track.code,
          subjectCode: { in: selected.map((s) => s.code) },
        },
      },
    };
  const [recent, finished, total, streak] = await Promise.all([
    database().attempt.findFirst({
      where: {
        userId: id,
        OR: [
          { mode: "LEARN" },
          { mode: "PRACTICE", startRequests: { some: startingCheckFilter } },
        ],
        lessonVersion: eligible,
      },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        mode: true,
        startRequests: startingCheckRequests,
        completedAt: true,
        lessonVersion: {
          select: {
            id: true,
            title: true,
            lesson: { select: { topic: { select: { subjectCode: true } } } },
          },
        },
      },
    }),
    database().attempt.findMany({
      where: {
        userId: id,
        completedAt: { not: null },
        mode: "LEARN",
        lessonVersion: {
          ...visibleVersions(),
          lesson: { topic: { trackCode: track.code } },
        },
      },
      select: { lessonVersion: { select: { lessonId: true } } },
      distinct: ["lessonVersionId"],
    }),
    database().mastery.aggregate({
      where: { userId: id, topic: { trackCode: track.code } },
      _sum: { completions: true, independentWins: true },
    }),
    database().$queryRaw<{ days: number }[]>`
      WITH days AS (
        SELECT DISTINCT a."completedAt"::date AS day
        FROM "Attempt" a JOIN "LessonVersion" v ON v.id=a."lessonVersionId"
        JOIN "Lesson" l ON l.id=v."lessonId" JOIN "Topic" t ON t.id=l."topicId"
        WHERE a."userId"=${id} AND a."completedAt" IS NOT NULL AND a.mode='LEARN' AND t."trackCode"=${track.code}
      ), runs AS (SELECT day, day + (row_number() OVER (ORDER BY day DESC))::int AS run FROM days)
      SELECT count(*)::int AS days FROM runs GROUP BY run
      HAVING max(day) >= (now() AT TIME ZONE 'UTC')::date - 1 ORDER BY max(day) DESC LIMIT 1`,
  ]);
  const ordered = [
    profile.subjectCode,
    ...selected
      .filter((s) => s.code !== profile.subjectCode)
      .map((s) => s.code),
  ];
  const done = new Set(finished.map((f) => f.lessonVersion.lessonId));
  const completedBySubject = new Map<string, number>();
  for (const topic of track.topics) {
    const completed = topic.lessons.filter((l) => done.has(l.lessonId)).length;
    completedBySubject.set(
      topic.subjectCode,
      (completedBySubject.get(topic.subjectCode) ?? 0) + completed,
    );
  }
  const all = ordered.flatMap((code) =>
    track.topics
      .filter((t) => t.subjectCode === code)
      .flatMap((t) => t.lessons),
  );
  const active = recent && !recent.completedAt ? recent : null;
  const lastSubject = recent?.lessonVersion.lesson.topic.subjectCode;
  const first = all.find((l) => !done.has(l.lessonId));
  return (
    <StudentShell active="/home">
      <div className="top-line">
        <p className="eyebrow">{track.code}</p>
        <Link className="subtle-link" href="/onboarding">
          Change track
        </Link>
      </div>
      <h1>My learning</h1>
      <section className="next-study">
        <div>
          <p className="eyebrow">Continue learning</p>
          <h2>
            {active?.lessonVersion.title ||
              (lastSubject &&
                subjects.find((s) => s.code === lastSubject)?.name) ||
              first?.title ||
              (all.length
                ? "Your selected paths are complete"
                : "Choose a subject")}
          </h2>
          {active ? (
            <Link className="button" href={"/lesson/" + active.id}>
              Resume lesson
            </Link>
          ) : recent && lastSubject ? (
            <Link
              className="button"
              href={
                lessonPaths(
                  recent.id,
                  recent.lessonVersion.id,
                  lastSubject,
                  track.code,
                  recent.mode,
                  startingLessonFor(recent.startRequests),
                ).next
              }
            >
              Continue on your roadmap
            </Link>
          ) : first ? (
            <Launch versionId={first.id} />
          ) : (
            <Link className="button" href="/subjects">
              Browse subjects
            </Link>
          )}
        </div>
        <SubjectArt subject={lastSubject ?? profile.subjectCode} size={92} />
      </section>
      <div className="section-line">
        <h2>My subjects</h2>
        <Link href="/subjects/manage">Manage subjects</Link>
      </div>
      <div className="subject-grid">
        {selected.map((s) => (
          <Link
            key={s.code}
            className="subject-tile"
            href={subjectPath(s.code)}
          >
            <SubjectArt subject={s.code} />
            <strong>{s.name}</strong>
            <small>
              {s.count} {s.count === 1 ? "lesson" : "lessons"}
            </small>
            <progress
              aria-label={s.name + " progress"}
              max={s.count + s.activities || 1}
              value={completedBySubject.get(s.code) ?? 0}
            />
            <small>{completedBySubject.get(s.code) ?? 0} completed</small>
          </Link>
        ))}
      </div>
      <div className="section-line">
        <h2>Saved progress</h2>
        <Link href="/results">View results</Link>
      </div>
      <p>
        {done.size * xpPerLesson} XP · {total._sum.completions || 0} completed ·{" "}
        {total._sum.independentWins || 0} correct on the first try without hints
      </p>
      <p>
        {streak[0]?.days ?? 0}-day study streak
        {done.size > 0 ? " · First lesson completed" : ""}
      </p>
      <Link className="subtle-link" href="/practice?status=review">
        Revisit practice mistakes
      </Link>
    </StudentShell>
  );
}
