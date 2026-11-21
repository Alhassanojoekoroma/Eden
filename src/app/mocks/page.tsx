import Link from "next/link";
import { StudentShell } from "@/components/student-shell";
import { MockLaunch } from "@/components/mock-launch";
import { SubjectArt } from "@/components/study-art";
import { pageUser } from "@/server/session";
import {
  availableMock,
  mockMinutes,
  readMock,
  visibleMockItems,
} from "@/server/mocks";
import { database } from "@/server/db";
export default async function Mocks() {
  const { id, profile } = await pageUser();
  const track = profile!.trackCode;
  const [items, open] = await Promise.all([
    availableMock(track),
    database().mockExam.findFirst({
      where: {
        userId: id,
        trackCode: track,
        submittedAt: null,
        ...visibleMockItems(),
      },
      select: { id: true },
    }),
  ]);
  const draft = open ? await readMock(id, open.id) : null;
  return (
    <StudentShell active="/mocks">
      <p className="eyebrow">{track}</p>
      <h1>Timed mocks</h1>
      <section className="next-study">
        <div>
          <p className="eyebrow">Original EDEN preview</p>
          <h2>Mixed-subject mock</h2>
          <p>
            {items.length} questions · {mockMinutes} minutes
          </p>
          <p>{[...new Set(items.map((i) => i.section))].join(" · ")}</p>
          {draft && !draft.submittedAt ? (
            <Link href={"/mocks/" + draft.id} className="button">
              Resume mock
            </Link>
          ) : items.length > 0 ? (
            <MockLaunch />
          ) : (
            <p>Questions are awaiting review.</p>
          )}
        </div>
        <SubjectArt subject="english" size={82} />
      </section>
      <p>Your answers save as you work. Explanations open after submission.</p>
      <Link className="subtle-link" href="/results">
        View past results
      </Link>
    </StudentShell>
  );
}
