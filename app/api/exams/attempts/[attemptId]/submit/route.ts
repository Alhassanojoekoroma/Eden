import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { badRequest } from '@/lib/http/errors';
import { handler, ok, parseJson } from '@/lib/http/response';
import { assertSameOrigin } from '@/lib/security/request';
import { submitAttempt } from '@/lib/teaching/attempts';
import { objectivePercentage } from '@/lib/teaching/grading';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const paramsSchema = z.object({ attemptId: z.string().cuid('Unknown attempt.') });

// `reason` is telemetry for the UI's own wording. It carries no authority: the
// server decides whether a hand-in was on time by comparing the stored
// deadline, not by believing the client.
const bodySchema = z.object({ reason: z.enum(['student', 'time']).optional() }).default({});

/** POST /api/exams/attempts/:attemptId/submit — hand in and auto-grade. */
export const POST = handler(
  async (request: NextRequest, context: { params: Promise<{ attemptId: string }> }) => {
    assertSameOrigin(request);

    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) throw badRequest('Unknown attempt.');

    const user = await requireUser();
    await parseJson(request, bodySchema);

    const result = await submitAttempt({ user, attemptId: parsed.data.attemptId });

    return ok({
      attemptId: result.attemptId,
      autoSubmitted: result.autoSubmitted,
      awaitingManualMarking: result.awaitingManualMarking,
      unanswered: result.unanswered,
      objectiveScore: result.objectiveScore,
      objectiveMarksAvailable: result.objectiveMarksAvailable,
      percentage: objectivePercentage(result),
    });
  },
);
