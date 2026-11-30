import { readFileSync, existsSync } from "node:fs";
import { parse } from "dotenv";
import pg from "pg";
import { bank, courses } from "../src/server/study-library";
import { library } from "../src/server/library";
import { mockLibrary } from "../src/server/mock-content";
import { revisionMock } from "../src/server/revision-mock";

const live = process.argv.includes("--database");
const candidatesPath = "docs/eden-handoff/EDEN_NPSE_SOURCE_REVIEW.json";
const privateRecords = existsSync(candidatesPath)
  ? (JSON.parse(readFileSync(candidatesPath, "utf8")).records as {
      id: string;
      publicationStatus: string;
      reviewStatus: string;
      sourceType: string;
    }[])
  : undefined;
if (
  privateRecords &&
  (!privateRecords.every(
    (r) =>
      r.publicationStatus === "private_unpublished" &&
      r.reviewStatus === "unverified" &&
      r.sourceType === "past_paper_candidate",
  ) ||
    new Set(privateRecords.map((r) => r.id)).size !== privateRecords.length)
)
  throw Error(
    "Unexpected candidate status or duplicate ID. Review the private staging file.",
  );
const datasets = [
  ...library,
  ...courses,
  ...bank,
  ...mockLibrary,
  ...revisionMock,
];
let db: pg.Client | undefined;
try {
  if (live) {
    const uri = new URL(
      parse(readFileSync(".local/development.env")).DATABASE_URL,
    );
    if (uri.hostname !== "127.0.0.1" || uri.pathname !== "/eden_dev")
      throw Error("Local presentation database required");
    db = new pg.Client({
      connectionString: uri.href,
      connectionTimeoutMillis: 2000,
    });
    await db.connect();
  }
  const evidence = live
    ? (
        await db!
          .query(`SELECT t."trackCode" track,t."subjectCode" subject,l.id,
      bool_or(v.status::text='PUBLISHED') approved
      FROM "Lesson" l JOIN "Topic" t ON t.id=l."topicId" JOIN "LessonVersion" v ON v."lessonId"=l.id
      JOIN "QuestionVersion" q ON q.id=v."questionVersionId" WHERE q.rights::text='EDEN_ORIGINAL'
      AND (v.status::text='PREVIEW' OR (v.status::text='PUBLISHED' AND EXISTS(SELECT 1 FROM "ContentReview" r WHERE r."lessonVersionId"=v.id AND r.approved)))
      GROUP BY t."trackCode",t."subjectCode",l.id`)
      ).rows
    : [
        ...new Map(
          datasets.map((r) => [
            r.lesson.id,
            {
              track: r.track,
              subject: r.subject.toLowerCase(),
              id: r.lesson.id,
              approved: false,
            },
          ]),
        ).values(),
      ];
  const counts: Record<
    string,
    {
      short: number;
      lessons: number;
      supplied: number;
      authored: number;
      mock: number;
      mixed: number;
      approved: number;
    }
  > = {};
  for (const row of evidence) {
    const key = row.track + " / " + row.subject;
    const group = (counts[key] ??= {
      short: 0,
      lessons: 0,
      supplied: 0,
      authored: 0,
      mock: 0,
      mixed: 0,
      approved: 0,
    });
    const category = row.id.startsWith("eden-original-")
      ? "supplied"
      : row.id.startsWith("eden-study-")
        ? "authored"
        : row.id.startsWith("course-")
          ? "lessons"
          : row.id.startsWith("mix-")
            ? "mixed"
            : row.id.startsWith("mock-")
              ? "mock"
              : "short";
    group[category]++;
    if (row.approved) group.approved++;
  }
  if (live) {
    if (evidence.some((r) => r.id.startsWith("npse-review-")))
      throw Error("A candidate reached the learner catalogue");
    const ids = new Set(evidence.map((r) => r.id));
    for (const row of datasets)
      if (!ids.has(row.lesson.id))
        throw Error("Expected seeded item is missing: " + row.lesson.id);
  }
  console.log(
    JSON.stringify(
      {
        source: live ? "local PostgreSQL" : "validated seed dry run",
        privateCandidates: privateRecords?.length ?? null,
        counts,
      },
      null,
      2,
    ),
  );
} finally {
  await db?.end();
}
