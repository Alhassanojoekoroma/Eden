'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert } from '@/components/ui';

/**
 * Data export and account deletion.
 *
 * Deletion is irreversible and cascades, so it asks the student to type their
 * email rather than relying on a single button press. A confirm() dialog is not
 * enough for something that cannot be undone.
 */
export function AccountControls({ email }: { email: string }) {
  const router = useRouter();
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState<'export' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const download = async () => {
    setBusy('export');
    setError(null);
    try {
      const response = await fetch('/api/me/account');
      if (!response.ok) throw new Error('Your data could not be prepared just now.');

      const body = await response.json();
      const blob = new Blob([JSON.stringify(body.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = url;
      link.download = 'pastpaper-salone-my-data.json';
      link.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  };

  const destroy = async () => {
    if (confirmation.trim().toLowerCase() !== email.toLowerCase()) {
      setError('Type your email address exactly to confirm.');
      return;
    }

    setBusy('delete');
    setError(null);
    try {
      const response = await fetch('/api/me/account', { method: 'DELETE' });
      if (!response.ok) throw new Error('Your account could not be deleted just now.');
      router.push('/');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong.');
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      {error ? <Alert tone="error">{error}</Alert> : null}

      <div>
        <h3 className="font-semibold text-ink">Download your data</h3>
        <p className="mt-1 text-caption leading-relaxed text-ink-muted">
          Everything stored about you, as a JSON file: your profile, saved papers, quiz history,
          study guides and assistant conversations.
        </p>
        <button
          type="button"
          onClick={download}
          disabled={busy !== null}
          className="mt-3 min-h-[44px] rounded-sm border border-line px-4 font-semibold text-ink transition hover:border-primary hover:text-primary disabled:opacity-55"
        >
          {busy === 'export' ? 'Preparing…' : 'Download my data'}
        </button>
      </div>

      <div className="border-t border-line-soft pt-6">
        <h3 className="font-semibold text-danger">Delete your account</h3>
        <p className="mt-1 text-caption leading-relaxed text-ink-muted">
          This removes your account and everything belonging to it — quiz history, saved papers,
          study guides and conversations. It cannot be undone. Download your data first if you want
          to keep it.
        </p>

        <label htmlFor="delete-confirm" className="mt-3 block text-caption font-medium text-ink">
          Type <span className="font-semibold">{email}</span> to confirm
        </label>
        <input
          id="delete-confirm"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          autoComplete="off"
          className="mt-1.5 min-h-[44px] w-full max-w-sm rounded-sm border border-line bg-surface px-3 text-ink"
        />

        <button
          type="button"
          onClick={destroy}
          disabled={busy !== null || confirmation.trim() === ''}
          className="mt-3 min-h-[44px] rounded-sm bg-danger px-4 font-semibold text-white transition hover:opacity-90 disabled:opacity-55"
        >
          {busy === 'delete' ? 'Deleting…' : 'Delete my account permanently'}
        </button>
      </div>
    </div>
  );
}
