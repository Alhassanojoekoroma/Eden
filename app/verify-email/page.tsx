import type { Metadata } from 'next';
import { VerifyEmailForm } from '@/components/layout/auth-forms';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Confirm your email address' };

type SearchParams = Promise<{ token?: string }>;

export default async function VerifyEmailPage({ searchParams }: { searchParams: SearchParams }) {
  const { token } = await searchParams;

  return (
    <div className="shell max-w-md">
      <div className="rounded-xl border border-line-soft bg-surface-raised p-6 sm:p-8">
        <h1 className="text-heading">Confirm your email address</h1>
        <p className="mt-2 text-caption leading-relaxed text-ink-muted">
          This tells us the address on your account really reaches you, so a password reset can get
          back to you later.
        </p>

        <div className="mt-6">
          <VerifyEmailForm token={token ?? ''} />
        </div>
      </div>
    </div>
  );
}
