import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { isAIConfigured } from '@/lib/env';
import { prisma } from '@/lib/db/prisma';
import { listExams } from '@/lib/papers/service';
import { listPracticeSets } from '@/lib/learning/service';
import { defaultDifficultyForClass } from '@/lib/learning/class-levels';
import { AIGeneratedBadge, Alert, Badge, ButtonLink, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { QuizGenerator } from '@/components/practice/quiz-generator';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Practice quizzes',
  description: 'Generate AI practice quizzes by subject and topic, then review your answers.',
};

type Search = Promise<{ subject?: string; topic?: string }>;

export default async function PracticePage({ searchParams }: { searchParams: Search }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/practice');

  // Set by the "practise this" links on the dashboard, so a student arriving
  // from a weak topic lands on a form already pointed at it.
  const { subject: subjectParam, topic: topicParam } = await searchParams;

  const [sets, exams, subjects] = await Promise.all([
    listPracticeSets(user.id),
    listExams(),
    prisma.subject.findMany({
      orderBy: { name: 'asc' },
      select: {
        slug: true,
        name: true,
        topics: { orderBy: { sortOrder: 'asc' }, select: { slug: true, name: true } },
      },
    }),
  ]);

  return (
    <div className="shell">
      <PageHeader
        title="Practice quizzes"
        description="Answer questions on a topic, then read why each answer was right or wrong."
      />

      {isAIConfigured() ? (
        <QuizGenerator
          exams={exams.map((exam) => ({ examType: exam.examType, name: exam.name }))}
          subjects={subjects}
          defaultExam={user.examFocus}
          defaultSubject={subjectParam ?? null}
          defaultTopic={topicParam ?? null}
          defaultDifficulty={defaultDifficultyForClass(user.classLevel)}
        />
      ) : (
        <Alert tone="warning" title="New quizzes cannot be generated on this deployment">
          No AI provider is configured, so no new practice questions can be written. Any quizzes you
          generated earlier are still listed below and can be retried.
        </Alert>
      )}

      <section className="mt-10" aria-labelledby="your-quizzes">
        <h2 id="your-quizzes" className="mb-4 text-title">
          Your quizzes
        </h2>

        {sets.length === 0 ? (
          <EmptyState
            icon="practice"
            title="No practice quizzes yet"
            description="Generate one above and it will appear here, along with your score once you have finished it."
            action={
              <Link href="/library" className="text-caption font-bold text-primary hover:underline">
                Browse papers to revise from
                <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
              </Link>
            }
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sets.map((set) => {
              const latest = set.attempts[0];
              const done = latest?.status === 'SUBMITTED';
              return (
                <li key={set.id}>
                  <article className="flex h-full flex-col rounded-lg border border-line-soft bg-surface-raised p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <AIGeneratedBadge />
                      {done ? (
                        <Badge tone={latest.score !== null && latest.score >= 60 ? 'success' : 'warning'}>
                          {latest.score}%
                        </Badge>
                      ) : latest ? (
                        <Badge tone="primary">In progress</Badge>
                      ) : (
                        <Badge tone="neutral">Not started</Badge>
                      )}
                    </div>

                    <h3 className="mt-3 text-[0.95rem] font-semibold text-ink">{set.title}</h3>
                    <p className="mt-1 text-caption text-ink-muted">
                      {set.subject.name}
                      {set.topic ? ` · ${set.topic.name}` : ''} · {set._count.questions} questions
                    </p>

                    <div className="mt-4 flex flex-1 items-end gap-3 text-caption font-bold">
                      {done ? (
                        <>
                          <Link href={`/practice/attempts/${latest.id}`} className="text-primary hover:underline">
                            Review answers
                            <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
                          </Link>
                          <Link href={`/practice/${set.id}`} className="text-ink-muted hover:text-primary">
                            Retry
                          </Link>
                        </>
                      ) : (
                        <Link
                          href={`/practice/${set.id}`}
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          {latest ? 'Resume quiz' : 'Start quiz'}
                          <Icon name="chevron-right" size={14} />
                        </Link>
                      )}
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="mt-10 rounded-md bg-surface-sunken p-4 text-caption leading-relaxed text-ink-muted">
        Practice questions here are written by the AI assistant for revision. They are not past
        examination questions and the explanations are not official marking schemes. Use them to
        test your understanding, then check anything important against your syllabus or teacher.
      </p>

      <div className="mt-5">
        <ButtonLink href="/papers" variant="outline">
          Find a past paper to study
        </ButtonLink>
      </div>
    </div>
  );
}
