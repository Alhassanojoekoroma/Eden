import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { badRequest } from '@/lib/http/errors';
import { handler, ok, parseJson } from '@/lib/http/response';
import { submitAttempt } from '@/lib/learning/service';
import { describeScore } from '@/lib/learning/scoring';
import { assertSameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const paramsSchema = z.object({ id: z.string().cuid('Unknown attempt.') });

// Note the absence of a score field: the client submits selections only.
const bodySchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().cuid(),
        selectedOption: z.string().max(4).nullable(),
      }),
    )
    .max(50),
});

export const POST = handler(
  async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    assertSameOrigin(request);

    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) throw badRequest('Unknown attempt.');

    const user = await requireUser();
    const body = await parseJson(request, bodySchema);

    const result = await submitAttempt({
      userId: user.id,
      attemptId: parsed.data.id,
      answers: body.answers,
    });

    return ok({
      attemptId: result.attemptId,
      score: result.score,
      correctCount: result.correctCount,
      totalQuestions: result.totalQuestions,
      unanswered: result.unanswered,
      feedback: describeScore(result.score),
    });
  },
);
