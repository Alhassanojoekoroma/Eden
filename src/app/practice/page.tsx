import Link from "next/link";
import { StudentShell } from "@/components/student-shell";
import { Launch } from "@/components/launch";
import { subjectsFor } from "@/server/roadmap";
import { pageUser } from "@/server/session";
import { visibleVersions } from "@/server/catalogue";
import { database } from "@/server/db";
import type { Prisma } from "@/generated/prisma/client";

type Filters = {
  subject?: string;
  topic?: string;
  module?: string;
  difficulty?: string;
  status?: string;
  page?: string;
};
const modules = [
  "Science",
  "Agricultural Science",
  "Home Economics",
  "Physical and Health Education",
  "Social Studies",
];
const pageSize = 12;
function link(filters: Filters) {
  const q = new URLSearchParams(
    Object.entries(filters).filter(
      ([, v]) => typeof v === "string" && v.length > 0,
    ),
  );
  return "/practice" + (q.size ? "?" + q : "");
}
export default async function Practice({
  searchParams,
}: {
  searchParams: Promise<Filters>;
}) {
  const f = await searchParams;
  const { id } = await pageUser("/practice");
  const { track, subjects } = await subjectsFor(id);
  const subject = subjects.find(
    (s) => s.code.replaceAll(" ", "-") === f.subject?.replaceAll(" ", "-"),
  );
  const trackTopic = {
    trackCode: track.code,
    ...(subject ? { subjectCode: subject.code } : {}),
  };
  const whereVersion = visibleVersions();
  const basics: Prisma.LessonWhereInput = {
    topic: trackTopic,
    NOT: [{ id: { startsWith: "course-" } }, { id: { startsWith: "mix-" } }],
    versions: { some: whereVersion },
  };
  const topics = await database().topic.findMany({
    where: { ...trackTopic, lessons: { some: basics } },
    select: { id: true, title: true },
    orderBy: { title: "asc" },
  });
  const topic = topics.find((t) => t.id === f.topic);
  const def = (
    name: string,
    equals: string,
  ): Prisma.LessonVersionWhereInput => ({
    definition: { path: [name], equals },
  });
  const conditions: Prisma.LessonVersionWhereInput[] = [whereVersion];
  if (["foundation", "application", "challenge"].includes(f.difficulty || ""))
    conditions.push(def("difficulty", f.difficulty!));
  if (modules.includes(f.module || ""))
    conditions.push(def("module", f.module!));
  const progress = { userId: id, mode: "PRACTICE" as const };
  if (f.status === "completed")
    conditions.push({
      attempts: { some: { ...progress, completedAt: { not: null } } },
    });
  if (f.status === "new") conditions.push({ attempts: { none: progress } });
  if (f.status === "active")
    conditions.push({ attempts: { some: { ...progress, completedAt: null } } });
  if (f.status === "review")
    conditions.push({
      attempts: {
        some: {
          ...progress,
          events: {
            some: {
              kind: "check",
              result: { path: ["feedback"], equals: "incorrect" },
            },
          },
        },
      },
    });
  const match = { AND: conditions };
  const where = {
    ...basics,
    ...(topic ? { topicId: topic.id } : {}),
    versions: { some: match },
  };
  const db = database();
  const count = await db.lesson.count({ where });
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const page = Math.min(
    pages,
    Math.max(1, Number.parseInt(f.page || "1", 10) || 1),
  );
  const [rows, mixed] = await Promise.all([
    db.lesson.findMany({
      where,
      orderBy: [{ position: "asc" }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        topic: {
          select: {
            id: true,
            title: true,
            mapping: { select: { subject: { select: { name: true } } } },
          },
        },
        versions: {
          where: match,
          orderBy: { number: "desc" },
          take: 1,
          select: {
            id: true,
            title: true,
            attempts: {
              where: { ...progress, completedAt: null },
              take: 1,
              select: { id: true },
            },
          },
        },
      },
    }),
    db.lessonVersion.findFirst({
      where: {
        ...whereVersion,
        lessonId:
          "mix-" +
          track.code.toLowerCase() +
          "-" +
          (subject?.code.replaceAll(" ", "-") ?? "mixed-subjects"),
      },
      select: {
        id: true,
        title: true,
        attempts: {
          where: { ...progress, completedAt: null },
          select: { id: true },
          take: 1,
        },
      },
    }),
  ]);
  return (
    <StudentShell active="/practice">
      <p className="eyebrow">
        {track.code} · <Link href="/onboarding">Change track</Link>
      </p>
      <h1>Practice bank</h1>
      <Link className="subtle-link" href="/practice/simulations">Interactive physics and mathematics practice</Link>
      <nav className="filter-row" aria-label="Filter by subject">
        <Link href="/practice" aria-current={!subject ? "page" : undefined}>
          All subjects
        </Link>
        {subjects.map((s) => (
          <Link
            key={s.code}
            aria-current={subject?.code === s.code ? "page" : undefined}
            href={link({ subject: s.code.replaceAll(" ", "-") })}
          >
            {s.name}
          </Link>
        ))}
      </nav>
      <form className="bank-filters" action="/practice">
        {subject && (
          <input
            type="hidden"
            name="subject"
            value={subject.code.replaceAll(" ", "-")}
          />
        )}
        {track.code === "NPSE" &&
          (!subject || subject.name === "General Paper") && (
            <label>
              Module
              <select name="module" defaultValue={f.module || ""}>
                <option value="">All modules</option>
                {modules.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          )}
        <label>
          Topic
          <select name="topic" defaultValue={topic?.id || ""}>
            <option value="">All topics</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Difficulty
          <select name="difficulty" defaultValue={f.difficulty || ""}>
            <option value="">All difficulties</option>
            <option value="foundation">Foundation</option>
            <option value="application">Application</option>
            <option value="challenge">Challenge</option>
          </select>
        </label>
        <label>
          Progress
          <select name="status" defaultValue={f.status || ""}>
            <option value="">All progress</option>
            <option value="new">New</option>
            <option value="active">In progress</option>
            <option value="review">Needs review</option>
            <option value="completed">Completed</option>
          </select>
        </label>
        <button className="outline-button">Apply filters</button>
      </form>
      {mixed && !f.topic && !f.module && !f.status && !f.difficulty && (
        <section className="section-line">
          <h2>{mixed.title}</h2>
          {mixed.attempts[0] ? (
            <Link href={"/lesson/" + mixed.attempts[0].id}>Resume set</Link>
          ) : (
            <Launch
              versionId={mixed.id}
              initialMode="PRACTICE"
              label="Start set"
            />
          )}
        </section>
      )}
      <p>
        {count
          ? count + " original exercises"
          : "No exercises match these filters."}
      </p>
      <div className="bank-list">
        {rows.map((row) => {
          const v = row.versions[0];
          return (
            <article key={v.id}>
              <div>
                <small>
                  {row.topic.mapping.subject.name} · {row.topic.title}
                </small>
                <h2>{v.title}</h2>
              </div>
              {v.attempts[0] ? (
                <Link href={"/lesson/" + v.attempts[0].id}>
                  Resume practice
                </Link>
              ) : (
                <Launch
                  versionId={v.id}
                  initialMode="PRACTICE"
                  label="Open"
                  modes
                />
              )}
            </article>
          );
        })}
      </div>
      {pages > 1 && (
        <nav className="filter-row" aria-label="Practice pages">
          {page > 1 && (
            <Link href={link({ ...f, page: String(page - 1) })}>
              Previous page
            </Link>
          )}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={link({ ...f, page: String(page + 1) })}>Next page</Link>
          )}
        </nav>
      )}
    </StudentShell>
  );
}
