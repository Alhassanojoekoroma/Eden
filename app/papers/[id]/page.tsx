import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound as nextNotFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { isAIConfigured } from '@/lib/env';
import { isBookmarked } from '@/lib/learning/service';
import { findPaperDetail } from '@/lib/papers/service';
import { Alert, Badge, ButtonLink, Card, DemoBadge, MetaList, PageHeader } from '@/components/ui';
import { BookmarkButton } from '@/components/learning/bookmark-button';
import { PaperViewer } from '@/components/papers/paper-viewer';

export const dynamic = 'force-dynamic';

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const paper = await findPaperDetail(id);
  if (!paper) return { title: 'Paper not found' };

  return {
    title: `${paper.exam.name} ${paper.subject.name} ${paper.year}`,
    description: `Paper ${paper.paperNumber}, ${paper.exam.name} ${paper.subject.name}, ${paper.year}.`,
  };
}

/**
 * Paper viewer (UI/UX spec section 6).
 *
 * The rights state is stated plainly on the page, and the download action only
 * renders when the server has said it is permitted — with the API enforcing the
 * same decision independently.
 */
export default async function PaperPage({ params }: { params: Params }) {
  const { id } = await params;

  // notFound() is called on the straight-line path so Next commits a real 404
  // status rather than rendering the 404 body with a 200.
  const paper = await findPaperDetail(id);
  if (!paper) nextNotFound();

  const user = await getCurrentUser();
  const saved = user
    ? await isBookmarked({ userId: user.id, resourceType: 'PAPER', resourceId: paper.id })
    : false;

  return (
    <div className="shell">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap gap-1 text-caption text-ink-muted">
        <Link href="/library" className="hover:text-primary">
          Exam library
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`/library/${paper.exam.slug}`} className="hover:text-primary">
          {paper.exam.name}
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href={`/papers?exam=${paper.exam.examType}&subject=${paper.subject.slug}`}
          className="hover:text-primary"
        >
          {paper.subject.name}
        </Link>
      </nav>

      <PageHeader
        title={`${paper.subject.name} — Paper ${paper.paperNumber}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="ink">{paper.exam.examType.replace('_', ' ')}</Badge>
            <Badge tone="primary">{paper.year}</Badge>
            <Badge tone={paper.access.canView ? 'success' : 'warning'}>
              {paper.access.availabilityLabel}
            </Badge>
            {paper.isDemoContent ? <DemoBadge /> : null}
          </span>
        }
      />

      {paper.isDemoContent ? (
        <Alert tone="warning" title="Demonstration record" className="mb-5">
          This is placeholder data used to demonstrate the platform. It is not a real examination
          paper and does not reproduce one.
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <PaperViewer paperId={paper.id} canView={paper.access.canView} reason={paper.access.reason} />
        </div>

        <aside className="space-y-4">
          <Card>
            <h2 className="mb-3 text-base font-semibold text-ink">Paper details</h2>
            <MetaList
              items={[
                { label: 'Examination', value: paper.exam.name },
                { label: 'Subject', value: paper.subject.name },
                { label: 'Year', value: paper.year },
                { label: 'Paper', value: paper.paperNumber },
                { label: 'Type', value: paper.type.replace(/_/g, ' ').toLowerCase() },
                ...(paper.asset
                  ? [
                      {
                        label: 'Size',
                        value: `${Math.round(paper.asset.sizeBytes / 1024)} KB`,
                      },
                    ]
                  : []),
              ]}
            />
          </Card>

          <Card>
            <h2 className="mb-2 text-base font-semibold text-ink">Availability</h2>
            <p className="text-caption leading-relaxed text-ink-muted">{paper.access.reason}</p>

            <div className="mt-4 space-y-2">
              {paper.access.canDownload && paper.asset ? (
                <ButtonLink
                  href={`/api/papers/${paper.id}/download`}
                  variant="primary"
                  className="w-full"
                  prefetch={false}
                >
                  Download paper
                </ButtonLink>
              ) : paper.access.canDownload ? (
                <p className="rounded-md bg-surface-sunken p-3 text-caption text-ink-muted">
                  The rights for this paper permit downloading, but its document file has not been
                  uploaded yet.
                </p>
              ) : (
                <p className="rounded-md bg-surface-sunken p-3 text-caption text-ink-muted">
                  Downloading is not available for this paper.
                </p>
              )}

              {user ? (
                <BookmarkButton
                  resourceType="PAPER"
                  resourceId={paper.id}
                  initiallySaved={saved}
                  className="w-full"
                />
              ) : (
                <ButtonLink href="/login" variant="outline" className="w-full">
                  Sign in to save this paper
                </ButtonLink>
              )}
            </div>

            {paper.source ? (
              <p className="mt-4 border-t border-line-soft pt-3 text-caption text-ink-subtle">
                Source on record: {paper.source}
              </p>
            ) : null}
          </Card>

          {isAIConfigured() ? (
            <Card className="bg-ink text-white">
              <h2 className="text-base font-semibold text-white">Stuck on a question?</h2>
              <p className="mt-2 text-caption leading-relaxed text-white/75">
                Paste the question into the study assistant and it will walk you through how to
                approach it. Its answers are AI-generated study help, not official answers.
              </p>
              <ButtonLink
                href={`/study?subject=${paper.subject.slug}&exam=${paper.exam.examType}&paperId=${paper.id}`}
                variant="secondary"
                className="mt-4 w-full"
              >
                Ask the study assistant
              </ButtonLink>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
