'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Alert } from '@/components/ui';

/**
 * Route error boundary. Shows a recoverable state and never renders the error
 * message itself, which could contain internal detail (PRD section 21).
 */
export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Route error', error.digest ?? error.message);
  }, [error]);

  return (
    <div className="shell max-w-xl py-12">
      <h1 className="text-heading">Something went wrong</h1>
      <p className="mt-3 text-body leading-relaxed text-ink-muted">
        This page did not load properly. It is usually temporary — trying again often works.
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="min-h-[44px] rounded-sm bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover"
        >
          Try again
        </button>
        <Link
          href="/"
          className="min-h-[44px] rounded-sm border border-line-strong bg-surface-raised px-5 py-2.5 font-semibold text-ink transition hover:bg-surface"
        >
          Go to the home page
        </Link>
      </div>

      {error.digest ? (
        <Alert tone="info" className="mt-6">
          If you report this, quote reference <strong>{error.digest}</strong>.
        </Alert>
      ) : null}
    </div>
  );
}
