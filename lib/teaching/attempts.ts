import 'server-only';
import { createHash } from 'node:crypto';
import type { ExamAttemptStatus } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { badRequest, conflict, forbidden, notFound } from '@/lib/http/errors';
import { requireUser, type SessionUser } from '@/lib/auth/session';
import { mockExamAvailability } from './authorization';
import { computeDueAt, gradeExamAttempt, hasExpired, type GradableQuestion } from './grading';
import type { SubmittedExamAnswer } from './grading';

/**
 * Sitting a mock examination, from the student's side.
 *
 * The security shape of this module is the point of it:
 *
 *  - Eligibility is a join, not a flag. A student reaches an examination only
 *    through assignment → class → enrolment, so a mock exam id from another
 *    school (or another class) resolves to nothing.
 *  - The deadline is computed here and stored. Nothing the client sends can
 *    move it, and a submission arriving after it is recorded as auto-submitted
 *    rather than accepted as an on-time hand-in.
 *  - The answer key never leaves the server. The runner payload is built by an
 *    explicit select that omits `correctOption`.
 */

export interface EligibleExam {
  id: string;
  title: string;
  subjectName: string;
  durationMinutes: number;
  opensAt: Date | null;
  closesAt: Date | null;
  status: string;
  questionCount: number;
  attempt: { id: string; status: ExamAttemptStatus; dueAt: Date | null } | null;
  available: { open: boolean; reason: string };
}

/** Where clause for "assigned to a class this student is enrolled in". */
function assignedToStudent(userId: string) {
  return {
    assignments: {
      some: { class: { enrolments: { some: { userId } } } },
    },
  };
}

export async function listExamsForStudent(userId: string): Promise<EligibleExam[]> {
  const exams = await prisma.mockExam.findMany({
    where: {
      ...assignedToStudent(userId),
      // A draft is not an examination a student should know exists.
      status: { in: ['SCHEDULED', 'OPEN', 'CLOSED'] },
    },
    orderBy: [{ opensAt: 'asc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      title: true,
      status: true,
      durationMinutes: true,
      opensAt: true,
      closesAt: true,
      subject: { select: { name: true } },
      _count: { select: { questions: true } },
      attempts: {
        where: { userId },
        select: { id: true, status: true, dueAt: true },
        take: 1,
      },
    },
  });

  return exams.map((exam) => ({
    id: exam.id,
    title: exam.title,
    subjectName: exam.subject.name,
    durationMinutes: exam.durationMinutes,
    opensAt: exam.opensAt,
    closesAt: exam.closesAt,
    status: exam.status,
    questionCount: exam._count.questions,
    attempt: exam.attempts[0] ?? null,
    available: mockExamAvailability(exam),
  }));
}

/** Loads an examination this student is actually entitled to sit, or 404s. */
async function requireEligibleExam(userId: string, mockExamId: string) {
  const exam = await prisma.mockExam.findFirst({
    where: { id: mockExamId, ...assignedToStudent(userId) },
    select: {
      id: true,
      title: true,
      instructions: true,
      status: true,
      durationMinutes: true,
      opensAt: true,
      closesAt: true,
      shuffleQuestions: true,
      subject: { select: { name: true } },
      questions: {
        orderBy: { position: 'asc' },
        // No correctOption: the answer key is not part of any student payload.
        select: { id: true, position: true, type: true, prompt: true, options: true, marks: true },
      },
    },
  });

  if (!exam) throw notFound('That examination is not available to you.');
  return exam;
}

/**
 * Starts, or resumes, this student's single attempt.
 *
 * The unique (mockExamId, userId) index makes a second attempt impossible, so a
 * double-submitted start form resumes rather than restarting a countdown.
 */
export async function startAttempt(params: { user: SessionUser; mockExamId: string }) {
  const exam = await requireEligibleExam(params.user.id, params.mockExamId);

  const existing = await prisma.examAttempt.findUnique({
    where: { mockExamId_userId: { mockExamId: exam.id, userId: params.user.id } },
    select: { id: true, status: true },
  });

  if (existing) {
    if (existing.status === 'SUBMITTED' || existing.status === 'AUTO_SUBMITTED') {
      throw conflict('You have already sat this examination.');
    }
    return { attemptId: existing.id, resumed: true };
  }

  const availability = mockExamAvailability(exam);
  if (!availability.open) throw forbidden(availability.reason);

  if (exam.questions.length === 0) {
    throw badRequest('This examination has no questions yet.');
  }

  const startedAt = new Date();
  const attempt = await prisma.examAttempt.create({
    data: {
      mockExamId: exam.id,
      userId: params.user.id,
      status: 'IN_PROGRESS',
      startedAt,
      // Server-computed and stored: the countdown the client renders is a view
      // of this value, never the origin of it.
      dueAt: computeDueAt({
        startedAt,
        durationMinutes: exam.durationMinutes,
        closesAt: exam.closesAt,
      }),
      totalMarks: exam.questions.reduce((sum, question) => sum + question.marks, 0),
    },
    select: { id: true },
  });

  return { attemptId: attempt.id, resumed: false };
}

/**
 * Deterministic per-student question order.
 *
 * Seeded from the attempt id so the order is stable across reloads and across
 * the submit path — a student must not see question 3 become question 7 when
 * their connection drops.
 */
function shuffleForAttempt<T extends { id: string }>(items: T[], attemptId: string): T[] {
  return [...items]
    .map((item) => ({
      item,
      rank: createHash('sha256').update(`${attemptId}:${item.id}`).digest('hex'),
    }))
    .sort((a, b) => a.rank.localeCompare(b.rank))
    .map((entry) => entry.item);
}

/** Everything the runner screen needs. Never includes the answer key. */
export async function getAttemptForRunner(params: { user: SessionUser; attemptId: string }) {
  const attempt = await prisma.examAttempt.findFirst({
    where: { id: params.attemptId, userId: params.user.id },
    select: {
      id: true,
      status: true,
      startedAt: true,
      dueAt: true,
      submittedAt: true,
      mockExamId: true,
      answers: { select: { questionId: true, selectedOption: true, answerText: true } },
    },
  });

  if (!attempt) throw notFound('That attempt was not found.');

  const exam = await requireEligibleExam(params.user.id, attempt.mockExamId);

  const questions = exam.shuffleQuestions
    ? shuffleForAttempt(exam.questions, attempt.id)
    : exam.questions;

  const saved = new Map(attempt.answers.map((answer) => [answer.questionId, answer]));

  return {
    attempt: {
      id: attempt.id,
      status: attempt.status,
      startedAt: attempt.startedAt,
      dueAt: attempt.dueAt,
      submittedAt: attempt.submittedAt,
      expired: attempt.dueAt ? hasExpired(attempt.dueAt) : false,
    },
    exam: {
      id: exam.id,
      title: exam.title,
      instructions: exam.instructions,
      subjectName: exam.subject.name,
      durationMinutes: exam.durationMinutes,
      totalMarks: exam.questions.reduce((sum, question) => sum + question.marks, 0),
    },
    questions: questions.map((question, index) => ({
      id: question.id,
      /** Display number in this student's order, not the stored position. */
      number: index + 1,
      type: question.type,
      prompt: question.prompt,
      marks: question.marks,
      options: question.options,
      selectedOption: saved.get(question.id)?.selectedOption ?? null,
      answerText: saved.get(question.id)?.answerText ?? null,
    })),
  };
}

/** Loads an attempt that is genuinely still open for writing. */
async function requireWritableAttempt(userId: string, attemptId: string) {
  const attempt = await prisma.examAttempt.findFirst({
    where: { id: attemptId, userId },
    select: { id: true, status: true, dueAt: true, mockExamId: true },
  });

  if (!attempt) throw notFound('That attempt was not found.');
  if (attempt.status !== 'IN_PROGRESS') {
    throw conflict('This attempt has already been handed in.');
  }
  return attempt;
}

/**
 * Autosave for one question.
 *
 * Writes are refused once the deadline has passed, so a client that keeps
 * saving after its countdown hits zero cannot keep working.
 */
export async function saveAnswer(params: {
  user: SessionUser;
  attemptId: string;
  questionId: string;
  selectedOption?: string | null;
  answerText?: string | null;
}) {
  const attempt = await requireWritableAttempt(params.user.id, params.attemptId);

  if (attempt.dueAt && hasExpired(attempt.dueAt)) {
    throw conflict('Your time for this examination has run out.');
  }

  // The question must belong to this attempt's paper.
  const question = await prisma.mockExamQuestion.findFirst({
    where: { id: params.questionId, mockExamId: attempt.mockExamId },
    select: { id: true, type: true },
  });
  if (!question) throw notFound('That question is not part of this examination.');

  const selectedOption = question.type === 'OBJECTIVE' ? (params.selectedOption ?? null) : null;
  const answerText = question.type === 'OBJECTIVE' ? null : (params.answerText ?? null);

  await prisma.examAnswer.upsert({
    where: { attemptId_questionId: { attemptId: attempt.id, questionId: question.id } },
    create: { attemptId: attempt.id, questionId: question.id, selectedOption, answerText },
    update: { selectedOption, answerText },
  });
}

/**
 * Hands in an attempt and grades the objective questions.
 *
 * The answer key is read here, inside the same call, so a client only ever
 * supplies selections. A submission that arrives after the deadline is stored
 * as AUTO_SUBMITTED — the work still counts, but the record is honest about
 * when it arrived.
 */
export async function submitAttempt(params: {
  user: SessionUser;
  attemptId: string;
  answers?: SubmittedExamAnswer[];
}) {
  const attempt = await requireWritableAttempt(params.user.id, params.attemptId);

  // Any answers sent with the submission are saved first, then everything is
  // graded from the database, so the two paths cannot disagree.
  if (params.answers?.length) {
    const late = attempt.dueAt ? hasExpired(attempt.dueAt) : false;
    if (!late) {
      for (const answer of params.answers) {
        await saveAnswer({
          user: params.user,
          attemptId: attempt.id,
          questionId: answer.questionId,
          selectedOption: answer.selectedOption,
          answerText: answer.answerText,
        });
      }
    }
  }

  return finaliseAttempt(attempt.id);
}

/**
 * Grades and closes one attempt. Shared by the student's own submission and by
 * `closeExpiredAttempts`, so an abandoned sitting is marked exactly as a
 * handed-in one is.
 */
async function finaliseAttempt(attemptId: string) {
  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
    select: {
      id: true,
      status: true,
      dueAt: true,
      mockExam: {
        select: {
          questions: {
            orderBy: { position: 'asc' },
            select: { id: true, type: true, correctOption: true, marks: true },
          },
        },
      },
      answers: { select: { questionId: true, selectedOption: true, answerText: true } },
    },
  });

  if (!attempt) throw notFound('That attempt was not found.');
  if (attempt.status !== 'IN_PROGRESS') {
    throw conflict('This attempt has already been handed in.');
  }

  const questions: GradableQuestion[] = attempt.mockExam.questions;
  const result = gradeExamAttempt(questions, attempt.answers);

  const late = attempt.dueAt ? hasExpired(attempt.dueAt) : false;

  await prisma.$transaction([
    ...result.answers.map((answer) =>
      prisma.examAnswer.upsert({
        where: { attemptId_questionId: { attemptId: attempt.id, questionId: answer.questionId } },
        create: {
          attemptId: attempt.id,
          questionId: answer.questionId,
          selectedOption: answer.selectedOption,
          answerText: answer.answerText,
          isCorrect: answer.isCorrect,
          awardedMarks: answer.awardedMarks,
        },
        update: { isCorrect: answer.isCorrect, awardedMarks: answer.awardedMarks },
      }),
    ),
    prisma.examAttempt.update({
      where: { id: attempt.id },
      data: {
        status: late ? 'AUTO_SUBMITTED' : 'SUBMITTED',
        submittedAt: new Date(),
        objectiveScore: result.objectiveScore,
        totalMarks: result.totalMarks,
      },
    }),
  ]);

  return { attemptId: attempt.id, ...result, autoSubmitted: late };
}

/**
 * Closes attempts whose time has run out.
 *
 * A student who closes the tab never submits, so without this their work would
 * sit IN_PROGRESS for ever and never reach the teacher's results. Called when a
 * teacher opens the results screen, which is the moment it matters.
 */
export async function closeExpiredAttempts(mockExamId: string): Promise<number> {
  const expired = await prisma.examAttempt.findMany({
    where: {
      mockExamId,
      status: 'IN_PROGRESS',
      dueAt: { lte: new Date() },
    },
    select: { id: true },
  });

  let closed = 0;
  for (const attempt of expired) {
    try {
      await finaliseAttempt(attempt.id);
      closed += 1;
    } catch {
      // Another request finalised it first; that is the desired end state.
    }
  }
  return closed;
}

export async function recordIntegritySignal(params: {
  attemptId: string;
  signal:
    | 'TAB_HIDDEN'
    | 'TAB_VISIBLE'
    | 'WINDOW_BLUR'
    | 'WINDOW_FOCUS'
    | 'PASTE'
    | 'RECONNECTED';
  occurredAt: Date;
}): Promise<void> {
  const user = await requireUser();

  const attempt = await prisma.examAttempt.findFirst({
    where: { id: params.attemptId, userId: user.id },
    select: { id: true, status: true },
  });
  if (!attempt || attempt.status !== 'IN_PROGRESS') return;

  await prisma.integrityEvent.create({
    data: { attemptId: attempt.id, signal: params.signal, occurredAt: params.occurredAt },
  });
}

/**
 * Finalises one attempt if its deadline has passed. Safe to call repeatedly.
 *
 * A student who closes the tab never submits, so their paper is graded the next
 * time anyone looks at it — either here, when they open their own result, or in
 * `closeExpiredAttempts` when the teacher opens the results screen.
 */
export async function finaliseIfExpired(attemptId: string): Promise<void> {
  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
    select: { id: true, status: true, dueAt: true },
  });

  if (!attempt || attempt.status !== 'IN_PROGRESS') return;
  if (!attempt.dueAt || !hasExpired(attempt.dueAt)) return;

  try {
    await finaliseAttempt(attempt.id);
  } catch {
    // Another request finalised it first; that is the desired end state.
  }
}

/** A student's own result. Shown only once the attempt is in. */
export async function getStudentResult(params: { user: SessionUser; attemptId: string }) {
  // Ownership is established before anything is written, so this cannot be used
  // to act on someone else's attempt.
  const owned = await prisma.examAttempt.findFirst({
    where: { id: params.attemptId, userId: params.user.id },
    select: { id: true },
  });
  if (!owned) throw notFound('That attempt was not found.');

  await finaliseIfExpired(owned.id);

  const attempt = await prisma.examAttempt.findFirst({
    where: { id: params.attemptId, userId: params.user.id },
    select: {
      id: true,
      status: true,
      submittedAt: true,
      objectiveScore: true,
      totalMarks: true,
      mockExam: {
        select: {
          id: true,
          title: true,
          status: true,
          subject: { select: { name: true } },
          questions: {
            orderBy: { position: 'asc' },
            select: { id: true, position: true, type: true, prompt: true, marks: true },
          },
        },
      },
      answers: {
        select: { questionId: true, selectedOption: true, answerText: true, isCorrect: true, awardedMarks: true },
      },
    },
  });

  if (!attempt) throw notFound('That attempt was not found.');
  if (attempt.status === 'NOT_STARTED' || attempt.status === 'IN_PROGRESS') {
    throw badRequest('You have not handed this examination in yet.');
  }

  const byQuestion = new Map(attempt.answers.map((answer) => [answer.questionId, answer]));

  const awaitingMarking = attempt.mockExam.questions.filter((question) => {
    const answer = byQuestion.get(question.id);
    return !answer || answer.awardedMarks === null;
  }).length;

  // Marks are withheld until the examination itself is closed. While a sitting
  // is still open, releasing per-question correctness to the first student to
  // finish would hand the paper to everyone still working.
  const resultsReleased =
    attempt.mockExam.status === 'CLOSED' || attempt.mockExam.status === 'ARCHIVED';

  return {
    ...attempt,
    resultsReleased,
    objectiveScore: resultsReleased ? attempt.objectiveScore : null,
    awaitingMarking,
    questions: attempt.mockExam.questions.map((question) => ({
      ...question,
      answer: resultsReleased ? (byQuestion.get(question.id) ?? null) : null,
    })),
  };
}
