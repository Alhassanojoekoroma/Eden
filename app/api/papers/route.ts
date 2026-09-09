import { handler, ok, parseQuery } from '@/lib/http/response';
import { paperSearchSchema } from '@/lib/papers/schemas';
import { searchPapers } from '@/lib/papers/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/papers — search and filter (FR-SEARCH-01..05).
 *
 * Guests may call this: only publicly listable papers are ever returned, and
 * each result carries its own access decision so the client never has to guess
 * what it may offer.
 */
export const GET = handler(async (request: Request) => {
  const query = parseQuery(request, paperSearchSchema);
  const results = await searchPapers(query);

  return ok(
    { papers: results.items },
    {
      page: results.page,
      limit: results.limit,
      total: results.total,
      totalPages: results.totalPages,
      hasNext: results.hasNext,
      hasPrevious: results.hasPrevious,
    },
  );
});
