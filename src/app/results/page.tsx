import { LeaderList } from "@/components/leader-list";
import Link from "next/link";
import { StudentShell } from "@/components/student-shell";
import { database } from "@/server/db";
import { boardTrack, curriculumFlowers, learningLeaders } from "@/server/results-garden";
import { subjectsFor } from "@/server/roadmap";
import { ProgressFlower } from "@/components/progress-flower";
import { LESSONS } from "@/tutor/lessons";
import { classHref } from "@/app/class/selection";
import styles from "./results.module.css";
import { visibleVersions, progressFor } from "@/server/catalogue";
import { pageUser } from "@/server/session";
import { readMock, visibleMockItems } from "@/server/mocks";
export default async function Results({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { id, profile } = await pageUser("/results");
  const period = (await searchParams).days;
  const days = period === "3" ? 3 : period === "30" ? 30 : 7;
  const trackCode = profile!.trackCode;
  const boards = LESSONS.filter(l => boardTrack(l.level) === trackCode);
  const expired = await database().mockExam.findMany({
    where: {
      userId: id,
      ...visibleMockItems(),
      submittedAt: null,
      deadline: { lte: new Date() },
    },
    select: { id: true },
  });
  await Promise.all(expired.map((e) => readMock(id, e.id)));
  const [catalogue, completed, runs, correctChecks, leaders, learning, mocks] = await Promise.all([
    subjectsFor(id),
    database().attempt.findMany({ where: { userId: id, mode: "LEARN", completedAt: { not: null },
      lessonVersion: { ...visibleVersions(), lesson: { topic: { trackCode } } } },
      distinct: ["lessonVersionId"], select: { lessonVersion: { select: { lessonId: true } } } }),
    database().attempt.groupBy({ by: ["lessonVersionId"], where: { userId: id, mode: "PRACTICE",
      lessonVersionId: { in: boards.map(l => "class-v5-" + l.id) } }, _max: { completedAt: true } }),
    database().attemptEvent.findMany({ where: { kind: "class-answer", result: { path: ["correct"], equals: true },
      attempt: { userId: id, lessonVersionId: { in: boards.map(l => "class-v5-" + l.id) } } },
      distinct: ["attemptId", "targetId"], select: { targetId: true, attempt: { select: { lessonVersionId: true } } } }),
    learningLeaders(id, trackCode, days),
    progressFor(id),
    database().mockExam.findMany({
      where: { userId: id, ...visibleMockItems(), submittedAt: { not: null } },
      orderBy: { submittedAt: "desc" },
      select: {
        id: true,
        trackCode: true,
        score: true,
        _count: { select: { items: true } },
      },
      take: 20,
    }),
  ]);
  const flowers = curriculumFlowers(catalogue.subjects.filter(s => s.selected), catalogue.track,
    new Set(completed.map(a => a.lessonVersion.lessonId)));
  const boardRuns = new Map(runs.map(r => [r.lessonVersionId, r._max.completedAt]));
  const started = boards.filter(l => boardRuns.has("class-v5-" + l.id));
  for (const name of new Set(started.map(l => l.subject))) {
    const levels = new Set(started.filter(l => l.subject === name).map(l => l.level));
    const topics = boards.filter(l => l.subject === name && levels.has(l.level)).map(l => {
      const version = "class-v5-" + l.id;
      const checks = l.steps.filter(s => s.do === "ask");
      const passed = new Set(correctChecks.filter(e => e.attempt.lessonVersionId === version).map(e => e.targetId));
      return { id: l.id, title: l.title, total: checks.length,
        completed: boardRuns.get(version) ? checks.length : checks.filter(s => passed.has(s.id)).length,
        href: classHref("/class", l) + "&start=1" };
    });
    flowers.push({ subject: { code: "board-" + name, name: name + " · Class", count: topics.length, activities: 0, selected: true },
      topics, completed: topics.reduce((sum, t) => sum + t.completed, 0) });
  }
  return (
    <StudentShell active="/results">
      <h1>My results</h1>
      <div className={styles.park}>
        <section aria-labelledby="garden-title" className={styles.plot}>
          <h2 id="garden-title">My learning garden</h2>
          <p>Each flower grows with your completed activities. Choose a petal to revisit a topic.</p>
          <div className={styles.plants}>{flowers.map(({ subject, topics }) => <ProgressFlower key={subject.code} subject={subject} topics={topics} garden />)}</div>
        </section>
        <aside className={styles.leaders} aria-labelledby="leaders-title">
          <h2 id="leaders-title">Top three learners</h2>
          <nav aria-label="Leaderboard period">{([3, 7, 30] as const).map(n =>
            <Link key={n} href={"/results?days=" + n + "#leaders-title"} aria-current={n === days ? "page" : undefined}>{n} days</Link>)}</nav>
          <p>{trackCode} · Distinct activities completed in the last {days} days. Repeated completions count once.</p>
          {leaders.length ? <LeaderList leaders={leaders}/>
            : <p>No completions in this period yet.</p>}
        </aside>
      </div>
      <h2>Timed mocks</h2>
      {mocks.length ? (
        <ul className="result-list">
          {mocks.map((m) => (
            <li key={m.id}>
              <Link href={"/mocks/" + m.id}>
                {m.trackCode} mixed-subject mock
              </Link>
              <strong>
                {m.score} / {m._count.items}
              </strong>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          Your submitted mocks will appear here.{" "}
          <Link href="/mocks">Browse mocks</Link>
        </p>
      )}
      <h2>Recent lessons and practice</h2>
      {learning.latest.length ? (
        <ul className="result-list">
          {learning.latest.map((a) => (
            <li key={a.id}>
              <Link href={"/lesson/" + a.id}>{a.lessonVersion.title}</Link>
              <small>
                {a.mode === "EXAM"
                  ? "Exam"
                  : a.mode === "PRACTICE"
                    ? "Practice"
                    : "Learn"}{" "}
                ·{" "}
                {a.completedAt
                  ? a.score
                    ? a.hintCount
                      ? "Completed with help"
                      : "Completed"
                    : "Submitted"
                  : "In progress"}
              </small>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          Start a lesson to see your progress here.{" "}
          <Link href="/subjects">Browse subjects</Link>
        </p>
      )}
    </StudentShell>
  );
}
