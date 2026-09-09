'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert, Field, inputClass, selectClass } from '@/components/ui';
import type { TutorSubject } from '@/components/ai/tutor-chat';

/**
 * Quiz generator (UI/UX spec section 8).
 *
 * The form states plainly what it produces: AI practice, not past questions.
 * Generation can take a while on a slow connection, so the button reports what
 * is happening rather than freezing.
 */

const DIFFICULTIES = [
  { value: 'FOUNDATION', label: 'Foundation — recall and one-step questions' },
  { value: 'INTERMEDIATE', label: 'Intermediate — two or three steps' },
  { value: 'ADVANCED', label: 'Advanced — apply ideas in new situations' },
];

export function QuizGenerator({
  exams,
  subjects,
  defaultExam,
  defaultSubject,
  defaultTopic,
  defaultDifficulty,
}: {
  exams: Array<{ examType: string; name: string }>;
  subjects: TutorSubject[];
  defaultExam?: string | null;
  /** Prefilled when the student arrived from a weak topic on the dashboard. */
  defaultSubject?: string | null;
  defaultTopic?: string | null;
  /** Pitched to the student's class rather than always INTERMEDIATE. */
  defaultDifficulty?: string | null;
}) {
  const router = useRouter();

  // A slug from the URL is only honoured if it names a subject that exists, so a
  // hand-edited link cannot put junk in the form.
  const prefilledSubject = subjects.some((subject) => subject.slug === defaultSubject)
    ? (defaultSubject ?? '')
    : '';
  const prefilledTopic = subjects
    .find((subject) => subject.slug === prefilledSubject)
    ?.topics.some((topic) => topic.slug === defaultTopic)
    ? (defaultTopic ?? '')
    : '';

  const [examType, setExamType] = useState(defaultExam ?? '');
  const [subjectSlug, setSubjectSlug] = useState(prefilledSubject);
  const [topicSlug, setTopicSlug] = useState(prefilledTopic);
  const [difficulty, setDifficulty] = useState(defaultDifficulty ?? 'INTERMEDIATE');
  const [questionCount, setQuestionCount] = useState(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedSubject = subjects.find((subject) => subject.slug === subjectSlug);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!subjectSlug) {
      setError('Choose a subject first.');
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setError(
        'Generating a new quiz needs a connection. Quizzes you have already generated are still available below.',
      );
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/practice/generate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          subjectSlug,
          examType: examType || undefined,
          topicSlug: topicSlug || undefined,
          difficulty,
          questionCount,
        }),
      });

      const body = (await response.json()) as {
        data?: { practiceSet?: { id: string } };
        error?: { message?: string };
      };

      if (!response.ok || !body.data?.practiceSet) {
        setError(body.error?.message ?? 'The quiz could not be generated. Please try again.');
        return;
      }

      router.push(`/practice/${body.data.practiceSet.id}`);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-lg border border-line-soft bg-surface-raised p-5">
      <h2 className="text-title">Generate a practice quiz</h2>
      <p className="mt-1.5 max-w-prose text-caption leading-relaxed text-ink-muted">
        The assistant writes fresh multiple-choice questions on the topic you choose. These are
        practice questions written now — they are not past examination questions.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Examination" htmlFor="quiz-exam" hint="Optional — sets the level.">
          <select
            id="quiz-exam"
            value={examType}
            onChange={(event) => setExamType(event.target.value)}
            className={selectClass}
          >
            <option value="">Not set</option>
            {exams.map((exam) => (
              <option key={exam.examType} value={exam.examType}>
                {exam.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Subject" htmlFor="quiz-subject" required>
          <select
            id="quiz-subject"
            value={subjectSlug}
            onChange={(event) => {
              // A topic only exists inside a subject, so changing the subject
              // clears it here rather than in a reactive effect.
              setSubjectSlug(event.target.value);
              setTopicSlug('');
            }}
            required
            aria-invalid={Boolean(error && !subjectSlug)}
            className={selectClass}
          >
            <option value="">Choose a subject</option>
            {subjects.map((subject) => (
              <option key={subject.slug} value={subject.slug}>
                {subject.name}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Topic"
          htmlFor="quiz-topic"
          hint={
            selectedSubject
              ? 'Optional — leave unset to cover the whole subject.'
              : 'Choose a subject to see its topics.'
          }
        >
          <select
            id="quiz-topic"
            value={topicSlug}
            onChange={(event) => setTopicSlug(event.target.value)}
            disabled={!selectedSubject || selectedSubject.topics.length === 0}
            className={selectClass}
          >
            <option value="">Whole subject</option>
            {selectedSubject?.topics.map((topic) => (
              <option key={topic.slug} value={topic.slug}>
                {topic.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Difficulty" htmlFor="quiz-difficulty">
          <select
            id="quiz-difficulty"
            value={difficulty}
            onChange={(event) => setDifficulty(event.target.value)}
            className={selectClass}
          >
            {DIFFICULTIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Number of questions"
          htmlFor="quiz-count"
          hint="Between 3 and 20. Fewer questions generate faster."
        >
          <input
            id="quiz-count"
            type="number"
            min={3}
            max={20}
            value={questionCount}
            onChange={(event) => setQuestionCount(Number(event.target.value))}
            className={inputClass}
          />
        </Field>
      </div>

      {error ? (
        <Alert tone="error" title="Could not generate the quiz" className="mt-4">
          {error}
        </Alert>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={busy}
          className="min-h-[48px] rounded-sm bg-primary px-6 font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
        >
          {busy ? 'Writing your questions…' : 'Generate quiz'}
        </button>
        {busy ? (
          <p role="status" className="text-caption text-ink-muted">
            This usually takes 10–30 seconds. Please keep this page open.
          </p>
        ) : null}
      </div>
    </form>
  );
}
