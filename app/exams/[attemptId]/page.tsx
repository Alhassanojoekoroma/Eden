import type { Metadata } from 'next';
import { notFound as nextNotFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { AppError } from '@/lib/http/errors';
import { getAttemptForRunner } from '@/lib/teaching/attempts';
import { ExamRunner, type RunnerQuestion } from '@/components/teaching/exam-runner';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Examination in progress' };

type Params = Promise<{ attemptId: string }>;

/**
 * The examination itself.
 *
 * A finished attempt redirects to its result rather than rendering the paper
 * again, so reloading after handing in cannot reopen a sitting.
 */
export default async function ExamAttemptPage({ params }: { params: Params }) {
  const { attemptId } = await params;

  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/exams/${attemptId}`);

  let data;
  try {
    data = await getAttemptForRunner({ user, attemptId });
  } catch (error) {
    if (error instanceof AppError && error.status === 404) nextNotFound();
    throw error;
  }

  if (data.attempt.status !== 'IN_PROGRESS') {
    redirect(`/exams/${attemptId}/result`);
  }

  // The deadline passed while the page was away; the server will finalise it,
  // so send the student to the result rather than to a paper they cannot save.
  if (data.attempt.expired || !data.attempt.dueAt) {
    redirect(`/exams/${attemptId}/result`);
  }

  const questions: RunnerQuestion[] = data.questions.map((question) => ({
    id: question.id,
    number: question.number,
    type: question.type,
    prompt: question.prompt,
    marks: question.marks,
    options: Array.isArray(question.options)
      ? (question.options as Array<{ key: string; text: string }>)
      : [],
    selectedOption: question.selectedOption,
    answerText: question.answerText,
  }));

  return (
    <div className="shell max-w-3xl">
      <ExamRunner
        attemptId={data.attempt.id}
        title={data.exam.title}
        subjectName={data.exam.subjectName}
        instructions={data.exam.instructions}
        dueAt={data.attempt.dueAt.toISOString()}
        totalMarks={data.exam.totalMarks}
        questions={questions}
      />
    </div>
  );
}
