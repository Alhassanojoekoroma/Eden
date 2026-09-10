import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { getCurrentUser } from '@/lib/auth/session';
import { paperSearchSchema } from '@/lib/papers/schemas';
import { listAvailableYears, listExams, listSubjects, searchPapers } from '@/lib/papers/service';
import { EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { PaperCard, PaperCardSkeleton } from '@/components/papers/paper-card';
import { PaperFilters } from '@/components/papers/paper-filters';
import { SearchBar } from '@/components/papers/search-bar';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Search past papers',
  description: 'Search and filter past examination papers by examination, subject, year and type.',
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function PapersPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;

  return (
    <div className="shell">
      <PageHeader
        title="Search past papers"
        description="Combine examination, subject, year and paper type to narrow the list. Every result shows whether you can open or download it."
      />

      <Suspense fallback={<div className="skeleton h-12 w-full max-w-xl rounded-sm" />}>
        <SearchBar
          className="mb-6 max-w-xl"
          defaultValue={typeof raw.q === 'string' ? raw.q : ''}
          preserveFilters
        />
      </Suspense>

      <Suspense key={JSON.stringify(raw)} fallback={<ResultsSkeleton />}>
        <Results raw={raw} />
      </Suspense>
    </div>
  );
}

async function Results({ raw }: { raw: Record<string, string | string[] | undefined> }) {
  // Normalise: a repeated query parameter arrives as an array.
  const flat: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'string') flat[key] = value;
    else if (Array.isArray(value) && value[0]) flat[key] = value[0];
  }

  // Silent personalisation (WP6): default the examination filter to the student's
  // own, so the first screen is already their papers. Only a default — an explicit
  // `exam` in the URL always wins, and the filter panel can still clear it.
  const user = await getCurrentUser();
  if (!('exam' in flat) && user?.examFocus) {
    flat.exam = user.examFocus;
  }

  const parsed = paperSearchSchema.safeParse(flat);

  // An unparseable filter (a hand-edited URL) falls back to defaults rather than
  // showing an error page.
  const query = parsed.success ? parsed.data : paperSearchSchema.parse({});

  const [results, exams, subjects, years] = await Promise.all([
    searchPapers(query),
    listExams(),
    listSubjects(query.exam),
    listAvailableYears(query.exam),
  ]);

  const filterOptions = {
    exams: exams.map((exam) => ({ examType: exam.examType, name: exam.name })),
    subjects: subjects.map((subject) => ({ slug: subject.slug, name: subject.name })),
    years,
  };

  return (
    <>
      {!parsed.success ? (
        <p className="mb-4 rounded-md bg-warning-bg p-3 text-caption text-warning">
          Some filters in that link were not recognised, so we have shown all papers instead.
        </p>
      ) : null}

      <Suspense fallback={null}>
        <PaperFilters options={filterOptions} resultCount={results.total} />
      </Suspense>

      <div className="mt-6">
        {results.items.length === 0 ? (
          <EmptyState
            icon="search"
            title="No papers match that search"
            description={
              query.q
                ? `Nothing matched “${query.q}” with the current filters. Try a shorter search term, or clear a filter to widen the results.`
                : 'Try removing a filter, or browse by examination instead.'
            }
            action={
              <Link href="/library" className="text-caption font-bold text-primary hover:underline">
                Browse the exam library
                <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
              </Link>
            }
          />
        ) : (
          <>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {results.items.map((paper) => (
                <li key={paper.id} className="relative">
                  <PaperCard paper={paper} />
                </li>
              ))}
            </ul>

            <Pagination
              page={results.page}
              totalPages={results.totalPages}
              hasNext={results.hasNext}
              hasPrevious={results.hasPrevious}
              params={flat}
            />
          </>
        )}
      </div>
    </>
  );
}

function Pagination({
  page,
  totalPages,
  hasNext,
  hasPrevious,
  params,
}: {
  page: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
  params: Record<string, string>;
}) {
  if (totalPages <= 1) return null;

  const linkFor = (nextPage: number) => {
    const search = new URLSearchParams(params);
    search.set('page', String(nextPage));
    return `/papers?${search.toString()}`;
  };

  return (
    <nav aria-label="Search results pages" className="mt-8 flex items-center justify-between gap-4">
      {hasPrevious ? (
        <Link
          href={linkFor(page - 1)}
          rel="prev"
          className="min-h-[44px] rounded-sm border border-line-strong bg-surface-raised px-4 py-2.5 text-caption font-semibold text-ink hover:bg-surface"
        >
          <Icon name="chevron-left" size={16} />
          Previous
        </Link>
      ) : (
        <span />
      )}

      <p className="text-caption text-ink-muted">
        Page {page} of {totalPages}
      </p>

      {hasNext ? (
        <Link
          href={linkFor(page + 1)}
          rel="next"
          className="min-h-[44px] rounded-sm border border-line-strong bg-surface-raised px-4 py-2.5 text-caption font-semibold text-ink hover:bg-surface"
        >
          Next
          <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

function ResultsSkeleton() {
  return (
    <div>
      <div className="skeleton h-24 w-full rounded-lg" />
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <li key={index}>
            <PaperCardSkeleton />
          </li>
        ))}
      </ul>
    </div>
  );
}
