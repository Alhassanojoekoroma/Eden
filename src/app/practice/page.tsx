import Link from "next/link";
import { StudentShell } from "@/components/student-shell";
import { Launch } from "@/components/launch";
import { subjectsFor } from "@/server/roadmap";
import { pageUser } from "@/server/session";

export default async function Practice({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const { id } = await pageUser();
  const { track, subjects } = await subjectsFor(id);
  const { subject } = await searchParams;
  const filter = subjects.find((s) => s.code === subject);
  const topics = track.topics.filter(
    (t) => !filter || t.subjectCode === filter.code,
  );
  return (
    <StudentShell active="/practice">
      <p className="eyebrow">{track.code}</p>
      <h1>Practice bank</h1>
      <nav className="filter-row" aria-label="Filter by subject">
        <Link href="/practice" aria-current={!filter ? "page" : undefined}>
          All subjects
        </Link>
        {subjects.map((s) => (
          <Link
            key={s.code}
            aria-current={filter?.code === s.code ? "page" : undefined}
            href={"/practice?subject=" + encodeURIComponent(s.code)}
          >
            {s.name}
          </Link>
        ))}
      </nav>
      <div className="bank-list">
        {topics.flatMap((t) =>
          t.lessons.map((l) => (
            <article key={l.id}>
              <div>
                <small>
                  {t.subject} · {t.title}
                  {l.preview ? " · Original preview" : ""}
                </small>
                <h2>{l.title}</h2>
              </div>
              <Launch
                versionId={l.id}
                initialMode="PRACTICE"
                label="Open"
                modes
              />
            </article>
          )),
        )}
      </div>
    </StudentShell>
  );
}
