import type { Metadata } from 'next';
import { notFound as nextNotFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { findPracticeSetForAttempt, startAttempt } from '@/lib/learning/service';
import { QuizSession, type SessionQuestion } from '@/components/practice/quiz-session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Practice quiz' };

type Params = Promise<{ setId: string }>;

/**
 * Quiz session page.
 *
 * Starting (or resuming) the attempt happens server-side on load, so the answer
 * key never travels to the browser and the attempt row exists before the first
 * answer is chosen.
 */
export default async function QuizSessionPage({ params }: { params: Params }) {
  const { setId } = await params;

  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/practice/${setId}`);

  const set = await findPracticeSetForAttempt({ userId: user.id, setId });
  if (!set) nextNotFound();

  const attempt = await startAttempt({ userId: user.id, setId });

  const questions: SessionQuestion[] = set.questions.map((question) => ({
    id: question.id,
    position: question.position,
    prompt: question.prompt,
    options: normaliseOptions(question.options),
  }));

  if (questions.length === 0) nextNotFound();

  return (
    <div className="shell max-w-3xl">
      <QuizSession
        attemptId={attempt.id}
        setTitle={set.title}
        subjectName={set.subject.name}
        topicName={set.topic?.name ?? null}
        questions={questions}
      />
    </div>
  );
}

/** Options are stored as JSON; validate their shape before rendering. */
function normaliseOptions(value: unknown): Array<{ key: string; text: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (entry): entry is { key: string; text: string } =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof (entry as { key?: unknown }).key === 'string' &&
        typeof (entry as { text?: unknown }).text === 'string',
    )
    .map((entry) => ({ key: entry.key, text: entry.text }));
}
