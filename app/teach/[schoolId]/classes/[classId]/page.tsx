import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound as nextNotFound } from 'next/navigation';
import { AppError } from '@/lib/http/errors';
import { getClass } from '@/lib/teaching/exams';
import { teachingPageContext } from '@/lib/teaching/page-context';
import { removeEnrolmentAction } from '@/app/actions/teaching';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { EnrolStudentForm } from '@/components/teaching/exam-forms';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Class' };

type Params = Promise<{ schoolId: string; classId: string }>;

export default async function ClassPage({ params }: { params: Params }) {
  const { schoolId, classId } = await params;
  const context = await teachingPageContext(schoolId, `/teach/${schoolId}/classes/${classId}`);

  let klass;
  try {
    klass = await getClass({ context, classId });
  } catch (error) {
    if (error instanceof AppError && error.status === 404) nextNotFound();
    throw error;
  }

  return (
    <div className="shell max-w-4xl">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap gap-1 text-caption text-ink-muted">
        <Link href={`/teach/${context.schoolId}`} className="hover:text-primary">
          {context.schoolName}
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`/teach/${context.schoolId}/classes`} className="hover:text-primary">
          Classes
        </Link>
      </nav>

      <PageHeader
        title={klass.name}
        description={
          klass.year
            ? `Year ${klass.year} · ${klass.enrolments.length} students`
            : `${klass.enrolments.length} students`
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0">
          {klass.enrolments.length === 0 ? (
            <EmptyState
              icon="library"
              title="No students in this class"
              description="Add a student using the email address they registered with. They keep their own account and password — a teacher never creates or holds one."
            />
          ) : (
            <ul className="overflow-hidden rounded-lg border border-line-soft bg-surface-raised divide-y divide-line-soft">
              {klass.enrolments.map((enrolment) => (
                <li key={enrolment.id} className="flex items-center gap-3 p-4">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">
                      {enrolment.user.displayName}
                    </span>
                    <span className="block truncate text-caption text-ink-subtle">
                      {enrolment.user.email}
                    </span>
                  </span>

                  <form action={removeEnrolmentAction}>
                    <input type="hidden" name="schoolId" value={context.schoolId} />
                    <input type="hidden" name="classId" value={klass.id} />
                    <input type="hidden" name="enrolmentId" value={enrolment.id} />
                    <button
                      type="submit"
                      aria-label={`Remove ${enrolment.user.displayName} from this class`}
                      className="grid h-9 w-9 place-items-center rounded-sm border border-line-strong text-ink-muted transition hover:border-danger hover:text-danger"
                    >
                      <Icon name="cross" size={14} />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Card>
          <h2 className="mb-3 text-base font-semibold text-ink">Add a student</h2>
          <EnrolStudentForm schoolId={context.schoolId} classId={klass.id} />
        </Card>
      </div>
    </div>
  );
}
