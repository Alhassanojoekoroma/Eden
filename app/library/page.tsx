import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { listExams } from '@/lib/papers/service';
import { EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Exam library',
  description: 'Browse past papers by examination: NPSE, BECE, WASSCE and Private WASSCE.',
};

type Search = Promise<{ all?: string }>;

export default async function LibraryPage({ searchParams }: { searchParams: Search }) {
  const [{ all }, user, exams] = await Promise.all([searchParams, getCurrentUser(), listExams()]);

  // Silent personalisation (WP6): a signed-in student already told us which
  // examination they are preparing for, so asking again is a question the account
  // can answer. `?all=1` is the deliberate escape hatch behind "browse other
  // examinations", and it is what stops this redirect becoming a trap.
  if (user?.examFocus && all !== '1') {
    const theirs = exams.find((exam) => exam.examType === user.examFocus);
    if (theirs) redirect(`/library/${theirs.slug}`);
  }

  return (
    <div className="shell">
      <PageHeader
        title="Choose your examination"
        description="Pick the examination you are preparing for, then choose a subject to see the papers we hold."
      />

      {exams.length === 0 ? (
        <EmptyState
          title="No examinations are set up yet"
          description="Once examination records are added they will appear here. In the meantime you can still search for papers."
          action={
            <Link href="/papers" className="text-caption font-bold text-primary hover:underline">
              Search papers
              <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
            </Link>
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {exams.map((exam) => (
            <li key={exam.id}>
              <Link
                href={`/library/${exam.slug}`}
                className="group flex h-full flex-col rounded-lg border border-line-soft bg-surface-raised p-5 transition hover:border-primary/40 hover:shadow-raised"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-title text-ink group-hover:text-primary">{exam.name}</h2>
                  <span className="rounded-full bg-lavender px-2.5 py-1 text-caption font-semibold text-primary-ink">
                    {exam._count.papers} {exam._count.papers === 1 ? 'paper' : 'papers'}
                  </span>
                </div>
                <p className="mt-2 flex-1 text-caption leading-relaxed text-ink-muted">
                  {exam.description}
                </p>
                <p className="mt-4 flex items-center gap-1 text-caption font-bold text-primary">
                  Choose a subject
                  <Icon name="chevron-right" size={14} />
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
