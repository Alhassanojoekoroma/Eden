import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import { evaluatePaperAccess } from '@/lib/content/rights';
import { AppError, ERROR_CODES, badRequest } from '@/lib/http/errors';
import { handler, ok } from '@/lib/http/response';
import { recordPaperView } from '@/lib/learning/service';
import { getPaperForAccess } from '@/lib/papers/service';
import { AUDIT, recordAudit } from '@/lib/security/audit';
import { clientHint } from '@/lib/security/request';
import { signAssetUrl, storageAvailable } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const paramsSchema = z.object({ id: z.string().cuid('Unknown paper.') });

/**
 * GET /api/papers/:id/access — viewing information for the paper viewer.
 *
 * Returns a signed viewer URL only when the rights gate allows viewing. A
 * VIEW_ONLY paper is streamable here but will still be refused by the download
 * endpoint, which is the whole point of separating the two.
 */
export const GET = handler(
  async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    const parsed = paramsSchema.safeParse(await context.params);
    if (!parsed.success) throw badRequest('Unknown paper.');

    const paper = await getPaperForAccess(parsed.data.id);
    const access = evaluatePaperAccess(paper);
    const user = await getCurrentUser();

    if (!access.canView) {
      await recordAudit({
        eventType: AUDIT.PAPER_ACCESS_DENIED,
        actorId: user?.id ?? null,
        actorHint: clientHint(request),
        targetType: 'PAPER',
        targetId: paper.id,
        detail: { rightsStatus: paper.rightsStatus },
      });

      throw new AppError({
        code:
          paper.publicationStatus === 'WITHDRAWN'
            ? ERROR_CODES.CONTENT_WITHDRAWN
            : ERROR_CODES.CONTENT_NOT_AVAILABLE,
        message: access.reason,
        status: 403,
      });
    }

    const asset = paper.assets[0];
    const signed = asset && storageAvailable() ? signAssetUrl(asset.storageKey) : null;

    if (user) await recordPaperView({ userId: user.id, paperId: paper.id });

    return ok({
      access: {
        canView: access.canView,
        canDownload: access.canDownload,
        availability: access.availability,
        reason: access.reason,
      },
      document: signed
        ? {
            url: signed.url,
            expiresAt: signed.expiresAt.toISOString(),
            mimeType: asset?.mimeType ?? null,
            sizeBytes: asset?.sizeBytes ?? null,
          }
        : null,
      // Tells the UI which honest empty state to show when there is no document.
      documentState: signed
        ? 'READY'
        : !asset
          ? 'NOT_UPLOADED'
          : 'STORAGE_NOT_CONFIGURED',
    });
  },
);
