import Link from "next/link";
import { pageUser } from "@/server/session";
import { subjectsFor } from "@/server/roadmap";
import { SubjectTile } from "@/components/subject-identity";
import styles from "@/components/study-sections.module.css";
import { StudentShell } from "@/components/student-shell";
export default async function Subjects() {
  const { id } = await pageUser("/subjects");
  const { subjects, track } = await subjectsFor(id);
  return (
    <StudentShell active="/subjects">
      <p className="eyebrow">{track.code}</p>
      <h1>Learning</h1>
      <div className={styles.learnTools}>
        <Link href="/class"><strong>Study Board</strong><span>Choose a class and topic →</span></Link>
      </div>
      <h2>Subjects</h2>
      <div className="subject-grid">
        {subjects.map((s) => (
          <SubjectTile
            key={s.code}
            subject={s}
            href={"/subjects/" + s.code.replaceAll(" ","-")}
          >
            <small>
              {s.count} {s.count === 1 ? "lesson" : "lessons"}
              {s.activities ? " · "+s.activities+" short activities" : ""}
              {s.selected ? " · Selected" : ""}
            </small>
          </SubjectTile>
        ))}
      </div>
      <Link className="subtle-link" href="/subjects/manage">
        Manage subjects
      </Link>
    </StudentShell>
  );
}
