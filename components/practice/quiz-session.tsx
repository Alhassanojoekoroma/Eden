'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AIGeneratedBadge, Alert, Badge, ProgressBar } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { enqueue } from '@/lib/offline/client-queue';

/**
 * Quiz session (UI/UX spec section 3).
 *
 * One question at a time, which suits a small screen and keeps the DOM tiny.
 * Answers live in component state until submission; the score is computed on the
 * server from the stored answer key, never here.
 *
 * If the connection drops at submission, the attempt is queued in IndexedDB so
 * the student's work is not lost.
 */

export interface SessionQuestion {
  id: string;
  position: number;
  prompt: string;
  options: Array<{ key: string; text: string }>;
}

export function QuizSession({
  attemptId,
  setTitle,
  subjectName,
  topicName,
  questions,
}: {
  attemptId: string;
  setTitle: string;
  subjectName: string;
  topicName: string | null;
  questions: SessionQuestion[];
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queuedOffline, setQueuedOffline] = useState(false);

  const question = questions[index];
  const answeredCount = Object.keys(answers).length;
  const isLast = index === questions.length - 1;

  // Warn before an accidental navigation away from a part-finished attempt.
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (answeredCount > 0 && !busy) event.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [answeredCount, busy]);

  if (!question) return null;

  const choose = (optionKey: string) => {
    setAnswers((current) => ({ ...current, [question.id]: optionKey }));
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);

    const payload = {
      answers: questions.map((item) => ({
        questionId: item.id,
        selectedOption: answers[item.id] ?? null,
      })),
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const queued = await enqueue('QUIZ_ATTEMPT_SUBMITTED', { attemptId, ...payload });
      if (queued) {
        setQueuedOffline(true);
      } else {
        setError(
          'You are offline and this device could not store your answers. Reconnect and submit again.',
        );
      }
      setBusy(false);
      return;
    }

    try {
      const response = await fetch(`/api/practice-attempts/${attemptId}/submit`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.status === 409) {
        // Already submitted — go straight to the results rather than erroring.
        router.push(`/practice/attempts/${attemptId}`);
        return;
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        setError(body?.error?.message ?? 'Your answers could not be submitted. Please try again.');
        setBusy(false);
        return;
      }

      router.push(`/practice/attempts/${attemptId}`);
    } catch {
      // Network dropped mid-submit: queue rather than lose the attempt.
      const queued = await enqueue('QUIZ_ATTEMPT_SUBMITTED', { attemptId, ...payload });
      if (queued) setQueuedOffline(true);
      else setError('Your answers could not be submitted. Check your connection and try again.');
      setBusy(false);
    }
  };

  if (queuedOffline) {
    return (
      <div className="rounded-lg border border-line-soft bg-surface-raised p-6">
        <Alert tone="success" title="Your answers are saved on this device">
          You were offline, so we kept your attempt here. It will be marked automatically the next
          time you are connected, and the result will appear in My Learning.
        </Alert>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/practice"
            className="min-h-[44px] rounded-sm border border-line-strong bg-surface-raised px-4 py-2.5 font-semibold text-ink hover:bg-surface"
          >
            Back to practice
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-line-soft bg-surface-raised">
      <div className="border-b border-line-soft p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <AIGeneratedBadge />
          <Badge tone="neutral">{subjectName}</Badge>
          {topicName ? <Badge tone="primary">{topicName}</Badge> : null}
        </div>

        <h1 className="mt-3 text-title">{setTitle}</h1>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-caption text-ink-muted">
            <span>
              Question {index + 1} of {questions.length}
            </span>
            <span>{answeredCount} answered</span>
          </div>
          <ProgressBar
            value={((index + 1) / questions.length) * 100}
            label={`Question ${index + 1} of ${questions.length}`}
          />
        </div>
      </div>

      <div className="p-4 sm:p-5">
        <fieldset>
          <legend className="text-[0.95rem] font-semibold leading-relaxed text-ink">
            {question.prompt}
          </legend>

          <ul className="mt-4 space-y-2">
            {question.options.map((option) => {
              const selected = answers[question.id] === option.key;
              const inputId = `q-${question.id}-${option.key}`;
              return (
                <li key={option.key}>
                  <label
                    htmlFor={inputId}
                    className={`flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition ${
                      selected
                        ? 'border-primary bg-primary-softer'
                        : 'border-line-strong bg-surface-raised hover:border-primary/50'
                    }`}
                  >
                    <input
                      id={inputId}
                      type="radio"
                      name={`question-${question.id}`}
                      value={option.key}
                      checked={selected}
                      onChange={() => choose(option.key)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`mt-px grid h-6 w-6 shrink-0 place-items-center rounded-full border text-caption font-bold ${
                        selected
                          ? 'border-primary bg-primary text-white'
                          : 'border-line-strong text-ink-muted'
                      }`}
                    >
                      {option.key}
                    </span>
                    <span className="text-body leading-relaxed text-ink">{option.text}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>

        {error ? (
          <Alert tone="error" title="Could not submit" className="mt-4">
            {error}
          </Alert>
        ) : null}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setIndex((value) => Math.max(0, value - 1))}
            disabled={index === 0}
            className="min-h-[44px] rounded-sm border border-line-strong bg-surface-raised px-4 font-semibold text-ink transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon name="chevron-left" size={16} />
          Previous
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={submit}
              disabled={busy}
              className="min-h-[44px] rounded-sm bg-primary px-6 font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
            >
              {busy ? 'Marking…' : 'Submit answers'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIndex((value) => Math.min(questions.length - 1, value + 1))}
              className="min-h-[44px] rounded-sm bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover"
            >
              Next
              <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
            </button>
          )}
        </div>

        {isLast && answeredCount < questions.length ? (
          <p className="mt-3 text-caption text-ink-muted">
            {questions.length - answeredCount} question
            {questions.length - answeredCount === 1 ? '' : 's'} still unanswered. Unanswered
            questions are marked wrong.
          </p>
        ) : null}
      </div>
    </div>
  );
}
