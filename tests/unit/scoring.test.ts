import { describe, expect, it } from 'vitest';
import { describeScore, scoreAttempt } from '@/lib/learning/scoring';

/** Objective scoring (Test Plan section 3, E2E-11). */

const KEY = [
  { questionId: 'q1', correctOption: 'A' },
  { questionId: 'q2', correctOption: 'B' },
  { questionId: 'q3', correctOption: 'C' },
  { questionId: 'q4', correctOption: 'D' },
];

describe('scoreAttempt', () => {
  it('marks a perfect attempt as 100%', () => {
    const result = scoreAttempt(KEY, [
      { questionId: 'q1', selectedOption: 'A' },
      { questionId: 'q2', selectedOption: 'B' },
      { questionId: 'q3', selectedOption: 'C' },
      { questionId: 'q4', selectedOption: 'D' },
    ]);

    expect(result.correctCount).toBe(4);
    expect(result.score).toBe(100);
    expect(result.unanswered).toBe(0);
  });

  it('marks a fully wrong attempt as 0%', () => {
    const result = scoreAttempt(KEY, [
      { questionId: 'q1', selectedOption: 'B' },
      { questionId: 'q2', selectedOption: 'C' },
      { questionId: 'q3', selectedOption: 'D' },
      { questionId: 'q4', selectedOption: 'A' },
    ]);

    expect(result.correctCount).toBe(0);
    expect(result.score).toBe(0);
  });

  it('rounds a partial score to the nearest whole percent', () => {
    const result = scoreAttempt(KEY, [
      { questionId: 'q1', selectedOption: 'A' },
      { questionId: 'q2', selectedOption: 'B' },
      { questionId: 'q3', selectedOption: 'A' },
      { questionId: 'q4', selectedOption: 'A' },
    ]);

    expect(result.correctCount).toBe(2);
    expect(result.score).toBe(50);
  });

  it('counts unanswered questions as wrong, not as skipped', () => {
    // The denominator stays 4: leaving questions blank must not inflate the score.
    const result = scoreAttempt(KEY, [{ questionId: 'q1', selectedOption: 'A' }]);

    expect(result.totalQuestions).toBe(4);
    expect(result.correctCount).toBe(1);
    expect(result.score).toBe(25);
    expect(result.unanswered).toBe(3);
  });

  it('treats an explicit null selection as unanswered', () => {
    const result = scoreAttempt(KEY, [
      { questionId: 'q1', selectedOption: null },
      { questionId: 'q2', selectedOption: 'B' },
      { questionId: 'q3', selectedOption: null },
      { questionId: 'q4', selectedOption: 'D' },
    ]);

    expect(result.unanswered).toBe(2);
    expect(result.correctCount).toBe(2);
    expect(result.score).toBe(50);
  });

  it('ignores submissions for questions that are not in the set', () => {
    // A crafted request cannot add marks by submitting extra question ids.
    const result = scoreAttempt(KEY, [
      { questionId: 'q1', selectedOption: 'A' },
      { questionId: 'not-in-this-set', selectedOption: 'A' },
      { questionId: 'also-fake', selectedOption: 'B' },
    ]);

    expect(result.markedAnswers).toHaveLength(4);
    expect(result.correctCount).toBe(1);
    expect(result.score).toBe(25);
  });

  it('is case-sensitive about option keys', () => {
    const result = scoreAttempt(KEY, [{ questionId: 'q1', selectedOption: 'a' }]);
    expect(result.correctCount).toBe(0);
  });

  it('handles an empty answer key without dividing by zero', () => {
    const result = scoreAttempt([], []);
    expect(result.score).toBe(0);
    expect(result.totalQuestions).toBe(0);
  });

  it('returns one marked answer per key entry, in key order', () => {
    const result = scoreAttempt(KEY, [{ questionId: 'q3', selectedOption: 'C' }]);
    expect(result.markedAnswers.map((answer) => answer.questionId)).toEqual([
      'q1',
      'q2',
      'q3',
      'q4',
    ]);
    expect(result.markedAnswers[2]?.isCorrect).toBe(true);
  });
});

describe('describeScore', () => {
  it('gives a band and message for every score from 0 to 100', () => {
    for (let score = 0; score <= 100; score += 1) {
      const feedback = describeScore(score);
      expect(feedback.band.length).toBeGreaterThan(0);
      expect(feedback.message.length).toBeGreaterThan(0);
    }
  });

  it('never claims the student will pass or is exam-ready', () => {
    // SRS FR-LEARN-06: no unsupported readiness claims.
    const forbidden = /\b(you will pass|guaranteed|ready for the exam|exam.ready|certain to)\b/i;
    for (let score = 0; score <= 100; score += 1) {
      const feedback = describeScore(score);
      expect(forbidden.test(feedback.message), `score ${score}`).toBe(false);
      expect(forbidden.test(feedback.band), `score ${score}`).toBe(false);
    }
  });

  it('bands escalate with the score', () => {
    expect(describeScore(20).band).toBe('Needs work');
    expect(describeScore(50).band).toBe('Getting there');
    expect(describeScore(70).band).toBe('Solid');
    expect(describeScore(90).band).toBe('Strong');
  });
});
