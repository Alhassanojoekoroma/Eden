import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { contactLabel, getCurrentUser } from '@/lib/auth/session';
import { Card, CardHeader, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { SignOutButton } from '@/components/layout/auth-forms';
import { ProfileForm } from '@/components/learning/profile-form';
import { AccountControls } from '@/components/learning/account-controls';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/me/settings');

  return (
    <div className="shell max-w-2xl">
      <PageHeader title="Settings" />

      <Card>
        <CardHeader title="Your profile" description="Only these details are stored about you." />
        <ProfileForm
          displayName={user.displayName}
          examFocus={user.examFocus}
          classLevel={user.classLevel}
          email={contactLabel(user)}
        />
      </Card>

      <Card className="mt-5">
        <CardHeader
          title="Privacy"
          description="What we keep, and what we do not."
        />
        <ul className="space-y-2 text-caption leading-relaxed text-ink-muted">
          <li>
            <strong className="text-ink">What we store:</strong> your name, email address, the
            examination you selected, your saved items, quiz attempts and study guides.
          </li>
          <li>
            <strong className="text-ink">What we do not collect:</strong> your school, age, address,
            phone number or location.
          </li>
          <li>
            <strong className="text-ink">Other students</strong> can never see your activity, saved
            items or results.
          </li>
          <li>
            <strong className="text-ink">AI conversations</strong> are stored so you can return to
            them. Usage records kept for monitoring contain no message content.
          </li>
        </ul>
        <p className="mt-4 text-caption">
          <Link href="/about/privacy" className="font-semibold text-primary hover:underline">
            Read the full privacy note
            <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
          </Link>
        </p>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Sign out" description="You will stay signed out on this device." />
        <SignOutButton />
      </Card>

      <Card className="mt-5">
        <CardHeader
          title="Your data"
          description="Take a copy, or remove your account entirely."
        />
        <AccountControls email={contactLabel(user)} />
      </Card>
    </div>
  );
}
