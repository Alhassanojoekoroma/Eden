import { z } from 'zod';

/** Search and filter contract for GET /api/papers (API spec section 4). */

export const PAPER_TYPES = [
  'OBJECTIVE',
  'THEORY',
  'PRACTICAL',
  'ORAL',
  'COMBINED',
  'MARKING_SCHEME',
] as const;

export const EXAM_TYPES = ['NPSE', 'BECE', 'WASSCE', 'PRIVATE_WASSCE'] as const;

export const MIN_PAPER_YEAR = 1990;
export const MAX_PAPER_YEAR = new Date().getUTCFullYear() + 1;

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

const yearParam = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v.trim() === '' ? undefined : Number(v)))
  .pipe(z.number().int().min(MIN_PAPER_YEAR).max(MAX_PAPER_YEAR).optional());

export const paperSearchSchema = z.object({
  /** Free-text keyword. Matched against a materialised search blob. */
  q: optionalString.pipe(z.string().max(120, 'Search term is too long.').optional()),
  exam: optionalString.pipe(z.enum(EXAM_TYPES).optional()),
  /** Subject slug, e.g. "mathematics". */
  subject: optionalString.pipe(
    z
      .string()
      .max(64)
      .regex(/^[a-z0-9-]+$/, 'Unknown subject.')
      .optional(),
  ),
  year: yearParam,
  type: optionalString.pipe(z.enum(PAPER_TYPES).optional()),
  page: z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === '' ? 1 : Number(v)))
    .pipe(z.number().int().min(1).max(500)),
  limit: z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === '' ? 12 : Number(v)))
    .pipe(z.number().int().min(1).max(50)),
  sort: optionalString.pipe(z.enum(['newest', 'oldest', 'relevance']).optional()),
});

export type PaperSearchInput = z.infer<typeof paperSearchSchema>;

/** Same filters, but for building links/URLs from the UI. */
export type PaperSearchParams = Partial<{
  q: string;
  exam: string;
  subject: string;
  year: string;
  type: string;
  page: string;
  sort: string;
}>;
