import 'server-only';
import { prisma } from '@/lib/db/prisma';
import { AppError } from '@/lib/http/errors';
import {
  addBookmark,
  recordPaperView,
  removeBookmark,
  submitAttempt,
} from '@/lib/learning/service';
import type { SyncEventInput, SyncEventResult } from './schemas';
import { log } from '@/lib/observability/logger';

/**
 * Idempotent synchronisation of queued offline events (Offline spec sections
 * 7-8).
 *
 * Idempotency has two layers:
 *  1. A SyncEvent row keyed on (userId, clientEventId). A replayed id is
 *     recognised and returns its previous outcome without re-running anything.
 *  2. The underlying operations are themselves safe to repeat — a duplicate
 *     bookmark is a no-op, and a re-submitted attempt is reported as a conflict
 *     rather than overwriting the recorded result.
 *
 * Learning events are append-only, which is the conflict strategy the spec
 * prefers; the only mutable resources synced are bookmarks, resolved
 * server-authoritatively by re-running the same add/remove.
 */

export async function processSyncEvents(params: {
  userId: string;
  events: SyncEventInput[];
}): Promise<SyncEventResult[]> {
  const results: SyncEventResult[] = [];

  for (const event of params.events) {
    results.push(await processOne(params.userId, event));
  }

  return results;
}

async function processOne(userId: string, event: SyncEventInput): Promise<SyncEventResult> {
  // Layer 1: has this exact event already been handled?
  const existing = await prisma.syncEvent.findUnique({
    where: { userId_clientEventId: { userId, clientEventId: event.clientEventId } },
    select: { status: true, error: true },
  });

  if (existing && existing.status !== 'QUEUED' && existing.status !== 'SYNCING') {
    return {
      clientEventId: event.clientEventId,
      status: existing.status === 'SYNCED' ? 'SYNCED' : existing.status === 'CONFLICT' ? 'CONFLICT' : 'FAILED',
      message: existing.error ?? undefined,
    };
  }

  const record = await prisma.syncEvent.upsert({
    where: { userId_clientEventId: { userId, clientEventId: event.clientEventId } },
    create: {
      userId,
      clientEventId: event.clientEventId,
      eventType: event.eventType,
      payload: event.payload,
      clientCreatedAt: new Date(event.clientCreatedAt),
      status: 'SYNCING',
    },
    update: { status: 'SYNCING' },
    select: { id: true },
  });

  try {
    await applyEvent(userId, event);

    await prisma.syncEvent.update({
      where: { id: record.id },
      data: { status: 'SYNCED', processedAt: new Date(), error: null },
    });

    return { clientEventId: event.clientEventId, status: 'SYNCED' };
  } catch (error) {
    // A conflict is an expected outcome, not a failure to retry.
    const isConflict = error instanceof AppError && error.status === 409;
    const message =
      error instanceof AppError ? error.message : 'This item could not be synced.';

    await prisma.syncEvent.update({
      where: { id: record.id },
      data: {
        status: isConflict ? 'CONFLICT' : 'FAILED',
        processedAt: new Date(),
        error: message.slice(0, 400),
      },
    });

    if (!isConflict && !(error instanceof AppError)) {
      log.error('sync.event_failed', error, { eventType: event.eventType });
    }

    return {
      clientEventId: event.clientEventId,
      status: isConflict ? 'CONFLICT' : 'FAILED',
      message,
    };
  }
}

async function applyEvent(userId: string, event: SyncEventInput): Promise<void> {
  switch (event.eventType) {
    case 'QUIZ_ATTEMPT_SUBMITTED':
      await submitAttempt({
        userId,
        attemptId: event.payload.attemptId,
        answers: event.payload.answers,
      });
      return;

    case 'PAPER_VIEWED':
      await recordPaperView({ userId, paperId: event.payload.paperId });
      return;

    case 'BOOKMARK_ADDED':
      try {
        await addBookmark({
          userId,
          resourceType: event.payload.resourceType,
          resourceId: event.payload.resourceId,
        });
      } catch (error) {
        // Already saved: the desired end state is already true.
        if (error instanceof AppError && error.status === 409) return;
        throw error;
      }
      return;

    case 'BOOKMARK_REMOVED':
      try {
        await removeBookmark({
          userId,
          resourceType: event.payload.resourceType,
          resourceId: event.payload.resourceId,
        });
      } catch (error) {
        // Already removed: end state already true.
        if (error instanceof AppError && error.status === 404) return;
        throw error;
      }
      return;
  }
}

/** Sync status summary for the offline UI. */
export async function getSyncStatus(userId: string) {
  const [queued, failed, conflicts, lastSynced] = await Promise.all([
    prisma.syncEvent.count({ where: { userId, status: { in: ['QUEUED', 'SYNCING'] } } }),
    prisma.syncEvent.count({ where: { userId, status: 'FAILED' } }),
    prisma.syncEvent.count({ where: { userId, status: 'CONFLICT' } }),
    prisma.syncEvent.findFirst({
      where: { userId, status: 'SYNCED' },
      orderBy: { processedAt: 'desc' },
      select: { processedAt: true },
    }),
  ]);

  return { queued, failed, conflicts, lastSyncedAt: lastSynced?.processedAt ?? null };
}
