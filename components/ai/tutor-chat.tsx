'use client';

import { useEffect, useRef, useState } from 'react';
import { AIGeneratedBadge, Alert, Badge, Spinner, selectClass } from '@/components/ui';
import { StudyProse } from '@/components/ai/study-prose';

/**
 * AI tutor conversation (UI/UX spec section 7).
 *
 * The examination / subject / topic chips are real context sent to the server,
 * not decoration: they scope retrieval so an answer about "cells" lands on the
 * right syllabus. Every assistant turn carries the AI-generated label and, when
 * retrieval found something, the sources it used.
 */

interface Citation {
  title: string;
  sourceLabel: string;
  paperId: string | null;
  year: number | null;
}

interface Turn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
  grounded?: boolean;
}

export interface TutorOption {
  slug: string;
  name: string;
}

export interface TutorSubject extends TutorOption {
  topics: TutorOption[];
}

/**
 * Resolves subject/topic slugs from a URL into form values.
 *
 * The quiz and study-guide generators are both reachable from a weak topic, and
 * both must ignore a slug that names nothing — a hand-edited link should leave
 * the form blank, not put an unknown value in a select. One implementation
 * because there is one rule.
 */
export function resolvePrefill(
  subjects: TutorSubject[],
  subjectSlug: string | null | undefined,
  topicSlug: string | null | undefined,
): { subject: string; topic: string } {
  const subject = subjects.find((entry) => entry.slug === subjectSlug);
  if (!subject) return { subject: '', topic: '' };

  const topic = subject.topics.find((entry) => entry.slug === topicSlug);
  return { subject: subject.slug, topic: topic?.slug ?? '' };
}

const QUICK_ACTIONS = [
  { label: 'Explain this topic', prompt: 'Explain this topic to me clearly, with an example: ' },
  { label: 'Give me a worked example', prompt: 'Show me a worked example for: ' },
  { label: 'Why was my answer wrong?', prompt: 'I answered this question wrongly. Explain why: ' },
];

export function TutorChat({
  exams,
  subjects,
  initialExam,
  initialSubject,
}: {
  exams: Array<{ examType: string; name: string }>;
  subjects: TutorSubject[];
  initialExam?: string;
  initialSubject?: string;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [message, setMessage] = useState('');
  const [examType, setExamType] = useState(initialExam ?? '');
  const [subjectSlug, setSubjectSlug] = useState(initialSubject ?? '');
  const [topicSlug, setTopicSlug] = useState('');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quota, setQuota] = useState<{ used: number; limit: number } | null>(null);

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const selectedSubject = subjects.find((subject) => subject.slug === subjectSlug);

  useEffect(() => {
    if (turns.length > 0) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns]);

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length < 2 || busy) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setError(
        'The study assistant needs a connection. Your saved papers and downloaded packs still work offline.',
      );
      return;
    }

    setError(null);
    setBusy(true);
    setMessage('');

    const userTurn: Turn = { id: `u-${Date.now()}`, role: 'user', content: trimmed };
    setTurns((current) => [...current, userTurn]);

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          conversationId: conversationId ?? undefined,
          examType: examType || undefined,
          subjectSlug: subjectSlug || undefined,
          topicSlug: topicSlug || undefined,
        }),
      });

      const body = (await response.json()) as {
        data?: {
          conversationId: string;
          answer: string;
          citations: Citation[];
          grounded: boolean;
          quota?: { used: number; limit: number };
        };
        error?: { message?: string };
      };

      if (!response.ok || !body.data) {
        setError(body.error?.message ?? 'The study assistant could not answer. Please try again.');
        // Drop the optimistic user turn so the thread does not show an
        // unanswered question.
        setTurns((current) => current.filter((turn) => turn.id !== userTurn.id));
        setMessage(trimmed);
        return;
      }

      setConversationId(body.data.conversationId);
      setQuota(body.data.quota ?? null);
      setTurns((current) => [
        ...current,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: body.data!.answer,
          citations: body.data!.citations,
          grounded: body.data!.grounded,
        },
      ]);
    } catch {
      setError('Could not reach the study assistant. Check your connection and try again.');
      setTurns((current) => current.filter((turn) => turn.id !== userTurn.id));
      setMessage(trimmed);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
      {/* Context chips */}
      <aside className="space-y-3 rounded-lg border border-line-soft bg-surface-raised p-4 lg:sticky lg:top-20 lg:self-start">
        <h2 className="text-caption font-bold uppercase tracking-[0.14em] text-ink-subtle">
          Study context
        </h2>
        <p className="text-caption leading-relaxed text-ink-muted">
          Setting these helps the assistant answer at the right level and look in the right place.
        </p>

        <div>
          <label htmlFor="tutor-exam" className="mb-1.5 block text-caption font-medium text-ink-muted">
            Examination
          </label>
          <select
            id="tutor-exam"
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
        </div>

        <div>
          <label
            htmlFor="tutor-subject"
            className="mb-1.5 block text-caption font-medium text-ink-muted"
          >
            Subject
          </label>
          <select
            id="tutor-subject"
            value={subjectSlug}
            onChange={(event) => {
              // A topic only exists inside a subject, so changing the subject
              // clears it here rather than in a reactive effect.
              setSubjectSlug(event.target.value);
              setTopicSlug('');
            }}
            className={selectClass}
          >
            <option value="">Not set</option>
            {subjects.map((subject) => (
              <option key={subject.slug} value={subject.slug}>
                {subject.name}
              </option>
            ))}
          </select>
        </div>

        {selectedSubject && selectedSubject.topics.length > 0 ? (
          <div>
            <label
              htmlFor="tutor-topic"
              className="mb-1.5 block text-caption font-medium text-ink-muted"
            >
              Topic
            </label>
            <select
              id="tutor-topic"
              value={topicSlug}
              onChange={(event) => setTopicSlug(event.target.value)}
              className={selectClass}
            >
              <option value="">Not set</option>
              {selectedSubject.topics.map((topic) => (
                <option key={topic.slug} value={topic.slug}>
                  {topic.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {quota ? (
          <p className="border-t border-line-soft pt-3 text-caption text-ink-subtle">
            {quota.limit - quota.used} of {quota.limit} AI requests left this hour.
          </p>
        ) : null}
      </aside>

      {/* Conversation */}
      <div className="flex min-h-[60vh] flex-col rounded-lg border border-line-soft bg-surface-raised">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5" aria-live="polite">
          {turns.length === 0 ? (
            <div className="py-8">
              <p className="text-base font-semibold text-ink">What would you like help with?</p>
              <p className="mt-1.5 max-w-prose text-caption leading-relaxed text-ink-muted">
                Ask about a concept you find hard, paste a question you are stuck on, or ask for a
                worked example. The assistant explains — it will not simply hand you answers to copy.
              </p>

              <ul className="mt-5 flex flex-wrap gap-2">
                {QUICK_ACTIONS.map((action) => (
                  <li key={action.label}>
                    <button
                      type="button"
                      onClick={() => {
                        setMessage(action.prompt);
                        inputRef.current?.focus();
                      }}
                      className="rounded-full border border-line-strong bg-surface px-3.5 py-2 text-caption font-semibold text-ink transition hover:border-primary hover:text-primary"
                    >
                      {action.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {turns.map((turn) =>
            turn.role === 'user' ? (
              <div key={turn.id} className="flex justify-end">
                <p className="max-w-[85%] whitespace-pre-wrap rounded-lg rounded-br-sm bg-primary px-4 py-3 text-body text-white">
                  {turn.content}
                </p>
              </div>
            ) : (
              <div key={turn.id} className="max-w-[95%]">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <AIGeneratedBadge />
                  {turn.grounded ? (
                    <Badge tone="success">Uses verified material</Badge>
                  ) : (
                    <Badge tone="neutral">General knowledge</Badge>
                  )}
                </div>

                <div className="rounded-lg rounded-bl-sm border border-line-soft bg-surface p-4">
                  <StudyProse markdown={turn.content} />

                  {turn.citations && turn.citations.length > 0 ? (
                    <div className="mt-4 border-t border-line-soft pt-3">
                      <p className="text-caption font-semibold text-ink">Sources used</p>
                      <ul className="mt-1.5 space-y-1 text-caption text-ink-muted">
                        {turn.citations.map((citation, index) => (
                          <li key={`${citation.title}-${index}`}>
                            {citation.title}{' '}
                            <span className="text-ink-subtle">({citation.sourceLabel})</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </div>
            ),
          )}

          {busy ? (
            <div className="flex items-center gap-2 py-2">
              <Spinner label="Thinking…" />
            </div>
          ) : null}

          <div ref={endRef} />
        </div>

        {error ? (
          <div className="px-4 pb-2 sm:px-5">
            <Alert tone="error" title="Could not get an answer">
              {error}
            </Alert>
          </div>
        ) : null}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send(message);
          }}
          className="border-t border-line-soft p-4 sm:p-5"
        >
          <label htmlFor="tutor-message" className="sr-only">
            Your question
          </label>
          <textarea
            id="tutor-message"
            ref={inputRef}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={(event) => {
              // Enter sends; Shift+Enter makes a new line.
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void send(message);
              }
            }}
            rows={3}
            maxLength={4000}
            placeholder="Ask a question, or paste the one you are stuck on…"
            className="w-full resize-y rounded-sm border border-line-strong bg-surface-raised p-3 text-body text-ink placeholder:text-ink-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
          />

          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-caption text-ink-subtle">
              Answers are AI-generated study help, not official examination answers.
            </p>
            <button
              type="submit"
              disabled={busy || message.trim().length < 2}
              className="min-h-[44px] shrink-0 rounded-sm bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
            >
              {busy ? 'Sending…' : 'Ask'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
