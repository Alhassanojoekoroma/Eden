import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { badRequest } from '@/lib/http/errors';
import { created, handler, parseJson } from '@/lib/http/response';
import { startAttempt } from '@/lib/learning/service';
import { assertSameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const paramsSchema = z.object({ id: z.string().cuid('Unknown practice set.') });
const bodySchema = z.object({
  clientEventId: z.string().max(80).regex(/^[A-Za-z0-9_-]+$/).optional(),
});

export const POST = handler(
  async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    assertSameOrigin(request);

    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) throw badRequest('Unknown practice set.');

    const user = await requireUser();
    const body = await parseJson(request, bodySchema).catch(() => ({ clientEventId: undefined }));

    const attempt = await startAttempt({
      userId: user.id,
      setId: parsed.data.id,
      clientEventId: body.clientEventId,
    });

    return created({ attempt });
  },
);
