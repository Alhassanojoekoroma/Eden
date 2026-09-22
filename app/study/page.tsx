import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { isAIConfigured } from '@/lib/env';
import { prisma } from '@/lib/db/prisma';
import { listExams } from '@/lib/papers/service';
import { Alert, ButtonLink, PageHeader } from '@/components/ui';
import { TutorChat } from '@/components/ai/tutor-chat';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'AI study assistant',
  description: 'Ask questions, get explanations and work through examination topics with the AI study assistant.',
};

type SearchParams = Promise<{ exam?: string; subject?: string }>;

export default async function StudyPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await getCurrentUser();

  if (!user) {
    // AI usage is metered per student, so it needs an account.
    redirect('/login?next=/study');
  }

  const params = await searchParams;

  if (!isAIConfigured()) {
    return (
      <div className="shell">
        <PageHeader
          title="Study assistant"
          description="Explanations, worked examples and revision help."
        />
        <Alert tone="warning" title="AI study is not available on this deployment">
          <p>
            No AI provider is configured, so there is nothing behind this feature right now. Rather
            than showing you invented answers, we have turned it off.
          </p>
          <p className="mt-2">
            Everything else still works: browse and search papers, save them, and take any practice
            quizzes you have already generated.
          </p>
        </Alert>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink href="/papers">Search past papers</ButtonLink>
          <ButtonLink href="/practice" variant="outline">
            My practice quizzes
          </ButtonLink>
        </div>
      </div>
    );
  }

  const [exams, subjects] = await Promise.all([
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
        title="Study assistant"
        description="Ask about anything you are stuck on. Answers are explanations written for you — they are not official examination answers."
      />

      <TutorChat
        exams={exams.map((exam) => ({ examType: exam.examType, name: exam.name }))}
        subjects={subjects}
        initialExam={params.exam}
        initialSubject={params.subject}
      />
    </div>
  );
}
