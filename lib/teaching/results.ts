import 'server-only';
import { prisma } from '@/lib/db/prisma';
import { notFound } from '@/lib/http/errors';
import type { TeachingContext } from './authorization';
import { closeExpiredAttempts } from './attempts';
import { objectivePercentage } from './grading';

/**
 * Results reporting for a teacher.
 *
 * Two deliberate choices, both from the PRD:
 *
 *  - Integrity signals are reported as counts a teacher interprets, never as a
 *    verdict. Nothing here labels a student as having cheated.
 *  - A question-level breakdown is offered because it is the part that changes
 *    teaching: "eleven of thirty missed question 4" is actionable in a way a
 *    class average is not.
 */

export interface StudentResultRow {
  attemptId: string | null;
  userId: string;
  displayName: string;
  status: string;
  submittedAt: Date | null;
  objectiveScore: number | null;
  objectiveMarksAvailable: number;
  percentage: number | null;
  awaitingMarking: number;
  integritySignals: number;
}

export async function getExamResults(params: { context: TeachingContext; mockExamId: string }) {
  const exam = await prisma.mockExam.findFirst({
    where: { id: params.mockExamId, schoolId: params.context.schoolId },
    select: {
      id: true,
      title: true,
      status: true,
      durationMinutes: true,
      subject: { select: { name: true } },
      questions: {
        orderBy: { position: 'asc' },
        select: { id: true, position: true, type: true, prompt: true, marks: true, correctOption: true },
      },
      assignments: {
        select: {
          class: {
            select: {
              id: true,
              name: true,
              enrolments: {
                select: { user: { select: { id: true, displayName: true } } },
              },
            },
          },
        },
      },
    },
  });

  if (!exam) throw notFound('That mock examination was not found.');

  // Anyone whose time ran out without handing in is closed off first, so the
  // teacher is not looking at a screen full of permanently "in progress" rows.
  await closeExpiredAttempts(exam.id);

  const attempts = await prisma.examAttempt.findMany({
    where: { mockExamId: exam.id },
    select: {
      id: true,
      userId: true,
      status: true,
      submittedAt: true,
      objectiveScore: true,
      user: { select: { displayName: true } },
      answers: {
        select: { questionId: true, selectedOption: true, isCorrect: true, awardedMarks: true },
      },
      _count: { select: { integrityEvents: true } },
    },
  });

  const objectiveMarksAvailable = exam.questions
    .filter((question) => question.type === 'OBJECTIVE' && question.correctOption !== null)
    .reduce((sum, question) => sum + question.marks, 0);

  const attemptByUser = new Map(attempts.map((attempt) => [attempt.userId, attempt]));

  // Every enrolled student appears, including those who never started — a
  // missing sitting is the most important thing on this screen.
  const roster = new Map<string, string>();
  for (const assignment of exam.assignments) {
    for (const enrolment of assignment.class.enrolments) {
      roster.set(enrolment.user.id, enrolment.user.displayName);
    }
  }

  const students: StudentResultRow[] = [...roster.entries()]
    .map(([userId, displayName]) => {
      const attempt = attemptByUser.get(userId);

      if (!attempt) {
        return {
          attemptId: null,
          userId,
          displayName,
          status: 'NOT_STARTED',
          submittedAt: null,
          objectiveScore: null,
          objectiveMarksAvailable,
          percentage: null,
          awaitingMarking: 0,
          integritySignals: 0,
        };
      }

      const graded = attempt.status === 'SUBMITTED' || attempt.status === 'AUTO_SUBMITTED';

      return {
        attemptId: attempt.id,
        userId,
        displayName,
        status: attempt.status,
        submittedAt: attempt.submittedAt,
        objectiveScore: graded ? attempt.objectiveScore : null,
        objectiveMarksAvailable,
        percentage:
          graded && attempt.objectiveScore !== null
            ? objectivePercentage({
                objectiveScore: attempt.objectiveScore,
                objectiveMarksAvailable,
              })
            : null,
        awaitingMarking: attempt.answers.filter((answer) => answer.awardedMarks === null).length,
        integritySignals: attempt._count.integrityEvents,
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  const scored = students
    .map((student) => student.percentage)
    .filter((value): value is number => value !== null);

  // Per-question difficulty, across submitted attempts only.
  const submittedAttempts = attempts.filter(
    (attempt) => attempt.status === 'SUBMITTED' || attempt.status === 'AUTO_SUBMITTED',
  );

  const questions = exam.questions.map((question) => {
    const answers = submittedAttempts
      .map((attempt) => attempt.answers.find((answer) => answer.questionId === question.id))
      .filter((answer): answer is NonNullable<typeof answer> => answer !== undefined);

    const marked = answers.filter((answer) => answer.isCorrect !== null);
    const correct = marked.filter((answer) => answer.isCorrect === true).length;

    return {
      id: question.id,
      position: question.position,
      type: question.type,
      prompt: question.prompt,
      marks: question.marks,
      answered: answers.filter(
        (answer) => answer.selectedOption !== null || answer.awardedMarks !== null,
      ).length,
      correct,
      marked: marked.length,
      correctRate: marked.length > 0 ? Math.round((correct / marked.length) * 100) : null,
    };
  });

  return {
    exam: {
      id: exam.id,
      title: exam.title,
      status: exam.status,
      subjectName: exam.subject.name,
      durationMinutes: exam.durationMinutes,
      objectiveMarksAvailable,
      totalMarks: exam.questions.reduce((sum, question) => sum + question.marks, 0),
    },
    students,
    questions,
    summary: {
      enrolled: students.length,
      started: students.filter((student) => student.status !== 'NOT_STARTED').length,
      submitted: students.filter(
        (student) => student.status === 'SUBMITTED' || student.status === 'AUTO_SUBMITTED',
      ).length,
      notStarted: students.filter((student) => student.status === 'NOT_STARTED').length,
      averagePercentage:
        scored.length > 0
          ? Math.round(scored.reduce((sum, value) => sum + value, 0) / scored.length)
          : null,
      awaitingMarking: students.reduce((sum, student) => sum + student.awaitingMarking, 0),
    },
  };
}

/** One student's script, for marking short answers and reading integrity signals. */
export async function getAttemptForTeacher(params: {
  context: TeachingContext;
  attemptId: string;
}) {
  const attempt = await prisma.examAttempt.findFirst({
    where: { id: params.attemptId, mockExam: { schoolId: params.context.schoolId } },
    select: {
      id: true,
      status: true,
      startedAt: true,
      submittedAt: true,
      objectiveScore: true,
      totalMarks: true,
      user: { select: { id: true, displayName: true } },
      mockExam: {
        select: {
          id: true,
          title: true,
          subject: { select: { name: true } },
          questions: {
            orderBy: { position: 'asc' },
            select: {
              id: true,
              position: true,
              type: true,
              prompt: true,
              marks: true,
              correctOption: true,
              options: true,
            },
          },
        },
      },
      answers: {
        select: {
          questionId: true,
          selectedOption: true,
          answerText: true,
          isCorrect: true,
          awardedMarks: true,
        },
      },
      integrityEvents: {
        orderBy: { occurredAt: 'asc' },
        select: { id: true, signal: true, occurredAt: true },
      },
    },
  });

  if (!attempt) throw notFound('That attempt was not found.');

  const byQuestion = new Map(attempt.answers.map((answer) => [answer.questionId, answer]));

  return {
    ...attempt,
    questions: attempt.mockExam.questions.map((question) => ({
      ...question,
      answer: byQuestion.get(question.id) ?? null,
    })),
  };
}

/**
 * Records a teacher's mark for one short-answer question.
 *
 * The awarded marks are clamped to what the question is worth, so a typo cannot
 * put a student above the paper total.
 */
export async function markAnswer(params: {
  context: TeachingContext;
  attemptId: string;
  questionId: string;
  awardedMarks: number;
}) {
  const question = await prisma.mockExamQuestion.findFirst({
    where: {
      id: params.questionId,
      mockExam: {
        schoolId: params.context.schoolId,
        attempts: { some: { id: params.attemptId } },
      },
    },
    select: { id: true, marks: true, mockExamId: true },
  });
  if (!question) throw notFound('That question was not found.');

  const awarded = Math.max(0, Math.min(question.marks, Math.round(params.awardedMarks)));

  await prisma.examAnswer.upsert({
    where: { attemptId_questionId: { attemptId: params.attemptId, questionId: question.id } },
    create: {
      attemptId: params.attemptId,
      questionId: question.id,
      awardedMarks: awarded,
      isCorrect: awarded >= question.marks,
    },
    update: { awardedMarks: awarded, isCorrect: awarded >= question.marks },
  });

  // The stored total is the sum of everything awarded so far, so a part-marked
  // script reports the marks it has actually earned.
  const answers = await prisma.examAnswer.findMany({
    where: { attemptId: params.attemptId },
    select: { awardedMarks: true },
  });

  await prisma.examAttempt.update({
    where: { id: params.attemptId },
    data: {
      objectiveScore: answers.reduce((sum, answer) => sum + (answer.awardedMarks ?? 0), 0),
    },
  });
}
