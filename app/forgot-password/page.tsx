import type { Metadata } from 'next';
import Link from 'next/link';
import { ForgotPasswordForm } from '@/components/layout/auth-forms';

export const metadata: Metadata = { title: 'Reset your password' };

export default function ForgotPasswordPage() {
  return (
    <div className="shell max-w-md">
      <div className="rounded-xl border border-line-soft bg-surface-raised p-6 sm:p-8">
        <h1 className="text-heading">Reset your password</h1>
        <p className="mt-2 text-caption leading-relaxed text-ink-muted">
          Enter the email address you signed up with and we will send you a reset link.
        </p>

        <div className="mt-6">
          <ForgotPasswordForm />
        </div>
      </div>

      <p className="mt-5 text-center text-caption text-ink-muted">
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
