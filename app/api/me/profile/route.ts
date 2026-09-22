import type { NextRequest } from 'next/server';
import type { ExamType } from '@prisma/client';
import { requireUser } from '@/lib/auth/session';
import { profileUpdateSchema } from '@/lib/auth/schemas';
import { prisma } from '@/lib/db/prisma';
import { handler, ok, parseJson } from '@/lib/http/response';
import { assertSameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const PATCH = handler(async (request: NextRequest) => {
  assertSameOrigin(request);
  const user = await requireUser();
  const input = await parseJson(request, profileUpdateSchema);

  // Only these three fields are writable. Role, email and status are not.
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      displayName: input.displayName,
      examFocus: (input.examFocus ?? null) as ExamType | null,
      classLevel: input.classLevel ?? null,
    },
    select: { id: true, displayName: true, examFocus: true, classLevel: true },
  });

  return ok({ user: updated });
});
