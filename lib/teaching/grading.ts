import type { MockQuestionType } from '@prisma/client';

/**
 * Mock examination timing and objective grading.
 *
 * Pure and synchronous, like the Phase 1 scoring module, so the rules that
 * decide a student's mark can be unit-tested exhaustively and reused by both the
 * interactive submit path and the sweep that closes abandoned attempts.
 *
 * Two rules matter here and are enforced nowhere else:
 *
 *  1. Only OBJECTIVE questions are auto-graded. A SHORT_ANSWER carries marks
 *     towards the total but is left ungraded for a teacher to mark, and is
 *     never silently counted as zero in the objective score.
 *  2. The deadline is whatever comes first — the student's own countdown or the
 *     examination's closing time. A student who starts five minutes before the
 *     window shuts gets five minutes, not the full duration.
 */

export interface GradableQuestion {
  id: string;
  type: MockQuestionType;
  correctOption: string | null;
  marks: number;
}

export interface SubmittedExamAnswer {
  questionId: string;
  selectedOption?: string | null;
  answerText?: string | null;
}

export interface GradedExamAnswer {
  questionId: string;
  selectedOption: string | null;
  answerText: string | null;
  /** Null for a short answer: not wrong, just not machine-markable. */
  isCorrect: boolean | null;
  /** Null for a short answer, so an unmarked question is visibly unmarked. */
  awardedMarks: number | null;
}

export interface ExamGradeResult {
  answers: GradedExamAnswer[];
  /** Marks awarded by the machine, over objective questions only. */
  objectiveScore: number;
  /** Marks that were available to the machine. */
  objectiveMarksAvailable: number;
  /** Every mark in the paper, including questions awaiting a human. */
  totalMarks: number;
  /** How many questions still need a teacher's judgement. */
  awaitingManualMarking: number;
  unanswered: number;
}

/**
 * Marks an attempt against the question set.
 *
 * The question set is the denominator, not the submitted answers, so omitting a
 * question cannot raise a percentage. Answers for questions that are not in the
 * paper are discarded rather than trusted.
 */
export function gradeExamAttempt(
  questions: GradableQuestion[],
  submitted: SubmittedExamAnswer[],
): ExamGradeResult {
  const byQuestion = new Map<string, SubmittedExamAnswer>();
  for (const answer of submitted) {
    byQuestion.set(answer.questionId, answer);
  }

  const answers: GradedExamAnswer[] = questions.map((question) => {
    const given = byQuestion.get(question.id);
    const selectedOption = given?.selectedOption ?? null;
    const answerText = given?.answerText ?? null;

    if (question.type !== 'OBJECTIVE') {
      return { questionId: question.id, selectedOption, answerText, isCorrect: null, awardedMarks: null };
    }

    // An objective question with no recorded answer key cannot be marked
    // against anything, so it is treated as awaiting a human rather than as a
    // wrong answer the student never had a chance to get right.
    if (question.correctOption === null) {
      return { questionId: question.id, selectedOption, answerText, isCorrect: null, awardedMarks: null };
    }

    const isCorrect = selectedOption !== null && selectedOption === question.correctOption;
    return {
      questionId: question.id,
      selectedOption,
      answerText,
      isCorrect,
      awardedMarks: isCorrect ? question.marks : 0,
    };
  });

  const marksByQuestion = new Map(questions.map((question) => [question.id, question.marks]));

  const objectiveScore = answers.reduce((sum, answer) => sum + (answer.awardedMarks ?? 0), 0);

  const objectiveMarksAvailable = answers.reduce(
    (sum, answer) =>
      answer.awardedMarks === null ? sum : sum + (marksByQuestion.get(answer.questionId) ?? 0),
    0,
  );

  return {
    answers,
    objectiveScore,
    objectiveMarksAvailable,
    totalMarks: questions.reduce((sum, question) => sum + question.marks, 0),
    awaitingManualMarking: answers.filter((answer) => answer.awardedMarks === null).length,
    unanswered: answers.filter(
      (answer) => answer.selectedOption === null && !answer.answerText?.trim(),
    ).length,
  };
}

/** Percentage of the marks the machine could award. Null when it could award none. */
export function objectivePercentage(result: {
  objectiveScore: number;
  objectiveMarksAvailable: number;
}): number | null {
  if (result.objectiveMarksAvailable <= 0) return null;
  return Math.round((result.objectiveScore / result.objectiveMarksAvailable) * 100);
}

/**
 * The moment an attempt must be handed in.
 *
 * Computed on the server when the attempt starts and stored, so the countdown a
 * client shows is a display of the deadline rather than the source of it —
 * closing the tab, changing the clock or editing the DOM cannot extend it.
 */
export function computeDueAt(params: {
  startedAt: Date;
  durationMinutes: number;
  closesAt: Date | null;
}): Date {
  const byDuration = new Date(params.startedAt.getTime() + params.durationMinutes * 60_000);
  if (params.closesAt && params.closesAt.getTime() < byDuration.getTime()) {
    return params.closesAt;
  }
  return byDuration;
}

export function millisecondsRemaining(dueAt: Date, now: Date = new Date()): number {
  return Math.max(0, dueAt.getTime() - now.getTime());
}

export function hasExpired(dueAt: Date, now: Date = new Date()): boolean {
  return now.getTime() >= dueAt.getTime();
}
