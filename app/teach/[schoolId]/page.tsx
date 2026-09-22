import type { Metadata } from 'next';
import Link from 'next/link';
import { prisma } from '@/lib/db/prisma';
import { mockExamAvailability } from '@/lib/teaching/authorization';
import { teachingPageContext } from '@/lib/teaching/page-context';
import { Badge, ButtonLink, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Mock examinations' };

type Params = Promise<{ schoolId: string }>;

const STATUS_TONE = {
  DRAFT: 'neutral',
  SCHEDULED: 'primary',
  OPEN: 'success',
  CLOSED: 'warning',
  ARCHIVED: 'neutral',
} as const;

/**
 * A school's mock examinations.
 *
 * Every query is scoped by the school id resolved from the caller's membership,
 * so an exam belonging to another school is simply not in the result set.
 */
export default async function SchoolExamsPage({ params }: { params: Params }) {
  const { schoolId } = await params;
  const context = await teachingPageContext(schoolId, `/teach/${schoolId}`);

  const [exams, classCount] = await Promise.all([
    prisma.mockExam.findMany({
      where: { schoolId: context.schoolId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        status: true,
        durationMinutes: true,
        opensAt: true,
        closesAt: true,
        subject: { select: { name: true } },
        _count: { select: { questions: true, attempts: true, assignments: true } },
      },
    }),
    prisma.class.count({ where: { schoolId: context.schoolId } }),
  ]);

  return (
    <div className="shell max-w-5xl">
      <nav aria-label="Breadcrumb" className="mb-4 text-caption text-ink-muted">
        <Link href="/teach" className="hover:text-primary">
          Teaching
        </Link>
      </nav>

      <PageHeader
        title={context.schoolName}
        description={
          context.role === 'SCHOOL_ADMIN'
            ? 'You administer this school.'
            : 'Mock examinations you can run with your classes.'
        }
      />

      <div className="mb-6 flex flex-wrap gap-3">
        <ButtonLink href={`/teach/${context.schoolId}/new`} variant="primary">
          Create examination
        </ButtonLink>
        <ButtonLink href={`/teach/${context.schoolId}/classes`} variant="outline">
          Classes ({classCount})
        </ButtonLink>
      </div>

      {exams.length === 0 ? (
        <EmptyState
          icon="practice"
          title="No mock examinations yet"
          description="Create one, add its questions, assign it to a class and release it. Objective questions are marked automatically as students hand in."
          action={
            <ButtonLink href={`/teach/${context.schoolId}/new`} variant="primary">
              Create the first examination
            </ButtonLink>
          }
        />
      ) : (
        <ul className="space-y-3">
          {exams.map((exam) => {
            const availability = mockExamAvailability(exam);
            return (
              <li key={exam.id}>
                <Link
                  href={`/teach/${context.schoolId}/exams/${exam.id}`}
                  className="block rounded-lg border border-line-soft bg-surface-raised p-5 transition-colors duration-150 hover:border-primary/40"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{exam.title}</p>
                      <p className="mt-0.5 text-caption text-ink-muted">
                        {exam.subject.name} · {exam.durationMinutes} minutes ·{' '}
                        {exam._count.questions}{' '}
                        {exam._count.questions === 1 ? 'question' : 'questions'}
                      </p>
                    </div>
                    <Badge tone={STATUS_TONE[exam.status]}>{exam.status.toLowerCase()}</Badge>
                  </div>

                  <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-caption">
                    <div className="flex gap-1.5">
                      <dt className="text-ink-subtle">Classes</dt>
                      <dd className="font-medium tabular-nums text-ink">
                        {exam._count.assignments}
                      </dd>
                    </div>
                    <div className="flex gap-1.5">
                      <dt className="text-ink-subtle">Attempts</dt>
                      <dd className="font-medium tabular-nums text-ink">{exam._count.attempts}</dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Icon name="clock" size={14} className="text-ink-subtle" />
                      <dd className="text-ink-muted">{availability.reason}</dd>
                    </div>
                  </dl>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
