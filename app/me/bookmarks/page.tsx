import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { listBookmarks } from '@/lib/learning/service';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Saved items' };

export default async function BookmarksPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/me/bookmarks');

  const bookmarks = await listBookmarks(user.id);

  return (
    <div className="shell max-w-3xl">
      <PageHeader
        title="Saved items"
        description="Papers and study guides you have saved for later."
      />

      {bookmarks.length === 0 ? (
        <EmptyState
          icon="bookmark"
          title="Nothing saved yet"
          description="Use Save for later on a paper or study guide and it will appear here."
          action={
            <Link href="/papers" className="text-caption font-bold text-primary hover:underline">
              Browse papers
              <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3">
          {bookmarks.map((bookmark) => (
            <li key={bookmark.id}>
              <Card as="article" className="transition hover:border-primary/40">
                <Link href={bookmark.href} className="block">
                  <p className="font-semibold text-ink hover:text-primary">{bookmark.title}</p>
                  <p className="mt-1 text-caption text-ink-muted">{bookmark.subtitle}</p>
                </Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
