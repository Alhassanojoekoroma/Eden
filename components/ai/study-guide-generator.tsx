'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert, Field, inputClass, selectClass } from '@/components/ui';
import type { TutorSubject } from '@/components/ai/tutor-chat';

/** Study-guide generator. Same honesty contract as the quiz generator. */
export function StudyGuideGenerator({
  exams,
  subjects,
  defaultExam,
  defaultSubject,
  defaultTopic,
}: {
  exams: Array<{ examType: string; name: string }>;
  subjects: TutorSubject[];
  defaultExam?: string | null;
  /** Prefilled when the student arrived from a weak topic. */
  defaultSubject?: string | null;
  defaultTopic?: string | null;
}) {
  const router = useRouter();

  // A slug from the URL is honoured only when it names something that exists,
  // so a hand-edited link cannot put junk in the form.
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
  const [focus, setFocus] = useState('');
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
      setError('Creating a study guide needs a connection. Guides you already made still open offline.');
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/study-guide', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          subjectSlug,
          examType: examType || undefined,
          topicSlug: topicSlug || undefined,
          focus: focus.trim() || undefined,
        }),
      });

      const body = (await response.json()) as {
        data?: { studyGuide?: { id: string } };
        error?: { message?: string };
      };

      if (!response.ok || !body.data?.studyGuide) {
        setError(body.error?.message ?? 'The study guide could not be created. Please try again.');
        return;
      }

      router.push(`/guides/${body.data.studyGuide.id}`);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-lg border border-line-soft bg-surface-raised p-5">
      <h2 className="text-title">Create a study guide</h2>
      <p className="mt-1.5 max-w-prose text-caption leading-relaxed text-ink-muted">
        A revision guide written for the topic you choose: what it covers, the key points, the
        mistakes to avoid and some prompts to practise with.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Examination" htmlFor="guide-exam" hint="Optional — sets the level.">
          <select
            id="guide-exam"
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

        <Field label="Subject" htmlFor="guide-subject" required>
          <select
            id="guide-subject"
            value={subjectSlug}
            onChange={(event) => {
              // A topic only exists inside a subject, so changing the subject
              // clears it here rather than in a reactive effect.
              setSubjectSlug(event.target.value);
              setTopicSlug('');
            }}
            required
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

        <Field label="Topic" htmlFor="guide-topic" hint="Optional — leave unset for the whole subject.">
          <select
            id="guide-topic"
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

        <Field
          label="Anything specific?"
          htmlFor="guide-focus"
          hint="Optional. For example: “I keep mixing up mitosis and meiosis”."
        >
          <input
            id="guide-focus"
            value={focus}
            onChange={(event) => setFocus(event.target.value)}
            maxLength={300}
            className={inputClass}
          />
        </Field>
      </div>

      {error ? (
        <Alert tone="error" title="Could not create the guide" className="mt-4">
          {error}
        </Alert>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={busy}
          className="min-h-[48px] rounded-sm bg-primary px-6 font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
        >
          {busy ? 'Writing your guide…' : 'Create study guide'}
        </button>
        {busy ? (
          <p role="status" className="text-caption text-ink-muted">
            This usually takes 15–40 seconds. Please keep this page open.
          </p>
        ) : null}
      </div>
    </form>
  );
}
