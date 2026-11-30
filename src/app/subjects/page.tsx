import Link from "next/link";
import { pageUser } from "@/server/session";
import { subjectsFor } from "@/server/roadmap";
import { SubjectArt } from "@/components/study-art";
import { StudentShell } from "@/components/student-shell";
export default async function Subjects() {
  const { id } = await pageUser("/subjects");
  const { subjects, track } = await subjectsFor(id);
  return (
    <StudentShell active="/subjects">
      <p className="eyebrow">{track.code}</p>
      <h1>Subjects</h1>
      <div className="subject-grid">
        {subjects.map((s) => (
          <Link
            key={s.code}
            className="subject-tile"
            href={"/subjects/" + s.code.replaceAll(" ","-")}
          >
            <SubjectArt subject={s.code} />
            <strong>{s.name}</strong>
            <small>
              {s.count} {s.count === 1 ? "lesson" : "lessons"}
              {s.activities ? " · "+s.activities+" short activities" : ""}
              {s.selected ? " · Selected" : ""}
            </small>
          </Link>
        ))}
      </div>
      <Link className="subtle-link" href="/subjects/manage">
        Manage subjects
      </Link>
    </StudentShell>
  );
}
