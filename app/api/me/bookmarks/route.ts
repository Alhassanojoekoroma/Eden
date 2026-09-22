import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { created, handler, ok, parseJson } from '@/lib/http/response';
import { addBookmark, listBookmarks, removeBookmark } from '@/lib/learning/service';
import { assertSameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  resourceType: z.enum(['PAPER', 'STUDY_GUIDE', 'PRACTICE_SET', 'TOPIC']),
  resourceId: z.string().cuid('Unknown resource.'),
});

export const GET = handler(async () => {
  const user = await requireUser();
  const bookmarks = await listBookmarks(user.id);
  return ok({ bookmarks });
});

export const POST = handler(async (request: NextRequest) => {
  assertSameOrigin(request);
  const user = await requireUser();
  const body = await parseJson(request, bodySchema);

  const bookmark = await addBookmark({
    userId: user.id,
    resourceType: body.resourceType,
    resourceId: body.resourceId,
  });

  return created({ bookmark });
});

export const DELETE = handler(async (request: NextRequest) => {
  assertSameOrigin(request);
  const user = await requireUser();
  const body = await parseJson(request, bodySchema);

  await removeBookmark({
    userId: user.id,
    resourceType: body.resourceType,
    resourceId: body.resourceId,
  });

  return ok({ removed: true });
});
