/**
 * Objective scoring rules (SRS FR-LEARN-01).
 *
 * Pure functions, so scoring is unit-testable and the same logic can run on the
 * server after an offline attempt is synced. Scores are never accepted from the
 * client — only the student's selections are.
 */

export interface AnswerKeyEntry {
  questionId: string;
  correctOption: string;
}

export interface SubmittedAnswer {
  questionId: string;
  selectedOption: string | null;
}

export interface MarkedAnswer {
  questionId: string;
  selectedOption: string | null;
  isCorrect: boolean;
}

export interface ScoreResult {
  markedAnswers: MarkedAnswer[];
  correctCount: number;
  totalQuestions: number;
  /** Percentage, rounded to the nearest whole number. */
  score: number;
  unanswered: number;
}

/**
 * Marks an attempt against the answer key.
 *
 * Unanswered and unrecognised selections are marked incorrect rather than
 * skipped, so the denominator is always the number of questions in the set —
 * a student cannot raise their percentage by leaving questions blank.
 */
export function scoreAttempt(
  answerKey: AnswerKeyEntry[],
  submitted: SubmittedAnswer[],
): ScoreResult {
  const selections = new Map<string, string | null>();
  for (const answer of submitted) {
    selections.set(answer.questionId, answer.selectedOption);
  }

  const markedAnswers: MarkedAnswer[] = answerKey.map((entry) => {
    const selectedOption = selections.get(entry.questionId) ?? null;
    return {
      questionId: entry.questionId,
      selectedOption,
      isCorrect: selectedOption !== null && selectedOption === entry.correctOption,
    };
  });

  const correctCount = markedAnswers.filter((answer) => answer.isCorrect).length;
  const totalQuestions = answerKey.length;
  const unanswered = markedAnswers.filter((answer) => answer.selectedOption === null).length;

  return {
    markedAnswers,
    correctCount,
    totalQuestions,
    score: totalQuestions === 0 ? 0 : Math.round((correctCount / totalQuestions) * 100),
    unanswered,
  };
}

/**
 * Encouraging, honest feedback band.
 * Deliberately says nothing about examination readiness (SRS FR-LEARN-06).
 */
export function describeScore(score: number): { band: string; message: string } {
  if (score >= 80) {
    return {
      band: 'Strong',
      message: 'You handled most of these well. Try a harder set on the same topic.',
    };
  }
  if (score >= 60) {
    return {
      band: 'Solid',
      message: 'A good result. Read the explanations for the ones you missed, then try again.',
    };
  }
  if (score >= 40) {
    return {
      band: 'Getting there',
      message: 'Work through the explanations below, then revisit this topic before retrying.',
    };
  }
  return {
    band: 'Needs work',
    message: 'This topic needs more study. A study guide on it would be a good next step.',
  };
}
