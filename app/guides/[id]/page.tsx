import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound as nextNotFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import { findStudyGuide, isBookmarked } from '@/lib/learning/service';
import { AIGeneratedBadge, Alert, Badge, ButtonLink, Card, PageHeader } from '@/components/ui';
import { BookmarkButton } from '@/components/learning/bookmark-button';
import { StudyProse } from '@/components/ai/study-prose';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Study guide' };

type Params = Promise<{ id: string }>;

/**
 * Stored guides are JSON. Re-validate on read rather than trusting the shape:
 * the row was written by a generation run, and a schema change should degrade
 * to a readable page, not a crash.
 */
const guideContentSchema = z.object({
  summary: z.string().default(''),
  sections: z.array(z.object({ heading: z.string(), body: z.string() })).default([]),
  keyPoints: z.array(z.string()).default([]),
  commonMistakes: z.array(z.string()).default([]),
  practicePrompts: z.array(z.string()).default([]),
});

export default async function StudyGuidePage({ params }: { params: Params }) {
  const { id } = await params;

  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/guides/${id}`);

  const guide = await findStudyGuide({ userId: user.id, guideId: id });
  if (!guide) nextNotFound();

  const parsed = guideContentSchema.safeParse(guide.content);
  const content = parsed.success ? parsed.data : guideContentSchema.parse({});
  const saved = await isBookmarked({
    userId: user.id,
    resourceType: 'STUDY_GUIDE',
    resourceId: guide.id,
  });

  return (
    <div className="shell max-w-3xl">
      <nav aria-label="Breadcrumb" className="mb-4 text-caption text-ink-muted">
        <Link href="/guides" className="hover:text-primary">
          Study guides
        </Link>
      </nav>

      <PageHeader
        title={guide.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <AIGeneratedBadge />
            <Badge tone="neutral">{guide.subject.name}</Badge>
            {guide.topic ? <Badge tone="primary">{guide.topic.name}</Badge> : null}
          </span>
        }
      />

      <Alert tone="info" title="This guide was written by the AI study assistant" className="mb-6">
        It is revision support, not an official syllabus document. Check anything that matters
        against your syllabus or your teacher.
      </Alert>

      {content.summary ? (
        <Card className="mb-5 bg-lavender/40">
          <p className="text-body leading-relaxed text-ink">{content.summary}</p>
        </Card>
      ) : null}

      {content.sections.length > 0 ? (
        <div className="space-y-5">
          {content.sections.map((section, index) => (
            <Card as="section" key={`${section.heading}-${index}`}>
              <h2 className="text-title">{section.heading}</h2>
              <div className="mt-2">
                <StudyProse markdown={section.body} />
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Alert tone="warning" title="This guide has no sections">
          Something went wrong when it was created. Try generating a new guide on the same topic.
        </Alert>
      )}

      {content.keyPoints.length > 0 ? (
        <Card className="mt-5">
          <h2 className="text-title">Key points to remember</h2>
          <ul className="mt-3 space-y-2">
            {content.keyPoints.map((point, index) => (
              <li key={index} className="flex gap-2.5 text-body leading-relaxed text-ink">
                <span aria-hidden="true" className="mt-1 text-primary">
                  ●
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {content.commonMistakes.length > 0 ? (
        <Card className="mt-5">
          <h2 className="text-title">Common mistakes</h2>
          <ul className="mt-3 space-y-2">
            {content.commonMistakes.map((mistake, index) => (
              <li key={index} className="flex gap-2.5 text-body leading-relaxed text-ink">
                <span aria-hidden="true" className="mt-0.5 text-danger">
                  ×
                </span>
                <span>{mistake}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {content.practicePrompts.length > 0 ? (
        <Card className="mt-5">
          <h2 className="text-title">Try these yourself</h2>
          <p className="mt-1 text-caption text-ink-muted">
            Practice prompts written for revision — not examination questions.
          </p>
          <ol className="mt-3 space-y-2">
            {content.practicePrompts.map((prompt, index) => (
              <li key={index} className="flex gap-2.5 text-body leading-relaxed text-ink">
                <span className="font-semibold text-ink-subtle">{index + 1}.</span>
                <span>{prompt}</span>
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <BookmarkButton
          resourceType="STUDY_GUIDE"
          resourceId={guide.id}
          initiallySaved={saved}
        />
        <ButtonLink href={`/practice`} variant="primary">
          Practise this topic
        </ButtonLink>
      </div>
    </div>
  );
}
