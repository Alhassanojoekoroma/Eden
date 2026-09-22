import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { badRequest } from '@/lib/http/errors';
import { handler, ok, parseJson } from '@/lib/http/response';
import { WINDOW, enforceRateLimit } from '@/lib/security/rate-limit';
import { assertSameOrigin } from '@/lib/security/request';
import { saveAnswer } from '@/lib/teaching/attempts';
import { saveAnswerSchema } from '@/lib/teaching/schemas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const paramsSchema = z.object({ attemptId: z.string().cuid('Unknown attempt.') });

/**
 * POST /api/exams/attempts/:attemptId/answers — autosave one answer.
 *
 * The attempt is re-resolved against the caller on every call, and the service
 * refuses writes once the stored deadline has passed, so a client that keeps
 * saving after its countdown reaches zero gains nothing.
 */
export const POST = handler(
  async (request: NextRequest, context: { params: Promise<{ attemptId: string }> }) => {
    assertSameOrigin(request);

    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) throw badRequest('Unknown attempt.');

    const user = await requireUser();

    // Autosave fires on the client's schedule. An upsert per call is cheap but
    // not free, and nothing else bounds how often a sitting can write.
    await enforceRateLimit({
      key: `exam-answer:${user.id}`,
      limit: 240,
      windowMs: WINDOW.ONE_MINUTE,
      message: 'Your answers are being saved too quickly. Wait a moment and try again.',
    });

    const body = await parseJson(request, saveAnswerSchema);

    await saveAnswer({
      user,
      attemptId: parsed.data.attemptId,
      questionId: body.questionId,
      selectedOption: body.selectedOption,
      answerText: body.answerText,
    });

    return ok({ saved: true });
  },
);
