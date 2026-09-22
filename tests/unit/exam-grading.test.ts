import { describe, expect, it } from 'vitest';
import {
  computeDueAt,
  gradeExamAttempt,
  hasExpired,
  millisecondsRemaining,
  objectivePercentage,
  type GradableQuestion,
} from '@/lib/teaching/grading';

/**
 * Mock examination grading and timing.
 *
 * These are the rules that decide a student's mark, so they are tested against
 * the awkward cases rather than the happy path: a paper mixing auto-marked and
 * hand-marked questions, an answer for a question that is not in the paper, and
 * a sitting that starts just before the examination closes.
 */

const objective = (id: string, correct: string, marks = 1): GradableQuestion => ({
  id,
  type: 'OBJECTIVE',
  correctOption: correct,
  marks,
});

const shortAnswer = (id: string, marks = 5): GradableQuestion => ({
  id,
  type: 'SHORT_ANSWER',
  correctOption: null,
  marks,
});

describe('gradeExamAttempt', () => {
  it('awards the question marks for a correct objective answer', () => {
    const result = gradeExamAttempt(
      [objective('q1', 'B', 2)],
      [{ questionId: 'q1', selectedOption: 'B' }],
    );

    expect(result.objectiveScore).toBe(2);
    expect(result.answers[0]?.isCorrect).toBe(true);
    expect(result.answers[0]?.awardedMarks).toBe(2);
  });

  it('awards nothing for a wrong answer, without going negative', () => {
    const result = gradeExamAttempt(
      [objective('q1', 'B', 2)],
      [{ questionId: 'q1', selectedOption: 'A' }],
    );

    expect(result.objectiveScore).toBe(0);
    expect(result.answers[0]?.isCorrect).toBe(false);
    expect(result.answers[0]?.awardedMarks).toBe(0);
  });

  it('marks an unanswered objective question wrong rather than skipping it', () => {
    const result = gradeExamAttempt([objective('q1', 'B'), objective('q2', 'C')], []);

    expect(result.objectiveScore).toBe(0);
    expect(result.objectiveMarksAvailable).toBe(2);
    expect(result.unanswered).toBe(2);
  });

  it('leaves a short answer unmarked instead of scoring it zero', () => {
    const result = gradeExamAttempt(
      [shortAnswer('q1', 5)],
      [{ questionId: 'q1', answerText: 'Because the cell membrane is selectively permeable.' }],
    );

    expect(result.answers[0]?.isCorrect).toBeNull();
    expect(result.answers[0]?.awardedMarks).toBeNull();
    expect(result.awaitingManualMarking).toBe(1);
    // The short answer's marks are in the paper total but not in what the
    // machine could award, so a percentage is not quietly deflated by it.
    expect(result.totalMarks).toBe(5);
    expect(result.objectiveMarksAvailable).toBe(0);
  });

  it('separates the machine total from the paper total on a mixed paper', () => {
    const result = gradeExamAttempt(
      [objective('q1', 'A', 2), objective('q2', 'B', 2), shortAnswer('q3', 6)],
      [
        { questionId: 'q1', selectedOption: 'A' },
        { questionId: 'q2', selectedOption: 'D' },
        { questionId: 'q3', answerText: 'An answer.' },
      ],
    );

    expect(result.objectiveScore).toBe(2);
    expect(result.objectiveMarksAvailable).toBe(4);
    expect(result.totalMarks).toBe(10);
    expect(result.awaitingManualMarking).toBe(1);
    expect(objectivePercentage(result)).toBe(50);
  });

  it('ignores an answer for a question that is not in the paper', () => {
    const result = gradeExamAttempt(
      [objective('q1', 'A')],
      [
        { questionId: 'q1', selectedOption: 'A' },
        { questionId: 'not-in-this-paper', selectedOption: 'A' },
      ],
    );

    expect(result.answers).toHaveLength(1);
    expect(result.objectiveScore).toBe(1);
  });

  it('treats an objective question with no answer key as needing a human', () => {
    const result = gradeExamAttempt(
      [{ id: 'q1', type: 'OBJECTIVE', correctOption: null, marks: 3 }],
      [{ questionId: 'q1', selectedOption: 'A' }],
    );

    // Not marked wrong: the student was never given a key to be wrong against.
    expect(result.answers[0]?.isCorrect).toBeNull();
    expect(result.awaitingManualMarking).toBe(1);
    expect(result.objectiveMarksAvailable).toBe(0);
  });

  it('counts a blank short answer as unanswered', () => {
    const result = gradeExamAttempt(
      [shortAnswer('q1')],
      [{ questionId: 'q1', answerText: '   ' }],
    );
    expect(result.unanswered).toBe(1);
  });

  it('returns no percentage when the machine could award nothing', () => {
    const result = gradeExamAttempt([shortAnswer('q1')], []);
    expect(objectivePercentage(result)).toBeNull();
  });

  it('handles an empty paper without dividing by zero', () => {
    const result = gradeExamAttempt([], []);
    expect(result.objectiveScore).toBe(0);
    expect(result.totalMarks).toBe(0);
    expect(objectivePercentage(result)).toBeNull();
  });
});

describe('computeDueAt', () => {
  const startedAt = new Date('2026-05-01T09:00:00.000Z');

  it('gives the student the full duration when the window is wide open', () => {
    const due = computeDueAt({ startedAt, durationMinutes: 45, closesAt: null });
    expect(due.toISOString()).toBe('2026-05-01T09:45:00.000Z');
  });

  it('never runs past the examination closing time', () => {
    // Starting five minutes before the window shuts gives five minutes, not 45.
    const due = computeDueAt({
      startedAt,
      durationMinutes: 45,
      closesAt: new Date('2026-05-01T09:05:00.000Z'),
    });
    expect(due.toISOString()).toBe('2026-05-01T09:05:00.000Z');
  });

  it('keeps the duration when the window closes after it would end anyway', () => {
    const due = computeDueAt({
      startedAt,
      durationMinutes: 45,
      closesAt: new Date('2026-05-01T18:00:00.000Z'),
    });
    expect(due.toISOString()).toBe('2026-05-01T09:45:00.000Z');
  });
});

describe('deadline helpers', () => {
  it('reports time remaining, never negative', () => {
    const due = new Date(Date.now() + 60_000);
    expect(millisecondsRemaining(due)).toBeGreaterThan(0);

    const past = new Date(Date.now() - 60_000);
    expect(millisecondsRemaining(past)).toBe(0);
  });

  it('treats the exact deadline as expired', () => {
    const now = new Date('2026-05-01T09:45:00.000Z');
    expect(hasExpired(new Date('2026-05-01T09:45:00.000Z'), now)).toBe(true);
    expect(hasExpired(new Date('2026-05-01T09:45:00.001Z'), now)).toBe(false);
  });
});
