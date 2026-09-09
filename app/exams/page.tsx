import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { listExamsForStudent } from '@/lib/teaching/attempts';
import { startExamAction } from '@/app/actions/teaching';
import { Alert, Badge, EmptyState, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Your examinations' };

/**
 * The mock examinations a student has been set.
 *
 * Eligibility is a join through assignment → class → enrolment, so this list is
 * exactly what this student may sit. A draft never appears, because a paper a
 * teacher is still writing is not something a student should know exists.
 */
export default async function StudentExamsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/exams');

  const exams = await listExamsForStudent(user.id);

  return (
    <div className="shell max-w-4xl">
      <PageHeader
        title="Your examinations"
        description="Mock examinations your teacher has set. These are timed, and the countdown keeps running on the server."
      />

      {exams.length === 0 ? (
        <EmptyState
          icon="practice"
          title="No examinations set"
          description="When a teacher assigns a mock examination to your class, it appears here. In the meantime you can practise with AI-generated quizzes."
          action={
            <Link href="/practice" className="text-caption font-bold text-primary hover:underline">
              Go to practice quizzes
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3">
          {exams.map((exam) => {
            const attempt = exam.attempt;
            const finished =
              attempt?.status === 'SUBMITTED' || attempt?.status === 'AUTO_SUBMITTED';

            return (
              <li
                key={exam.id}
                className="rounded-lg border border-line-soft bg-surface-raised p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{exam.title}</p>
                    <p className="mt-0.5 text-caption text-ink-muted">
                      {exam.subjectName} · {exam.durationMinutes} minutes · {exam.questionCount}{' '}
                      {exam.questionCount === 1 ? 'question' : 'questions'}
                    </p>
                  </div>

                  {finished ? (
                    <Badge tone="success">handed in</Badge>
                  ) : attempt?.status === 'IN_PROGRESS' ? (
                    <Badge tone="warning">in progress</Badge>
                  ) : (
                    <Badge tone={exam.available.open ? 'primary' : 'neutral'}>
                      {exam.available.open ? 'open' : 'not open'}
                    </Badge>
                  )}
                </div>

                <p className="mt-3 text-caption text-ink-muted">{exam.available.reason}</p>

                <div className="mt-4">
                  {finished ? (
                    <Link
                      href={`/exams/${attempt.id}/result`}
                      className="inline-flex min-h-[44px] items-center rounded-sm border border-line-strong bg-surface-raised px-4 font-semibold text-ink transition hover:bg-surface"
                    >
                      See your result
                    </Link>
                  ) : attempt?.status === 'IN_PROGRESS' ? (
                    <Link
                      href={`/exams/${attempt.id}`}
                      className="inline-flex min-h-[44px] items-center rounded-sm bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover"
                    >
                      Carry on
                    </Link>
                  ) : exam.available.open ? (
                    <form action={startExamAction}>
                      <input type="hidden" name="mockExamId" value={exam.id} />
                      <button
                        type="submit"
                        className="min-h-[44px] rounded-sm bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover"
                      >
                        Start the examination
                      </button>
                    </form>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Alert tone="info" title="Before you start" className="mt-6">
        Once you start, the clock runs even if you close the page. Your answers are saved as you go,
        so a dropped connection does not lose your work — but the time keeps going.
      </Alert>
    </div>
  );
}
