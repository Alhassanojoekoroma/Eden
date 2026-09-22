import 'server-only';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import {
  AVAILABILITY_LABEL,
  PUBLIC_PAPER_FILTER,
  evaluatePaperAccess,
  type AccessDecision,
} from '@/lib/content/rights';
import { AppError, notFound } from '@/lib/http/errors';
import type { PaperSearchInput } from './schemas';

/**
 * Paper library read model.
 *
 * Every query here applies PUBLIC_PAPER_FILTER at the database level, then runs
 * the rights engine over each row before it is shaped for the client. Nothing a
 * student is not allowed to see leaves this module.
 */

export interface PaperSummary {
  id: string;
  title: string;
  year: number;
  paperNumber: string;
  type: string;
  isDemoContent: boolean;
  exam: { name: string; slug: string; examType: string };
  subject: { name: string; slug: string; code: string };
  access: {
    canView: boolean;
    canDownload: boolean;
    availability: AccessDecision['availability'];
    availabilityLabel: string;
    reason: string;
  };
}

export interface PaperDetail extends PaperSummary {
  description: string | null;
  rightsStatus: string;
  verificationStatus: string;
  source: string | null;
  asset: { mimeType: string; sizeBytes: number; pageCount: number | null } | null;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

const paperSelect = {
  id: true,
  title: true,
  year: true,
  paperNumber: true,
  type: true,
  isDemoContent: true,
  publicationStatus: true,
  verificationStatus: true,
  rightsStatus: true,
  distributionMode: true,
  exam: { select: { name: true, slug: true, examType: true } },
  subject: { select: { name: true, slug: true, code: true } },
} satisfies Prisma.PaperSelect;

type PaperRow = Prisma.PaperGetPayload<{ select: typeof paperSelect }>;

function toSummary(row: PaperRow): PaperSummary {
  const access = evaluatePaperAccess(row);
  return {
    id: row.id,
    title: row.title,
    year: row.year,
    paperNumber: row.paperNumber,
    type: row.type,
    isDemoContent: row.isDemoContent,
    exam: row.exam,
    subject: row.subject,
    access: {
      canView: access.canView,
      canDownload: access.canDownload,
      availability: access.availability,
      availabilityLabel: AVAILABILITY_LABEL[access.availability],
      reason: access.reason,
    },
  };
}

/**
 * Normalises a free-text query into tokens.
 * Short/noise tokens are dropped so "the 2019 maths" behaves like "2019 maths".
 */
export function tokenizeQuery(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2)
    .slice(0, 8);
}

export function buildPaperWhere(input: PaperSearchInput): Prisma.PaperWhereInput {
  const where: Prisma.PaperWhereInput = { ...PUBLIC_PAPER_FILTER };

  if (input.exam) where.exam = { examType: input.exam };
  if (input.subject) where.subject = { slug: input.subject };
  if (input.year !== undefined) where.year = input.year;
  if (input.type) where.type = input.type;

  if (input.q) {
    const tokens = tokenizeQuery(input.q);
    if (tokens.length > 0) {
      // Every token must appear somewhere in the materialised blob (AND semantics),
      // which keeps multi-word searches like "wassce biology 2021" precise.
      where.AND = tokens.map((token) => ({
        searchText: { contains: token, mode: 'insensitive' as const },
      }));
    }
  }

  return where;
}

function buildOrderBy(input: PaperSearchInput): Prisma.PaperOrderByWithRelationInput[] {
  switch (input.sort) {
    case 'oldest':
      return [{ year: 'asc' }, { paperNumber: 'asc' }];
    case 'newest':
    case 'relevance':
    default:
      return [{ year: 'desc' }, { subject: { name: 'asc' } }, { paperNumber: 'asc' }];
  }
}

export async function searchPapers(input: PaperSearchInput): Promise<Paginated<PaperSummary>> {
  const where = buildPaperWhere(input);
  const skip = (input.page - 1) * input.limit;

  const [rows, total] = await Promise.all([
    prisma.paper.findMany({
      where,
      select: paperSelect,
      orderBy: buildOrderBy(input),
      skip,
      take: input.limit,
    }),
    prisma.paper.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / input.limit));

  return {
    items: rows.map(toSummary),
    page: input.page,
    limit: input.limit,
    total,
    totalPages,
    hasNext: input.page < totalPages,
    hasPrevious: input.page > 1,
  };
}

/** Full detail for the paper viewer. Throws 404 for anything not publicly listable. */
export async function getPaperDetail(paperId: string): Promise<PaperDetail> {
  const row = await prisma.paper.findFirst({
    where: { id: paperId, ...PUBLIC_PAPER_FILTER },
    select: {
      ...paperSelect,
      description: true,
      assets: {
        where: { isPrimary: true },
        select: { mimeType: true, sizeBytes: true, pageCount: true },
        take: 1,
      },
      rights: {
        where: { isCurrent: true },
        select: { source: true },
        take: 1,
      },
    },
  });

  if (!row) throw notFound('That paper is not available.');

  const summary = toSummary(row);
  const asset = row.assets[0] ?? null;

  return {
    ...summary,
    description: row.description,
    rightsStatus: row.rightsStatus,
    verificationStatus: row.verificationStatus,
    source: row.rights[0]?.source ?? null,
    asset,
  };
}

/**
 * Null-returning variants for page components.
 *
 * A page must decide "missing" before it renders anything, so it can call
 * Next's `notFound()` on the straight-line path. Calling `notFound()` from
 * inside a `catch` block left the response status committed at 200 while
 * rendering the 404 body — wrong for crawlers and caches alike.
 */
export async function findPaperDetail(paperId: string): Promise<PaperDetail | null> {
  try {
    return await getPaperDetail(paperId);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) return null;
    throw error;
  }
}

export async function findExamBySlug(slug: string) {
  try {
    return await getExamBySlug(slug);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) return null;
    throw error;
  }
}

/** Raw gate state plus primary asset, for the access/download routes. */
export async function getPaperForAccess(paperId: string) {
  const paper = await prisma.paper.findUnique({
    where: { id: paperId },
    select: {
      id: true,
      title: true,
      publicationStatus: true,
      verificationStatus: true,
      rightsStatus: true,
      distributionMode: true,
      subjectId: true,
      assets: {
        where: { isPrimary: true },
        select: { id: true, storageKey: true, mimeType: true, sizeBytes: true },
        take: 1,
      },
    },
  });

  if (!paper) throw notFound('That paper is not available.');
  return paper;
}

export async function listExams() {
  return prisma.exam.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: { sortOrder: 'asc' },
    select: {
      id: true,
      slug: true,
      name: true,
      examType: true,
      level: true,
      description: true,
      _count: { select: { papers: { where: PUBLIC_PAPER_FILTER } } },
    },
  });
}

export async function getExamBySlug(slug: string) {
  const exam = await prisma.exam.findFirst({
    where: { slug, status: 'PUBLISHED' },
    select: {
      id: true,
      slug: true,
      name: true,
      examType: true,
      level: true,
      description: true,
      examSubjects: {
        orderBy: { sortOrder: 'asc' },
        select: {
          subject: {
            select: {
              id: true,
              slug: true,
              name: true,
              code: true,
              _count: { select: { papers: { where: PUBLIC_PAPER_FILTER } } },
            },
          },
        },
      },
    },
  });

  if (!exam) throw notFound('That examination is not available.');
  return exam;
}

export async function listSubjects(examType?: string) {
  return prisma.subject.findMany({
    where: examType
      ? { examSubjects: { some: { exam: { examType: examType as never } } } }
      : undefined,
    orderBy: { name: 'asc' },
    select: { id: true, slug: true, name: true, code: true, level: true },
  });
}

export async function listTopicsForSubject(subjectSlug: string) {
  const subject = await prisma.subject.findUnique({
    where: { slug: subjectSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      topics: {
        orderBy: { sortOrder: 'asc' },
        select: { id: true, slug: true, name: true, description: true },
      },
    },
  });
  if (!subject) throw notFound('That subject is not available.');
  return subject;
}

/** Distinct years that currently have publicly listable papers, for filter UIs. */
export async function listAvailableYears(examType?: string): Promise<number[]> {
  const rows = await prisma.paper.findMany({
    where: {
      ...PUBLIC_PAPER_FILTER,
      ...(examType ? { exam: { examType: examType as never } } : {}),
    },
    select: { year: true },
    distinct: ['year'],
    orderBy: { year: 'desc' },
  });
  return rows.map((row) => row.year);
}

/**
 * Rebuilds the materialised search blob for a paper.
 * Called by the seed and by the ingestion pipeline after metadata changes.
 */
export function buildSearchText(parts: {
  examName: string;
  examType: string;
  subjectName: string;
  subjectCode: string;
  year: number;
  paperNumber: string;
  type: string;
  title: string;
  topics?: string[];
}): string {
  return [
    parts.examName,
    parts.examType,
    parts.subjectName,
    parts.subjectCode,
    String(parts.year),
    parts.paperNumber,
    `paper ${parts.paperNumber}`,
    parts.type.replace(/_/g, ' '),
    parts.title,
    ...(parts.topics ?? []),
  ]
    .join(' ')
    .toLowerCase();
}
