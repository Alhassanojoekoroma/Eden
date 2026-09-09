import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { paperSearchSchema } from '@/lib/papers/schemas';
import {
  getPaperDetail,
  listAvailableYears,
  listExams,
  searchPapers,
  tokenizeQuery,
} from '@/lib/papers/service';
import { AppError } from '@/lib/http/errors';
import { disconnect, resetDatabase, seedFixtures, type Fixtures } from './helpers';

/**
 * Paper search and filtering against a real database (Test Plan E2E-02).
 *
 * The most important assertion in this file is negative: unpublished and
 * unverified papers must never appear in any listing, whatever the filters say.
 */

let fixtures: Fixtures;

const query = (overrides: Record<string, string> = {}) => paperSearchSchema.parse(overrides);

beforeAll(async () => {
  await resetDatabase();
  fixtures = await seedFixtures();
});

afterAll(async () => {
  await disconnect();
});

describe('tokenizeQuery', () => {
  it('splits on whitespace and drops one-character noise', () => {
    expect(tokenizeQuery('wassce biology a 2023')).toEqual(['wassce', 'biology', '2023']);
  });

  it('strips punctuation', () => {
    expect(tokenizeQuery('biology, 2023!')).toEqual(['biology', '2023']);
  });

  it('bounds the number of tokens', () => {
    expect(tokenizeQuery('one two three four five six seven eight nine ten')).toHaveLength(8);
  });
});

describe('searchPapers — visibility', () => {
  it('returns only published, verified papers', async () => {
    const results = await searchPapers(query({ limit: '50' }));
    const ids = results.items.map((paper) => paper.id);

    expect(ids).toContain(fixtures.openPaperId);
    expect(ids).toContain(fixtures.viewOnlyPaperId);
    expect(ids).toContain(fixtures.restrictedPaperId);

    // Neither of these may ever be listed.
    expect(ids).not.toContain(fixtures.unverifiedPaperId);
    expect(ids).not.toContain(fixtures.withdrawnPaperId);
  });

  it('reports accurate per-paper access on every result', async () => {
    const results = await searchPapers(query({ limit: '50' }));
    const byId = new Map(results.items.map((paper) => [paper.id, paper]));

    expect(byId.get(fixtures.openPaperId)?.access).toMatchObject({
      canView: true,
      canDownload: true,
      availability: 'AVAILABLE',
    });
    expect(byId.get(fixtures.viewOnlyPaperId)?.access).toMatchObject({
      canView: true,
      canDownload: false,
      availability: 'VIEW_ONLY',
    });
    expect(byId.get(fixtures.restrictedPaperId)?.access).toMatchObject({
      canView: false,
      canDownload: false,
      availability: 'RIGHTS_PENDING',
    });
  });
});

describe('searchPapers — filters', () => {
  it('filters by examination', async () => {
    const wassce = await searchPapers(query({ exam: 'WASSCE', limit: '50' }));
    expect(wassce.total).toBeGreaterThan(0);

    const bece = await searchPapers(query({ exam: 'BECE', limit: '50' }));
    expect(bece.total).toBe(0);
  });

  it('filters by subject slug', async () => {
    const biology = await searchPapers(query({ subject: fixtures.subjectSlug, limit: '50' }));
    expect(biology.total).toBeGreaterThan(0);

    const missing = await searchPapers(query({ subject: 'chemistry', limit: '50' }));
    expect(missing.total).toBe(0);
  });

  it('filters by year', async () => {
    const results = await searchPapers(query({ year: '2023', limit: '50' }));
    expect(results.items.every((paper) => paper.year === 2023)).toBe(true);
    expect(results.items.map((p) => p.id)).toContain(fixtures.openPaperId);
  });

  it('combines filters (FR-SEARCH-03)', async () => {
    const results = await searchPapers(
      query({ exam: 'WASSCE', subject: fixtures.subjectSlug, year: '2023', limit: '50' }),
    );
    expect(results.items).toHaveLength(1);
    expect(results.items[0]?.id).toBe(fixtures.openPaperId);
  });

  it('returns nothing for a combination with no matches', async () => {
    const results = await searchPapers(query({ exam: 'WASSCE', year: '1999', limit: '50' }));
    expect(results.total).toBe(0);
    expect(results.items).toHaveLength(0);
  });
});

describe('searchPapers — keyword search', () => {
  it('matches on subject name', async () => {
    const results = await searchPapers(query({ q: 'biology', limit: '50' }));
    expect(results.total).toBeGreaterThan(0);
  });

  it('matches on examination and year together', async () => {
    const results = await searchPapers(query({ q: 'wassce 2023', limit: '50' }));
    expect(results.items.map((p) => p.id)).toContain(fixtures.openPaperId);
    expect(results.items.every((paper) => paper.year === 2023)).toBe(true);
  });

  it('requires every token to match (AND semantics)', async () => {
    const results = await searchPapers(query({ q: 'biology chemistry', limit: '50' }));
    expect(results.total).toBe(0);
  });

  it('is case-insensitive', async () => {
    const lower = await searchPapers(query({ q: 'biology', limit: '50' }));
    const upper = await searchPapers(query({ q: 'BIOLOGY', limit: '50' }));
    expect(upper.total).toBe(lower.total);
  });

  it('returns an empty result set for nonsense rather than erroring', async () => {
    const results = await searchPapers(query({ q: 'zzzqqqxxx', limit: '50' }));
    expect(results.total).toBe(0);
    expect(results.items).toEqual([]);
  });

  it('never surfaces a hidden paper through keyword search', async () => {
    // Paper 4 is PENDING verification; searching its exact title must not find it.
    const results = await searchPapers(query({ q: 'wassce biology 2020', limit: '50' }));
    expect(results.items.map((p) => p.id)).not.toContain(fixtures.unverifiedPaperId);
  });
});

describe('searchPapers — pagination', () => {
  it('paginates and reports accurate metadata', async () => {
    const page1 = await searchPapers(query({ limit: '2', page: '1' }));
    expect(page1.items).toHaveLength(2);
    expect(page1.page).toBe(1);
    expect(page1.hasPrevious).toBe(false);
    expect(page1.hasNext).toBe(true);

    const page2 = await searchPapers(query({ limit: '2', page: '2' }));
    expect(page2.hasPrevious).toBe(true);

    // No paper appears on two pages.
    const ids1 = page1.items.map((p) => p.id);
    const ids2 = page2.items.map((p) => p.id);
    expect(ids1.filter((id) => ids2.includes(id))).toHaveLength(0);
  });

  it('returns an empty page past the end without erroring', async () => {
    const results = await searchPapers(query({ limit: '10', page: '50' }));
    expect(results.items).toEqual([]);
    expect(results.total).toBeGreaterThan(0);
  });
});

describe('searchPapers — sorting', () => {
  it('sorts newest first by default', async () => {
    const results = await searchPapers(query({ limit: '50' }));
    const years = results.items.map((paper) => paper.year);
    expect([...years].sort((a, b) => b - a)).toEqual(years);
  });

  it('sorts oldest first when asked', async () => {
    const results = await searchPapers(query({ limit: '50', sort: 'oldest' }));
    const years = results.items.map((paper) => paper.year);
    expect([...years].sort((a, b) => a - b)).toEqual(years);
  });
});

describe('getPaperDetail', () => {
  it('returns detail for a listable paper', async () => {
    const paper = await getPaperDetail(fixtures.openPaperId);
    expect(paper.id).toBe(fixtures.openPaperId);
    expect(paper.access.canDownload).toBe(true);
    expect(paper.asset).not.toBeNull();
  });

  it('refuses an unverified paper with 404', async () => {
    await expect(getPaperDetail(fixtures.unverifiedPaperId)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('refuses a withdrawn paper with 404', async () => {
    await expect(getPaperDetail(fixtures.withdrawnPaperId)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('refuses an unknown id with 404', async () => {
    await expect(getPaperDetail('clzzzzzzzzzzzzzzzzzzzzzzz')).rejects.toBeInstanceOf(AppError);
  });
});

describe('taxonomy listings', () => {
  it('counts only listable papers per examination', async () => {
    const exams = await listExams();
    const wassce = exams.find((exam) => exam.examType === 'WASSCE');
    // 3 listable of 5 seeded.
    expect(wassce?._count.papers).toBe(3);
  });

  it('lists only years that have listable papers', async () => {
    const years = await listAvailableYears();
    expect(years).toContain(2023);
    expect(years).toContain(2022);
    expect(years).toContain(2021);
    expect(years).not.toContain(2020); // unverified
    expect(years).not.toContain(2019); // withdrawn
  });
});

describe('paperSearchSchema', () => {
  it('applies sensible defaults', () => {
    const parsed = paperSearchSchema.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(12);
  });

  it('rejects an out-of-range year', () => {
    expect(paperSearchSchema.safeParse({ year: '1200' }).success).toBe(false);
  });

  it('rejects an unknown examination', () => {
    expect(paperSearchSchema.safeParse({ exam: 'GCSE' }).success).toBe(false);
  });

  it('rejects a subject slug containing SQL-ish characters', () => {
    expect(paperSearchSchema.safeParse({ subject: "biology'; DROP TABLE" }).success).toBe(false);
  });

  it('caps the page size', () => {
    expect(paperSearchSchema.safeParse({ limit: '1000' }).success).toBe(false);
  });
});
