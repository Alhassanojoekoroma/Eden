import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { badRequest } from '@/lib/http/errors';
import { handler, ok } from '@/lib/http/response';
import { getStudyGuide } from '@/lib/learning/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const paramsSchema = z.object({ id: z.string().cuid('Unknown study guide.') });

export const GET = handler(
  async (_request: Request, context: { params: Promise<{ id: string }> }) => {
    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) throw badRequest('Unknown study guide.');

    const user = await requireUser();
    const guide = await getStudyGuide({ userId: user.id, guideId: parsed.data.id });

    return ok({ studyGuide: guide, contentLabel: 'AI_GENERATED' });
  },
);
