import { BECE_PAPERS } from './bece';
import { NPSE_PAPERS } from './npse';
import { WASSCE_PAPERS } from './wassce';
import type { SeedBankPaper } from './types';

export * from './types';

/**
 * The whole seeded question bank, one entry per paper.
 *
 * Every row it produces carries `isMockData: true`. That flag is the contract:
 * when real papers arrive, `npm run seed:purge-mock` removes all of this in one
 * query and nothing else is touched.
 */
export const QUESTION_BANK: SeedBankPaper[] = [
  ...NPSE_PAPERS,
  ...BECE_PAPERS,
  ...WASSCE_PAPERS,
];
