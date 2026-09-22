import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound as nextNotFound } from 'next/navigation';
import type { MockExamStatus } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { AppError } from '@/lib/http/errors';
import { canTransition, getMockExamForBuilder, listClasses } from '@/lib/teaching/exams';
import { teachingPageContext } from '@/lib/teaching/page-context';
import {
  deleteQuestionAction,
  moveQuestionAction,
  rotateAccessCodeAction,
  setAssignmentAction,
  setExamStatusAction,
} from '@/app/actions/teaching';
import { Alert, Badge, ButtonLink, Card, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { ExamDetailsForm, QuestionForm } from '@/components/teaching/exam-forms';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Examination builder' };

type Params = Promise<{ schoolId: string; examId: string }>;
type Search = Promise<{ notice?: string }>;

const STATUS_TONE = {
  DRAFT: 'neutral',
  SCHEDULED: 'primary',
  OPEN: 'success',
  CLOSED: 'warning',
  ARCHIVED: 'neutral',
} as const;

const NEXT_STATUSES: MockExamStatus[] = ['DRAFT', 'SCHEDULED', 'OPEN', 'CLOSED', 'ARCHIVED'];

const STATUS_ACTION_LABEL: Record<MockExamStatus, string> = {
  DRAFT: 'Return to draft',
  SCHEDULED: 'Schedule',
  OPEN: 'Open now',
  CLOSED: 'Close',
  ARCHIVED: 'Archive',
};

/**
 * The examination builder.
 *
 * The paper freezes once a student starts: at that point the question forms are
 * replaced by an explanation rather than left enabled and rejected on submit,
 * so a teacher is never invited to make an edit the server will refuse.
 */
export default async function ExamBuilderPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Search;
}) {
  const { schoolId, examId } = await params;
  const { notice } = await searchParams;
  const context = await teachingPageContext(schoolId, `/teach/${schoolId}/exams/${examId}`);

  let exam;
  try {
    exam = await getMockExamForBuilder({ context, mockExamId: examId });
  } catch (error) {
    if (error instanceof AppError && error.status === 404) nextNotFound();
    throw error;
  }

  const [subjects, nationalExams, classes] = await Promise.all([
    prisma.subject.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    prisma.exam.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, name: true },
    }),
    listClasses(context.schoolId),
  ]);

  const assignedClassIds = new Set(exam.assignments.map((assignment) => assignment.class.id));
  const transitions = NEXT_STATUSES.filter((status) => canTransition(exam.status, status));

  return (
    <div className="shell max-w-5xl">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap gap-1 text-caption text-ink-muted">
        <Link href="/teach" className="hover:text-primary">
          Teaching
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`/teach/${context.schoolId}`} className="hover:text-primary">
          {context.schoolName}
        </Link>
      </nav>

      <PageHeader
        title={exam.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={STATUS_TONE[exam.status]}>{exam.status.toLowerCase()}</Badge>
            <Badge tone="neutral">{exam.subject.name}</Badge>
            <Badge tone="neutral">{exam.durationMinutes} minutes</Badge>
            <Badge tone="neutral">
              {exam.totalMarks} {exam.totalMarks === 1 ? 'mark' : 'marks'}
            </Badge>
          </span>
        }
      />

      <div className="mb-6 flex flex-wrap gap-3">
        <ButtonLink href={`/teach/${context.schoolId}/exams/${exam.id}/results`} variant="outline">
          Results ({exam._count.attempts})
        </ButtonLink>

        {transitions.map((status) => (
          <form key={status} action={setExamStatusAction}>
            <input type="hidden" name="schoolId" value={context.schoolId} />
            <input type="hidden" name="mockExamId" value={exam.id} />
            <input type="hidden" name="status" value={status} />
            <button
              type="submit"
              className="min-h-[44px] rounded-sm border border-line-strong bg-surface-raised px-4 font-semibold text-ink transition hover:bg-surface"
            >
              {STATUS_ACTION_LABEL[status]}
            </button>
          </form>
        ))}
      </div>

      {notice ? (
        <Alert tone="warning" title="That did not go through" className="mb-6">
          {notice}
        </Alert>
      ) : null}

      {!exam.editable ? (
        <Alert tone="warning" title="The paper is now fixed" className="mb-6">
          {exam._count.attempts > 0
            ? 'Students have started this examination, so its questions can no longer be changed. Timing and instructions can still be adjusted.'
            : 'This examination has been released, so its questions can no longer be changed. Return it to draft to edit the paper.'}
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="questions">
            <h2 id="questions" className="mb-3 text-title">
              Questions
            </h2>

            {exam.questions.length === 0 ? (
              <EmptyState
                icon="practice"
                title="No questions yet"
                description="Add the first question below. Objective questions are marked automatically; short answers are left for you to mark."
              />
            ) : (
              <ol className="space-y-3">
                {exam.questions.map((question, index) => (
                  <li
                    key={question.id}
                    className="rounded-lg border border-line-soft bg-surface-raised p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 gap-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface text-caption font-bold tabular-nums text-ink-muted">
                          {question.position}
                        </span>
                        <div className="min-w-0">
                          <p className="text-body leading-relaxed text-ink">{question.prompt}</p>
                          <p className="mt-1 text-caption text-ink-subtle">
                            {question.type === 'OBJECTIVE'
                              ? `Objective · answer ${question.correctOption}`
                              : 'Short answer · you mark it'}{' '}
                            · {question.marks} {question.marks === 1 ? 'mark' : 'marks'}
                          </p>
                        </div>
                      </div>

                      {exam.editable ? (
                        <div className="flex shrink-0 gap-1">
                          <QuestionMoveButton
                            schoolId={context.schoolId}
                            examId={exam.id}
                            questionId={question.id}
                            direction="up"
                            disabled={index === 0}
                          />
                          <QuestionMoveButton
                            schoolId={context.schoolId}
                            examId={exam.id}
                            questionId={question.id}
                            direction="down"
                            disabled={index === exam.questions.length - 1}
                          />
                          <form action={deleteQuestionAction}>
                            <input type="hidden" name="schoolId" value={context.schoolId} />
                            <input type="hidden" name="mockExamId" value={exam.id} />
                            <input type="hidden" name="questionId" value={question.id} />
                            <button
                              type="submit"
                              aria-label={`Delete question ${question.position}`}
                              className="grid h-9 w-9 place-items-center rounded-sm border border-line-strong text-ink-muted transition hover:border-danger hover:text-danger"
                            >
                              <Icon name="cross" size={14} />
                            </button>
                          </form>
                        </div>
                      ) : null}
                    </div>

                    {question.type === 'OBJECTIVE' && Array.isArray(question.options) ? (
                      <ul className="mt-3 grid gap-1 pl-10 text-caption text-ink-muted sm:grid-cols-2">
                        {(question.options as Array<{ key: string; text: string }>).map((option) => (
                          <li key={option.key}>
                            <span
                              className={
                                option.key === question.correctOption
                                  ? 'font-semibold text-success-ink'
                                  : undefined
                              }
                            >
                              {option.key}. {option.text}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    {exam.editable ? (
                      <details className="mt-3 pl-10">
                        <summary className="cursor-pointer text-caption font-semibold text-primary">
                          Edit this question
                        </summary>
                        <div className="mt-3">
                          <QuestionForm
                            schoolId={context.schoolId}
                            mockExamId={exam.id}
                            topics={exam.topics}
                            defaults={{
                              id: question.id,
                              type: question.type,
                              prompt: question.prompt,
                              marks: question.marks,
                              options: Array.isArray(question.options)
                                ? (question.options as Array<{ key: string; text: string }>)
                                : [],
                              correctOption: question.correctOption,
                              topicId: question.topicId,
                            }}
                          />
                        </div>
                      </details>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}

            {exam.editable ? (
              <Card className="mt-4">
                <h3 className="mb-3 text-base font-semibold text-ink">Add a question</h3>
                <QuestionForm schoolId={context.schoolId} mockExamId={exam.id} topics={exam.topics} />
              </Card>
            ) : null}
          </section>
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="mb-1 text-base font-semibold text-ink">Join code</h2>
            <p className="mb-3 text-caption leading-relaxed text-ink-muted">
              Students reach this examination through their class, not this code. It is a
              convenience for finding it, never permission on its own.
            </p>
            <p className="rounded-md bg-surface-sunken p-3 text-center text-[1.25rem] font-semibold tracking-[0.2em] text-ink">
              {exam.accessCode}
            </p>
            <form action={rotateAccessCodeAction} className="mt-3">
              <input type="hidden" name="schoolId" value={context.schoolId} />
              <input type="hidden" name="mockExamId" value={exam.id} />
              <button
                type="submit"
                className="text-caption font-semibold text-primary hover:underline"
              >
                Generate a new code
              </button>
            </form>
          </Card>

          <Card>
            <h2 className="mb-1 text-base font-semibold text-ink">Classes sitting this</h2>
            <p className="mb-3 text-caption leading-relaxed text-ink-muted">
              Only students in an assigned class can open this examination.
            </p>

            {classes.length === 0 ? (
              <p className="text-caption text-ink-muted">
                No classes yet.{' '}
                <Link
                  href={`/teach/${context.schoolId}/classes`}
                  className="font-semibold text-primary hover:underline"
                >
                  Create one
                </Link>
                .
              </p>
            ) : (
              <ul className="space-y-2">
                {classes.map((klass) => {
                  const assigned = assignedClassIds.has(klass.id);
                  return (
                    <li key={klass.id}>
                      <form
                        action={setAssignmentAction}
                        className="flex items-center justify-between gap-3"
                      >
                        <input type="hidden" name="schoolId" value={context.schoolId} />
                        <input type="hidden" name="mockExamId" value={exam.id} />
                        <input type="hidden" name="classId" value={klass.id} />
                        <input type="hidden" name="assigned" value={assigned ? 'false' : 'true'} />

                        <span className="min-w-0">
                          <span className="block truncate text-body text-ink">{klass.name}</span>
                          <span className="block text-caption text-ink-subtle">
                            {klass._count.enrolments}{' '}
                            {klass._count.enrolments === 1 ? 'student' : 'students'}
                          </span>
                        </span>

                        <button
                          type="submit"
                          className={`min-h-[36px] shrink-0 rounded-sm px-3 text-caption font-semibold transition ${
                            assigned
                              ? 'bg-primary-softer text-primary-ink hover:bg-lavender'
                              : 'border border-line-strong text-ink hover:bg-surface'
                          }`}
                        >
                          {assigned ? 'Assigned' : 'Assign'}
                        </button>
                      </form>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-semibold text-ink">Details</h2>
            <ExamDetailsForm
              schoolId={context.schoolId}
              subjects={subjects}
              exams={nationalExams}
              mode="edit"
              defaults={{
                id: exam.id,
                title: exam.title,
                subjectId: exam.subjectId,
                examId: exam.examId,
                instructions: exam.instructions,
                durationMinutes: exam.durationMinutes,
                opensAt: exam.opensAt,
                closesAt: exam.closesAt,
                shuffleQuestions: exam.shuffleQuestions,
              }}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}

function QuestionMoveButton({
  schoolId,
  examId,
  questionId,
  direction,
  disabled,
}: {
  schoolId: string;
  examId: string;
  questionId: string;
  direction: 'up' | 'down';
  disabled: boolean;
}) {
  return (
    <form action={moveQuestionAction}>
      <input type="hidden" name="schoolId" value={schoolId} />
      <input type="hidden" name="mockExamId" value={examId} />
      <input type="hidden" name="questionId" value={questionId} />
      <input type="hidden" name="direction" value={direction} />
      <button
        type="submit"
        disabled={disabled}
        aria-label={direction === 'up' ? 'Move question up' : 'Move question down'}
        className="grid h-9 w-9 place-items-center rounded-sm border border-line-strong text-ink-muted transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-35"
      >
        <Icon
          name="chevron-right"
          size={14}
          className={direction === 'up' ? '-rotate-90' : 'rotate-90'}
        />
      </button>
    </form>
  );
}
