import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { isAIConfigured } from '@/lib/env';
import { prisma } from '@/lib/db/prisma';
import { listExams } from '@/lib/papers/service';
import { listStudyGuides } from '@/lib/learning/service';
import { AIGeneratedBadge, Alert, Card, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { StudyGuideGenerator } from '@/components/ai/study-guide-generator';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Study guides',
  description: 'Revision guides written for the topic you are studying.',
};

type Search = Promise<{ subject?: string; topic?: string }>;

export default async function GuidesPage({ searchParams }: { searchParams: Search }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/guides');

  // Set by the "learn this" links on the dashboard and My Learning.
  const { subject: subjectParam, topic: topicParam } = await searchParams;

  const [guides, exams, subjects] = await Promise.all([
    listStudyGuides(user.id),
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
        title="Study guides"
        description="Short revision guides you can read on your phone, written for the topic you pick."
      />

      {isAIConfigured() ? (
        <StudyGuideGenerator
          exams={exams.map((exam) => ({ examType: exam.examType, name: exam.name }))}
          subjects={subjects}
          defaultExam={user.examFocus}
          defaultSubject={subjectParam ?? null}
          defaultTopic={topicParam ?? null}
        />
      ) : (
        <Alert tone="warning" title="New study guides cannot be created on this deployment">
          No AI provider is configured. Guides you created earlier are still listed below.
        </Alert>
      )}

      <section className="mt-10" aria-labelledby="your-guides">
        <h2 id="your-guides" className="mb-4 text-title">
          Your guides
        </h2>

        {guides.length === 0 ? (
          <EmptyState
            icon="guide"
            title="No study guides yet"
            description="Create one above and it will be saved here so you can come back to it, including offline once the page has been opened."
            action={
              <Link href="/papers" className="text-caption font-bold text-primary hover:underline">
                Find a paper to revise from
                <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
              </Link>
            }
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {guides.map((guide) => (
              <li key={guide.id}>
                <Card as="article" className="h-full transition hover:border-primary/40">
                  <AIGeneratedBadge />
                  <h3 className="mt-3 text-[0.95rem] font-semibold text-ink">
                    <Link href={`/guides/${guide.id}`} className="hover:text-primary">
                      {guide.title}
                    </Link>
                  </h3>
                  <p className="mt-1.5 text-caption text-ink-muted">
                    {guide.subject.name}
                    {guide.topic ? ` · ${guide.topic.name}` : ''}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
