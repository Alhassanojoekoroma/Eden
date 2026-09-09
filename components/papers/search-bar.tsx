'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { cn } from '@/lib/ui/cn';

/**
 * Search entry point.
 *
 * A plain form that navigates to /papers with a query string. No debounce, no
 * live-search request per keystroke: on an expensive metered connection, one
 * deliberate request per search is the right trade (UI/UX spec section 14).
 * Existing filters are preserved so searching from a filtered view narrows
 * rather than resets (FR-SEARCH-05).
 */
export function SearchBar({
  className,
  autoFocus = false,
  defaultValue,
  preserveFilters = false,
}: {
  className?: string;
  autoFocus?: boolean;
  defaultValue?: string;
  preserveFilters?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inputId = useId();
  const [value, setValue] = useState(defaultValue ?? '');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const params = new URLSearchParams(preserveFilters ? searchParams.toString() : '');
    const trimmed = value.trim();

    if (trimmed) params.set('q', trimmed);
    else params.delete('q');

    // A new search always starts at page one.
    params.delete('page');

    router.push(`/papers${params.size > 0 ? `?${params.toString()}` : ''}`);
  };

  return (
    <form onSubmit={submit} role="search" className={cn('flex gap-2', className)}>
      <label htmlFor={inputId} className="sr-only">
        Search past papers
      </label>
      <div className="relative flex-1">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle"
        >
          ⌕
        </span>
        <input
          id={inputId}
          name="q"
          type="search"
          autoFocus={autoFocus}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Try “WASSCE biology 2023” or “algebra”"
          enterKeyHint="search"
          className="min-h-[48px] w-full rounded-sm border border-line-strong bg-surface-raised pl-9 pr-3 text-body text-ink placeholder:text-ink-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
        />
      </div>
      <button
        type="submit"
        className="min-h-[48px] shrink-0 rounded-sm bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover"
      >
        Search
      </button>
    </form>
  );
}
