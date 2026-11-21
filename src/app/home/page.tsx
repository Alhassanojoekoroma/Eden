import Link from "next/link";
import { pageUser } from "@/server/session";
import { subjectsFor } from "@/server/roadmap";
import { database } from "@/server/db";
import { visibleVersions } from "@/server/catalogue";
import { StudentShell } from "@/components/student-shell";
import { SubjectArt } from "@/components/study-art";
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
  const [active, finished, total] = await Promise.all([
    database().attempt.findFirst({
      where: {
        userId: id,
        completedAt: null,
        mode: "LEARN",
        lessonVersion: eligible,
      },
      orderBy: { updatedAt: "desc" },
      include: { lessonVersion: true },
    }),
    database().attempt.findMany({
      where: {
        userId: id,
        completedAt: { not: null },
        mode: "LEARN",
        lessonVersion: eligible,
      },
      select: { lessonVersion: { select: { lessonId: true } } },
      distinct: ["lessonVersionId"],
    }),
    database().mastery.aggregate({
      where: { userId: id, topic: { trackCode: track.code } },
      _sum: { completions: true, independentWins: true },
    }),
  ]);
  const ordered = [
    profile.subjectCode,
    ...selected
      .filter((s) => s.code !== profile.subjectCode)
      .map((s) => s.code),
  ];
  const done = new Set(finished.map((f) => f.lessonVersion.lessonId));
  const all = ordered.flatMap((code) =>
    track.topics
      .filter((t) => t.subjectCode === code)
      .flatMap((t) => t.lessons),
  );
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
              first?.title ||
              (all.length
                ? "Your selected paths are complete"
                : "Choose a subject")}
          </h2>
          {active ? (
            <Link className="button" href={"/lesson/" + active.id}>
              Resume lesson
            </Link>
          ) : first ? (
            <Launch versionId={first.id} />
          ) : (
            <Link className="button" href="/subjects">
              Browse subjects
            </Link>
          )}
        </div>
        <SubjectArt subject={profile.subjectCode} size={92} />
      </section>
      <div className="section-line">
        <h2>My subjects</h2>
        <Link href="/subjects">Browse all</Link>
      </div>
      <div className="subject-grid">
        {selected.map((s) => (
          <Link
            key={s.code}
            className="subject-tile"
            href={"/subjects/" + s.code}
          >
            <SubjectArt subject={s.code} />
            <strong>{s.name}</strong>
            <small>
              {s.count} {s.count === 1 ? "lesson" : "lessons"}
            </small>
          </Link>
        ))}
      </div>
      <div className="section-line">
        <h2>Saved progress</h2>
        <Link href="/results">View results</Link>
      </div>
      <p>
        {total._sum.completions || 0} completed ·{" "}
        {total._sum.independentWins || 0} correct on the first try without hints
      </p>
    </StudentShell>
  );
}
