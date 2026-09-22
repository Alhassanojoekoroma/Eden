'use client';

import { useEffect, useState } from 'react';
import { Alert, Spinner } from '@/components/ui';
import { enqueue } from '@/lib/offline/client-queue';

/**
 * Document viewer.
 *
 * The signed URL is fetched only when the student actually opens the paper, so
 * a listing page never mints URLs it will not use, and the signature stays
 * short-lived. Every outcome has an explicit state — there is no case where the
 * viewer shows a blank frame and leaves the student guessing.
 */

type ViewerState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; url: string; mimeType: string | null }
  | { kind: 'no-document'; reason: string }
  | { kind: 'blocked'; reason: string }
  | { kind: 'offline' }
  | { kind: 'error'; message: string };

interface AccessResponse {
  data?: {
    access?: { canView: boolean; canDownload: boolean; reason: string };
    document?: { url: string; mimeType: string | null } | null;
    documentState?: 'READY' | 'NOT_UPLOADED' | 'STORAGE_NOT_CONFIGURED';
  };
  error?: { message?: string };
}

export function PaperViewer({
  paperId,
  canView,
  reason,
}: {
  paperId: string;
  canView: boolean;
  reason: string;
}) {
  const [state, setState] = useState<ViewerState>({ kind: 'idle' });

  // Record the view for signed-in students, queueing it when offline so the
  // activity is not lost (FR-OFF-03).
  useEffect(() => {
    if (!canView) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      void enqueue('PAPER_VIEWED', { paperId });
    }
  }, [canView, paperId]);

  const open = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setState({ kind: 'offline' });
      return;
    }

    setState({ kind: 'loading' });

    try {
      const response = await fetch(`/api/papers/${paperId}/access`, {
        headers: { accept: 'application/json' },
      });
      const body = (await response.json()) as AccessResponse;

      if (!response.ok) {
        setState({
          kind: 'blocked',
          reason: body.error?.message ?? 'This paper cannot be opened.',
        });
        return;
      }

      const document = body.data?.document;
      const documentState = body.data?.documentState;

      if (document?.url) {
        setState({ kind: 'ready', url: document.url, mimeType: document.mimeType });
        return;
      }

      setState({
        kind: 'no-document',
        reason:
          documentState === 'STORAGE_NOT_CONFIGURED'
            ? 'Document storage is not configured on this deployment, so the file cannot be shown here. The paper details above are still accurate.'
            : 'The document file for this paper has not been uploaded yet. Its details are listed above.',
      });
    } catch {
      setState({
        kind: 'error',
        message: 'We could not load the document. Check your connection and try again.',
      });
    }
  };

  if (!canView) {
    return (
      <div className="rounded-lg border border-line-soft bg-surface-raised p-6">
        <Alert tone="warning" title="This paper cannot be opened">
          {reason}
        </Alert>
        <p className="mt-4 text-caption leading-relaxed text-ink-muted">
          We list a paper even when we are not permitted to share the document, so you can still see
          that it exists and what it covers. If we obtain permission later, it will become readable
          here.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-line-soft bg-surface-raised">
      <div className="flex items-center justify-between gap-3 border-b border-line-soft px-4 py-3">
        <h2 className="text-base font-semibold text-ink">Document</h2>
        {state.kind === 'ready' ? (
          <a
            href={state.url}
            target="_blank"
            rel="noreferrer noopener"
            className="text-caption font-bold text-primary hover:underline"
          >
            Open in a new tab ↗
          </a>
        ) : null}
      </div>

      <div className="p-4">
        {state.kind === 'idle' ? (
          <div className="flex flex-col items-center rounded-md bg-surface px-6 py-12 text-center">
            <p className="text-base font-semibold text-ink">Ready when you are</p>
            <p className="mt-1.5 max-w-prose text-caption leading-relaxed text-ink-muted">
              The document loads only when you ask for it, so you do not spend data on a paper you
              were only checking.
            </p>
            <button
              type="button"
              onClick={open}
              className="mt-5 min-h-[44px] rounded-sm bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover"
            >
              Load the document
            </button>
          </div>
        ) : null}

        {state.kind === 'loading' ? (
          <div className="flex items-center justify-center py-16">
            <Spinner label="Preparing the document…" />
          </div>
        ) : null}

        {state.kind === 'ready' ? (
          <div className="overflow-hidden rounded-md border border-line-soft bg-surface">
            <iframe
              src={state.url}
              title="Examination paper"
              // Sandboxed: a hosted document must not be able to script the page.
              sandbox=""
              className="h-[70vh] min-h-[420px] w-full"
              loading="lazy"
            />
          </div>
        ) : null}

        {state.kind === 'no-document' ? (
          <Alert tone="info" title="No document to show">
            {state.reason}
          </Alert>
        ) : null}

        {state.kind === 'blocked' ? (
          <Alert tone="warning" title="This paper cannot be opened">
            {state.reason}
          </Alert>
        ) : null}

        {state.kind === 'offline' ? (
          <Alert tone="warning" title="You are offline">
            Opening a paper needs a connection. Papers you have added to an offline pack are still
            available under Offline study.
          </Alert>
        ) : null}

        {state.kind === 'error' ? (
          <div>
            <Alert tone="error" title="Could not load the document">
              {state.message}
            </Alert>
            <button
              type="button"
              onClick={open}
              className="mt-3 min-h-[44px] rounded-sm border border-line-strong bg-surface-raised px-4 font-semibold text-ink hover:bg-surface"
            >
              Try again
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
