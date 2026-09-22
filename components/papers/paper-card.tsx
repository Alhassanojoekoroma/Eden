import Link from 'next/link';
import type { PaperSummary } from '@/lib/papers/service';
import { Badge, DemoBadge } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/ui/cn';

/**
 * Paper card (UI/UX spec section 5).
 *
 * Exam, subject, year and paper number stay visually obvious, and the
 * availability state is shown on the card itself so a student is never surprised
 * by a blocked download two clicks later. No thumbnail: a document preview image
 * would cost bandwidth without helping anyone choose.
 */

const AVAILABILITY_TONE = {
  AVAILABLE: 'success',
  VIEW_ONLY: 'primary',
  RIGHTS_PENDING: 'warning',
  RESTRICTED: 'neutral',
  NOT_PUBLISHED: 'neutral',
  WITHDRAWN: 'neutral',
} as const;

const TYPE_LABEL: Record<string, string> = {
  OBJECTIVE: 'Objective',
  THEORY: 'Theory',
  PRACTICAL: 'Practical',
  ORAL: 'Oral',
  COMBINED: 'Combined',
  MARKING_SCHEME: 'Marking scheme',
};

export function PaperCard({ paper, compact = false }: { paper: PaperSummary; compact?: boolean }) {
  return (
    <article className="group h-full rounded-lg border border-line-soft bg-surface-raised p-4 transition hover:border-primary/40 hover:shadow-raised">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="ink">{paper.exam.examType.replace('_', ' ')}</Badge>
          <Badge tone="primary">{paper.year}</Badge>
        </div>
        <Badge tone={AVAILABILITY_TONE[paper.access.availability]}>
          {paper.access.availabilityLabel}
        </Badge>
      </div>

      <h3 className={cn('mt-3 font-semibold text-ink', compact ? 'text-body' : 'text-[0.95rem]')}>
        <Link href={`/papers/${paper.id}`} className="after:absolute after:inset-0 hover:text-primary">
          {paper.subject.name}
        </Link>
      </h3>

      <p className="mt-1 text-caption text-ink-muted">
        Paper {paper.paperNumber} · {TYPE_LABEL[paper.type] ?? paper.type} · {paper.exam.name}
      </p>

      {paper.isDemoContent ? (
        <div className="mt-3">
          <DemoBadge />
        </div>
      ) : null}

      {!paper.access.canView ? (
        <p className="mt-3 text-caption leading-relaxed text-ink-subtle">{paper.access.reason}</p>
      ) : null}

      <div className="relative z-10 mt-4 flex items-center gap-3 text-caption font-bold">
        <Link
          href={`/papers/${paper.id}`}
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          {paper.access.canView ? 'Open paper' : 'View details'}
          <Icon name="chevron-right" size={14} />
        </Link>
      </div>
    </article>
  );
}

export function PaperCardSkeleton() {
  return (
    <div className="h-full rounded-lg border border-line-soft bg-surface-raised p-4">
      <div className="flex gap-2">
        <div className="skeleton h-6 w-16 rounded-full" />
        <div className="skeleton h-6 w-14 rounded-full" />
      </div>
      <div className="skeleton mt-4 h-5 w-2/3" />
      <div className="skeleton mt-2 h-4 w-1/2" />
      <div className="skeleton mt-5 h-4 w-24" />
    </div>
  );
}
