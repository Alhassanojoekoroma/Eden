import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound as nextNotFound } from 'next/navigation';
import { AppError } from '@/lib/http/errors';
import { getAttemptForTeacher } from '@/lib/teaching/results';
import { teachingPageContext } from '@/lib/teaching/page-context';
import { markAnswerAction } from '@/app/actions/teaching';
import { Alert, Badge, Card, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Script' };

type Params = Promise<{ schoolId: string; attemptId: string }>;

const SIGNAL_LABEL: Record<string, string> = {
  TAB_HIDDEN: 'Left the examination tab',
  TAB_VISIBLE: 'Returned to the tab',
  WINDOW_BLUR: 'Window lost focus',
  WINDOW_FOCUS: 'Window regained focus',
  PASTE: 'Pasted text',
  RECONNECTED: 'Reconnected',
};

/**
 * One student's script.
 *
 * This is where short answers are marked. Objective questions arrive already
 * marked and are shown read-only, so the teacher's attention goes to the part
 * that actually needs a human.
 */
export default async function AttemptScriptPage({ params }: { params: Params }) {
  const { schoolId, attemptId } = await params;
  const context = await teachingPageContext(
    schoolId,
    `/teach/${schoolId}/attempts/${attemptId}`,
  );

  let attempt;
  try {
    attempt = await getAttemptForTeacher({ context, attemptId });
  } catch (error) {
    if (error instanceof AppError && error.status === 404) nextNotFound();
    throw error;
  }

  const awarded = attempt.questions.reduce(
    (sum, question) => sum + (question.answer?.awardedMarks ?? 0),
    0,
  );

  return (
    <div className="shell max-w-4xl">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap gap-1 text-caption text-ink-muted">
        <Link href={`/teach/${context.schoolId}`} className="hover:text-primary">
          {context.schoolName}
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href={`/teach/${context.schoolId}/exams/${attempt.mockExam.id}/results`}
          className="hover:text-primary"
        >
          Results
        </Link>
      </nav>

      <PageHeader
        title={attempt.user.displayName}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{attempt.mockExam.title}</Badge>
            <Badge tone={attempt.status === 'AUTO_SUBMITTED' ? 'warning' : 'success'}>
              {attempt.status === 'AUTO_SUBMITTED' ? 'time expired' : attempt.status.toLowerCase()}
            </Badge>
            <Badge tone="neutral">
              {awarded} of {attempt.totalMarks} marks
            </Badge>
          </span>
        }
      />

      {attempt.integrityEvents.length > 0 ? (
        <Card className="mb-6">
          <h2 className="mb-1 text-base font-semibold text-ink">
            Integrity signals ({attempt.integrityEvents.length})
          </h2>
          <p className="mb-3 text-caption leading-relaxed text-ink-muted">
            Moments the examination page lost focus or text was pasted. This is context for a
            conversation with the student, not evidence of cheating — a phone call, a notification
            or a shared device all look like this.
          </p>
          <ul className="space-y-1 text-caption text-ink-muted">
            {attempt.integrityEvents.map((event) => (
              <li key={event.id} className="flex justify-between gap-3">
                <span>{SIGNAL_LABEL[event.signal] ?? event.signal}</span>
                <span className="shrink-0 tabular-nums text-ink-subtle">
                  {new Intl.DateTimeFormat('en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  }).format(event.occurredAt)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <ol className="space-y-4">
        {attempt.questions.map((question) => {
          const answer = question.answer;
          const objective = question.type === 'OBJECTIVE';

          return (
            <li
              key={question.id}
              className="rounded-lg border border-line-soft bg-surface-raised p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="min-w-0 text-body leading-relaxed text-ink">
                  <span className="mr-2 font-semibold tabular-nums text-ink-muted">
                    {question.position}.
                  </span>
                  {question.prompt}
                </p>
                <Badge tone="neutral">
                  {question.marks} {question.marks === 1 ? 'mark' : 'marks'}
                </Badge>
              </div>

              {objective ? (
                <div className="mt-3 space-y-1 text-caption">
                  <p className="text-ink-muted">
                    Answered:{' '}
                    <span className="font-semibold text-ink">
                      {answer?.selectedOption ?? 'No answer'}
                    </span>
                    {' · '}Correct answer:{' '}
                    <span className="font-semibold text-ink">{question.correctOption}</span>
                  </p>
                  <p
                    className={
                      answer?.isCorrect ? 'font-semibold text-success-ink' : 'font-semibold text-danger'
                    }
                  >
                    {answer?.isCorrect
                      ? `Correct — ${answer.awardedMarks ?? question.marks} marks`
                      : 'Not correct — 0 marks'}
                  </p>
                </div>
              ) : (
                <div className="mt-3">
                  {answer?.answerText?.trim() ? (
                    <p className="whitespace-pre-wrap rounded-md bg-surface p-3 text-body leading-relaxed text-ink">
                      {answer.answerText}
                    </p>
                  ) : (
                    <p className="rounded-md bg-surface p-3 text-caption italic text-ink-subtle">
                      No answer given.
                    </p>
                  )}

                  <form action={markAnswerAction} className="mt-3 flex flex-wrap items-end gap-3">
                    <input type="hidden" name="schoolId" value={context.schoolId} />
                    <input type="hidden" name="attemptId" value={attempt.id} />
                    <input type="hidden" name="questionId" value={question.id} />

                    <div>
                      <label
                        htmlFor={`mark-${question.id}`}
                        className="mb-1.5 block text-caption font-medium text-ink-muted"
                      >
                        Marks awarded (out of {question.marks})
                      </label>
                      <input
                        id={`mark-${question.id}`}
                        name="awardedMarks"
                        type="number"
                        min={0}
                        max={question.marks}
                        defaultValue={answer?.awardedMarks ?? 0}
                        className="min-h-[44px] w-28 rounded-sm border border-line-strong bg-surface-raised px-3 text-body text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                      />
                    </div>

                    <button
                      type="submit"
                      className="min-h-[44px] rounded-sm border border-line-strong bg-surface-raised px-4 font-semibold text-ink transition hover:bg-surface"
                    >
                      Save mark
                    </button>

                    {answer?.awardedMarks === null || answer === null ? (
                      <span className="text-caption font-semibold text-warning-ink">
                        Not marked yet
                      </span>
                    ) : null}
                  </form>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {attempt.questions.every((question) => question.type === 'OBJECTIVE') ? (
        <Alert tone="info" title="Nothing to mark by hand" className="mt-6">
          Every question in this paper was marked automatically.
        </Alert>
      ) : null}
    </div>
  );
}
