import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { RegisterForm } from '@/components/layout/auth-forms';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Create an account' };

type SearchParams = Promise<{ next?: string }>;

export default async function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');

  const { next } = await searchParams;

  return (
    <div className="shell max-w-md">
      <div className="rounded-xl border border-line-soft bg-surface-raised p-6 sm:p-8">
        <h1 className="text-heading">Create an account</h1>
        <p className="mt-2 text-caption leading-relaxed text-ink-muted">
          An account lets you save papers, keep your quiz results and pick up where you left off.
        </p>

        <div className="mt-6">
          <RegisterForm next={next} />
        </div>
      </div>

      <p className="mt-5 text-center text-caption text-ink-muted">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
