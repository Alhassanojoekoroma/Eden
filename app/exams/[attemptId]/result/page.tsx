import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound as nextNotFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { AppError } from '@/lib/http/errors';
import { getStudentResult } from '@/lib/teaching/attempts';
import { Alert, Badge, Card, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Your examination result' };

type Params = Promise<{ attemptId: string }>;

/**
 * A student's own result.
 *
 * Marks stay hidden until the teacher closes the examination: releasing them to
 * whoever finishes first would hand the paper to everyone still sitting it. The
 * page says so plainly rather than showing an empty score.
 */
export default async function ExamResultPage({ params }: { params: Params }) {
  const { attemptId } = await params;

  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/exams/${attemptId}/result`);

  let result;
  try {
    result = await getStudentResult({ user, attemptId });
  } catch (error) {
    if (error instanceof AppError && error.status === 404) nextNotFound();
    // Still in progress: send them back to finish it.
    if (error instanceof AppError && error.status === 400) redirect(`/exams/${attemptId}`);
    throw error;
  }

  const percentage =
    result.resultsReleased && result.objectiveScore !== null && result.totalMarks > 0
      ? Math.round((result.objectiveScore / result.totalMarks) * 100)
      : null;

  return (
    <div className="shell max-w-3xl">
      <PageHeader
        title={result.mockExam.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{result.mockExam.subject.name}</Badge>
            <Badge tone={result.status === 'AUTO_SUBMITTED' ? 'warning' : 'success'}>
              {result.status === 'AUTO_SUBMITTED' ? 'time expired' : 'handed in'}
            </Badge>
          </span>
        }
      />

      {result.status === 'AUTO_SUBMITTED' ? (
        <Alert tone="warning" title="Your time ran out" className="mb-6">
          The examination was handed in automatically when the clock reached zero. Everything you
          had answered by then was saved and counts.
        </Alert>
      ) : null}

      {!result.resultsReleased ? (
        <Card>
          <h2 className="text-base font-semibold text-ink">Your paper is in</h2>
          <p className="mt-1.5 max-w-prose text-body leading-relaxed text-ink-muted">
            Your teacher releases marks once everyone has sat this examination. Your answers are
            saved and nothing more is needed from you.
          </p>
          <p className="mt-4">
            <Link href="/exams" className="text-caption font-bold text-primary hover:underline">
              Back to your examinations
            </Link>
          </p>
        </Card>
      ) : (
        <>
          <Card className="mb-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="text-caption text-ink-muted">Marks</p>
                <p className="mt-1 text-[2rem] font-semibold tabular-nums tracking-[-0.03em] text-ink">
                  {result.objectiveScore} <span className="text-ink-muted">/ {result.totalMarks}</span>
                </p>
              </div>
              {percentage !== null ? (
                <p className="text-[1.5rem] font-semibold tabular-nums text-ink">{percentage}%</p>
              ) : null}
            </div>

            {result.awaitingMarking > 0 ? (
              <p className="mt-3 text-caption text-ink-muted">
                {result.awaitingMarking}{' '}
                {result.awaitingMarking === 1 ? 'question is' : 'questions are'} still being marked
                by your teacher, so this total may go up.
              </p>
            ) : null}
          </Card>

          <h2 className="mb-3 text-title">Your answers</h2>
          <ol className="space-y-3">
            {result.questions.map((question) => {
              const answer = question.answer;
              return (
                <li
                  key={question.id}
                  className="rounded-lg border border-line-soft bg-surface-raised p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <p className="min-w-0 text-body leading-relaxed text-ink">
                      <span className="mr-2 font-semibold tabular-nums text-ink-muted">
                        {question.position}.
                      </span>
                      {question.prompt}
                    </p>
                    <Badge
                      tone={
                        answer?.awardedMarks === null || !answer
                          ? 'neutral'
                          : answer.isCorrect
                            ? 'success'
                            : 'warning'
                      }
                    >
                      {answer?.awardedMarks ?? '—'} / {question.marks}
                    </Badge>
                  </div>

                  {question.type === 'SHORT_ANSWER' && answer?.answerText ? (
                    <p className="mt-3 whitespace-pre-wrap rounded-md bg-surface p-3 text-caption leading-relaxed text-ink-muted">
                      {answer.answerText}
                    </p>
                  ) : null}

                  {question.type === 'OBJECTIVE' ? (
                    <p className="mt-2 text-caption text-ink-muted">
                      You answered {answer?.selectedOption ?? 'nothing'}.
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}
