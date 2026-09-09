import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound as nextNotFound } from 'next/navigation';
import { AppError } from '@/lib/http/errors';
import { getExamResults } from '@/lib/teaching/results';
import { teachingPageContext } from '@/lib/teaching/page-context';
import { Alert, Badge, Card, EmptyState, PageHeader, ProgressBar } from '@/components/ui';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Results' };

type Params = Promise<{ schoolId: string; examId: string }>;

const STATUS_LABEL: Record<string, string> = {
  NOT_STARTED: 'Not started',
  IN_PROGRESS: 'In progress',
  SUBMITTED: 'Handed in',
  AUTO_SUBMITTED: 'Time expired',
  ABANDONED: 'Abandoned',
};

/**
 * Results for one mock examination.
 *
 * Opening this page first closes any attempt whose time ran out, so a teacher
 * is looking at final state rather than at students who appear to still be
 * sitting an examination that ended hours ago.
 */
export default async function ExamResultsPage({ params }: { params: Params }) {
  const { schoolId, examId } = await params;
  const context = await teachingPageContext(
    schoolId,
    `/teach/${schoolId}/exams/${examId}/results`,
  );

  let data;
  try {
    data = await getExamResults({ context, mockExamId: examId });
  } catch (error) {
    if (error instanceof AppError && error.status === 404) nextNotFound();
    throw error;
  }

  const { exam, students, questions, summary } = data;

  return (
    <div className="shell max-w-5xl">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap gap-1 text-caption text-ink-muted">
        <Link href={`/teach/${context.schoolId}`} className="hover:text-primary">
          {context.schoolName}
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href={`/teach/${context.schoolId}/exams/${exam.id}`}
          className="hover:text-primary"
        >
          {exam.title}
        </Link>
      </nav>

      <PageHeader
        title="Results"
        description={`${exam.title} · ${exam.subjectName} · ${exam.objectiveMarksAvailable} of ${exam.totalMarks} marks are auto-marked`}
      />

      {exam.status !== 'CLOSED' && exam.status !== 'ARCHIVED' ? (
        <Alert tone="info" title="Students cannot see their marks yet" className="mb-6">
          Marks are released to students when you close this examination. Until then a student who
          has handed in sees only that their paper is in.
        </Alert>
      ) : null}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Enrolled" value={String(summary.enrolled)} />
        <Stat label="Handed in" value={`${summary.submitted} of ${summary.enrolled}`} />
        <Stat
          label="Class average"
          value={summary.averagePercentage === null ? '—' : `${summary.averagePercentage}%`}
          hint={summary.averagePercentage === null ? 'No marked papers yet' : 'Auto-marked questions'}
        />
        <Stat
          label="Awaiting your marking"
          value={String(summary.awaitingMarking)}
          hint={summary.awaitingMarking > 0 ? 'Short answers' : undefined}
        />
      </div>

      {students.length === 0 ? (
        <EmptyState
          icon="library"
          title="No students assigned"
          description="Assign this examination to a class, and every student in it will appear here with their result."
        />
      ) : (
        <section aria-labelledby="students" className="mb-8">
          <h2 id="students" className="mb-3 text-title">
            Students
          </h2>

          <div className="overflow-x-auto rounded-lg border border-line-soft bg-surface-raised">
            <table className="w-full min-w-[36rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft text-caption text-ink-muted">
                  <th scope="col" className="p-3 font-medium">
                    Student
                  </th>
                  <th scope="col" className="p-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="p-3 text-right font-medium">
                    Marks
                  </th>
                  <th scope="col" className="p-3 text-right font-medium">
                    Signals
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.userId} className="border-b border-line-soft last:border-0">
                    <th scope="row" className="p-3 font-medium text-ink">
                      {student.attemptId ? (
                        <Link
                          href={`/teach/${context.schoolId}/attempts/${student.attemptId}`}
                          className="text-primary hover:underline"
                        >
                          {student.displayName}
                        </Link>
                      ) : (
                        student.displayName
                      )}
                    </th>
                    <td className="p-3 text-caption text-ink-muted">
                      {STATUS_LABEL[student.status] ?? student.status}
                      {student.awaitingMarking > 0 ? (
                        <span className="ml-2 text-ink-subtle">
                          {student.awaitingMarking} to mark
                        </span>
                      ) : null}
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      {student.objectiveScore === null ? (
                        <span className="text-ink-subtle">—</span>
                      ) : (
                        <span className="font-semibold text-ink">
                          {student.objectiveScore}/{student.objectiveMarksAvailable}
                          {student.percentage !== null ? (
                            <span className="ml-2 font-normal text-ink-muted">
                              {student.percentage}%
                            </span>
                          ) : null}
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      {student.integritySignals > 0 ? (
                        <Badge tone="neutral">{student.integritySignals}</Badge>
                      ) : (
                        <span className="text-ink-subtle">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-2 text-caption leading-relaxed text-ink-subtle">
            Signals count moments the examination page lost focus or text was pasted. They are
            context for a conversation, not evidence of cheating — leaving a page has ordinary
            explanations, especially on a shared phone.
          </p>
        </section>
      )}

      {questions.length > 0 && summary.submitted > 0 ? (
        <section aria-labelledby="questions">
          <h2 id="questions" className="mb-1 text-title">
            Question breakdown
          </h2>
          <p className="mb-3 text-caption text-ink-muted">
            Across the {summary.submitted} {summary.submitted === 1 ? 'paper' : 'papers'} handed in.
            The questions most people missed are the ones worth teaching again.
          </p>

          <ul className="space-y-3">
            {[...questions]
              .sort((a, b) => (a.correctRate ?? 101) - (b.correctRate ?? 101))
              .map((question) => (
                <li
                  key={question.id}
                  className="rounded-lg border border-line-soft bg-surface-raised p-4"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="min-w-0 text-body text-ink">
                      <span className="mr-2 font-semibold tabular-nums text-ink-muted">
                        {question.position}.
                      </span>
                      {question.prompt}
                    </p>
                    <p className="shrink-0 text-caption tabular-nums text-ink-muted">
                      {question.correctRate === null ? (
                        'Not auto-marked'
                      ) : (
                        <>
                          <span className="font-semibold text-ink">{question.correctRate}%</span>{' '}
                          correct
                        </>
                      )}
                    </p>
                  </div>

                  {question.correctRate !== null ? (
                    <ProgressBar
                      value={question.correctRate}
                      label={`Question ${question.position}: ${question.correctRate}% correct`}
                      className="mt-2.5"
                    />
                  ) : null}
                </li>
              ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <p className="text-caption text-ink-muted">{label}</p>
      <p className="mt-1 text-[1.5rem] font-semibold tabular-nums tracking-[-0.02em] text-ink">
        {value}
      </p>
      {hint ? <p className="mt-0.5 text-caption text-ink-subtle">{hint}</p> : null}
    </Card>
  );
}
