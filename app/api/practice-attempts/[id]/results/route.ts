import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { badRequest } from '@/lib/http/errors';
import { handler, ok } from '@/lib/http/response';
import { getAttemptResults } from '@/lib/learning/service';
import { describeScore } from '@/lib/learning/scoring';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const paramsSchema = z.object({ id: z.string().cuid('Unknown attempt.') });

export const GET = handler(
  async (_request: Request, context: { params: Promise<{ id: string }> }) => {
    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) throw badRequest('Unknown attempt.');

    const user = await requireUser();
    const attempt = await getAttemptResults({ userId: user.id, attemptId: parsed.data.id });

    return ok({
      attempt,
      feedback: describeScore(attempt.score ?? 0),
      contentLabel: 'AI_GENERATED',
    });
  },
);
