import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { isAIConfigured } from '@/lib/env';
import { getDashboard } from '@/lib/learning/service';
import { describeWeakness } from '@/lib/learning/diagnosis';
import { listExams } from '@/lib/papers/service';
import { Badge, ProgressBar } from '@/components/ui';
import { Icon, type IconName } from '@/components/ui/icon';
import { SearchBar } from '@/components/papers/search-bar';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Dashboard' };

/**
 * Student dashboard — the landing surface after sign-in.
 *
 * The ordering answers "what do I do next?" before "how am I doing?": an
 * unfinished quiz first, then the paper being read, then evidence-based
 * weaknesses, and only then the summary numbers. Everything shown comes from
 * this student's own records.
 */
export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/dashboard');

  const [data, exams] = await Promise.all([getDashboard(user.id), listExams()]);
  const aiAvailable = isAIConfigured();

  return (
    <div className="shell max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[1.75rem] tracking-[-0.035em] sm:text-heading">
            {greeting()}, {user.displayName.split(' ')[0]}
          </h1>
          <p className="mt-1.5 text-body text-ink-muted">
            {user.examFocus
              ? `Preparing for ${user.examFocus.replace('_', ' ')}.`
              : 'Set the examination you are preparing for in Settings.'}
          </p>
        </div>
      </div>

      <div className="mt-6 max-w-xl">
        <SearchBar />
      </div>

      {/* Next action */}
      <section className="mt-8" aria-labelledby="next-up">
        <h2 id="next-up" className="sr-only">
          Continue
        </h2>

        {data.unfinished ? (
          <Link
            href={`/practice/${data.unfinished.practiceSet.id}`}
            className="group flex items-center gap-4 rounded-lg bg-ink p-5 text-white transition-colors duration-150 hover:bg-[#1c1c24]"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-white/10 text-white">
              <Icon name="practice" size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[1.0625rem] font-semibold">
                Finish {data.unfinished.practiceSet.title}
              </span>
              <span className="mt-1 block text-caption text-lavender">
                {data.unfinished.practiceSet.subject.name} ·{' '}
                {data.unfinished.totalQuestions} questions · started{' '}
                {formatWhen(data.unfinished.startedAt)}
              </span>
            </span>
            <Icon
              name="chevron-right"
              size={22}
              className="shrink-0 text-white/50 transition-transform duration-150 group-hover:translate-x-0.5"
            />
          </Link>
        ) : data.lastPaper ? (
          <Link
            href={`/papers/${data.lastPaper.id}`}
            className="group flex items-center gap-4 rounded-lg border border-line-soft bg-surface-raised p-5 transition-colors duration-150 hover:border-primary/40"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-lavender text-primary-ink">
              <Icon name="papers" size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[1.0625rem] font-semibold text-ink">
                Carry on with {data.lastPaper.subject.name} — Paper{' '}
                {data.lastPaper.paperNumber}
              </span>
              <span className="mt-1 block text-caption text-ink-muted">
                {data.lastPaper.exam.name} · {data.lastPaper.year} · the paper you last opened
              </span>
            </span>
            <Icon
              name="chevron-right"
              size={22}
              className="shrink-0 text-ink-faint transition-transform duration-150 group-hover:translate-x-0.5"
            />
          </Link>
        ) : (
          <div className="rounded-lg border border-line-soft bg-surface-raised p-5">
            <p className="text-[1.0625rem] font-semibold text-ink">
              {data.isNew ? 'Start with your examination' : 'Nothing in progress'}
            </p>
            <p className="mt-1.5 max-w-prose text-body leading-relaxed text-ink-muted">
              {data.isNew
                ? 'Pick the examination you are preparing for, choose a subject, and open a paper. Everything you do from there is saved here.'
                : 'Open a paper or generate a practice quiz, and it will show up here next time.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {exams.slice(0, 4).map((exam) => (
                <Link
                  key={exam.id}
                  href={`/library/${exam.slug}`}
                  className="rounded-full border border-line-strong px-3.5 py-2 text-caption font-semibold text-ink transition-colors duration-150 hover:border-primary hover:text-primary"
                >
                  {exam.name}
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Quick actions */}
      <section className="mt-4" aria-labelledby="quick-actions">
        <h2 id="quick-actions" className="sr-only">
          Quick actions
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          <QuickAction
            href="/papers"
            icon="search"
            title="Find a paper"
            body="Search by examination, subject and year"
          />
          <QuickAction
            href="/practice"
            icon="practice"
            title="Practise a topic"
            body={aiAvailable ? 'Generate a quiz and mark it instantly' : 'Retry a quiz you already made'}
          />
          {aiAvailable ? (
            <QuickAction
              href="/study"
              icon="sparkle"
              title="Ask the tutor"
              body="Get a question explained step by step"
            />
          ) : (
            <QuickAction
              href="/offline"
              icon="offline"
              title="Study offline"
              body="Download packs for when you have no data"
            />
          )}
        </ul>
      </section>

      {/* What to study next — the point of the diagnosis */}
      {data.needsWork.length > 0 ? (
        <section className="mt-8" aria-labelledby="needs-work">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="needs-work" className="text-title">
              What to study next
            </h2>
            <Link href="/me" className="text-caption font-semibold text-primary hover:underline">
              All topics
            </Link>
          </div>

          <ul className="grid gap-3 sm:grid-cols-3">
            {data.needsWork.map((topic) => (
              <li
                key={topic.topicId}
                className="flex flex-col rounded-lg border border-line-soft bg-surface-raised p-4"
              >
                <p className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate font-semibold text-ink">{topic.topicName}</span>
                  <span className="shrink-0 text-caption font-semibold tabular-nums text-warning-ink">
                    {topic.accuracy}%
                  </span>
                </p>
                <p className="mt-0.5 text-caption text-ink-subtle">{topic.subjectName}</p>
                <p className="mt-2 text-caption leading-relaxed text-ink-muted">
                  {describeWeakness(topic)}
                </p>

                {/* Learn first, then practise — a student who is weak on a topic
                    needs the explanation before another set of questions. */}
                <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-caption font-semibold">
                  <Link
                    href={`/guides?subject=${topic.subjectSlug}&topic=${topic.topicSlug}`}
                    className="text-primary hover:underline"
                  >
                    Learn this
                    <Icon name="chevron-right" size={13} className="ml-0.5 inline-block align-[-2px]" />
                  </Link>
                  <Link
                    href={`/practice?subject=${topic.subjectSlug}&topic=${topic.topicSlug}`}
                    className="text-ink-muted hover:text-primary hover:underline"
                  >
                    Practise it
                  </Link>
                </p>
              </li>
            ))}
          </ul>

          <p className="mt-2 text-caption leading-relaxed text-ink-subtle">
            Chosen from the questions you have actually answered, not a prediction. A topic only
            appears here once you have attempted enough of it to judge.
          </p>
        </section>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0 space-y-6">
          {/* Where the evidence says to focus */}
          {data.progress.subjects.length > 0 ? (
            <section aria-labelledby="subjects">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 id="subjects" className="text-title">
                  Your subjects
                </h2>
                <Link
                  href="/me"
                  className="text-caption font-semibold text-primary hover:underline"
                >
                  All progress
                </Link>
              </div>

              <div className="overflow-hidden rounded-lg border border-line-soft bg-surface-raised">
                <ul className="divide-y divide-line-soft">
                  {data.progress.subjects.slice(0, 5).map((subject) => (
                    <li key={subject.subjectSlug} className="p-4">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-semibold text-ink">{subject.subjectName}</p>
                        <p className="shrink-0 text-caption tabular-nums text-ink-muted">
                          <span className="font-semibold text-ink">{subject.averageScore}%</span>{' '}
                          average · {subject.attempts}{' '}
                          {subject.attempts === 1 ? 'quiz' : 'quizzes'}
                        </p>
                      </div>
                      <ProgressBar
                        value={subject.averageScore}
                        label={`${subject.subjectName} average score`}
                        className="mt-2.5"
                      />
                      {subject.averageScore < 60 ? (
                        <p className="mt-2 text-caption text-ink-muted">
                          Worth another look.{' '}
                          <Link
                            href={`/papers?subject=${subject.subjectSlug}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            Find papers on this subject
                          </Link>
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ) : null}

          {/* Recent activity */}
          <section aria-labelledby="activity">
            <h2 id="activity" className="mb-3 text-title">
              Recent activity
            </h2>

            {data.activity.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line px-5 py-8 text-center">
                <p className="font-semibold text-ink">Nothing here yet</p>
                <p className="mx-auto mt-1.5 max-w-prose text-caption leading-relaxed text-ink-muted">
                  Papers you open and quizzes you finish will be listed here, so you can pick up
                  where you stopped.
                </p>
              </div>
            ) : (
              <ul className="overflow-hidden rounded-lg border border-line-soft bg-surface-raised divide-y divide-line-soft">
                {data.activity.map((entry) => (
                  <li key={entry.id} className="flex items-center gap-3 p-4">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-surface text-ink-subtle">
                      <Icon name={activityIcon(entry.activityType)} size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body text-ink">{entry.label}</span>
                      <span className="block text-caption text-ink-subtle">
                        {formatWhen(entry.createdAt)}
                      </span>
                    </span>
                    {entry.score !== null ? (
                      <Badge tone={entry.score >= 60 ? 'success' : 'warning'}>
                        <span className="tabular-nums">{entry.score}%</span>
                      </Badge>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Side column */}
        <div className="space-y-6">
          <section aria-labelledby="totals">
            <h2 id="totals" className="mb-3 text-title">
              So far
            </h2>
            <dl className="overflow-hidden rounded-lg border border-line-soft bg-surface-raised divide-y divide-line-soft">
              <Stat
                label="Quizzes completed"
                value={String(data.progress.totalAttempts)}
                icon="practice"
              />
              <Stat
                label="Questions answered"
                value={String(data.progress.questionsAnswered)}
                icon="check"
              />
              <Stat
                label="Average score"
                value={
                  data.progress.averageScore === null ? '—' : `${data.progress.averageScore}%`
                }
                icon="progress"
                hint={data.progress.averageScore === null ? 'Finish a quiz to see this' : undefined}
              />
              <Stat label="Saved items" value={String(data.bookmarkCount)} icon="bookmark" />
            </dl>
          </section>

          {data.guides.length > 0 ? (
            <section aria-labelledby="guides">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 id="guides" className="text-title">
                  Your study guides
                </h2>
                <Link
                  href="/guides"
                  className="text-caption font-semibold text-primary hover:underline"
                >
                  All
                </Link>
              </div>
              <ul className="overflow-hidden rounded-lg border border-line-soft bg-surface-raised divide-y divide-line-soft">
                {data.guides.map((guide) => (
                  <li key={guide.id}>
                    <Link
                      href={`/guides/${guide.id}`}
                      className="flex items-center gap-3 p-4 transition-colors duration-150 hover:bg-surface"
                    >
                      <Icon name="guide" size={18} className="shrink-0 text-ink-subtle" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink">{guide.title}</span>
                        <span className="block truncate text-caption text-ink-subtle">
                          {guide.subject.name}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section
            aria-labelledby="honesty"
            className="rounded-lg bg-surface-sunken p-4"
          >
            <h2 id="honesty" className="text-caption font-semibold text-ink">
              About these numbers
            </h2>
            <p className="mt-1.5 text-caption leading-relaxed text-ink-muted">
              They come only from quizzes you have finished here. They are not a prediction of your
              examination result, and practice questions are AI-generated revision material rather
              than real past questions.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function QuickAction({
  href,
  icon,
  title,
  body,
}: {
  href: string;
  icon: IconName;
  title: string;
  body: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="group flex h-full items-start gap-3 rounded-lg border border-line-soft bg-surface-raised p-4 transition-colors duration-150 hover:border-primary/40"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-surface text-primary transition-colors duration-150 group-hover:bg-lavender">
          <Icon name={icon} size={18} />
        </span>
        <span className="min-w-0">
          <span className="block font-semibold text-ink">{title}</span>
          <span className="mt-0.5 block text-caption leading-relaxed text-ink-muted">{body}</span>
        </span>
      </Link>
    </li>
  );
}

function Stat({
  label,
  value,
  icon,
  hint,
}: {
  label: string;
  value: string;
  icon: IconName;
  hint?: string;
}) {
  return (
    // The icon sits inside the <dt> rather than beside it: a <div> in a <dl> may
    // only contain a dt/dd group, and a leading <span> broke that grouping.
    <div className="flex items-center gap-3 p-4">
      <dt className="flex min-w-0 flex-1 items-center gap-3 text-body text-ink-muted">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-surface text-ink-subtle">
          <Icon name={icon} size={16} />
        </span>
        <span className="min-w-0">
          {label}
          {hint ? <span className="block text-caption text-ink-subtle">{hint}</span> : null}
        </span>
      </dt>
      <dd className="shrink-0 text-[1.25rem] font-semibold tabular-nums tracking-[-0.02em] text-ink">
        {value}
      </dd>
    </div>
  );
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function activityIcon(type: string): IconName {
  switch (type) {
    case 'PAPER_VIEWED':
      return 'papers';
    case 'PAPER_DOWNLOADED':
      return 'download';
    case 'QUIZ_STARTED':
    case 'QUIZ_COMPLETED':
      return 'practice';
    case 'STUDY_GUIDE_CREATED':
      return 'guide';
    case 'AI_SESSION':
      return 'sparkle';
    default:
      return 'clock';
  }
}

function formatWhen(date: Date): string {
  const minutes = Math.round((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date);
}
