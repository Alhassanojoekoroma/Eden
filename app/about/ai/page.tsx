import type { Metadata } from 'next';
import Link from 'next/link';
import { isAIConfigured } from '@/lib/env';
import { AIGeneratedBadge, Alert, Card, PageHeader } from '@/components/ui';
import { Icon } from '@/components/ui/icon';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'How the AI works',
  description: 'What the AI study assistant does, what it will not claim, and how your data is used.',
};

/**
 * User-facing AI transparency page (AI Safety Plan section 2).
 * States the limitations plainly rather than in a buried disclaimer.
 */
export default function AboutAIPage() {
  return (
    <div className="shell max-w-3xl">
      <PageHeader
        title="How the AI works"
        description="What the study assistant does, where its answers come from, and what it will never claim."
      />

      {!isAIConfigured() ? (
        <Alert tone="warning" title="AI study is switched off on this deployment" className="mb-5">
          No AI provider is configured here, so the features described below are unavailable. We
          would rather turn them off than show you invented answers.
        </Alert>
      ) : null}

      <Card className="mb-5">
        <h2 className="text-title">What it does</h2>
        <ul className="mt-3 space-y-2 text-body leading-relaxed text-ink-muted">
          <li>Explains a concept or a question you are stuck on, step by step</li>
          <li>Writes practice questions on a subject or topic you choose</li>
          <li>Builds short revision guides you can read on your phone</li>
          <li>Explains why a practice answer was right or wrong</li>
        </ul>
      </Card>

      <Card className="mb-5">
        <h2 className="text-title">What it will never claim</h2>
        <p className="mt-2 text-body leading-relaxed text-ink-muted">
          Everything the assistant produces carries this label:
        </p>
        <p className="mt-3">
          <AIGeneratedBadge />
        </p>
        <ul className="mt-4 space-y-2 text-body leading-relaxed text-ink-muted">
          <li>
            It never presents a question it wrote as a real past examination question. We check its
            output for that specifically, and reject anything that claims official provenance.
          </li>
          <li>It never presents an answer as an official marking scheme.</li>
          <li>It never tells you whether you will pass, or gives a readiness score.</li>
          <li>It is asked to say when it is not sure, rather than guess confidently.</li>
        </ul>
      </Card>

      <Card className="mb-5">
        <h2 className="text-title">Where answers come from</h2>
        <p className="mt-2 text-body leading-relaxed text-ink-muted">
          When we hold verified material on the topic you are asking about, the assistant is given
          that material to work from, and the answer lists which sources were used. When we do not,
          it answers from general subject knowledge and tells you so — you will see a{' '}
          <strong className="text-ink">General knowledge</strong> label instead of{' '}
          <strong className="text-ink">Uses verified material</strong>.
        </p>
        <p className="mt-3 text-body leading-relaxed text-ink-muted">
          Only material we have both verified and are permitted to use is ever given to the
          assistant as reference.
        </p>
      </Card>

      <Card className="mb-5">
        <h2 className="text-title">It can still be wrong</h2>
        <p className="mt-2 text-body leading-relaxed text-ink-muted">
          This is an AI system, and AI systems make mistakes — including confident-sounding ones. Use
          it to understand a method or check your thinking, not as the final authority. For anything
          that matters, check your syllabus or ask your teacher.
        </p>
      </Card>

      <Card>
        <h2 className="text-title">Your data</h2>
        <ul className="mt-3 space-y-2 text-body leading-relaxed text-ink-muted">
          <li>
            Your questions and the assistant&apos;s replies are stored so you can come back to a
            conversation.
          </li>
          <li>
            The records we keep for monitoring hold only the model used, how long it took and
            whether it succeeded — never the content of your messages.
          </li>
          <li>Your name, email address and school are never sent to the AI provider.</li>
          <li>No other student can see your conversations.</li>
        </ul>
        <p className="mt-4 text-caption">
          <Link href="/about/privacy" className="font-semibold text-primary hover:underline">
            Read the privacy note
            <Icon name="chevron-right" size={14} className="ml-0.5 inline-block align-[-2px]" />
          </Link>
        </p>
      </Card>
    </div>
  );
}
