import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { badRequest } from '@/lib/http/errors';
import { handler, ok } from '@/lib/http/response';
import { getPracticeSetForAttempt } from '@/lib/learning/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const paramsSchema = z.object({ id: z.string().cuid('Unknown practice set.') });

/** Returns questions WITHOUT the answer key. */
export const GET = handler(
  async (_request: Request, context: { params: Promise<{ id: string }> }) => {
    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) throw badRequest('Unknown practice set.');

    const user = await requireUser();
    const set = await getPracticeSetForAttempt({ userId: user.id, setId: parsed.data.id });

    return ok({ practiceSet: { ...set, contentLabel: 'AI_GENERATED' } });
  },
);
