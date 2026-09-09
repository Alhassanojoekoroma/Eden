import { z } from 'zod';

/**
 * Offline synchronisation contract (Offline spec section 7).
 *
 * Every queued event carries a client-generated id and a client timestamp, so
 * the server can process the same event twice with no extra effect.
 */

export const SYNC_EVENT_TYPES = [
  'QUIZ_ATTEMPT_SUBMITTED',
  'PAPER_VIEWED',
  'BOOKMARK_ADDED',
  'BOOKMARK_REMOVED',
] as const;

export type SyncEventType = (typeof SYNC_EVENT_TYPES)[number];

const clientEventId = z
  .string()
  .min(8, 'Missing event id.')
  .max(80)
  .regex(/^[A-Za-z0-9_-]+$/, 'Invalid event id.');

const submittedAnswerSchema = z.object({
  questionId: z.string().cuid(),
  selectedOption: z.string().max(4).nullable(),
});

export const syncEventSchema = z.discriminatedUnion('eventType', [
  z.object({
    clientEventId,
    clientCreatedAt: z.string().datetime(),
    eventType: z.literal('QUIZ_ATTEMPT_SUBMITTED'),
    payload: z.object({
      attemptId: z.string().cuid(),
      answers: z.array(submittedAnswerSchema).max(50),
    }),
  }),
  z.object({
    clientEventId,
    clientCreatedAt: z.string().datetime(),
    eventType: z.literal('PAPER_VIEWED'),
    payload: z.object({ paperId: z.string().cuid() }),
  }),
  z.object({
    clientEventId,
    clientCreatedAt: z.string().datetime(),
    eventType: z.literal('BOOKMARK_ADDED'),
    payload: z.object({
      resourceType: z.enum(['PAPER', 'STUDY_GUIDE', 'PRACTICE_SET', 'TOPIC']),
      resourceId: z.string().cuid(),
    }),
  }),
  z.object({
    clientEventId,
    clientCreatedAt: z.string().datetime(),
    eventType: z.literal('BOOKMARK_REMOVED'),
    payload: z.object({
      resourceType: z.enum(['PAPER', 'STUDY_GUIDE', 'PRACTICE_SET', 'TOPIC']),
      resourceId: z.string().cuid(),
    }),
  }),
]);

export const syncBatchSchema = z.object({
  events: z.array(syncEventSchema).min(1, 'Nothing to sync.').max(50),
});

export type SyncEventInput = z.infer<typeof syncEventSchema>;
export type SyncBatchInput = z.infer<typeof syncBatchSchema>;

export interface SyncEventResult {
  clientEventId: string;
  status: 'SYNCED' | 'FAILED' | 'CONFLICT';
  message?: string;
}
