import { z } from 'zod';
import { handler, ok, parseQuery } from '@/lib/http/response';
import { listSubjects } from '@/lib/papers/service';
import { EXAM_TYPES } from '@/lib/papers/schemas';

export const runtime = 'nodejs';

const querySchema = z.object({
  exam: z
    .string()
    .optional()
    .transform((value) => (value === '' ? undefined : value))
    .pipe(z.enum(EXAM_TYPES).optional()),
});

export const GET = handler(async (request: Request) => {
  const query = parseQuery(request, querySchema);
  const subjects = await listSubjects(query.exam);
  return ok({ subjects });
});
