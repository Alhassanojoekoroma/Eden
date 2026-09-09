import type { Metadata } from 'next';
import Link from 'next/link';
import { listClasses } from '@/lib/teaching/exams';
import { teachingPageContext } from '@/lib/teaching/page-context';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { CreateClassForm } from '@/components/teaching/exam-forms';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Classes' };

type Params = Promise<{ schoolId: string }>;

export default async function ClassesPage({ params }: { params: Params }) {
  const { schoolId } = await params;
  const context = await teachingPageContext(schoolId, `/teach/${schoolId}/classes`);
  const classes = await listClasses(context.schoolId);

  return (
    <div className="shell max-w-4xl">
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
        title="Classes"
        description="A class is who sits an examination. Assign a paper to a class, and its students see it."
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0">
          {classes.length === 0 ? (
            <EmptyState
              icon="library"
              title="No classes yet"
              description="Create a class, add your students by the email address they registered with, then assign an examination to it."
            />
          ) : (
            <ul className="space-y-3">
              {classes.map((klass) => (
                <li key={klass.id}>
                  <Link
                    href={`/teach/${context.schoolId}/classes/${klass.id}`}
                    className="flex items-center gap-4 rounded-lg border border-line-soft bg-surface-raised p-5 transition-colors duration-150 hover:border-primary/40"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">
                        {klass.name}
                        {klass.year ? (
                          <span className="ml-2 text-caption font-normal text-ink-subtle">
                            Year {klass.year}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block text-caption text-ink-muted">
                        {klass._count.enrolments}{' '}
                        {klass._count.enrolments === 1 ? 'student' : 'students'} ·{' '}
                        {klass._count.assignments}{' '}
                        {klass._count.assignments === 1 ? 'examination' : 'examinations'}
                        {klass.teacher ? ` · ${klass.teacher.user.displayName}` : ''}
                      </span>
                    </span>
                    <Icon name="chevron-right" size={20} className="shrink-0 text-ink-faint" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Card>
          <h2 className="mb-3 text-base font-semibold text-ink">New class</h2>
          <CreateClassForm schoolId={context.schoolId} />
        </Card>
      </div>
    </div>
  );
}
