import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import { badRequest } from '@/lib/http/errors';
import { handler, ok } from '@/lib/http/response';
import { buildPackManifest, recordPackInstall } from '@/lib/offline/packs';
import { assertSameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const paramsSchema = z.object({ id: z.string().cuid('Unknown study pack.') });

/**
 * POST /api/offline/packs/:id/manifest
 *
 * The manifest is rebuilt on every request, with the rights gate applied per
 * item, so a pack can never hand a device something it is not allowed to keep.
 */
export const POST = handler(
  async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    assertSameOrigin(request);

    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) throw badRequest('Unknown study pack.');

    const manifest = await buildPackManifest(parsed.data.id);

    // Signed-in students get their install recorded so packs can be refreshed
    // when a new version is published. Guests may still take the manifest.
    const user = await getCurrentUser();
    if (user) {
      await recordPackInstall({
        userId: user.id,
        packId: manifest.packId,
        packVersion: manifest.version,
      });
    }

    return ok({ manifest });
  },
);
