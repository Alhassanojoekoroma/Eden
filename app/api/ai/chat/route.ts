import type { NextRequest } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { assertOwnership, requireUser } from '@/lib/auth/session';
import { aiChatRequestSchema } from '@/lib/ai/schemas';
import { runTutorChat } from '@/lib/ai/tasks';
import { assertAIAvailable } from '@/lib/ai/service';
import { enforceAIQuota, getRemainingQuota } from '@/lib/ai/usage';
import { recordActivity } from '@/lib/learning/service';
import { handler, ok, parseJson } from '@/lib/http/response';
import { notFound } from '@/lib/http/errors';
import { assertSameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/ai/chat — the AI tutor.
 *
 * Order matters: same-origin, authentication, quota, then generation. The
 * provider is only ever reached by an authenticated student inside quota.
 */
export const POST = handler(async (request: NextRequest) => {
  assertSameOrigin(request);

  const user = await requireUser();
  assertAIAvailable();
  await enforceAIQuota(user.id);

  const input = await parseJson(request, aiChatRequestSchema);

  // Load prior turns, scoped to this student's own conversation.
  let conversationId = input.conversationId ?? null;
  let history: Array<{ role: 'user' | 'assistant'; content: string }> = [];

  if (conversationId) {
    const conversation = await prisma.aIConversation.findUnique({
      where: { id: conversationId },
      select: {
        userId: true,
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 20,
          select: { role: true, content: true },
        },
      },
    });
    if (!conversation) throw notFound('That conversation was not found.');
    assertOwnership(conversation.userId, user.id);

    history = conversation.messages.map((message) => ({
      role: message.role === 'USER' ? ('user' as const) : ('assistant' as const),
      content: message.content,
    }));
  }

  const answer = await runTutorChat({ userId: user.id, input, history, classLevel: user.classLevel });

  // Persist the exchange after a successful generation.
  if (!conversationId) {
    const conversation = await prisma.aIConversation.create({
      data: {
        userId: user.id,
        title: input.message.slice(0, 80),
        examId: null,
        subjectId: null,
        topicId: null,
      },
      select: { id: true },
    });
    conversationId = conversation.id;

    await recordActivity({
      userId: user.id,
      activityType: 'AI_SESSION',
      label: `Asked the tutor: ${input.message.slice(0, 60)}`,
      resourceType: 'AI_CONVERSATION',
      resourceId: conversationId,
    });
  }

  await prisma.$transaction([
    prisma.aIMessage.create({
      data: { conversationId, role: 'USER', content: input.message },
    }),
    prisma.aIMessage.create({
      data: {
        conversationId,
        role: 'ASSISTANT',
        content: answer.answer,
        // Prisma's Json input type does not accept a bare array of interfaces.
        citations:
          answer.citations.length > 0
            ? (answer.citations as unknown as Prisma.InputJsonValue)
            : undefined,
      },
    }),
    prisma.aIConversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    }),
  ]);

  const quota = await getRemainingQuota(user.id);

  return ok({
    conversationId,
    answer: answer.answer,
    citations: answer.citations,
    grounded: answer.grounded,
    // The UI renders this as a visible "AI-generated" label (FR-AI-08).
    contentLabel: 'AI_GENERATED',
    quota,
  });
});
