import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { badRequest } from '@/lib/http/errors';
import { handler, ok, parseJson } from '@/lib/http/response';
import { WINDOW, enforceRateLimit } from '@/lib/security/rate-limit';
import { assertSameOrigin } from '@/lib/security/request';
import { recordIntegritySignal } from '@/lib/teaching/attempts';
import { integritySignalSchema } from '@/lib/teaching/schemas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const paramsSchema = z.object({ attemptId: z.string().cuid('Unknown attempt.') });

/**
 * POST /api/exams/attempts/:attemptId/integrity — record one integrity signal.
 *
 * These are observations a teacher interprets, never an automated judgement:
 * nothing here ends an attempt, warns the student or flags an account. The
 * endpoint therefore answers 200 whatever it decides to store, so a student
 * cannot learn from the response whether they are being watched more closely.
 */
export const POST = handler(
  async (request: NextRequest, context: { params: Promise<{ attemptId: string }> }) => {
    assertSameOrigin(request);

    // The client decides when to post these, so without a ceiling a single
    // sitting can write to IntegrityEvent without limit. Generous enough that
    // real tab-switching never trips it.
    const user = await requireUser();
    await enforceRateLimit({
      key: `integrity:${user.id}`,
      limit: 120,
      windowMs: WINDOW.ONE_MINUTE,
      message: 'Too many signals from this attempt.',
    });

    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) throw badRequest('Unknown attempt.');

    const body = await parseJson(request, integritySignalSchema);

    await recordIntegritySignal({
      attemptId: parsed.data.attemptId,
      signal: body.signal,
      occurredAt: body.occurredAt,
    });

    return ok({ recorded: true });
  },
);
