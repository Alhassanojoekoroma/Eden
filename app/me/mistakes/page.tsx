import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { listMistakes } from '@/lib/learning/service';
import { Badge, Card, CardHeader, EmptyState, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your mistakes',
  description: 'Every question you have got wrong, grouped by topic, always revisitable.',
};

/**
 * Mistake review.
 *
 * Grouped by topic rather than listed by date, because four wrong answers spread
 * across three weeks look like bad luck until you see they are all the same topic.
 * Nothing is ever cleared: a mistake stays available, which is what makes it
 * revisable rather than a notification that expires.
 */
export default async function MistakesPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/me/mistakes');

  const groups = await listMistakes(user.id);
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <div className="shell max-w-3xl">
      <nav aria-label="Breadcrumb" className="mb-4 text-caption text-ink-muted">
        <Link href="/me" className="hover:text-primary">
          My learning
        </Link>
        <span aria-hidden="true" className="mx-2">
          /
        </span>
        <span className="font-medium text-ink">Mistakes</span>
      </nav>

      <PageHeader
        title="What you got wrong"
        description="Grouped by topic, so you can see the pattern rather than the incident. Nothing here disappears."
      />

      {groups.length === 0 ? (
        <EmptyState
          icon="check"
          title="No mistakes recorded yet"
          description="Once you have finished a quiz, anything you got wrong is collected here so you can come back to it."
          action={
            <Link href="/practice" className="text-caption font-bold text-primary hover:underline">
              Practise something
              <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
            </Link>
          }
        />
      ) : (
        <>
          <p className="mb-5 text-caption text-ink-muted">
            <span className="font-semibold text-ink">{total}</span>{' '}
            {total === 1 ? 'question' : 'questions'} across{' '}
            <span className="font-semibold text-ink">{groups.length}</span>{' '}
            {groups.length === 1 ? 'topic' : 'topics'}.
          </p>

          <div className="space-y-5">
            {groups.map((group) => (
              <Card key={group.topicSlug || group.topicName}>
                <CardHeader
                  title={
                    <span className="flex flex-wrap items-center gap-2">
                      {group.topicName}
                      <Badge tone={group.items.length >= 3 ? 'warning' : 'neutral'}>
                        {group.items.length} wrong
                      </Badge>
                    </span>
                  }
                  description={group.subjectName || undefined}
                />

                <ul className="divide-y divide-line-soft">
                  {group.items.map((item) => {
                    const question = item.practiceQuestion;
                    if (!question) return null;
                    return (
                      <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                        <p className="text-body text-ink">{question.prompt}</p>
                        <p className="mt-1.5 text-caption text-ink-muted">
                          You answered{' '}
                          <span className="font-semibold text-danger">
                            {item.selectedOption ?? 'nothing'}
                          </span>
                          {' · '}correct answer{' '}
                          <span className="font-semibold text-success-ink">
                            {question.correctOption}
                          </span>
                          {/* Wrong-and-confident is the one worth flagging: the
                              student does not know they hold a misconception. */}
                          {item.confidenceBefore === 3 ? (
                            <span className="ml-2 font-semibold text-warning-ink">
                              you were sure about this one
                            </span>
                          ) : null}
                        </p>
                        {question.explanation ? (
                          <p className="mt-1.5 text-caption leading-relaxed text-ink-muted">
                            {question.explanation}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>

                {group.topicSlug && group.subjectSlug ? (
                  <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-caption font-semibold">
                    <Link
                      href={`/guides?subject=${group.subjectSlug}&topic=${group.topicSlug}`}
                      className="text-primary hover:underline"
                    >
                      Learn this topic
                    </Link>
                    <Link
                      href={`/practice?subject=${group.subjectSlug}&topic=${group.topicSlug}`}
                      className="text-ink-muted hover:text-primary hover:underline"
                    >
                      Practise it again
                    </Link>
                  </p>
                ) : null}
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
