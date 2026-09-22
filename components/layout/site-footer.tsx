import Link from 'next/link';

/**
 * Footer. Carries the two statements this product is obliged to make plainly:
 * what the content is, and what the AI is (and is not).
 */
export function SiteFooter() {
  return (
    <footer className="border-t border-line-soft bg-surface-raised">
      <div className="shell py-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-caption font-bold uppercase tracking-[0.14em] text-ink-subtle">
              PastPaper Salone
            </p>
            <p className="mt-2 max-w-[38ch] text-caption leading-relaxed text-ink-muted">
              Examination preparation for students in Sierra Leone, built to work on a phone and a
              slow connection.
            </p>
          </div>

          <nav aria-label="Study">
            <p className="mb-2 text-caption font-semibold text-ink">Study</p>
            <ul className="space-y-1.5 text-caption text-ink-muted">
              <li><Link href="/library" className="hover:text-primary">Exam library</Link></li>
              <li><Link href="/papers" className="hover:text-primary">Search papers</Link></li>
              <li><Link href="/practice" className="hover:text-primary">Practice quizzes</Link></li>
              <li><Link href="/offline" className="hover:text-primary">Offline study packs</Link></li>
            </ul>
          </nav>

          <nav aria-label="About">
            <p className="mb-2 text-caption font-semibold text-ink">About</p>
            <ul className="space-y-1.5 text-caption text-ink-muted">
              <li><Link href="/about/content-rights" className="hover:text-primary">Content and rights</Link></li>
              <li><Link href="/about/ai" className="hover:text-primary">How the AI works</Link></li>
              <li><Link href="/about/privacy" className="hover:text-primary">Privacy</Link></li>
            </ul>
          </nav>

          <div>
            <p className="mb-2 text-caption font-semibold text-ink">Please note</p>
            <p className="text-caption leading-relaxed text-ink-muted">
              AI-generated questions and guides are practice material. They are not official
              examination questions and are not marking schemes.
            </p>
          </div>
        </div>

        <p className="mt-8 border-t border-line-soft pt-5 text-caption text-ink-subtle">
          PastPaper Salone is not affiliated with WAEC or any examination council. Papers are listed
          only where the project has recorded permission to do so.
        </p>
      </div>
    </footer>
  );
}
