import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { isAIConfigured } from '@/lib/env';
import { listExams } from '@/lib/papers/service';
import { prisma } from '@/lib/db/prisma';
import { PUBLIC_PAPER_FILTER } from '@/lib/content/rights';
import { ButtonLink, Card } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { SearchBar } from '@/components/papers/search-bar';
import { HeroRotator } from '@/components/marketing/hero-rotator';
import { Reveal } from '@/components/marketing/reveal';

export const dynamic = 'force-dynamic';

/**
 * Home (UI/UX spec section 4).
 *
 * Examination discovery is the primary action; the AI entry point is present
 * but deliberately secondary. The counts come from the database so the page
 * never claims to hold content it does not have.
 */
export default async function HomePage() {
  // A signed-in student is here to work, not to be introduced to the product.
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');

  const [exams, paperCount, subjectCount] = await Promise.all([
    listExams(),
    prisma.paper.count({ where: PUBLIC_PAPER_FILTER }),
    prisma.subject.count(),
  ]);

  const aiAvailable = isAIConfigured();

  return (
    <div className="shell">
      {/* Hero */}
      <section className="rounded-xl bg-surface-raised px-5 py-10 sm:px-10 sm:py-14 lg:px-14">
        <div className="grid items-center gap-10 lg:grid-cols-[1.25fr_0.75fr]">
          <div>
            <h1 className="text-[2.25rem] leading-[1.05] tracking-[-0.045em] sm:text-[3rem] lg:text-display-lg">
              Find the paper.
              <br />
              <span className="text-primary">Then understand it.</span>
            </h1>
            <p className="mt-5 max-w-prose text-[0.9375rem] leading-relaxed text-ink-muted">
              Search past examination papers by examination, subject and year. Ask the study
              assistant to explain a question, generate practice quizzes, and keep track of what you
              have revised — on a phone, on a slow connection.
            </p>
            <p className="mt-3 text-caption font-semibold text-ink-subtle">
              NPSE · BECE · WASSCE · Private WASSCE
            </p>

            <div className="mt-7 max-w-xl">
              <SearchBar autoFocus={false} />
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <ButtonLink href="/library" variant="primary" size="lg">
                Browse the exam library
              </ButtonLink>
              {aiAvailable ? (
                <ButtonLink href="/study" variant="outline" size="lg">
                  Study with the AI tutor
                </ButtonLink>
              ) : (
                <ButtonLink href="/practice" variant="outline" size="lg">
                  Practice quizzes
                </ButtonLink>
              )}
            </div>

            <p className="mt-6 text-caption text-ink-subtle">
              <span className="font-semibold text-ink">{paperCount}</span> papers ·{' '}
              <span className="font-semibold text-ink">{exams.length}</span> examinations ·{' '}
              <span className="font-semibold text-ink">{subjectCount}</span> subjects available to
              browse right now
            </p>
          </div>

          {/* The three learners this platform is for. Cross-fades so one hero says
              "all three examinations" without three pages of marketing. */}
          <HeroRotator />
        </div>
      </section>

      {/* What it is — three value blocks, in the order a visitor asks about them. */}
      <Reveal className="mt-12">
        <section aria-labelledby="what-it-is">
          <h2 id="what-it-is" className="mb-5 text-[1.5rem] tracking-[-0.035em] sm:text-heading">
            What PastPaper Salone gives you
          </h2>
          <ul className="grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: 'papers' as const,
                title: 'Past papers you can actually reach',
                body: 'Search by examination, subject and year. Every result says plainly whether you can open it or download it.',
              },
              {
                icon: 'sparkle' as const,
                title: 'Explanations, not just answers',
                body: 'Ask why an answer is right and get it explained at your level — with the working, not only the final line.',
              },
              {
                icon: 'offline' as const,
                title: 'Works when the data runs out',
                body: 'Load once on school WiFi, then keep revising. Pages you have opened stay available offline.',
              },
            ].map((block) => (
              <li key={block.title}>
                <Card className="h-full">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-lavender text-primary">
                    <Icon name={block.icon} size={18} />
                  </span>
                  <h3 className="mt-3 font-semibold text-ink">{block.title}</h3>
                  <p className="mt-1.5 text-caption leading-relaxed text-ink-muted">{block.body}</p>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      </Reveal>

      {/* Exam desks */}
      <section className="mt-10" aria-labelledby="exam-desks">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <h2 id="exam-desks" className="text-[1.5rem] tracking-[-0.035em] sm:text-heading">
            Start with your examination
          </h2>
          <Link href="/library" className="text-caption font-bold text-primary hover:underline">
            See all
            <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
          </Link>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {exams.map((exam, index) => (
            <li key={exam.id}>
              <Link
                href={`/library/${exam.slug}`}
                className="group block h-full overflow-hidden rounded-lg border border-line-soft bg-surface-raised transition hover:border-primary/40 hover:shadow-raised"
              >
                <div className={`flex h-20 items-end p-4 ${DESK_ART[index % 3]}`}>
                  <span className="text-caption font-bold uppercase tracking-wide">
                    {exam.examType.replace('_', ' ')}
                  </span>
                </div>
                <div className="p-4">
                  <h3 className="text-base font-semibold text-ink group-hover:text-primary">
                    {exam.name}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-caption leading-relaxed text-ink-muted">
                    {exam.description}
                  </p>
                  <p className="mt-3 text-caption font-medium text-ink-subtle">
                    {exam._count.papers} {exam._count.papers === 1 ? 'paper' : 'papers'}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section className="mt-12" aria-labelledby="how-it-works">
        <h2 id="how-it-works" className="mb-5 text-[1.5rem] tracking-[-0.035em] sm:text-heading">
          Search → find → study → practice → improve
        </h2>

        <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="border-t-2 border-primary pt-4">
              <p className="text-caption font-semibold tabular-nums text-ink-subtle">
                Step {index + 1}
              </p>
              <h3 className="mt-1 text-base font-semibold text-ink">{step.title}</h3>
              <p className="mt-1.5 text-caption leading-relaxed text-ink-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Honesty section — what this is and is not */}
      <section className="mt-12 grid gap-4 lg:grid-cols-2" aria-labelledby="what-to-expect">
        <h2 id="what-to-expect" className="sr-only">
          What to expect
        </h2>

        <Card className="bg-ink text-white">
          <h3 className="text-base font-semibold text-white">Papers you can trust</h3>
          <p className="mt-2 text-caption leading-relaxed text-white/75">
            Every paper record shows its examination, subject, year and paper number, along with
            whether we are permitted to let you view or download it. Where we do not have permission,
            we say so rather than quietly hiding the paper.
          </p>
          <Link
            href="/about/content-rights"
            className="mt-4 inline-block text-caption font-bold text-lavender hover:underline"
          >
            How content and rights work
            <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
          </Link>
        </Card>

        <Card>
          <h3 className="text-base font-semibold text-ink">AI that admits what it is</h3>
          <p className="mt-2 text-caption leading-relaxed text-ink-muted">
            The study assistant explains concepts, writes practice questions and builds revision
            guides. Everything it produces is labelled <strong>AI-generated</strong>. It never
            presents its questions as real examination questions or official marking schemes.
          </p>
          <Link
            href="/about/ai"
            className="mt-4 inline-block text-caption font-bold text-primary hover:underline"
          >
            How the AI works
            <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
          </Link>
        </Card>
      </section>

      {!user ? (
        <section className="mt-12 rounded-xl border border-line-soft bg-surface-raised p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="max-w-prose">
              <h2 className="text-title">Browsing works without an account</h2>
              <p className="mt-2 text-caption leading-relaxed text-ink-muted">
                Create one only when you want to save papers, keep your quiz results and pick up
                where you left off. We ask for a name, an email address and a password — nothing
                else.
              </p>
            </div>
            <div className="flex gap-3">
              <ButtonLink href="/register">Create an account</ButtonLink>
              <ButtonLink href="/login" variant="outline">
                Sign in
              </ButtonLink>
            </div>
          </div>
        </section>
      ) : null}
      {/* Trust — stated plainly, because the honest version is the persuasive one. */}
      <Reveal className="mt-12">
        <section aria-labelledby="trust" className="rounded-xl border border-line-soft bg-surface-raised p-6 sm:p-8">
          <h2 id="trust" className="text-[1.5rem] tracking-[-0.035em] sm:text-heading">
            Where the content comes from
          </h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-3">
            <div>
              <h3 className="font-semibold text-ink">Nothing unverified is served</h3>
              <p className="mt-1.5 text-caption leading-relaxed text-ink-muted">
                A paper is only listed once its source has been checked and its rights recorded.
                Anything still under review is not shown to students at all.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-ink">Every paper has a rights basis</h3>
              <p className="mt-1.5 text-caption leading-relaxed text-ink-muted">
                We record in plain words why we are allowed to hold each paper, and a paper without
                one cannot be published. Where a rights holder allows viewing but not downloading,
                the download simply is not offered.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-ink">We are not WAEC</h3>
              <p className="mt-1.5 text-caption leading-relaxed text-ink-muted">
                PastPaper Salone is independent and claims no endorsement from WAEC or any ministry.
                AI-generated practice is labelled as such and is never presented as an official
                examination question or marking scheme.
              </p>
            </div>
          </div>
          <p className="mt-5 text-caption">
            <Link href="/about/content-rights" className="font-semibold text-primary hover:underline">
              Read the content and rights policy
              <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
            </Link>
          </p>
        </section>
      </Reveal>

      {/* Closing call to action */}
      <Reveal className="mt-12 mb-4">
        <section className="rounded-xl bg-primary px-6 py-10 text-center text-white sm:px-10">
          <h2 className="text-[1.5rem] tracking-[-0.035em] sm:text-heading">
            Start with the paper you are stuck on
          </h2>
          <p className="mx-auto mt-3 max-w-prose text-caption leading-relaxed text-lavender">
            Creating an account takes under a minute and needs only a phone number or an email.
            Browsing works without one.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/register" variant="secondary" size="lg">
              Create a free account
            </ButtonLink>
            <Link
              href="/library"
              className="inline-flex min-h-[52px] items-center justify-center rounded-sm border border-white/35 px-5 font-semibold text-white transition hover:bg-white/10"
            >
              Browse without signing up
            </Link>
          </div>
        </section>
      </Reveal>

    </div>
  );
}

const DESK_ART = ['bg-primary text-white', 'bg-ink text-white', 'bg-pink text-ink'];

const STEPS = [
  {
    title: 'Search',
    body: 'Filter by examination, subject and year, or type what you are looking for.',
  },
  {
    title: 'Study',
    body: 'Open the paper and work through it. Ask the tutor about anything you get stuck on.',
  },
  {
    title: 'Practice',
    body: 'Generate a quiz on the topic, answer it, and see which questions you got wrong and why.',
  },
  {
    title: 'Improve',
    body: 'Your scores and saved papers stay in My Learning so you can see what still needs work.',
  },
];
