import 'server-only';
import type { BookmarkResourceType, Difficulty, LearningActivityType, Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { assertOwnership } from '@/lib/auth/session';
import { AppError, badRequest, conflict, notFound } from '@/lib/http/errors';
import { PUBLIC_PAPER_FILTER, evaluatePaperAccess } from '@/lib/content/rights';
import { scoreAttempt, type SubmittedAnswer } from './scoring';
import { toMasteryUpdate } from './mastery';
import {
  diagnoseTopics,
  secureTopics,
  weakTopics,
  type TopicAnswerRecord,
  type TopicDiagnosis,
} from './diagnosis';
import type { GeneratedPracticeOutcome, GeneratedGuideOutcome } from '@/lib/ai/tasks';

/**
 * Student learning records: practice sets, attempts, bookmarks, activity and
 * progress. Every read and write here is scoped to the calling user's id.
 */

// --- Activity ----------------------------------------------------------------

export async function recordActivity(params: {
  userId: string;
  activityType: LearningActivityType;
  label: string;
  resourceType?: string;
  resourceId?: string;
  subjectId?: string;
  score?: number;
  metadata?: Prisma.InputJsonValue;
  clientEventId?: string;
}): Promise<void> {
  try {
    await prisma.learningActivity.create({
      data: {
        userId: params.userId,
        activityType: params.activityType,
        label: params.label,
        resourceType: params.resourceType ?? null,
        resourceId: params.resourceId ?? null,
        subjectId: params.subjectId ?? null,
        score: params.score ?? null,
        metadata: params.metadata,
        clientEventId: params.clientEventId ?? null,
      },
    });
  } catch (error) {
    // A duplicate clientEventId means this event already synced — that is the
    // point of the idempotency key, so it is not an error.
    if (isUniqueViolation(error)) return;
    throw error;
  }
}

export async function listRecentActivity(userId: string, limit = 12) {
  return prisma.learningActivity.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      activityType: true,
      label: true,
      resourceType: true,
      resourceId: true,
      score: true,
      createdAt: true,
    },
  });
}

// --- Bookmarks ---------------------------------------------------------------

export async function addBookmark(params: {
  userId: string;
  resourceType: BookmarkResourceType;
  resourceId: string;
}) {
  // Confirm the resource exists and the student may actually see it, so a
  // bookmark cannot be used to probe for hidden ids.
  await assertResourceVisible(params.userId, params.resourceType, params.resourceId);

  try {
    return await prisma.bookmark.create({
      data: {
        userId: params.userId,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
      },
      select: { id: true, resourceType: true, resourceId: true, createdAt: true },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw conflict('You have already saved this.');
    }
    throw error;
  }
}

export async function removeBookmark(params: {
  userId: string;
  resourceType: BookmarkResourceType;
  resourceId: string;
}): Promise<void> {
  const result = await prisma.bookmark.deleteMany({
    where: {
      userId: params.userId,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
    },
  });
  if (result.count === 0) throw notFound('That saved item was not found.');
}

export async function listBookmarks(userId: string) {
  const bookmarks = await prisma.bookmark.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: { id: true, resourceType: true, resourceId: true, createdAt: true },
  });

  const paperIds = bookmarks.filter((b) => b.resourceType === 'PAPER').map((b) => b.resourceId);
  const guideIds = bookmarks
    .filter((b) => b.resourceType === 'STUDY_GUIDE')
    .map((b) => b.resourceId);

  const [papers, guides] = await Promise.all([
    paperIds.length > 0
      ? prisma.paper.findMany({
          where: { id: { in: paperIds }, ...PUBLIC_PAPER_FILTER },
          select: {
            id: true,
            title: true,
            year: true,
            paperNumber: true,
            exam: { select: { name: true, examType: true } },
            subject: { select: { name: true, slug: true } },
          },
        })
      : Promise.resolve([]),
    guideIds.length > 0
      ? prisma.studyGuide.findMany({
          // Ownership filter: another student's guide id yields nothing.
          where: { id: { in: guideIds }, userId },
          select: { id: true, title: true, createdAt: true, subject: { select: { name: true } } },
        })
      : Promise.resolve([]),
  ]);

  const paperMap = new Map(papers.map((paper) => [paper.id, paper]));
  const guideMap = new Map(guides.map((guide) => [guide.id, guide]));

  return bookmarks
    .map((bookmark) => {
      if (bookmark.resourceType === 'PAPER') {
        const paper = paperMap.get(bookmark.resourceId);
        if (!paper) return null;
        return {
          ...bookmark,
          title: paper.title,
          subtitle: `${paper.exam.name} · ${paper.subject.name} · ${paper.year}`,
          href: `/papers/${paper.id}`,
        };
      }
      if (bookmark.resourceType === 'STUDY_GUIDE') {
        const guide = guideMap.get(bookmark.resourceId);
        if (!guide) return null;
        return {
          ...bookmark,
          title: guide.title,
          subtitle: `Study guide · ${guide.subject.name}`,
          href: `/guides/${guide.id}`,
        };
      }
      return null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

export async function isBookmarked(params: {
  userId: string;
  resourceType: BookmarkResourceType;
  resourceId: string;
}): Promise<boolean> {
  const found = await prisma.bookmark.findUnique({
    where: {
      userId_resourceType_resourceId: {
        userId: params.userId,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
      },
    },
    select: { id: true },
  });
  return found !== null;
}

async function assertResourceVisible(
  userId: string,
  resourceType: BookmarkResourceType,
  resourceId: string,
): Promise<void> {
  switch (resourceType) {
    case 'PAPER': {
      const paper = await prisma.paper.findFirst({
        where: { id: resourceId, ...PUBLIC_PAPER_FILTER },
        select: { id: true },
      });
      if (!paper) throw notFound('That paper is not available.');
      return;
    }
    case 'STUDY_GUIDE': {
      const guide = await prisma.studyGuide.findUnique({
        where: { id: resourceId },
        select: { userId: true },
      });
      if (!guide) throw notFound('That study guide was not found.');
      assertOwnership(guide.userId, userId);
      return;
    }
    case 'PRACTICE_SET': {
      const set = await prisma.practiceSet.findUnique({
        where: { id: resourceId },
        select: { userId: true },
      });
      if (!set) throw notFound('That practice set was not found.');
      assertOwnership(set.userId, userId);
      return;
    }
    case 'TOPIC': {
      const topic = await prisma.topic.findUnique({
        where: { id: resourceId },
        select: { id: true },
      });
      if (!topic) throw notFound('That topic was not found.');
      return;
    }
  }
}

// --- Practice sets -----------------------------------------------------------

/**
 * Resolves the topic label the model attached to each question.
 *
 * The label is untrusted text. It is matched against the real topics for this
 * subject, case- and punctuation-insensitively, and anything that does not match
 * resolves to null. A generated name can therefore never create taxonomy or
 * attribute a question to a topic that does not exist — an unattributed question
 * is the safe failure, because it is merely absent from the diagnosis rather
 * than corrupting it.
 */
async function resolveQuestionTopics(subjectId: string): Promise<Map<string, string>> {
  const topics = await prisma.topic.findMany({
    where: { subjectId },
    select: { id: true, name: true },
  });

  const byName = new Map<string, string>();
  for (const topic of topics) {
    byName.set(normaliseTopicLabel(topic.name), topic.id);
  }
  return byName;
}

function normaliseTopicLabel(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export async function persistPracticeSet(params: {
  userId: string;
  outcome: GeneratedPracticeOutcome;
  difficulty: Difficulty;
}) {
  const { outcome } = params;

  if (!outcome.context.subjectId) throw badRequest('A subject is required.');

  const topicsByName = await resolveQuestionTopics(outcome.context.subjectId);

  return prisma.practiceSet.create({
    data: {
      userId: params.userId,
      examId: outcome.context.examId,
      subjectId: outcome.context.subjectId,
      topicId: outcome.context.topicId,
      title: outcome.set.title,
      difficulty: params.difficulty,
      status: 'READY',
      sourceType: 'AI',
      generationMeta: {
        provider: outcome.meta.provider,
        model: outcome.meta.model,
        promptVersion: outcome.meta.promptVersion,
        generatedAt: outcome.meta.generatedAt,
      },
      groundingMeta: {
        grounded: outcome.grounding.grounded,
        sources: outcome.grounding.sources.map((source) => ({
          title: source.title,
          label: source.sourceLabel,
        })),
      },
      questions: {
        create: outcome.set.questions.map((question, index) => ({
          position: index + 1,
          prompt: question.prompt,
          options: question.options,
          correctOption: question.correctOption,
          explanation: question.explanation,
          difficulty: question.difficulty,
          // A topic-scoped set is that topic by definition; otherwise fall back
          // to the model's tag, resolved against real rows.
          topicId:
            outcome.context.topicId ??
            (question.topic ? (topicsByName.get(normaliseTopicLabel(question.topic)) ?? null) : null),
        })),
      },
    },
    select: { id: true, title: true },
  });
}

/** Practice set with questions, WITHOUT the answer key — used to render a session. */
export async function getPracticeSetForAttempt(params: { userId: string; setId: string }) {
  const set = await prisma.practiceSet.findUnique({
    where: { id: params.setId },
    select: {
      id: true,
      userId: true,
      title: true,
      difficulty: true,
      status: true,
      sourceType: true,
      groundingMeta: true,
      subject: { select: { name: true, slug: true } },
      topic: { select: { name: true } },
      exam: { select: { name: true } },
      questions: {
        orderBy: { position: 'asc' },
        select: { id: true, position: true, prompt: true, options: true, difficulty: true },
      },
    },
  });

  if (!set) throw notFound('That practice set was not found.');
  assertOwnership(set.userId, params.userId);
  return set;
}

/** Full set including answers and explanations — only used after submission. */
export async function getPracticeSetWithAnswers(params: { userId: string; setId: string }) {
  const set = await prisma.practiceSet.findUnique({
    where: { id: params.setId },
    select: {
      id: true,
      userId: true,
      title: true,
      questions: {
        orderBy: { position: 'asc' },
        select: {
          id: true,
          position: true,
          prompt: true,
          options: true,
          correctOption: true,
          explanation: true,
        },
      },
    },
  });

  if (!set) throw notFound('That practice set was not found.');
  assertOwnership(set.userId, params.userId);
  return set;
}

export async function listPracticeSets(userId: string, limit = 20) {
  return prisma.practiceSet.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      title: true,
      difficulty: true,
      status: true,
      createdAt: true,
      subject: { select: { name: true } },
      topic: { select: { name: true } },
      _count: { select: { questions: true } },
      attempts: {
        orderBy: { startedAt: 'desc' },
        take: 1,
        select: { id: true, status: true, score: true, submittedAt: true },
      },
    },
  });
}

// --- Attempts ----------------------------------------------------------------

export async function startAttempt(params: {
  userId: string;
  setId: string;
  clientEventId?: string;
}) {
  const set = await prisma.practiceSet.findUnique({
    where: { id: params.setId },
    select: { id: true, userId: true, title: true, _count: { select: { questions: true } } },
  });

  if (!set) throw notFound('That practice set was not found.');
  assertOwnership(set.userId, params.userId);

  if (set._count.questions === 0) {
    throw badRequest('That practice set has no questions.');
  }

  // Resume an unfinished attempt rather than starting a second one
  // (SRS FR-LEARN-05).
  const existing = await prisma.quizAttempt.findFirst({
    where: { userId: params.userId, practiceSetId: set.id, status: 'IN_PROGRESS' },
    orderBy: { startedAt: 'desc' },
    select: { id: true, startedAt: true, totalQuestions: true },
  });

  if (existing) return { ...existing, resumed: true };

  const attempt = await prisma.quizAttempt.create({
    data: {
      userId: params.userId,
      practiceSetId: set.id,
      totalQuestions: set._count.questions,
      clientEventId: params.clientEventId ?? null,
    },
    select: { id: true, startedAt: true, totalQuestions: true },
  });

  await recordActivity({
    userId: params.userId,
    activityType: 'QUIZ_STARTED',
    label: `Started practice: ${set.title}`,
    resourceType: 'PRACTICE_SET',
    resourceId: set.id,
  });

  return { ...attempt, resumed: false };
}

/**
 * Marks and stores an attempt.
 *
 * The answer key is read from the database inside the same transaction, so a
 * client can only ever submit selections — never a score.
 */
export async function submitAttempt(params: {
  userId: string;
  attemptId: string;
  answers: SubmittedAnswer[];
}) {
  const attempt = await prisma.quizAttempt.findUnique({
    where: { id: params.attemptId },
    select: {
      id: true,
      userId: true,
      status: true,
      practiceSetId: true,
      practiceSet: {
        select: {
          title: true,
          subjectId: true,
          questions: {
            orderBy: { position: 'asc' },
            select: { id: true, correctOption: true },
          },
        },
      },
    },
  });

  if (!attempt) throw notFound('That attempt was not found.');
  assertOwnership(attempt.userId, params.userId);

  if (attempt.status === 'SUBMITTED') {
    throw conflict('This attempt has already been submitted.');
  }

  const answerKey = attempt.practiceSet.questions.map((question) => ({
    questionId: question.id,
    correctOption: question.correctOption,
  }));

  const result = scoreAttempt(answerKey, params.answers);

  await prisma.$transaction(async (tx) => {
    // The status read above is only a fast path. Claiming the attempt has to
    // happen inside the transaction and has to be conditional, or two concurrent
    // submissions both pass the check and the slower one overwrites a recorded
    // score. Marking is idempotent by replay, never by overwrite.
    const claimed = await tx.quizAttempt.updateMany({
      where: { id: attempt.id, status: 'IN_PROGRESS' },
      data: {
        status: 'SUBMITTED',
        score: result.score,
        correctCount: result.correctCount,
        submittedAt: new Date(),
      },
    });

    if (claimed.count === 0) {
      throw conflict('This attempt has already been submitted.');
    }

    await tx.quizAnswer.deleteMany({ where: { attemptId: attempt.id } });
    await tx.quizAnswer.createMany({
      data: result.markedAnswers.map((answer) => ({
        attemptId: attempt.id,
        practiceQuestionId: answer.questionId,
        selectedOption: answer.selectedOption,
        isCorrect: answer.isCorrect,
      })),
    });
  });

  // Mastery is recomputed after marking, not during it: the transaction above is
  // the thing that must not fail, and a diagnosis is derived data that can be
  // rebuilt from the answers at any time.
  await updateTopicMastery(params.userId).catch((error: unknown) => {
    // A failure here must not lose a student's score. Log and move on.
    console.error('Failed to update topic mastery', error);
  });

  await recordActivity({
    userId: params.userId,
    activityType: 'QUIZ_COMPLETED',
    label: `Completed practice: ${attempt.practiceSet.title}`,
    resourceType: 'PRACTICE_SET',
    resourceId: attempt.practiceSetId,
    subjectId: attempt.practiceSet.subjectId,
    score: result.score,
  });

  return { attemptId: attempt.id, ...result };
}

export async function getAttemptResults(params: { userId: string; attemptId: string }) {
  const attempt = await prisma.quizAttempt.findUnique({
    where: { id: params.attemptId },
    select: {
      id: true,
      userId: true,
      status: true,
      score: true,
      correctCount: true,
      totalQuestions: true,
      startedAt: true,
      submittedAt: true,
      practiceSet: {
        select: {
          id: true,
          title: true,
          sourceType: true,
          difficulty: true,
          subject: { select: { name: true, slug: true } },
          topic: { select: { name: true, slug: true } },
        },
      },
      answers: {
        select: {
          selectedOption: true,
          isCorrect: true,
          practiceQuestion: {
            select: {
              id: true,
              position: true,
              prompt: true,
              options: true,
              correctOption: true,
              explanation: true,
            },
          },
        },
      },
    },
  });

  if (!attempt) throw notFound('That attempt was not found.');
  assertOwnership(attempt.userId, params.userId);

  if (attempt.status !== 'SUBMITTED') {
    throw badRequest('That attempt has not been submitted yet.');
  }

  const answers = attempt.answers
    .filter((answer) => answer.practiceQuestion !== null)
    .sort((a, b) => (a.practiceQuestion!.position ?? 0) - (b.practiceQuestion!.position ?? 0));

  return { ...attempt, answers };
}

// --- Progress ----------------------------------------------------------------

export interface SubjectProgress {
  subjectName: string;
  subjectSlug: string;
  attempts: number;
  averageScore: number;
  bestScore: number;
}

/**
 * Basic progress derived only from evidence that actually exists
 * (SRS FR-LEARN-02). No predicted grades, no readiness score.
 */
export async function getProgress(userId: string) {
  const attempts = await prisma.quizAttempt.findMany({
    where: { userId, status: 'SUBMITTED' },
    orderBy: { submittedAt: 'desc' },
    select: {
      score: true,
      correctCount: true,
      totalQuestions: true,
      submittedAt: true,
      practiceSet: { select: { subject: { select: { name: true, slug: true } } } },
    },
  });

  const bySubject = new Map<string, { name: string; slug: string; scores: number[] }>();
  for (const attempt of attempts) {
    const subject = attempt.practiceSet.subject;
    const entry = bySubject.get(subject.slug) ?? { name: subject.name, slug: subject.slug, scores: [] };
    if (attempt.score !== null) entry.scores.push(attempt.score);
    bySubject.set(subject.slug, entry);
  }

  const subjects: SubjectProgress[] = [...bySubject.values()]
    .filter((entry) => entry.scores.length > 0)
    .map((entry) => ({
      subjectName: entry.name,
      subjectSlug: entry.slug,
      attempts: entry.scores.length,
      averageScore: Math.round(entry.scores.reduce((a, b) => a + b, 0) / entry.scores.length),
      bestScore: Math.max(...entry.scores),
    }))
    .sort((a, b) => b.attempts - a.attempts);

  const allScores = attempts.map((a) => a.score).filter((s): s is number => s !== null);

  const [savedCount, guideCount] = await Promise.all([
    prisma.bookmark.count({ where: { userId } }),
    prisma.studyGuide.count({ where: { userId } }),
  ]);

  return {
    totalAttempts: attempts.length,
    questionsAnswered: attempts.reduce((sum, a) => sum + a.totalQuestions, 0),
    questionsCorrect: attempts.reduce((sum, a) => sum + (a.correctCount ?? 0), 0),
    averageScore:
      allScores.length > 0
        ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length)
        : null,
    subjects,
    savedCount,
    guideCount,
    lastActiveAt: attempts[0]?.submittedAt ?? null,
  };
}

/**
 * Most recent answers read per assessment kind.
 *
 * The dashboard renders this on every visit, so the query has to be bounded —
 * an unbounded read grows with a student's whole history on a device and
 * connection that cannot afford it. 500 each is far more evidence than the
 * rules need (the trend window is 4) while capping the work.
 */
const DIAGNOSIS_ANSWER_LIMIT = 500;

/**
 * Every marked answer this student has given, flattened to topic level.
 *
 * Only answers whose question carries a topic can contribute — a question the
 * generator left unattributed is simply absent rather than lumped somewhere
 * misleading. Ordered oldest first so the trend comparison reads naturally.
 */
export async function getTopicDiagnosis(userId: string): Promise<TopicDiagnosis[]> {
  const topicSelect = {
    select: {
      id: true,
      name: true,
      slug: true,
      subject: { select: { name: true, slug: true } },
    },
  } as const;

  // Both assessment kinds count. A sat mock examination is better evidence than
  // an AI-generated quiz, so excluding it would mean diagnosing a student from
  // the weaker of the two sources.
  const [practice, mock] = await Promise.all([
    prisma.quizAnswer.findMany({
      where: {
        attempt: { userId, status: 'SUBMITTED' },
        practiceQuestion: { topicId: { not: null } },
      },
      orderBy: { answeredAt: 'desc' },
      take: DIAGNOSIS_ANSWER_LIMIT,
      select: {
        isCorrect: true,
        answeredAt: true,
        practiceQuestion: { select: { topic: topicSelect } },
      },
    }),
    prisma.examAnswer.findMany({
      where: {
        attempt: { userId, status: 'SUBMITTED' },
        question: { topicId: { not: null } },
        // Short answers await a human marker; an unmarked answer is not evidence.
        isCorrect: { not: null },
      },
      orderBy: { updatedAt: 'desc' },
      take: DIAGNOSIS_ANSWER_LIMIT,
      select: {
        isCorrect: true,
        updatedAt: true,
        question: { select: { topic: topicSelect } },
      },
    }),
  ]);

  type TopicRow = {
    id: string;
    name: string;
    slug: string;
    subject: { name: string; slug: string };
  };

  const records: TopicAnswerRecord[] = [];

  const push = (topic: TopicRow | null, isCorrect: boolean, answeredAt: Date) => {
    if (!topic) return;
    records.push({
      topicId: topic.id,
      topicName: topic.name,
      topicSlug: topic.slug,
      subjectName: topic.subject.name,
      subjectSlug: topic.subject.slug,
      isCorrect,
      answeredAt,
    });
  };

  for (const answer of practice) {
    push(answer.practiceQuestion?.topic ?? null, answer.isCorrect, answer.answeredAt);
  }
  for (const answer of mock) {
    push(answer.question.topic, answer.isCorrect ?? false, answer.updatedAt);
  }

  return diagnoseTopics(records);
}

/**
 * Recomputes and stores this student's topic mastery.
 *
 * Called after an attempt is marked. The diagnosis stays the single source of the
 * rules; this persists its output so the schedule has something to remember and
 * the dashboard is not recomputing a whole history on every render.
 */
export async function updateTopicMastery(userId: string, now: Date = new Date()): Promise<number> {
  const diagnosis = await getTopicDiagnosis(userId);
  if (diagnosis.length === 0) return 0;

  const existing = await prisma.topicMastery.findMany({
    where: { userId },
    select: { topicId: true, reviewStreak: true },
  });
  const streaks = new Map(existing.map((row) => [row.topicId, row.reviewStreak]));

  for (const topic of diagnosis) {
    const update = toMasteryUpdate(topic, streaks.get(topic.topicId) ?? 0, now);
    await prisma.topicMastery.upsert({
      where: { userId_topicId: { userId, topicId: topic.topicId } },
      create: { userId, ...update },
      update,
    });
  }

  return diagnosis.length;
}

/**
 * Topics whose review is due, soonest first.
 *
 * Retired topics have a null `nextReviewAt` and are therefore absent rather than
 * scheduled far in the future — a queue should contain what to do, not everything
 * that was ever learned.
 */
export async function listDueReviews(userId: string, now: Date = new Date(), limit = 5) {
  return prisma.topicMastery.findMany({
    where: { userId, nextReviewAt: { not: null, lte: now } },
    orderBy: { nextReviewAt: 'asc' },
    take: limit,
    select: {
      topicId: true,
      masteryScore: true,
      rawAccuracy: true,
      standing: true,
      nextReviewAt: true,
      attemptsCount: true,
      topic: {
        select: { name: true, slug: true, subject: { select: { name: true, slug: true } } },
      },
    },
  });
}

/** The whole mastery grid, for the heat map. Weakest first. */
export async function listTopicMastery(userId: string) {
  return prisma.topicMastery.findMany({
    where: { userId },
    orderBy: { masteryScore: 'asc' },
    select: {
      topicId: true,
      masteryScore: true,
      rawAccuracy: true,
      standing: true,
      attemptsCount: true,
      correctCount: true,
      nextReviewAt: true,
      lastAttemptedAt: true,
      topic: {
        select: { name: true, slug: true, subject: { select: { name: true, slug: true } } },
      },
    },
  });
}

/**
 * Every question this student has got wrong, newest first, grouped by topic.
 *
 * Always revisitable: a mistake is the most useful thing a student owns and it
 * should not scroll out of reach behind the attempt it happened in.
 */
export async function listMistakes(userId: string, limit = 100) {
  const answers = await prisma.quizAnswer.findMany({
    where: { attempt: { userId, status: 'SUBMITTED' }, isCorrect: false },
    orderBy: { answeredAt: 'desc' },
    take: limit,
    select: {
      id: true,
      selectedOption: true,
      answeredAt: true,
      confidenceBefore: true,
      attemptId: true,
      practiceQuestion: {
        select: {
          id: true,
          prompt: true,
          correctOption: true,
          explanation: true,
          options: true,
          topic: {
            select: { name: true, slug: true, subject: { select: { name: true, slug: true } } },
          },
        },
      },
    },
  });

  // Group by topic so a student sees a pattern rather than a list of incidents.
  const groups = new Map<
    string,
    { topicName: string; topicSlug: string; subjectName: string; subjectSlug: string; items: typeof answers }
  >();

  for (const answer of answers) {
    const topic = answer.practiceQuestion?.topic;
    const key = topic?.slug ?? 'untagged';
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(answer);
      continue;
    }
    groups.set(key, {
      topicName: topic?.name ?? 'Not tagged to a topic',
      topicSlug: topic?.slug ?? '',
      subjectName: topic?.subject.name ?? '',
      subjectSlug: topic?.subject.slug ?? '',
      items: [answer],
    });
  }

  return [...groups.values()].sort((a, b) => b.items.length - a.items.length);
}

// --- Dashboard ---------------------------------------------------------------

/**
 * Everything the student dashboard shows, in one pass.
 *
 * Deliberately derived only from records the student actually created. There is
 * no predicted grade, no readiness score and no streak counter: the PRD rules
 * the first two out, and the safeguarding section rules out manipulative
 * engagement patterns for an audience that includes children.
 */
export async function getDashboard(userId: string) {
  const [unfinished, progress, activity, bookmarkCount, guides, lastPaper] = await Promise.all([
    // An in-progress attempt is the single most useful thing to offer first.
    prisma.quizAttempt.findFirst({
      where: { userId, status: 'IN_PROGRESS' },
      orderBy: { startedAt: 'desc' },
      select: {
        id: true,
        startedAt: true,
        totalQuestions: true,
        practiceSet: {
          select: {
            id: true,
            title: true,
            subject: { select: { name: true, slug: true } },
            topic: { select: { name: true } },
          },
        },
      },
    }),
    getProgress(userId),
    listRecentActivity(userId, 6),
    prisma.bookmark.count({ where: { userId } }),
    listStudyGuides(userId, 3),
    prisma.learningActivity.findFirst({
      where: { userId, activityType: 'PAPER_VIEWED', resourceId: { not: null } },
      orderBy: { createdAt: 'desc' },
      select: { resourceId: true, label: true, createdAt: true },
    }),
  ]);

  // Resolve the last paper only if it is still publicly listable — a withdrawn
  // paper must not reappear through the dashboard.
  const lastPaperRecord = lastPaper?.resourceId
    ? await prisma.paper.findFirst({
        where: { id: lastPaper.resourceId, ...PUBLIC_PAPER_FILTER },
        select: {
          id: true,
          year: true,
          paperNumber: true,
          exam: { select: { name: true, examType: true } },
          subject: { select: { name: true } },
        },
      })
    : null;

  // Diagnosis is per topic, not per subject: "quadratic equations" is something
  // a student can act on this evening, "Mathematics" is not. Both lists are
  // evidence-gated — a topic with too few answers appears in neither.
  const diagnosis = await getTopicDiagnosis(userId);
  const needsWork = weakTopics(diagnosis, 3);
  const strongest = secureTopics(diagnosis, 3);

  return {
    unfinished,
    lastPaper: lastPaperRecord,
    progress,
    activity,
    bookmarkCount,
    guides,
    needsWork,
    strongest,
    /** Full per-topic breakdown, weakest first. */
    diagnosis,
    /** True until the student has done anything at all — drives the first-run view. */
    isNew:
      progress.totalAttempts === 0 &&
      activity.length === 0 &&
      bookmarkCount === 0 &&
      guides.length === 0,
  };
}

// --- Study guides ------------------------------------------------------------

export async function persistStudyGuide(params: {
  userId: string;
  outcome: GeneratedGuideOutcome;
}) {
  const { outcome } = params;
  if (!outcome.context.subjectId) throw badRequest('A subject is required.');

  const guide = await prisma.studyGuide.create({
    data: {
      userId: params.userId,
      subjectId: outcome.context.subjectId,
      topicId: outcome.context.topicId,
      title: outcome.guide.title,
      content: {
        summary: outcome.guide.summary,
        sections: outcome.guide.sections,
        keyPoints: outcome.guide.keyPoints,
        commonMistakes: outcome.guide.commonMistakes,
        practicePrompts: outcome.guide.practicePrompts,
      },
      sourceType: 'AI',
      generationMeta: {
        provider: outcome.meta.provider,
        model: outcome.meta.model,
        promptVersion: outcome.meta.promptVersion,
        generatedAt: outcome.meta.generatedAt,
      },
      groundingMeta: {
        grounded: outcome.grounding.grounded,
        sources: outcome.grounding.sources.map((s) => ({ title: s.title, label: s.sourceLabel })),
      },
    },
    select: { id: true, title: true },
  });

  await recordActivity({
    userId: params.userId,
    activityType: 'STUDY_GUIDE_CREATED',
    label: `Created study guide: ${guide.title}`,
    resourceType: 'STUDY_GUIDE',
    resourceId: guide.id,
    subjectId: outcome.context.subjectId,
  });

  return guide;
}

export async function getStudyGuide(params: { userId: string; guideId: string }) {
  const guide = await prisma.studyGuide.findUnique({
    where: { id: params.guideId },
    select: {
      id: true,
      userId: true,
      title: true,
      content: true,
      sourceType: true,
      generationMeta: true,
      groundingMeta: true,
      createdAt: true,
      subject: { select: { name: true, slug: true } },
      topic: { select: { name: true, slug: true } },
    },
  });

  if (!guide) throw notFound('That study guide was not found.');
  assertOwnership(guide.userId, params.userId);
  return guide;
}

/** Null-returning variant so pages can call notFound() on the straight path. */
export async function findStudyGuide(params: { userId: string; guideId: string }) {
  try {
    return await getStudyGuide(params);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) return null;
    throw error;
  }
}

export async function findPracticeSetForAttempt(params: { userId: string; setId: string }) {
  try {
    return await getPracticeSetForAttempt(params);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) return null;
    throw error;
  }
}

export async function findAttemptResults(params: { userId: string; attemptId: string }) {
  try {
    return await getAttemptResults(params);
  } catch (error) {
    if (error instanceof AppError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}

export async function listStudyGuides(userId: string, limit = 20) {
  return prisma.studyGuide.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      title: true,
      createdAt: true,
      subject: { select: { name: true } },
      topic: { select: { name: true } },
    },
  });
}

// --- Paper access logging ----------------------------------------------------

export async function recordPaperView(params: { userId: string; paperId: string }) {
  const paper = await prisma.paper.findFirst({
    where: { id: params.paperId, ...PUBLIC_PAPER_FILTER },
    select: {
      id: true,
      title: true,
      subjectId: true,
      publicationStatus: true,
      verificationStatus: true,
      rightsStatus: true,
      distributionMode: true,
    },
  });
  if (!paper) return;
  if (!evaluatePaperAccess(paper).canView) return;

  await recordActivity({
    userId: params.userId,
    activityType: 'PAPER_VIEWED',
    label: `Opened ${paper.title}`,
    resourceType: 'PAPER',
    resourceId: paper.id,
    subjectId: paper.subjectId,
  });
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}
