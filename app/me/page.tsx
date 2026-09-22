import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import {
  getProgress,
  listBookmarks,
  listPracticeSets,
  listRecentActivity,
  listStudyGuides,
  getTopicDiagnosis,
  listTopicMastery,
  listDueReviews,
} from '@/lib/learning/service';
import type { TopicDiagnosis } from '@/lib/learning/diagnosis';
import {
  AIGeneratedBadge,
  Badge,
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  ProgressBar,
} from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/ui/cn';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'My learning',
  description: 'Your progress, recent activity, saved papers and study guides.',
};

/**
 * My Learning (UI/UX spec section 3).
 *
 * Everything shown is derived from records this student actually created. There
 * is no predicted grade and no readiness percentage — the specs rule those out
 * explicitly, and inventing one would be the easiest way to mislead someone.
 */
export default async function MyLearningPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/me');

  const [progress, activity, bookmarks, sets, guides, diagnosis, mastery, due] = await Promise.all([
    getProgress(user.id),
    listRecentActivity(user.id, 8),
    listBookmarks(user.id),
    listPracticeSets(user.id, 5),
    listStudyGuides(user.id, 5),
    getTopicDiagnosis(user.id),
    listTopicMastery(user.id),
    listDueReviews(user.id),
  ]);

  // Topics with too little evidence are held back rather than shown with a
  // number the student might act on.
  const judged = diagnosis.filter((topic) => topic.standing !== 'NOT_ENOUGH_EVIDENCE');

  const unfinished = sets.filter((set) => set.attempts[0]?.status === 'IN_PROGRESS');

  return (
    <div className="shell">
      <PageHeader
        title={`Welcome back, ${user.displayName}`}
        description="Everything here comes from what you have actually studied and answered."
        action={
          <ButtonLink href="/me/settings" variant="outline" size="sm">
            Settings
          </ButtonLink>
        }
      />

      {/* Summary */}
      <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-caption text-ink-subtle">Quizzes completed</p>
          <p className="mt-2 text-[1.75rem] font-semibold tracking-[-0.04em] text-ink">
            {progress.totalAttempts}
          </p>
        </Card>
        <Card>
          <p className="text-caption text-ink-subtle">Questions answered</p>
          <p className="mt-2 text-[1.75rem] font-semibold tracking-[-0.04em] text-ink">
            {progress.questionsAnswered}
          </p>
        </Card>
        <Card>
          <p className="text-caption text-ink-subtle">Average score</p>
          <p className="mt-2 text-[1.75rem] font-semibold tracking-[-0.04em] text-ink">
            {progress.averageScore === null ? '—' : `${progress.averageScore}%`}
          </p>
          {progress.averageScore === null ? (
            <p className="mt-1 text-caption text-ink-subtle">Finish a quiz to see this.</p>
          ) : null}
        </Card>
        <Card>
          <p className="text-caption text-ink-subtle">Saved items</p>
          <p className="mt-2 text-[1.75rem] font-semibold tracking-[-0.04em] text-ink">
            {progress.savedCount}
          </p>
        </Card>
      </section>

      {unfinished.length > 0 ? (
        <section className="mt-8" aria-labelledby="resume">
          <h2 id="resume" className="mb-3 text-title">
            Pick up where you left off
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {unfinished.map((set) => (
              <li key={set.id}>
                <Link
                  href={`/practice/${set.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary-softer p-4 transition hover:border-primary"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{set.title}</p>
                    <p className="mt-0.5 text-caption text-ink-muted">
                      {set.subject.name} · {set._count.questions} questions
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 text-caption font-bold text-primary">
                    Resume
                    <Icon name="chevron-right" size={14} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Due for review — the queue, before the analysis of it. */}
      {due.length > 0 ? (
        <section className="mt-8" aria-labelledby="due">
          <Card>
            <CardHeader
              title={<span id="due">Due for review</span>}
              description="Spaced out so a topic comes back before you forget it, and stops once you have it."
            />
            <ul className="divide-y divide-line-soft">
              {due.map((row) => (
                <li key={row.topicId} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{row.topic.name}</p>
                    <p className="mt-0.5 text-caption text-ink-subtle">
                      {row.topic.subject.name} · {Math.round(row.rawAccuracy * 100)}% correct so far
                    </p>
                  </div>
                  <Link
                    href={`/practice?subject=${row.topic.subject.slug}&topic=${row.topic.slug}`}
                    className="text-caption font-semibold text-primary hover:underline"
                  >
                    Review now
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ) : null}

      {/* Confidence heat map — where to spend the next hour, at a glance. */}
      {mastery.length > 0 ? (
        <section className="mt-8" aria-labelledby="heatmap">
          <Card>
            <CardHeader
              title={<span id="heatmap">Your topic map</span>}
              description="Each tile is a topic. Darker means weaker — revise what is weak rather than re-reading what you know."
            />
            <ul className="flex flex-wrap gap-2">
              {mastery.map((row) => {
                const pct = Math.round(row.masteryScore * 100);
                return (
                  <li key={row.topicId}>
                    <Link
                      href={`/practice?subject=${row.topic.subject.slug}&topic=${row.topic.slug}`}
                      className={cn(
                        'flex min-h-[var(--tap-min,44px)] flex-col justify-center rounded-sm border px-3 py-2 transition-colors',
                        row.standing === 'NEEDS_WORK'
                          ? 'border-danger/40 bg-danger-bg'
                          : row.standing === 'MIXED'
                            ? 'border-warning/40 bg-warning-bg'
                            : row.standing === 'SECURE'
                              ? 'border-success/40 bg-success-bg'
                              : 'border-line-soft bg-surface-sunken',
                      )}
                    >
                      <span className="text-caption font-semibold text-ink">{row.topic.name}</span>
                      {/* Text, not colour alone — the figure has to survive greyscale. */}
                      <span className="text-caption text-ink-muted">
                        {row.standing === 'NOT_ENOUGH_EVIDENCE'
                          ? 'not enough yet'
                          : `${pct}% · ${row.correctCount}/${row.attemptsCount}`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-caption">
              <Link href="/me/mistakes" className="font-semibold text-primary hover:underline">
                Review what you got wrong
                <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
              </Link>
            </p>
          </Card>
        </section>
      ) : null}

      {/* Topic performance — the level a student can actually act on */}
      {judged.length > 0 ? (
        <section className="mt-8" aria-labelledby="topics">
          <Card>
            <CardHeader
              title={<span id="topics">How you are doing by topic</span>}
              description="From every question you have answered, grouped by what it tested. Weakest first."
            />

            <ul className="divide-y divide-line-soft">
              {judged.map((topic) => (
                <li key={topic.topicId} className="py-3 first:pt-0 last:pb-0">
                  <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <p className="min-w-0 font-medium text-ink">
                      {topic.topicName}
                      <span className="ml-2 text-caption font-normal text-ink-subtle">
                        {topic.subjectName}
                      </span>
                    </p>
                    <p className="shrink-0 text-caption tabular-nums text-ink-muted">
                      <span className="font-semibold text-ink">{topic.accuracy}%</span> ·{' '}
                      {topic.correct}/{topic.answered} correct
                      <TrendNote topic={topic} />
                    </p>
                  </div>

                  <ProgressBar
                    value={topic.accuracy}
                    label={`${topic.topicName}: ${topic.accuracy}% correct`}
                  />

                  {topic.standing === 'NEEDS_WORK' ? (
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption font-semibold">
                      <Link
                        href={`/guides?subject=${topic.subjectSlug}&topic=${topic.topicSlug}`}
                        className="text-primary hover:underline"
                      >
                        Learn this topic
                      </Link>
                      <Link
                        href={`/practice?subject=${topic.subjectSlug}&topic=${topic.topicSlug}`}
                        className="text-ink-muted hover:text-primary hover:underline"
                      >
                        Practise it
                      </Link>
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* Subject performance */}
        <section aria-labelledby="subjects">
          <Card>
            <CardHeader
              title={<span id="subjects">How you are doing by subject</span>}
              description="Based only on quizzes you have finished."
            />

            {progress.subjects.length === 0 ? (
              <EmptyState
                icon="progress"
                title="Nothing to show yet"
                description="Once you finish a practice quiz, your results by subject appear here."
                action={
                  <Link href="/practice" className="text-caption font-bold text-primary hover:underline">
                    Generate a practice quiz
                    <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-4">
                {progress.subjects.map((subject) => (
                  <li key={subject.subjectSlug}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3">
                      <p className="font-medium text-ink">{subject.subjectName}</p>
                      <p className="text-caption text-ink-muted">
                        {subject.averageScore}% average · {subject.attempts}{' '}
                        {subject.attempts === 1 ? 'quiz' : 'quizzes'}
                      </p>
                    </div>
                    <ProgressBar
                      value={subject.averageScore}
                      label={`${subject.subjectName} average score`}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        {/* Recent activity */}
        <section aria-labelledby="activity">
          <Card>
            <CardHeader title={<span id="activity">Recent activity</span>} />

            {activity.length === 0 ? (
              <EmptyState
                icon="clock"
                title="No activity yet"
                description="Papers you open and quizzes you complete will show up here."
                action={
                  <Link href="/papers" className="text-caption font-bold text-primary hover:underline">
                    Find a paper
                    <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-line-soft">
                {activity.map((entry) => (
                  <li key={entry.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                    <div className="min-w-0">
                      <p className="truncate text-body text-ink">{entry.label}</p>
                      <p className="mt-0.5 text-caption text-ink-subtle">
                        {formatDate(entry.createdAt)}
                      </p>
                    </div>
                    {entry.score !== null ? (
                      <Badge tone={entry.score >= 60 ? 'success' : 'warning'}>{entry.score}%</Badge>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Saved */}
        <section aria-labelledby="saved">
          <Card>
            <CardHeader
              title={<span id="saved">Saved papers and guides</span>}
              action={
                bookmarks.length > 0 ? (
                  <Link href="/me/bookmarks" className="text-caption font-bold text-primary hover:underline">
                    See all
                  </Link>
                ) : null
              }
            />

            {bookmarks.length === 0 ? (
              <EmptyState
                icon="bookmark"
                title="Nothing saved yet"
                description="Use Save for later on any paper and it will be waiting here."
                action={
                  <Link href="/papers" className="text-caption font-bold text-primary hover:underline">
                    Browse papers
                    <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-line-soft">
                {bookmarks.slice(0, 5).map((bookmark) => (
                  <li key={bookmark.id} className="py-3 first:pt-0">
                    <Link href={bookmark.href} className="block hover:text-primary">
                      <p className="truncate text-body font-medium text-ink hover:text-primary">
                        {bookmark.title}
                      </p>
                      <p className="mt-0.5 truncate text-caption text-ink-subtle">
                        {bookmark.subtitle}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        {/* Study guides */}
        <section aria-labelledby="guides">
          <Card>
            <CardHeader
              title={<span id="guides">Your study guides</span>}
              action={
                guides.length > 0 ? (
                  <Link href="/guides" className="text-caption font-bold text-primary hover:underline">
                    See all
                  </Link>
                ) : null
              }
            />

            {guides.length === 0 ? (
              <EmptyState
                icon="guide"
                title="No study guides yet"
                description="Ask the study assistant for a revision guide on a topic and it will be saved here."
                action={
                  <Link href="/guides" className="text-caption font-bold text-primary hover:underline">
                    Make a study guide
                    <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-line-soft">
                {guides.map((guide) => (
                  <li key={guide.id} className="py-3 first:pt-0">
                    <Link href={`/guides/${guide.id}`} className="block">
                      <p className="truncate text-body font-medium text-ink hover:text-primary">
                        {guide.title}
                      </p>
                      <p className="mt-1 flex items-center gap-2 text-caption text-ink-subtle">
                        <AIGeneratedBadge />
                        <span>
                          {guide.subject.name}
                          {guide.topic ? ` · ${guide.topic.name}` : ''}
                        </span>
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>
    </div>
  );
}

/**
 * Direction of travel, shown only when there is enough evidence for it.
 * Text, not colour alone, so it survives greyscale and screen readers.
 */
function TrendNote({ topic }: { topic: TopicDiagnosis }) {
  if (topic.trend.direction === 'IMPROVING' && topic.trend.delta !== null) {
    return <span className="ml-2 font-semibold text-success-ink">↑ up {topic.trend.delta}</span>;
  }
  if (topic.trend.direction === 'DECLINING' && topic.trend.delta !== null) {
    return (
      <span className="ml-2 font-semibold text-warning-ink">↓ down {Math.abs(topic.trend.delta)}</span>
    );
  }
  return null;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
