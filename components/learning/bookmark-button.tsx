'use client';

import { useState } from 'react';
import { buttonClass } from '@/components/ui';
import { enqueue } from '@/lib/offline/client-queue';
import { cn } from '@/lib/ui/cn';

/**
 * Save / unsave.
 *
 * Optimistic, with a rollback on failure. When offline the action is queued in
 * IndexedDB and the button reports that plainly rather than pretending the save
 * reached the server (Offline spec section 9).
 */
export function BookmarkButton({
  resourceType,
  resourceId,
  initiallySaved,
  className,
}: {
  resourceType: 'PAPER' | 'STUDY_GUIDE' | 'PRACTICE_SET' | 'TOPIC';
  resourceId: string;
  initiallySaved: boolean;
  className?: string;
}) {
  const [saved, setSaved] = useState(initiallySaved);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    setNote(null);

    const next = !saved;
    setSaved(next);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const queued = await enqueue(next ? 'BOOKMARK_ADDED' : 'BOOKMARK_REMOVED', {
        resourceType,
        resourceId,
      });
      setNote(
        queued
          ? 'Saved on this device. It will sync when you reconnect.'
          : 'Could not save offline on this device. Try again when you are online.',
      );
      if (!queued) setSaved(!next);
      setBusy(false);
      return;
    }

    try {
      const response = await fetch('/api/me/bookmarks', {
        method: next ? 'POST' : 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ resourceType, resourceId }),
        // Survives an immediate navigation away from the page, which would
        // otherwise cancel the request and silently lose the save.
        keepalive: true,
      });

      // 409 (already saved) and 404 (already removed) both mean the end state is
      // already what the student asked for.
      if (!response.ok && response.status !== 409 && response.status !== 404) {
        setSaved(!next);
        const body = (await response.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        setNote(body?.error?.message ?? 'That did not save. Please try again.');
      }
    } catch {
      setSaved(!next);
      setNote('That did not save. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={saved}
        className={cn(buttonClass(saved ? 'secondary' : 'outline'), 'w-full')}
      >
        <span aria-hidden="true">{saved ? '★' : '☆'}</span>
        {saved ? 'Saved' : 'Save for later'}
      </button>
      {note ? (
        <p role="status" className="mt-2 text-caption text-ink-muted">
          {note}
        </p>
      ) : null}
    </div>
  );
}
