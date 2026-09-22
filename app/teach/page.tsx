import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { listTeachingMemberships } from '@/lib/teaching/authorization';
import { EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Teaching' };

/**
 * Phase 2 entry point: the schools this user teaches at.
 *
 * Access comes from a SchoolMembership row, never from User.role alone, so a
 * student reaching this URL sees the same page as a teacher with no schools —
 * which is also why it does not 403: there is nothing here to confirm.
 */
export default async function TeachingPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/teach');

  const memberships = await listTeachingMemberships(user.id);

  return (
    <div className="shell max-w-4xl">
      <PageHeader title="Teaching" description="Mock examinations you run for your school." />

      {memberships.length === 0 ? (
        <EmptyState
          icon="lock"
          title="You are not registered with a school"
          description="Mock examinations are managed by schools. A school administrator adds teachers to their school; until then there is nothing to show here."
          action={
            <Link href="/dashboard" className="text-caption font-bold text-primary hover:underline">
              Back to your dashboard
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3">
          {memberships.map((membership) => (
            <li key={membership.id}>
              <Link
                href={`/teach/${membership.school.id}`}
                className="flex items-center gap-4 rounded-lg border border-line-soft bg-surface-raised p-5 transition-colors duration-150 hover:border-primary/40"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-lavender text-primary-ink">
                  <Icon name="library" size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">
                    {membership.school.name}
                  </span>
                  <span className="mt-0.5 block text-caption text-ink-muted">
                    {membership.role === 'SCHOOL_ADMIN' ? 'School administrator' : 'Teacher'} ·{' '}
                    {membership.school.code}
                  </span>
                </span>
                <Icon name="chevron-right" size={20} className="shrink-0 text-ink-faint" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
