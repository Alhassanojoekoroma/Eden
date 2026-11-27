import { pageUser } from "@/server/session";
import { subjectsFor } from "@/server/roadmap";
import { StudentShell } from "@/components/student-shell";
import { ManageSubjects } from "@/components/manage-subjects";

export default async function Manage() {
  const { id } = await pageUser("/subjects/manage");
  const { track, subjects, profile } = await subjectsFor(id);
  const initial = subjects.filter((s) => s.selected).map((s) => s.code);
  return (
    <StudentShell active="/subjects">
      <p className="eyebrow">{track.code}</p>
      <h1>Manage subjects</h1>
      <p>You can return to a subject later with your progress saved.</p>
      <ManageSubjects
        choices={subjects.map((s) => [s.code, s.name])}
        initial={initial}
        primary={profile.subjectCode}
        track={track.code}
        topic={profile.topicId}
        experience={profile.experience}
        topics={track.topics.map((t) => ({ id: t.id, subject: t.subjectCode }))}
      />
    </StudentShell>
  );
}
