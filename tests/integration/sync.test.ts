import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { processSyncEvents, getSyncStatus } from '@/lib/offline/sync';
import { syncBatchSchema } from '@/lib/offline/schemas';
import { listBookmarks, startAttempt } from '@/lib/learning/service';
import {
  createPracticeSet,
  createUser,
  disconnect,
  prisma,
  resetDatabase,
  seedFixtures,
  type Fixtures,
} from './helpers';

/**
 * Offline synchronisation (Offline spec section 7, Test Plan E2E-15).
 *
 * Idempotency is the property under test: replaying the same queue must not
 * double-count an attempt, duplicate a bookmark, or change any result.
 */

let fixtures: Fixtures;
let user: { id: string };
let other: { id: string };

beforeEach(async () => {
  await resetDatabase();
  fixtures = await seedFixtures();
  user = await createUser('sync@example.com');
  other = await createUser('other@example.com');
});

afterAll(async () => {
  await disconnect();
});

const now = () => new Date().toISOString();

describe('syncBatchSchema', () => {
  it('accepts a well-formed batch', () => {
    const parsed = syncBatchSchema.safeParse({
      events: [
        {
          clientEventId: 'evt-00000001',
          clientCreatedAt: now(),
          eventType: 'PAPER_VIEWED',
          payload: { paperId: 'clzzzzzzzzzzzzzzzzzzzzzzz' },
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects an unknown event type', () => {
    const parsed = syncBatchSchema.safeParse({
      events: [
        {
          clientEventId: 'evt-00000001',
          clientCreatedAt: now(),
          eventType: 'DELETE_EVERYTHING',
          payload: {},
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a batch larger than the cap', () => {
    const parsed = syncBatchSchema.safeParse({
      events: Array.from({ length: 60 }, (_, index) => ({
        clientEventId: `evt-${String(index).padStart(8, '0')}`,
        clientCreatedAt: now(),
        eventType: 'PAPER_VIEWED',
        payload: { paperId: 'clzzzzzzzzzzzzzzzzzzzzzzz' },
      })),
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a client event id with unsafe characters', () => {
    const parsed = syncBatchSchema.safeParse({
      events: [
        {
          clientEventId: '../../etc/passwd',
          clientCreatedAt: now(),
          eventType: 'PAPER_VIEWED',
          payload: { paperId: 'clzzzzzzzzzzzzzzzzzzzzzzz' },
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});

describe('bookmark sync', () => {
  it('applies a queued bookmark', async () => {
    const results = await processSyncEvents({
      userId: user.id,
      events: [
        {
          clientEventId: 'evt-bookmark-1',
          clientCreatedAt: now(),
          eventType: 'BOOKMARK_ADDED',
          payload: { resourceType: 'PAPER', resourceId: fixtures.openPaperId },
        },
      ],
    });

    expect(results[0]?.status).toBe('SYNCED');
    expect(await listBookmarks(user.id)).toHaveLength(1);
  });

  it('is idempotent when the same event is replayed', async () => {
    const event = {
      clientEventId: 'evt-bookmark-1',
      clientCreatedAt: now(),
      eventType: 'BOOKMARK_ADDED' as const,
      payload: { resourceType: 'PAPER' as const, resourceId: fixtures.openPaperId },
    };

    await processSyncEvents({ userId: user.id, events: [event] });
    const second = await processSyncEvents({ userId: user.id, events: [event] });

    expect(second[0]?.status).toBe('SYNCED');
    expect(await listBookmarks(user.id)).toHaveLength(1);
    expect(await prisma.syncEvent.count({ where: { userId: user.id } })).toBe(1);
  });

  it('treats an already-saved bookmark as success, not failure', async () => {
    await processSyncEvents({
      userId: user.id,
      events: [
        {
          clientEventId: 'evt-a',
          clientCreatedAt: now(),
          eventType: 'BOOKMARK_ADDED',
          payload: { resourceType: 'PAPER', resourceId: fixtures.openPaperId },
        },
      ],
    });

    // Different event id, same intent — the end state is already true.
    const results = await processSyncEvents({
      userId: user.id,
      events: [
        {
          clientEventId: 'evt-b',
          clientCreatedAt: now(),
          eventType: 'BOOKMARK_ADDED',
          payload: { resourceType: 'PAPER', resourceId: fixtures.openPaperId },
        },
      ],
    });

    expect(results[0]?.status).toBe('SYNCED');
    expect(await listBookmarks(user.id)).toHaveLength(1);
  });

  it('treats an already-removed bookmark as success', async () => {
    const results = await processSyncEvents({
      userId: user.id,
      events: [
        {
          clientEventId: 'evt-remove',
          clientCreatedAt: now(),
          eventType: 'BOOKMARK_REMOVED',
          payload: { resourceType: 'PAPER', resourceId: fixtures.openPaperId },
        },
      ],
    });
    expect(results[0]?.status).toBe('SYNCED');
  });

  it('scopes client event ids per user', async () => {
    const payload = { resourceType: 'PAPER' as const, resourceId: fixtures.openPaperId };

    await processSyncEvents({
      userId: user.id,
      events: [
        {
          clientEventId: 'shared-id',
          clientCreatedAt: now(),
          eventType: 'BOOKMARK_ADDED',
          payload,
        },
      ],
    });

    // The same id from a different account must still be processed.
    const results = await processSyncEvents({
      userId: other.id,
      events: [
        {
          clientEventId: 'shared-id',
          clientCreatedAt: now(),
          eventType: 'BOOKMARK_ADDED',
          payload,
        },
      ],
    });

    expect(results[0]?.status).toBe('SYNCED');
    expect(await listBookmarks(other.id)).toHaveLength(1);
  });

  it('reports a failure for a resource the student cannot see', async () => {
    const results = await processSyncEvents({
      userId: user.id,
      events: [
        {
          clientEventId: 'evt-hidden',
          clientCreatedAt: now(),
          eventType: 'BOOKMARK_ADDED',
          payload: { resourceType: 'PAPER', resourceId: fixtures.unverifiedPaperId },
        },
      ],
    });

    expect(results[0]?.status).toBe('FAILED');
    expect(await listBookmarks(user.id)).toHaveLength(0);
  });
});

describe('quiz attempt sync', () => {
  it('marks a queued attempt on the server', async () => {
    const set = await createPracticeSet({ userId: user.id, subjectId: fixtures.subjectId });
    const attempt = await startAttempt({ userId: user.id, setId: set.id });

    const results = await processSyncEvents({
      userId: user.id,
      events: [
        {
          clientEventId: 'evt-attempt-1',
          clientCreatedAt: now(),
          eventType: 'QUIZ_ATTEMPT_SUBMITTED',
          payload: {
            attemptId: attempt.id,
            answers: set.questions.map((question) => ({
              questionId: question.id,
              selectedOption: question.correctOption,
            })),
          },
        },
      ],
    });

    expect(results[0]?.status).toBe('SYNCED');

    const stored = await prisma.quizAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    expect(stored.status).toBe('SUBMITTED');
    expect(stored.score).toBe(100);
  });

  it('reports a replayed submission as a conflict without changing the score', async () => {
    const set = await createPracticeSet({ userId: user.id, subjectId: fixtures.subjectId });
    const attempt = await startAttempt({ userId: user.id, setId: set.id });

    const correctAnswers = set.questions.map((question) => ({
      questionId: question.id,
      selectedOption: question.correctOption,
    }));

    await processSyncEvents({
      userId: user.id,
      events: [
        {
          clientEventId: 'evt-attempt-1',
          clientCreatedAt: now(),
          eventType: 'QUIZ_ATTEMPT_SUBMITTED',
          payload: { attemptId: attempt.id, answers: correctAnswers },
        },
      ],
    });

    // A different event id carrying wrong answers must not overwrite the result.
    const replay = await processSyncEvents({
      userId: user.id,
      events: [
        {
          clientEventId: 'evt-attempt-2',
          clientCreatedAt: now(),
          eventType: 'QUIZ_ATTEMPT_SUBMITTED',
          payload: {
            attemptId: attempt.id,
            answers: set.questions.map((question) => ({
              questionId: question.id,
              selectedOption: 'D',
            })),
          },
        },
      ],
    });

    expect(replay[0]?.status).toBe('CONFLICT');

    const stored = await prisma.quizAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    expect(stored.score).toBe(100);
  });

  it('refuses to sync an attempt belonging to another student', async () => {
    const set = await createPracticeSet({ userId: user.id, subjectId: fixtures.subjectId });
    const attempt = await startAttempt({ userId: user.id, setId: set.id });

    const results = await processSyncEvents({
      userId: other.id,
      events: [
        {
          clientEventId: 'evt-steal',
          clientCreatedAt: now(),
          eventType: 'QUIZ_ATTEMPT_SUBMITTED',
          payload: { attemptId: attempt.id, answers: [] },
        },
      ],
    });

    expect(results[0]?.status).toBe('FAILED');

    const stored = await prisma.quizAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    expect(stored.status).toBe('IN_PROGRESS');
  });
});

describe('mixed batches and status', () => {
  it('processes a batch and reports per-event outcomes', async () => {
    const results = await processSyncEvents({
      userId: user.id,
      events: [
        {
          clientEventId: 'evt-1',
          clientCreatedAt: now(),
          eventType: 'PAPER_VIEWED',
          payload: { paperId: fixtures.openPaperId },
        },
        {
          clientEventId: 'evt-2',
          clientCreatedAt: now(),
          eventType: 'BOOKMARK_ADDED',
          payload: { resourceType: 'PAPER', resourceId: fixtures.openPaperId },
        },
        {
          clientEventId: 'evt-3',
          clientCreatedAt: now(),
          eventType: 'BOOKMARK_ADDED',
          payload: { resourceType: 'PAPER', resourceId: fixtures.unverifiedPaperId },
        },
      ],
    });

    expect(results.map((result) => result.status)).toEqual(['SYNCED', 'SYNCED', 'FAILED']);
  });

  it('reports an accurate sync status summary', async () => {
    await processSyncEvents({
      userId: user.id,
      events: [
        {
          clientEventId: 'evt-ok',
          clientCreatedAt: now(),
          eventType: 'PAPER_VIEWED',
          payload: { paperId: fixtures.openPaperId },
        },
        {
          clientEventId: 'evt-bad',
          clientCreatedAt: now(),
          eventType: 'BOOKMARK_ADDED',
          payload: { resourceType: 'PAPER', resourceId: fixtures.unverifiedPaperId },
        },
      ],
    });

    const status = await getSyncStatus(user.id);
    expect(status.failed).toBe(1);
    expect(status.queued).toBe(0);
    expect(status.lastSyncedAt).not.toBeNull();
  });

  it('records a paper view as learning activity', async () => {
    await processSyncEvents({
      userId: user.id,
      events: [
        {
          clientEventId: 'evt-view',
          clientCreatedAt: now(),
          eventType: 'PAPER_VIEWED',
          payload: { paperId: fixtures.openPaperId },
        },
      ],
    });

    const activity = await prisma.learningActivity.findFirst({
      where: { userId: user.id, activityType: 'PAPER_VIEWED' },
    });
    expect(activity).not.toBeNull();
  });
});
