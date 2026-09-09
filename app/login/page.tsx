import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { LoginForm } from '@/components/layout/auth-forms';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Sign in' };

type SearchParams = Promise<{ next?: string }>;

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');

  const { next } = await searchParams;

  return (
    <div className="shell max-w-md">
      <div className="rounded-xl border border-line-soft bg-surface-raised p-6 sm:p-8">
        <h1 className="text-heading">Sign in</h1>
        <p className="mt-2 text-caption leading-relaxed text-ink-muted">
          Sign in to keep your saved papers, quiz results and study guides.
        </p>

        <div className="mt-6">
          <LoginForm next={next} />
        </div>
      </div>

      <p className="mt-5 text-center text-caption text-ink-muted">
        New here?{' '}
        <Link href="/register" className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
      <p className="mt-2 text-center text-caption text-ink-subtle">
        You can browse and search papers without an account.
      </p>
    </div>
  );
}
