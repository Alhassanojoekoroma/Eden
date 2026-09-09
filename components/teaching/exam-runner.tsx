'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Badge } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

/**
 * The timed examination runner.
 *
 * The countdown here is a display of `dueAt`, which the server computed and
 * stored when the attempt started. Nothing this component does can extend it:
 * when it reaches zero the client hands in, and if it never does, the server
 * closes the attempt when the teacher opens the results. Changing the clock,
 * pausing the tab or editing the DOM buys no extra time.
 *
 * Answers autosave as they are given, so a dropped connection or a closed tab
 * costs at most the last unsaved change rather than the whole paper.
 */

export interface RunnerQuestion {
  id: string;
  number: number;
  type: 'OBJECTIVE' | 'SHORT_ANSWER';
  prompt: string;
  marks: number;
  options: Array<{ key: string; text: string }>;
  selectedOption: string | null;
  answerText: string | null;
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export function ExamRunner({
  attemptId,
  title,
  subjectName,
  instructions,
  dueAt,
  totalMarks,
  questions,
}: {
  attemptId: string;
  title: string;
  subjectName: string;
  instructions: string | null;
  dueAt: string;
  totalMarks: number;
  questions: RunnerQuestion[];
}) {
  const router = useRouter();
  const deadline = new Date(dueAt).getTime();

  const [answers, setAnswers] = useState<Record<string, { option: string | null; text: string }>>(
    () =>
      Object.fromEntries(
        questions.map((question) => [
          question.id,
          { option: question.selectedOption, text: question.answerText ?? '' },
        ]),
      ),
  );
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(() => Math.max(0, deadline - Date.now()));
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submittedRef = useRef(false);

  // What the server is known to hold, so an unsaved change can be flushed
  // before handing in.
  const savedRef = useRef<Record<string, { option: string | null; text: string }>>(
    Object.fromEntries(
      questions.map((question) => [
        question.id,
        { option: question.selectedOption, text: question.answerText ?? '' },
      ]),
    ),
  );

  // Saves run in a chain rather than in parallel, so two rapid changes to the
  // same question cannot land out of order.
  const saveChain = useRef<Promise<unknown>>(Promise.resolve());

  // Mirrors `answers` so the hand-in path can read the latest values without
  // being rebuilt on every keystroke.
  const answersRef = useRef(answers);
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const postAnswer = useCallback(
    async (questionId: string, payload: { selectedOption?: string | null; answerText?: string | null }) => {
      const response = await fetch(`/api/exams/attempts/${attemptId}/answers`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questionId, ...payload }),
      });
      if (!response.ok) throw new Error('save failed');
      return response;
    },
    [attemptId],
  );

  const handIn = useCallback(
    async (reason: 'student' | 'time') => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);

      // Answering and immediately handing in must not lose that answer: wait
      // for saves already in flight, then push anything still unsaved —
      // typically a short answer whose box never lost focus.
      try {
        await saveChain.current;

        const unsaved = questions.filter((question) => {
          const current = answersRef.current[question.id];
          const saved = savedRef.current[question.id];
          if (!current || !saved) return false;
          return question.type === 'OBJECTIVE'
            ? current.option !== saved.option
            : current.text !== saved.text;
        });

        for (const question of unsaved) {
          const current = answersRef.current[question.id]!;
          await postAnswer(
            question.id,
            question.type === 'OBJECTIVE'
              ? { selectedOption: current.option }
              : { answerText: current.text },
          );
          savedRef.current[question.id] = { ...current };
        }
      } catch {
        // The submit below grades whatever the server did receive; a lost last
        // keystroke is better reported by the result than by blocking hand-in.
        setSaveState('error');
      }

      try {
        const response = await fetch(`/api/exams/attempts/${attemptId}/submit`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ reason }),
        });

        if (!response.ok && response.status !== 409) {
          const body = (await response.json().catch(() => null)) as
            | { error?: { message?: string } }
            | null;
          setError(body?.error?.message ?? 'Your paper could not be handed in. Please try again.');
          submittedRef.current = false;
          setSubmitting(false);
          return;
        }
      } catch {
        setError(
          'We could not reach the server to hand in your paper. Check your connection and try again.',
        );
        submittedRef.current = false;
        setSubmitting(false);
        return;
      }

      router.push(`/exams/${attemptId}/result`);
    },
    [attemptId, postAnswer, questions, router],
  );

  // One timer for the whole paper, reading the wall clock each tick rather than
  // counting its own ticks, so a throttled background tab cannot fall behind.
  useEffect(() => {
    const tick = () => {
      const left = Math.max(0, deadline - Date.now());
      setRemaining(left);
      if (left === 0) void handIn('time');
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [deadline, handIn]);

  /**
   * Integrity signals.
   *
   * Recorded as events for a teacher to interpret. Nothing here blocks the
   * student, ends the attempt or accuses anyone — leaving the tab has ordinary
   * explanations, and the PRD is explicit that this is evidence, not proof.
   */
  useEffect(() => {
    const send = (signal: string) => {
      const body = JSON.stringify({ signal, occurredAt: new Date().toISOString() });
      const url = `/api/exams/attempts/${attemptId}/integrity`;

      // sendBeacon survives the page going away, which is exactly when the
      // interesting signals happen.
      if (navigator.sendBeacon) {
        navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
        return;
      }
      void fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => undefined);
    };

    const onVisibility = () => send(document.hidden ? 'TAB_HIDDEN' : 'TAB_VISIBLE');
    const onBlur = () => send('WINDOW_BLUR');
    const onFocus = () => send('WINDOW_FOCUS');
    const onPaste = () => send('PASTE');
    const onOnline = () => send('RECONNECTED');

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('paste', onPaste);
    window.addEventListener('online', onOnline);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('paste', onPaste);
      window.removeEventListener('online', onOnline);
    };
  }, [attemptId]);

  const save = useCallback(
    (questionId: string, payload: { selectedOption?: string | null; answerText?: string | null }) => {
      setSaveState('saving');

      saveChain.current = saveChain.current
        .then(() => postAnswer(questionId, payload))
        .then(() => {
          // Record what was actually sent, not what state holds now — the
          // student may have typed on while this request was in flight.
          const previous = savedRef.current[questionId] ?? { option: null, text: '' };
          savedRef.current[questionId] = {
            option:
              payload.selectedOption !== undefined
                ? (payload.selectedOption ?? null)
                : previous.option,
            text: payload.answerText !== undefined ? (payload.answerText ?? '') : previous.text,
          };
          setSaveState('saved');
        })
        .catch(() => {
          setSaveState('error');
        });

      return saveChain.current;
    },
    [postAnswer],
  );

  const chooseOption = (questionId: string, option: string) => {
    setAnswers((current) => ({ ...current, [questionId]: { ...current[questionId]!, option } }));
    void save(questionId, { selectedOption: option });
  };

  // Free text is saved on blur rather than on every keystroke, which keeps a
  // slow connection usable.
  const saveText = (questionId: string) => {
    void save(questionId, { answerText: answersRef.current[questionId]?.text ?? '' });
  };

  const question = questions[index];
  if (!question) return null;

  const answeredCount = questions.filter((item) => {
    const answer = answers[item.id];
    return item.type === 'OBJECTIVE' ? answer?.option != null : Boolean(answer?.text.trim());
  }).length;

  const minutesLeft = Math.floor(remaining / 60_000);
  const secondsLeft = Math.floor((remaining % 60_000) / 1000);
  const urgent = remaining <= 5 * 60_000;

  return (
    <div className="rounded-lg border border-line-soft bg-surface-raised">
      <div className="border-b border-line-soft p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-title">{title}</h1>
            <p className="mt-0.5 text-caption text-ink-muted">
              {subjectName} · {questions.length} questions · {totalMarks} marks
            </p>
          </div>

          <div
            // Announced politely so a screen-reader user is told the time is
            // short without the countdown chattering every second.
            role="timer"
            aria-live={urgent ? 'polite' : 'off'}
            className={`rounded-md px-3 py-2 text-center tabular-nums ${
              urgent ? 'bg-danger/10 text-danger' : 'bg-surface text-ink'
            }`}
          >
            <span className="block text-[1.25rem] font-semibold leading-none">
              {minutesLeft}:{String(secondsLeft).padStart(2, '0')}
            </span>
            <span className="mt-1 block text-caption">
              {remaining === 0 ? 'Time is up' : 'remaining'}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-caption text-ink-muted">
          <span>
            Question {index + 1} of {questions.length}
          </span>
          <span aria-hidden="true">·</span>
          <span>{answeredCount} answered</span>
          <span aria-hidden="true">·</span>
          <SaveIndicator state={saveState} />
        </div>
      </div>

      {instructions && index === 0 ? (
        <div className="border-b border-line-soft p-4 sm:p-5">
          <Alert tone="info" title="Instructions">
            {instructions}
          </Alert>
        </div>
      ) : null}

      <div className="p-4 sm:p-5">
        <fieldset>
          <legend className="flex flex-wrap items-baseline gap-2 text-[0.95rem] font-semibold leading-relaxed text-ink">
            <span>{question.prompt}</span>
            <Badge tone="neutral">
              {question.marks} {question.marks === 1 ? 'mark' : 'marks'}
            </Badge>
          </legend>

          {question.type === 'OBJECTIVE' ? (
            <ul className="mt-4 space-y-2">
              {question.options.map((option) => {
                const selected = answers[question.id]?.option === option.key;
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
                        onChange={() => chooseOption(question.id, option.key)}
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
          ) : (
            <div className="mt-4">
              <label htmlFor={`answer-${question.id}`} className="sr-only">
                Your answer
              </label>
              <textarea
                id={`answer-${question.id}`}
                rows={8}
                maxLength={5000}
                value={answers[question.id]?.text ?? ''}
                onChange={(event) =>
                  setAnswers((current) => ({
                    ...current,
                    [question.id]: { ...current[question.id]!, text: event.target.value },
                  }))
                }
                onBlur={() => saveText(question.id)}
                className="w-full rounded-sm border border-line-strong bg-surface-raised p-3 text-body leading-relaxed text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
              />
              <p className="mt-1.5 text-caption text-ink-subtle">
                Saved when you move away from the box. Your teacher marks this one.
              </p>
            </div>
          )}
        </fieldset>

        {error ? (
          <Alert tone="error" title="Could not hand in" className="mt-4">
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

          {index === questions.length - 1 ? (
            <button
              type="button"
              onClick={() => void handIn('student')}
              disabled={submitting}
              className="min-h-[44px] rounded-sm bg-primary px-6 font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting ? 'Handing in…' : 'Hand in paper'}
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

        <nav aria-label="Questions" className="mt-6 border-t border-line-soft pt-4">
          <ul className="flex flex-wrap gap-1.5">
            {questions.map((item, itemIndex) => {
              const answer = answers[item.id];
              const done =
                item.type === 'OBJECTIVE' ? answer?.option != null : Boolean(answer?.text.trim());
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setIndex(itemIndex)}
                    aria-current={itemIndex === index ? 'true' : undefined}
                    aria-label={`Question ${item.number}${done ? ', answered' : ', not answered'}`}
                    className={`h-9 w-9 rounded-md border text-caption font-semibold tabular-nums transition ${
                      itemIndex === index
                        ? 'border-primary bg-primary text-white'
                        : done
                          ? 'border-primary/40 bg-primary-softer text-primary-ink'
                          : 'border-line-strong bg-surface-raised text-ink-muted hover:border-primary/50'
                    }`}
                  >
                    {item.number}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === 'idle') return <span>Answers save as you go</span>;
  if (state === 'saving') return <span>Saving…</span>;
  if (state === 'saved') return <span className="text-success-ink">Saved</span>;
  return <span className="font-semibold text-danger">Not saved — check your connection</span>;
}
