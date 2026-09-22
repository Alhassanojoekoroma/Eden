'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useId } from 'react';
import { PAPER_TYPES } from '@/lib/papers/schemas';
import { selectClass } from '@/components/ui';

/**
 * Filter controls (FR-SEARCH-02, FR-SEARCH-03).
 *
 * Filters are URL state, so a filtered view is shareable, survives a reload and
 * works with the back button. On mobile the whole set collapses behind a single
 * disclosure so it does not push results below the fold (UI/UX spec section 13).
 */

export interface FilterOptions {
  exams: Array<{ examType: string; name: string }>;
  subjects: Array<{ slug: string; name: string }>;
  years: number[];
}

export function PaperFilters({
  options,
  resultCount,
}: {
  options: FilterOptions;
  resultCount: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const panelId = useId();

  const current = {
    exam: searchParams.get('exam') ?? '',
    subject: searchParams.get('subject') ?? '',
    year: searchParams.get('year') ?? '',
    type: searchParams.get('type') ?? '',
    sort: searchParams.get('sort') ?? 'newest',
  };

  const activeCount = [current.exam, current.subject, current.year, current.type].filter(
    Boolean,
  ).length;

  const update = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete('page');
    router.push(`/papers${params.size > 0 ? `?${params.toString()}` : ''}`);
  };

  const clearAll = () => {
    const params = new URLSearchParams();
    const q = searchParams.get('q');
    if (q) params.set('q', q);
    router.push(`/papers${params.size > 0 ? `?${params.toString()}` : ''}`);
  };

  return (
    <section
      aria-labelledby="filters-heading"
      className="rounded-lg border border-line-soft bg-surface-raised"
    >
      {/*
        A native <details> disclosure, so filters can be opened before any
        JavaScript has loaded. `open` is forced on at lg and above by CSS, which
        is why the panel below is always in the DOM.
      */}
      <details className="group disclosure-wide-open" open={activeCount > 0}>
        <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
          <h2
            id="filters-heading"
            className="text-caption font-bold uppercase tracking-[0.14em] text-ink-subtle"
          >
            Filters
            {activeCount > 0 ? (
              <span className="ml-2 rounded-full bg-lavender px-2 py-0.5 text-caption font-bold normal-case tracking-normal text-primary-ink">
                {activeCount}
              </span>
            ) : null}
          </h2>

          <span className="text-caption font-semibold text-primary lg:hidden">
            <span className="group-open:hidden">Show</span>
            <span className="hidden group-open:inline">Hide</span>
          </span>
        </summary>

        <div id={panelId} className="disclosure-panel">
        <div className="grid gap-3 border-t border-line-soft p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Select
            label="Examination"
            value={current.exam}
            onChange={(value) => update('exam', value)}
            options={[
              { value: '', label: 'All examinations' },
              ...options.exams.map((exam) => ({ value: exam.examType, label: exam.name })),
            ]}
          />
          <Select
            label="Subject"
            value={current.subject}
            onChange={(value) => update('subject', value)}
            options={[
              { value: '', label: 'All subjects' },
              ...options.subjects.map((subject) => ({ value: subject.slug, label: subject.name })),
            ]}
          />
          <Select
            label="Year"
            value={current.year}
            onChange={(value) => update('year', value)}
            options={[
              { value: '', label: 'All years' },
              ...options.years.map((year) => ({ value: String(year), label: String(year) })),
            ]}
          />
          <Select
            label="Paper type"
            value={current.type}
            onChange={(value) => update('type', value)}
            options={[
              { value: '', label: 'All types' },
              ...PAPER_TYPES.map((type) => ({
                value: type,
                label: type.charAt(0) + type.slice(1).toLowerCase().replace('_', ' '),
              })),
            ]}
          />
          <Select
            label="Sort by"
            value={current.sort}
            onChange={(value) => update('sort', value)}
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'oldest', label: 'Oldest first' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft px-4 py-3">
          <p aria-live="polite" className="text-caption text-ink-muted">
            {resultCount === 0
              ? 'No papers match these filters.'
              : `${resultCount} ${resultCount === 1 ? 'paper matches' : 'papers match'} these filters.`}
          </p>
          {activeCount > 0 ? (
            <button
              type="button"
              onClick={clearAll}
              className="text-caption font-semibold text-primary hover:underline"
            >
              Clear all filters
            </button>
          ) : null}
          </div>
        </div>
      </details>
    </section>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-caption font-medium text-ink-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={selectClass}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
