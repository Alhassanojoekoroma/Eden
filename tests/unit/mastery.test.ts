import { describe, expect, it } from 'vitest';
import { MASTERY, intervalDays, misconceptionWeight, toMasteryUpdate } from '@/lib/learning/mastery';
import type { TopicDiagnosis } from '@/lib/learning/diagnosis';

/**
 * Spaced repetition and confidence weighting.
 *
 * The rules decide when a topic comes back in front of a student, so the tests are
 * written around the ways a schedule becomes useless: nagging about something
 * already mastered, scheduling on no evidence, and failing to tighten up when a
 * student slips.
 */

const NOW = new Date('2026-09-10T09:00:00.000Z');

function diagnosis(over: Partial<TopicDiagnosis> = {}): TopicDiagnosis {
  return {
    topicId: 'topic-1',
    topicName: 'Quadratic Equations',
    topicSlug: 'quadratic-equations',
    subjectName: 'Mathematics',
    subjectSlug: 'mathematics',
    answered: 8,
    correct: 4,
    accuracy: 50,
    weightedAccuracy: 50,
    stale: false,
    standing: 'NEEDS_WORK',
    trend: { direction: 'STEADY', delta: 0, earlierAccuracy: 50, recentAccuracy: 50 },
    lastAnsweredAt: NOW,
    ...over,
  };
}

const daysBetween = (from: Date, to: Date) =>
  Math.round((to.getTime() - from.getTime()) / 86_400_000);

describe('scheduling', () => {
  it('does not schedule a topic with too little evidence', () => {
    const update = toMasteryUpdate(diagnosis({ answered: 2, standing: 'NOT_ENOUGH_EVIDENCE' }), 0, NOW);

    expect(update.nextReviewAt).toBeNull();
    expect(update.reviewStreak).toBe(0);
  });

  it('stops scheduling a topic the student has secured', () => {
    // Nagging someone about something they can already do is how a review queue
    // loses their trust.
    const update = toMasteryUpdate(
      diagnosis({ weightedAccuracy: 90, standing: 'SECURE' }),
      2,
      NOW,
    );

    expect(update.masteryScore).toBeCloseTo(0.9);
    expect(update.nextReviewAt).toBeNull();
  });

  it('schedules a weak topic three days out', () => {
    const update = toMasteryUpdate(diagnosis(), 0, NOW);

    expect(update.nextReviewAt).not.toBeNull();
    expect(daysBetween(NOW, update.nextReviewAt!)).toBe(3);
  });

  it('widens the interval as a topic improves', () => {
    const improving = diagnosis({ weightedAccuracy: 70, standing: 'MIXED' });

    expect(daysBetween(NOW, toMasteryUpdate(improving, 0, NOW).nextReviewAt!)).toBe(7);
    expect(daysBetween(NOW, toMasteryUpdate(improving, 1, NOW).nextReviewAt!)).toBe(14);
    expect(daysBetween(NOW, toMasteryUpdate(improving, 2, NOW).nextReviewAt!)).toBe(30);
  });

  it('caps the interval rather than running away', () => {
    const update = toMasteryUpdate(diagnosis({ weightedAccuracy: 70, standing: 'MIXED' }), 99, NOW);
    expect(daysBetween(NOW, update.nextReviewAt!)).toBe(30);
    expect(intervalDays(99)).toBe(30);
  });

  it('resets the ladder when a topic slips back', () => {
    // The student has just demonstrated the spacing was too wide, so widening it
    // further would be exactly the wrong response.
    const update = toMasteryUpdate(diagnosis({ standing: 'NEEDS_WORK' }), 3, NOW);

    expect(update.reviewStreak).toBe(0);
    expect(daysBetween(NOW, update.nextReviewAt!)).toBe(3);
  });

  it('stores the raw figure alongside the weighted one', () => {
    // The student is shown what they actually did; the schedule reads the model.
    const update = toMasteryUpdate(diagnosis({ accuracy: 50, weightedAccuracy: 72 }), 0, NOW);

    expect(update.rawAccuracy).toBeCloseTo(0.5);
    expect(update.masteryScore).toBeCloseTo(0.72);
  });

  it('requires the same evidence floor as the diagnosis', () => {
    expect(MASTERY.MIN_EVIDENCE).toBe(4);
    const justEnough = toMasteryUpdate(diagnosis({ answered: 4 }), 0, NOW);
    expect(justEnough.nextReviewAt).not.toBeNull();
  });
});

describe('confidence weighting', () => {
  it('weights a confident wrong answer above an unsure one', () => {
    expect(misconceptionWeight(false, 3)).toBeGreaterThan(misconceptionWeight(false, 1));
  });

  it('does not weight correct answers', () => {
    expect(misconceptionWeight(true, 3)).toBe(1);
  });

  it('treats a missing confidence as neutral rather than assuming', () => {
    expect(misconceptionWeight(false, null)).toBe(1);
  });
});
