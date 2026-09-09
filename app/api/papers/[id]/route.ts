import { z } from 'zod';
import { badRequest } from '@/lib/http/errors';
import { handler, ok } from '@/lib/http/response';
import { getPaperDetail } from '@/lib/papers/service';

export const runtime = 'nodejs';

const paramsSchema = z.object({ id: z.string().cuid('Unknown paper.') });

export const GET = handler(
  async (_request: Request, context: { params: Promise<{ id: string }> }) => {
    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) throw badRequest('Unknown paper.');

    const paper = await getPaperDetail(parsed.data.id);
    return ok({ paper });
  },
);
