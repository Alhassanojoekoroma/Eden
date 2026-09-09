import Link from 'next/link';
import { ButtonLink } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="shell max-w-xl py-12 text-center">
      <p className="text-caption font-bold uppercase tracking-[0.14em] text-ink-subtle">404</p>
      <h1 className="mt-3 text-heading">We could not find that page</h1>
      <p className="mt-3 text-body leading-relaxed text-ink-muted">
        The link may be out of date, or the paper may have been withdrawn. Searching usually finds it
        faster than going back.
      </p>

      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/papers">Search past papers</ButtonLink>
        <ButtonLink href="/library" variant="outline">
          Browse the exam library
        </ButtonLink>
      </div>

      <p className="mt-6 text-caption text-ink-subtle">
        <Link href="/" className="font-semibold text-primary hover:underline">
          Back to the home page
        </Link>
      </p>
    </div>
  );
}
