import type { Metadata } from 'next';
import { ResetPasswordForm } from '@/components/layout/auth-forms';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Choose a new password' };

type SearchParams = Promise<{ token?: string }>;

export default async function ResetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const { token } = await searchParams;

  return (
    <div className="shell max-w-md">
      <div className="rounded-xl border border-line-soft bg-surface-raised p-6 sm:p-8">
        <h1 className="text-heading">Choose a new password</h1>
        <p className="mt-2 text-caption leading-relaxed text-ink-muted">
          Changing your password signs you out on every device.
        </p>

        <div className="mt-6">
          <ResetPasswordForm token={token ?? ''} />
        </div>
      </div>
    </div>
  );
}
