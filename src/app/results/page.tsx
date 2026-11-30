import Link from "next/link";
import { StudentShell } from "@/components/student-shell";
import { database } from "@/server/db";
import { progressFor } from "@/server/catalogue";
import { pageUser } from "@/server/session";
import { readMock, visibleMockItems } from "@/server/mocks";
export default async function Results() {
  const { id } = await pageUser("/results");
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
  const [learning, mocks] = await Promise.all([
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
  return (
    <StudentShell active="/results">
      <h1>My results</h1>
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
