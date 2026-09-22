import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound as nextNotFound } from 'next/navigation';
import { findExamBySlug } from '@/lib/papers/service';
import { EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

export const dynamic = 'force-dynamic';

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const exam = await findExamBySlug(slug);
  if (!exam) return { title: 'Examination not found' };
  return { title: `${exam.name} papers`, description: exam.description };
}

export default async function ExamDeskPage({ params }: { params: Params }) {
  const { slug } = await params;

  const exam = await findExamBySlug(slug);
  if (!exam) nextNotFound();

  const subjects = exam.examSubjects.map((entry) => entry.subject);

  return (
    <div className="shell">
      <nav aria-label="Breadcrumb" className="mb-4 text-caption text-ink-muted">
        {/* ?all=1 — without it this link bounces a signed-in student straight back
            here, because /library redirects to their own examination. Quiet and
            secondary by design: most students never need it. */}
        <Link href="/library?all=1" className="hover:text-primary">
          Exam library
        </Link>
        <span aria-hidden="true" className="mx-2">
          /
        </span>
        <span className="font-medium text-ink">{exam.name}</span>
      </nav>

      <PageHeader
        title={exam.name}
        description={exam.description}
      />

      <h2 className="mb-4 text-title">Subjects</h2>

      {subjects.length === 0 ? (
        <EmptyState
          title="No subjects listed for this examination yet"
          description="Subjects appear here once papers have been added for them."
          action={
            <Link href="/papers" className="text-caption font-bold text-primary hover:underline">
              Search all papers
              <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
            </Link>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject) => (
            <li key={subject.id}>
              <Link
                href={`/papers?exam=${exam.examType}&subject=${subject.slug}`}
                className="flex h-full items-center justify-between gap-3 rounded-lg border border-line-soft bg-surface-raised p-4 transition hover:border-primary/40 hover:shadow-raised"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{subject.name}</p>
                  <p className="mt-0.5 text-caption text-ink-subtle">{subject.code}</p>
                </div>
                <span className="shrink-0 rounded-full bg-surface-sunken px-2.5 py-1 text-caption font-semibold text-ink-muted">
                  {subject._count.papers}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
