import type { TopicDiagnosis, TopicStanding } from './diagnosis';

/**
 * Spaced repetition.
 *
 * The interval a topic comes round on depends on how well it is going. A topic a
 * student keeps getting wrong should return in days; one they have secured should
 * return in weeks, or not be scheduled at all.
 *
 * Deliberately simple and interpretable rather than an SM-2 variant. There is not
 * yet enough real data to justify a tuned algorithm, and a schedule a teacher can
 * read and argue with is worth more right now than one that is theoretically
 * better and opaque. The shape — widening intervals on success, reset on failure —
 * is the part that actually does the work.
 */

/** Days until the next review, by streak, once a topic is being scheduled. */
const LADDER = [3, 7, 14, 30] as const;

export const MASTERY = {
  /** Answers on a topic before it is worth scheduling at all. */
  MIN_EVIDENCE: 4,
  /** At or above this mastery, a topic stops being scheduled. */
  RETIRE_AT: 0.85,
} as const;

export interface MasteryUpdate {
  topicId: string;
  attemptsCount: number;
  correctCount: number;
  masteryScore: number;
  rawAccuracy: number;
  standing: TopicStanding;
  lastAttemptedAt: Date;
  nextReviewAt: Date | null;
  reviewStreak: number;
}

/**
 * Turns one topic's diagnosis into the row to store.
 *
 * `previousStreak` is what the ladder climbs. A topic that is going well moves up
 * it; a topic that has slipped back to NEEDS_WORK drops to the bottom, because the
 * student has just demonstrated the spacing was too wide.
 */
export function toMasteryUpdate(
  diagnosis: TopicDiagnosis,
  previousStreak: number,
  now: Date = new Date(),
): MasteryUpdate {
  const masteryScore = diagnosis.weightedAccuracy / 100;
  const rawAccuracy = diagnosis.accuracy / 100;

  const base = {
    topicId: diagnosis.topicId,
    attemptsCount: diagnosis.answered,
    correctCount: diagnosis.correct,
    masteryScore,
    rawAccuracy,
    standing: diagnosis.standing,
    lastAttemptedAt: diagnosis.lastAnsweredAt,
  };

  // Too little evidence to schedule anything. Saying "review this in three days"
  // on the strength of two answers is a guess dressed as a plan.
  if (diagnosis.answered < MASTERY.MIN_EVIDENCE) {
    return { ...base, nextReviewAt: null, reviewStreak: 0 };
  }

  // Secured. Stop scheduling rather than nagging someone about something they
  // can already do — that is how a review queue loses a student's trust.
  if (masteryScore >= MASTERY.RETIRE_AT) {
    return { ...base, nextReviewAt: null, reviewStreak: previousStreak };
  }

  // Slipped back: the previous interval was too generous, so start again.
  const streak = diagnosis.standing === 'NEEDS_WORK' ? 0 : Math.min(previousStreak + 1, LADDER.length - 1);
  const days = LADDER[streak]!;

  const nextReviewAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  return { ...base, nextReviewAt, reviewStreak: streak };
}

/** Days until the next review for a given streak. Exposed for tests and copy. */
export function intervalDays(streak: number): number {
  return LADDER[Math.min(Math.max(streak, 0), LADDER.length - 1)]!;
}

/**
 * Confidence weighting.
 *
 * A wrong answer given confidently is stronger evidence of a misconception than a
 * wrong answer the student already doubted — they do not know they are wrong, so
 * nothing will prompt them to check. Returned as a multiplier a caller can apply
 * when ranking what to show first.
 */
export function misconceptionWeight(isCorrect: boolean, confidenceBefore: number | null): number {
  if (isCorrect || confidenceBefore === null) return 1;
  // 1 not sure, 2 fairly sure, 3 very sure.
  return confidenceBefore >= 3 ? 2 : confidenceBefore === 2 ? 1.5 : 1;
}
