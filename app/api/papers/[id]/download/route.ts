import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/session';
import { evaluatePaperAccess } from '@/lib/content/rights';
import { AppError, ERROR_CODES, badRequest } from '@/lib/http/errors';
import { handler, ok } from '@/lib/http/response';
import { recordActivity } from '@/lib/learning/service';
import { getPaperForAccess } from '@/lib/papers/service';
import { AUDIT, recordAudit } from '@/lib/security/audit';
import { clientHint } from '@/lib/security/request';
import { WINDOW, enforceRateLimit } from '@/lib/security/rate-limit';
import { signAssetUrl, storageAvailable } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const paramsSchema = z.object({ id: z.string().cuid('Unknown paper.') });

/**
 * GET /api/papers/:id/download — issues a short-lived signed URL.
 *
 * This is the endpoint the Content Rights Policy (section 6) is written about:
 * the rights check happens here, server-side, on every request. Hiding the
 * download button in the UI is a convenience, never the control — a student who
 * calls this URL directly for a restricted paper gets a 403 with an explanation.
 */
export const GET = handler(
  async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    const rawParams = await context.params;
    const parsed = paramsSchema.safeParse(rawParams);
    if (!parsed.success) throw badRequest('Unknown paper.');

    const user = await getCurrentUser();
    const hint = clientHint(request);

    await enforceRateLimit({
      key: user ? `download:user:${user.id}` : `download:ip:${hint}`,
      limit: 40,
      windowMs: WINDOW.ONE_HOUR,
      message: 'You have requested a lot of downloads. Please wait a while.',
    });

    const paper = await getPaperForAccess(parsed.data.id);
    const access = evaluatePaperAccess(paper);

    if (!access.canDownload) {
      await recordAudit({
        eventType: AUDIT.PAPER_DOWNLOAD_DENIED,
        actorId: user?.id ?? null,
        actorHint: hint,
        targetType: 'PAPER',
        targetId: paper.id,
        detail: { rightsStatus: paper.rightsStatus, mode: paper.distributionMode },
      });

      throw new AppError({
        code:
          paper.publicationStatus === 'WITHDRAWN'
            ? ERROR_CODES.CONTENT_WITHDRAWN
            : ERROR_CODES.DOWNLOAD_NOT_AUTHORIZED,
        message: access.reason,
        status: 403,
      });
    }

    const asset = paper.assets[0];
    if (!asset) {
      throw new AppError({
        code: ERROR_CODES.CONTENT_NOT_AVAILABLE,
        message: 'The document file for this paper has not been uploaded yet.',
        status: 404,
      });
    }

    if (!storageAvailable()) {
      throw new AppError({
        code: ERROR_CODES.SERVICE_UNAVAILABLE,
        message:
          'Document storage is not configured on this deployment, so files cannot be downloaded here.',
        status: 503,
      });
    }

    const signed = signAssetUrl(asset.storageKey);
    if (!signed) {
      throw new AppError({
        code: ERROR_CODES.SERVICE_UNAVAILABLE,
        message: 'The document could not be prepared for download. Please try again.',
        status: 503,
      });
    }

    await recordAudit({
      eventType: AUDIT.PAPER_ACCESS_GRANTED,
      actorId: user?.id ?? null,
      actorHint: hint,
      targetType: 'PAPER',
      targetId: paper.id,
      detail: { mode: 'DOWNLOAD' },
    });

    if (user) {
      await recordActivity({
        userId: user.id,
        activityType: 'PAPER_DOWNLOADED',
        label: `Downloaded ${paper.title}`,
        resourceType: 'PAPER',
        resourceId: paper.id,
        subjectId: paper.subjectId,
      });
    }

    // A browser following the download link is sent to the file itself; an API
    // client asking for JSON gets the documented envelope. Without this, the
    // link on the paper page navigates the student to a page of raw JSON.
    if ((request.headers.get('accept') ?? '').includes('text/html')) {
      return NextResponse.redirect(signed.url, 303);
    }

    return ok({
      download: {
        url: signed.url,
        expiresAt: signed.expiresAt.toISOString(),
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes,
      },
    });
  },
);
