import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound as nextNotFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { findAttemptResults } from '@/lib/learning/service';
import { describeScore } from '@/lib/learning/scoring';
import { AIGeneratedBadge, Badge, ButtonLink, Card, PageHeader, ProgressBar } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Quiz results' };

type Params = Promise<{ attemptId: string }>;

/**
 * Quiz results (UI/UX spec section 9).
 *
 * Shows the score, every question with the chosen answer and the correct one,
 * and the explanation. It deliberately makes no claim about examination
 * readiness (SRS FR-LEARN-06).
 */
export default async function QuizResultsPage({ params }: { params: Params }) {
  const { attemptId } = await params;

  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/practice/attempts/${attemptId}`);

  const attempt = await findAttemptResults({ userId: user.id, attemptId });
  if (!attempt) nextNotFound();

  const score = attempt.score ?? 0;
  const feedback = describeScore(score);
  const wrong = attempt.answers.filter((answer) => !answer.isCorrect);

  return (
    <div className="shell max-w-3xl">
      <PageHeader
        title={attempt.practiceSet.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <AIGeneratedBadge />
            <Badge tone="neutral">{attempt.practiceSet.subject.name}</Badge>
            {attempt.practiceSet.topic ? (
              <Badge tone="primary">{attempt.practiceSet.topic.name}</Badge>
            ) : null}
          </span>
        }
      />

      <Card className="bg-primary text-white">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-caption text-lavender">Your score</p>
            <p className="mt-1 text-[3rem] font-semibold leading-none tracking-[-0.05em]">{score}%</p>
            <p className="mt-2 text-caption text-lavender">
              {attempt.correctCount} of {attempt.totalQuestions} correct
            </p>
          </div>
          <div className="max-w-xs">
            <p className="font-semibold">{feedback.band}</p>
            <p className="mt-1 text-caption leading-relaxed text-white/80">{feedback.message}</p>
          </div>
        </div>
        <ProgressBar value={score} label="Score" className="mt-6 bg-white/25" />
      </Card>

      <div className="mt-5 flex flex-wrap gap-3">
        <ButtonLink href={`/practice/${attempt.practiceSet.id}`}>Try this quiz again</ButtonLink>
        <ButtonLink href="/practice" variant="outline">
          Generate another quiz
        </ButtonLink>
        <ButtonLink href={`/papers?subject=${attempt.practiceSet.subject.slug}`} variant="ghost">
          Find papers on this subject
        </ButtonLink>
      </div>

      {wrong.length > 0 ? (
        <p className="mt-8 rounded-md bg-warning-bg p-3 text-caption text-warning">
          {wrong.length} {wrong.length === 1 ? 'question' : 'questions'} to look at again. Read the
          explanations below before you retry.
        </p>
      ) : (
        <p className="mt-8 rounded-md bg-success-bg p-3 text-caption text-success">
          Every question correct. Try a harder set on the same topic.
        </p>
      )}

      <section className="mt-6 space-y-4" aria-label="Question review">
        {attempt.answers.map((answer, index) => {
          const question = answer.practiceQuestion;
          if (!question) return null;

          const options = normaliseOptions(question.options);

          return (
            <Card as="article" key={question.id}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-[0.95rem] font-semibold leading-relaxed text-ink">
                  <span className="text-ink-subtle">{index + 1}. </span>
                  {question.prompt}
                </h2>
                <Badge tone={answer.isCorrect ? 'success' : 'danger'}>
                  {answer.isCorrect ? 'Correct' : answer.selectedOption ? 'Wrong' : 'Not answered'}
                </Badge>
              </div>

              <ul className="mt-4 space-y-1.5">
                {options.map((option) => {
                  const isCorrect = option.key === question.correctOption;
                  const isChosen = option.key === answer.selectedOption;

                  return (
                    <li
                      key={option.key}
                      className={`flex items-start gap-2.5 rounded-md border p-3 text-body ${
                        isCorrect
                          ? 'border-success-solid/40 bg-success-bg'
                          : isChosen
                            ? 'border-danger-solid/40 bg-danger-bg'
                            : 'border-line-soft bg-surface'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full border border-current text-caption font-bold"
                      >
                        {option.key}
                      </span>
                      <span className="flex-1 leading-relaxed text-ink">{option.text}</span>
                      {isCorrect ? (
                        <span className="shrink-0 text-caption font-bold text-success">Correct</span>
                      ) : isChosen ? (
                        <span className="shrink-0 text-caption font-bold text-danger">You chose</span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>

              <div className="mt-4 rounded-md bg-lavender/50 p-3.5">
                <p className="text-caption font-bold text-primary-ink">Why</p>
                <p className="mt-1 text-body leading-relaxed text-ink">{question.explanation}</p>
              </div>
            </Card>
          );
        })}
      </section>

      <p className="mt-8 text-caption leading-relaxed text-ink-muted">
        These questions and explanations were generated by the AI study assistant. They are practice
        material, not official examination questions or marking schemes.
      </p>

      <p className="mt-4">
        <Link href="/me" className="text-caption font-bold text-primary hover:underline">
          See all your progress
          <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
        </Link>
      </p>
    </div>
  );
}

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
