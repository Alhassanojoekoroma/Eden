import type { Metadata } from 'next';
import Link from 'next/link';
import { prisma } from '@/lib/db/prisma';
import { teachingPageContext } from '@/lib/teaching/page-context';
import { Card, PageHeader } from '@/components/ui';
import { ExamDetailsForm } from '@/components/teaching/exam-forms';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Create a mock examination' };

type Params = Promise<{ schoolId: string }>;

export default async function NewExamPage({ params }: { params: Params }) {
  const { schoolId } = await params;
  const context = await teachingPageContext(schoolId, `/teach/${schoolId}/new`);

  // The subject and examination taxonomy is shared with Phase 1 rather than
  // duplicated per school, so a mock paper and a past paper name the same subject.
  const [subjects, exams] = await Promise.all([
    prisma.subject.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    prisma.exam.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="shell max-w-3xl">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap gap-1 text-caption text-ink-muted">
        <Link href="/teach" className="hover:text-primary">
          Teaching
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`/teach/${context.schoolId}`} className="hover:text-primary">
          {context.schoolName}
        </Link>
      </nav>

      <PageHeader
        title="Create a mock examination"
        description="Set the paper up first. You add questions next, then assign it to a class and release it."
      />

      <Card>
        <ExamDetailsForm schoolId={context.schoolId} subjects={subjects} exams={exams} mode="create" />
      </Card>
    </div>
  );
}
