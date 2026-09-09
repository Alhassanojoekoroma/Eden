import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

export const metadata: Metadata = {
  title: 'Content and rights',
  description: 'How PastPaper Salone decides which papers can be viewed and downloaded.',
};

/**
 * Public statement of the content-rights model. This page is the user-facing
 * half of the Content Rights Policy — students see the same states the database
 * actually stores.
 */
export default function ContentRightsPage() {
  return (
    <div className="shell max-w-3xl">
      <PageHeader
        title="Content and rights"
        description="Why some papers can be downloaded, some can only be read here, and some are listed but not shared."
      />

      <Card className="mb-5">
        <h2 className="text-title">The rule we work to</h2>
        <p className="mt-2 text-body leading-relaxed text-ink-muted">
          A document being available somewhere on the internet does not mean anyone is permitted to
          republish it. We treat every paper as not distributable until someone has recorded where it
          came from and what we are allowed to do with it.
        </p>
      </Card>

      <Card className="mb-5">
        <h2 className="text-title">What each state means</h2>
        <dl className="mt-3 space-y-4">
          {STATES.map((state) => (
            <div key={state.label}>
              <dt className="font-semibold text-ink">{state.label}</dt>
              <dd className="mt-1 text-caption leading-relaxed text-ink-muted">{state.body}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="mb-5">
        <h2 className="text-title">Two separate checks</h2>
        <p className="mt-2 text-body leading-relaxed text-ink-muted">
          Permission and verification are different things, and a paper has to pass both. A genuine
          paper may still be restricted, and a paper we are allowed to share still has to be checked
          for quality and correct labelling before it is published.
        </p>
        <ol className="mt-4 space-y-2 text-caption leading-relaxed text-ink-muted">
          <li>1. Recorded from an authorised source, with the source written down</li>
          <li>2. File checked for type, size and readability</li>
          <li>3. Examination, subject, year and paper number assigned</li>
          <li>4. Distribution rights reviewed and recorded</li>
          <li>5. Content verified against its metadata</li>
          <li>6. Published — and only then can a student see it</li>
        </ol>
      </Card>

      <Card className="mb-5">
        <h2 className="text-title">Withdrawal</h2>
        <p className="mt-2 text-body leading-relaxed text-ink-muted">
          If a rights holder asks us to stop sharing something, we withdraw it. A withdrawn paper
          stops being viewable and downloadable immediately, and it stops being included in any new
          offline pack.
        </p>
      </Card>

      <Card>
        <h2 className="text-title">Demonstration records</h2>
        <p className="mt-2 text-body leading-relaxed text-ink-muted">
          Papers marked <strong className="text-ink">Demo record</strong> are placeholder data used
          while the platform is being built. They do not reproduce any real examination paper, and
          they are labelled everywhere they appear so nobody mistakes them for the real thing.
        </p>
        <p className="mt-4 text-caption">
          <Link href="/about/ai" className="font-semibold text-primary hover:underline">
            How the AI works
            <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
          </Link>
        </p>
      </Card>
    </div>
  );
}

const STATES = [
  {
    label: 'Available',
    body: 'We have recorded permission to share this paper. You can read it here and download a copy.',
  },
  {
    label: 'View only',
    body: 'We may show you the paper inside PastPaper Salone, but our permission does not cover giving you the file to keep.',
  },
  {
    label: 'Permission pending',
    body: 'We have asked for permission and have not received an answer. The paper is listed so you know it exists, but nothing is shared until we hear back.',
  },
  {
    label: 'Restricted',
    body: 'Permission exists but does not cover sharing the document, so only the details are listed.',
  },
  {
    label: 'Withdrawn',
    body: 'This paper has been removed at the request of the source, or because a problem was found with it.',
  },
];
