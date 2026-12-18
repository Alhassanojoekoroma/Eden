import Link from "next/link";
import Image from "next/image";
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
import { SubjectTile } from "@/components/subject-identity";
import { Icon } from "@/components/brand";
import { subjectIllustration } from "@/lib/subject-illustrations";
import { LessonSearch } from "./lesson-search";
import styles from "./home.module.css";
import { lessonPaths, subjectPath, xpPerLesson } from "@/navigation";
import { Launch } from "@/components/launch";
import { SubjectMoodChip } from "@/components/dashboard-tutor";
import { curriculumFlowers, weeklyLeaders } from "@/server/results-garden";
import { LeaderList } from "@/components/leader-list";
import type { Outcome } from "@/server/engine";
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
  const [recent, finished, total, week, leaders, subjectAttempts] = await Promise.all([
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
        events: { orderBy: { revision: "desc" }, take: 1, select: { result: true } },
        completedAt: true,
        lessonVersion: {
          select: {
            id: true,
            title: true,
            question: { select: { rubric: true } },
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
    database().$queryRaw<{ days: number; recentDays: number[]; today: string }[]>`
      WITH days AS (
        SELECT DISTINCT a."completedAt"::date AS day
        FROM "Attempt" a JOIN "LessonVersion" v ON v.id=a."lessonVersionId"
        JOIN "Lesson" l ON l.id=v."lessonId" JOIN "Topic" t ON t.id=l."topicId"
        WHERE a."userId"=${id} AND a."completedAt" IS NOT NULL AND a.mode='LEARN' AND t."trackCode"=${track.code}
      ), runs AS (SELECT day, day + (row_number() OVER (ORDER BY day DESC))::int AS run FROM days)
      SELECT today::text, ARRAY(SELECT today - day FROM days WHERE day BETWEEN today - 6 AND today) AS "recentDays",
        COALESCE((SELECT count(*)::int FROM runs GROUP BY run
          HAVING max(day) >= today - 1 ORDER BY max(day) DESC LIMIT 1), 0) AS days
      FROM (SELECT (now() AT TIME ZONE 'UTC')::date AS today) clock`,
    weeklyLeaders(id),
    database().attempt.findMany({
      where: { userId: id, lessonVersion: eligible },
      orderBy: { updatedAt: "desc" },
      select: {
        updatedAt: true,
        lessonVersion: { select: { lesson: { select: { topic: { select: { subjectCode: true } } } } } },
      },
    }),
  ]);
  const ordered = [
    profile.subjectCode,
    ...selected
      .filter((s) => s.code !== profile.subjectCode)
      .map((s) => s.code),
  ];
  const done = new Set(finished.map((f) => f.lessonVersion.lessonId));
  const subjectCards = curriculumFlowers(selected, track, done);
  const all = ordered.flatMap((code) =>
    track.topics
      .filter((t) => t.subjectCode === code)
      .flatMap((t) => t.lessons),
  );
  const active = recent && !recent.completedAt ? recent : null;
  const lastSubject = recent?.lessonVersion.lesson.topic.subjectCode;
  const first = all.find((l) => !done.has(l.lessonId));
  const nextSubjectCode = lastSubject ?? (first && track.topics.find((t) => t.lessons.some((l) => l.id === first.id))?.subjectCode);
  const nextSubject = subjects.find((s) => s.code === nextSubjectCode);
  const lastActivityBySubject = new Map<string, number>();
  for (const a of subjectAttempts) {
    const code = a.lessonVersion.lesson.topic.subjectCode;
    if (!lastActivityBySubject.has(code)) lastActivityBySubject.set(code, a.updatedAt.getTime());
  }
  const snapshot = (active?.events[0]?.result as unknown as Outcome | undefined)?.state;
  const steps = (active?.lessonVersion.question.rubric as {course?:{steps?:unknown[]}} | undefined)?.course?.steps;
  const stepCount = steps?.length || 1;
  const question = Math.min(stepCount, (snapshot?.stepIndex ?? 0) + 1);
  const { today, recentDays, days } = week[0];
  const searchLessons = track.topics.flatMap(t => t.lessons.map(l => ({
    title: l.title, subject: t.subject, topic: t.title,
    href: subjectPath(t.subjectCode) + "?" + new URLSearchParams({lesson:l.id, track:track.code}),
  })));
  const subjectCode = nextSubjectCode ?? profile.subjectCode;
  const art = subjectIllustration(subjectCode);
  const current = subjectCards.find(card => card.subject.code === subjectCode);
  const complete = current?.completed ?? 0;
  const available = current ? current.subject.count + current.subject.activities : 0;
  const activeTitle = active?.lessonVersion.title ?? (lastSubject ? nextSubject?.name : first?.title);
  const completedSteps = (snapshot?.stepIndex ?? 0) + Number(!!snapshot?.stepPassed);
  const daily = Array.from({length:7}, (_,index) => {
    const offset = 6-index;
    const date = new Date(Date.parse(today+"T12:00:00Z") - offset * 86_400_000);
    return {
      label: date.toLocaleDateString("en-GB",{weekday:"short",timeZone:"UTC"}),
      date: date.toLocaleDateString("en-GB",{day:"numeric",month:"long",timeZone:"UTC"}),
      studied: recentDays.includes(offset),
    };
  });
  return (
    <StudentShell active="/home">
      <div className={styles.dashboard} data-student-home="">
        <div className={styles.welcome}>
          <h1>My learning</h1>
          <LessonSearch lessons={searchLessons}/>
        </div>
        <section className={"next-study "+styles.resume} aria-labelledby="home-continue">
          <div className={styles.hero}>
            <div>
              <h2 id="home-continue">Continue learning</h2>
              <div className={styles.track}>{track.code}{nextSubject && nextSubject.name !== activeTitle ? " · "+nextSubject.name : ""}</div>
              <h3>{activeTitle ?? (all.length ? "Your selected paths are complete" : "Choose a subject")}</h3>
            </div>
            <div className={styles.art}>
              {art ? <Image src={art.src} alt="" width={200} height={170} priority unoptimized/>
                : <SubjectArt subject={subjectCode} size={106}/>}
            </div>
          </div>
          <div className={styles.resumeBody}>
            {active ? (
              <>
                <div className={styles.progressLine}>
                  <strong>{snapshot?.stepPassed ? "Completed question" : "Question"} {question} of {stepCount}</strong>
                  <span>{completedSteps} complete</span>
                </div>
                <progress aria-label="Lesson progress" max={stepCount} value={completedSteps}/>
                <Link className="button" href={"/lesson/"+active.id}>Resume lesson <Icon name="chevron" size={17}/></Link>
              </>
            ) : (
              <>
                {available > 0 && <>
                  <div className={styles.progressLine}><strong>Roadmap progress</strong><span>{complete} of {available} complete</span></div>
                  <progress aria-label="Roadmap progress" max={available} value={complete}/>
                </>}
                {recent && lastSubject ? (
                  <Link className="button" href={lessonPaths(recent.id,recent.lessonVersion.id,lastSubject,
                    track.code,recent.mode,startingLessonFor(recent.startRequests)).next}>
                    Continue on your roadmap <Icon name="chevron" size={17}/>
                  </Link>
                ) : first ? <Launch versionId={first.id}/> : (
                  <Link className="button" href="/subjects">Browse subjects</Link>
                )}
              </>
            )}
          </div>
        </section>
        <section className={styles.week} aria-label="Study activity">
          <div className={styles.streak}>
            <svg width="24" height="28" viewBox="0 0 24 28" aria-hidden="true">
              <path d="M13 1c1 8-5 8-4 14-2-1-3-4-3-6C-2 18 4 27 12 27c11 0 15-14 1-26Z" fill="#ED4725"/>
              <path d="M12 25c-5-1-4-6 1-11 0 4 6 8-1 11" fill="#FFCC24"/>
            </svg>
            <h2>{days}-day study streak</h2>
            <span>{done.size*xpPerLesson} XP</span>
          </div>
          <ol aria-label="Last seven days" className={styles.days}>
            {daily.map(({date,label,studied},i)=>
              <li key={date} data-active={studied} aria-current={i===6 ? "date" : undefined}>
                <span aria-hidden="true">{studied ? <Icon name="check" size={17}/> : null}</span>
                <span aria-hidden="true">{label}</span>
                <span className="sr-only">{date} · {studied ? "Lesson completed" : "No completed lesson"}</span>
              </li>
            )}
          </ol>
        </section>
        <section className={styles.leaders} aria-labelledby="weekly-leaders">
          <h2 id="weekly-leaders">Weekly leaders</h2>
          <p>All tracks · Since Monday</p>
          {leaders.length ? <LeaderList leaders={leaders}/> : <p>Complete a lesson or practice activity to join this week’s rankings.</p>}
        </section>
      </div>
      <div className="section-line">
        <h2>My subjects</h2>
        <Link href="/subjects/manage">Manage subjects</Link>
      </div>
      <div className="subject-grid">
        {subjectCards.map(({ subject: s, completed }) => (
          <SubjectTile
            key={s.code}
            subject={s}
            tutorId={"subject." + s.code}
            href={subjectPath(s.code)}
          >
            <SubjectMoodChip lastActivityAt={lastActivityBySubject.get(s.code) ?? null} />
            <small>
              {s.count} {s.count === 1 ? "lesson" : "lessons"}
              {s.activities > 0 && " · "+s.activities+(s.activities===1 ? " activity" : " activities")}
            </small>
            <progress
              aria-label={s.name + " progress"}
              max={s.count + s.activities || 1}
              value={completed}
            />
            <small>{completed} completed</small>
          </SubjectTile>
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
      <nav className={styles.shortcuts} aria-label="Study shortcuts">
        <Link href="/class">Open Study Board</Link>
        <Link href="/practice?status=review">Review mistakes</Link>
        <Link href="/onboarding">Change track</Link>
      </nav>
    </StudentShell>
  );
}
