import 'server-only';
import type { ContentSourceType, ExamType, Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { tokenizeQuery } from '@/lib/papers/service';
import type { RetrievedContext } from './sanitize';

/**
 * Retrieval layer (AI/RAG spec sections 5 and 6).
 *
 * Phase 1 uses metadata-scoped keyword retrieval over the ContentChunk table.
 * The AI/RAG spec section 14 defers embeddings/hybrid search until this baseline
 * is stable, and the interface here is written so that swapping the ranker does
 * not change any caller.
 *
 * The eligibility filter is not optional. Only VERIFIED chunks whose rights
 * permit the use are retrievable, so unverified or unlicensed material can never
 * become "authoritative context" for an answer.
 */

export interface RetrievalQuery {
  text: string;
  examType?: ExamType | null;
  subjectCode?: string | null;
  topicId?: string | null;
  limit?: number;
}

export interface RetrievedChunk extends RetrievedContext {
  sourceType: ContentSourceType;
  sourceId: string;
  paperId: string | null;
  score: number;
  year: number | null;
}

export interface RetrievalOutcome {
  chunks: RetrievedChunk[];
  /** Recorded on the generated artefact so provenance survives in the database. */
  provenance: Array<{
    chunkId: string;
    sourceType: ContentSourceType;
    sourceId: string;
    title: string;
    score: number;
  }>;
  /** False when retrieval found nothing — callers must then avoid exam-specific claims. */
  grounded: boolean;
}

const DEFAULT_LIMIT = 5;

/** Only content that passed both gates may ever be used as context. */
const ELIGIBLE_CHUNK_FILTER: Prisma.ContentChunkWhereInput = {
  verificationStatus: 'VERIFIED',
  rightsStatus: { in: ['AUTHORIZED', 'RESTRICTED'] },
};

function labelFor(sourceType: ContentSourceType): string {
  switch (sourceType) {
    case 'VERIFIED_PAPER':
      return 'Verified past paper';
    case 'APPROVED_MATERIAL':
      return 'Approved study material';
    case 'QUESTION_BANK':
      return 'Verified question bank';
    default:
      return 'Approved material';
  }
}

/**
 * Scores a chunk against the query tokens.
 * Title matches weigh more than body matches, and metadata alignment (exam,
 * subject, topic) adds a bonus so a general term resolves to the right syllabus.
 */
function scoreChunk(
  chunk: { title: string; content: string; examType: ExamType | null; topicId: string | null },
  tokens: string[],
  query: RetrievalQuery,
): number {
  const title = chunk.title.toLowerCase();
  const body = chunk.content.toLowerCase();

  let score = 0;
  for (const token of tokens) {
    if (title.includes(token)) score += 3;
    const occurrences = body.split(token).length - 1;
    if (occurrences > 0) score += Math.min(occurrences, 4);
  }

  if (query.examType && chunk.examType === query.examType) score += 2;
  if (query.topicId && chunk.topicId === query.topicId) score += 3;

  return score;
}

export async function retrieveContext(query: RetrievalQuery): Promise<RetrievalOutcome> {
  const tokens = tokenizeQuery(query.text);
  const limit = query.limit ?? DEFAULT_LIMIT;

  const where: Prisma.ContentChunkWhereInput = { ...ELIGIBLE_CHUNK_FILTER };
  if (query.examType) where.examType = query.examType;
  if (query.subjectCode) where.subjectCode = query.subjectCode;

  // Narrow by keyword at the database level when we have usable tokens, so the
  // in-process ranking step only ever sees a small candidate set.
  if (tokens.length > 0) {
    where.OR = tokens.flatMap((token) => [
      { title: { contains: token, mode: 'insensitive' as const } },
      { content: { contains: token, mode: 'insensitive' as const } },
    ]);
  } else if (query.topicId) {
    where.topicId = query.topicId;
  } else {
    // No keywords and no topic: nothing specific enough to ground an answer.
    return { chunks: [], provenance: [], grounded: false };
  }

  const candidates = await prisma.contentChunk.findMany({
    where,
    select: {
      id: true,
      sourceType: true,
      sourceId: true,
      paperId: true,
      topicId: true,
      examType: true,
      title: true,
      content: true,
      year: true,
    },
    // Bounded candidate pool keeps this cheap on a low-spec database.
    take: 60,
    orderBy: { updatedAt: 'desc' },
  });

  const ranked = candidates
    .map((chunk) => ({ chunk, score: scoreChunk(chunk, tokens, query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  const chunks: RetrievedChunk[] = ranked.map(({ chunk, score }) => ({
    id: chunk.id,
    title: chunk.title,
    sourceLabel: labelFor(chunk.sourceType),
    content: chunk.content,
    sourceType: chunk.sourceType,
    sourceId: chunk.sourceId,
    paperId: chunk.paperId,
    year: chunk.year,
    score,
  }));

  return {
    chunks,
    provenance: chunks.map((chunk) => ({
      chunkId: chunk.id,
      sourceType: chunk.sourceType,
      sourceId: chunk.sourceId,
      title: chunk.title,
      score: chunk.score,
    })),
    grounded: chunks.length > 0,
  };
}

/** Citations shown under an answer so a student can check the source. */
export interface Citation {
  title: string;
  sourceLabel: string;
  paperId: string | null;
  year: number | null;
}

export function toCitations(chunks: RetrievedChunk[]): Citation[] {
  const seen = new Set<string>();
  const citations: Citation[] = [];

  for (const chunk of chunks) {
    const key = `${chunk.sourceId}:${chunk.title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    citations.push({
      title: chunk.title,
      sourceLabel: chunk.sourceLabel,
      paperId: chunk.paperId,
      year: chunk.year,
    });
  }

  return citations;
}
