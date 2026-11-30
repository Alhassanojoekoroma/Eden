import Link from "next/link";
import { notFound } from "next/navigation";
import { StudentShell } from "@/components/student-shell";
import { lessonPaths } from "@/navigation";
import { pageUser } from "@/server/session";
import { readAttempt } from "@/server/attempts";
import { AppError } from "@/server/errors";

export default async function LessonOverview({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await pageUser("/lesson/" + id + "/overview");
  const saved = await readAttempt(user.id, id, true).catch((err: unknown) => {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  });
  const { topic, state, formative } = saved;
  const path = lessonPaths(
    id,
    saved.versionId,
    topic.subjectCode,
    topic.trackCode,
    state.mode,
    saved.startingLesson,
  );
  const steps = formative?.course?.steps;
  const total = steps?.length ?? 1;
  const finished =
    (state.stepIndex ?? 0) +
    Number(Boolean(state.stepPassed || state.completed));
  return (
    <StudentShell
      active={state.mode === "LEARN" ? "/subjects" : "/practice"}
      refreshOnSave
    >
      <Link className="back-link" href={path.parent}>
        ‹{" "}
        {path.parent.startsWith("/subjects/")
          ? "Subject roadmap"
          : "Practice bank"}
      </Link>
      <p className="eyebrow">
        {topic.trackCode} · {topic.title}
      </p>
      <h1>{saved.title}</h1>
      {formative?.course && <p>{formative.course.objective}</p>}
      <p>
        {finished} of {total} exercises complete
      </p>
      <progress aria-label="Exercises completed" value={finished} max={total} />
      <div className="actions">
        <Link className="button" href={path.exercise} prefetch={false}>
          {state.completed ? "Review result" : "Resume exercise"}
        </Link>
        {state.completed && <Link href={path.next}>Continue learning</Link>}
      </div>
      {steps && (
        <ol className="lesson-outline">
          {steps.map((step, i) => (
            <li key={step.lesson.id}>
              <span>{step.lesson.prompt}</span>
              <small>
                {i < finished
                  ? "Completed"
                  : i === finished
                    ? "Up next"
                    : "Later"}
              </small>
            </li>
          ))}
        </ol>
      )}
    </StudentShell>
  );
}
