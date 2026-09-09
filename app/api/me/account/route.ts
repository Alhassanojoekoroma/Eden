import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { handler, ok } from '@/lib/http/response';
import { clearSessionCookie } from '@/lib/auth/session';
import { AUDIT, recordAudit } from '@/lib/security/audit';
import { clientAddress } from '@/lib/security/request';
import { assertSameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/me/account — everything stored about the caller, as JSON.
 *
 * The account model is deliberately small, so this is the whole of it rather
 * than a summary: profile, saved items, practice history, guides, conversations
 * and mock examination results. The password hash and session tokens are the
 * only omissions — they are credentials, not personal data, and returning them
 * would create the exposure this endpoint exists to avoid.
 */
export const GET = handler(async () => {
  const user = await requireUser();

  const [account, bookmarks, attempts, guides, conversations, examAttempts, activity] =
    await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: {
          id: true,
          email: true,
          displayName: true,
          role: true,
          examFocus: true,
          classLevel: true,
          emailVerifiedAt: true,
          createdAt: true,
        },
      }),
      prisma.bookmark.findMany({
        where: { userId: user.id },
        select: { resourceType: true, resourceId: true, createdAt: true },
      }),
      prisma.quizAttempt.findMany({
        where: { userId: user.id },
        select: {
          startedAt: true,
          submittedAt: true,
          score: true,
          correctCount: true,
          totalQuestions: true,
          practiceSet: { select: { title: true, subject: { select: { name: true } } } },
          answers: { select: { selectedOption: true, isCorrect: true, answeredAt: true } },
        },
      }),
      prisma.studyGuide.findMany({
        where: { userId: user.id },
        select: { title: true, createdAt: true, subject: { select: { name: true } } },
      }),
      prisma.aIConversation.findMany({
        where: { userId: user.id },
        select: {
          createdAt: true,
          messages: { select: { role: true, content: true, createdAt: true } },
        },
      }),
      prisma.examAttempt.findMany({
        where: { userId: user.id },
        select: {
          startedAt: true,
          submittedAt: true,
          status: true,
          mockExam: { select: { title: true } },
        },
      }),
      prisma.learningActivity.findMany({
        where: { userId: user.id },
        select: { activityType: true, label: true, score: true, createdAt: true },
      }),
    ]);

  return ok({
    exportedAt: new Date().toISOString(),
    account,
    bookmarks,
    practiceAttempts: attempts,
    studyGuides: guides,
    conversations,
    mockExamAttempts: examAttempts,
    activity,
  });
});

/**
 * DELETE /api/me/account — erase the account and everything belonging to it.
 *
 * Every owned row cascades from `User` in the schema, so this one delete is the
 * whole erasure rather than a list of tables that will drift. Audit rows survive
 * deliberately: they hold no name or address, only a salted hash of a client
 * hint, and a security trail that a user can erase is not a security trail.
 */
export const DELETE = handler(async (request: NextRequest) => {
  assertSameOrigin(request);
  const user = await requireUser();

  await recordAudit({
    eventType: AUDIT.ACCOUNT_DELETED,
    actorId: user.id,
    actorHint: clientAddress(request),
  });

  await prisma.user.delete({ where: { id: user.id } });
  await clearSessionCookie();

  return ok({ deleted: true });
});
