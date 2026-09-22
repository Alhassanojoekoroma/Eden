/**
 * Topic-level diagnosis.
 *
 * Turns individual marked answers into a judgement about which topics a student
 * is actually weak in. Pure and synchronous so the rules can be tested directly,
 * in the same spirit as the scoring and rights modules.
 *
 * Three rules matter here, and they are the difference between a diagnosis and a
 * guess:
 *
 *  1. **Evidence before judgement.** A topic is not called weak on one or two
 *     questions. Below `MIN_EVIDENCE` answers it is reported as
 *     NOT_ENOUGH_EVIDENCE, which is honest and also stops the dashboard telling
 *     a student to revise something they have barely touched.
 *  2. **Accumulated, not latest.** Every marked answer the student has ever
 *     given on the topic counts. A single bad quiz does not erase a good record.
 *  3. **Direction as well as level.** A student on 55% who was on 30% is
 *     improving, and telling them only "needs work" is both wrong in spirit and
 *     discouraging. Trend is reported separately from standing.
 */

export const DIAGNOSIS = {
  /** Below this accuracy (%), a topic needs work. */
  WEAK_ACCURACY: 60,
  /** At or above this accuracy (%), a topic is secure. */
  STRONG_ACCURACY: 80,
  /** Answers required on a topic before any judgement is made. */
  MIN_EVIDENCE: 4,
  /** Answers in each half of the comparison before a trend is reported. */
  TREND_WINDOW: 4,
  /** Percentage-point change that counts as a real move rather than noise. */
  TREND_SENSITIVITY: 10,
  /**
   * Days after which an answer counts half as much.
   *
   * A student who struggled with fractions in March and has answered well since
   * should not still be told to revise fractions. Exponential decay expresses
   * that without discarding history: old answers keep contributing, they just
   * stop dominating. Chosen over a fixed cutoff because a cutoff makes evidence
   * vanish on an arbitrary day.
   */
  HALF_LIFE_DAYS: 45,
  /**
   * After this long with no answers, a topic's standing is reported as stale.
   *
   * Not the same as weak. It means the evidence is old enough that it describes
   * who the student was, not who they are, and the honest move is to reassess
   * rather than keep asserting a months-old verdict.
   */
  STALE_AFTER_DAYS: 90,
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;

export type TopicStanding = 'NEEDS_WORK' | 'MIXED' | 'SECURE' | 'NOT_ENOUGH_EVIDENCE';
export type TrendDirection = 'IMPROVING' | 'DECLINING' | 'STEADY' | 'UNKNOWN';

/** One marked answer, flattened to the fields the diagnosis needs. */
export interface TopicAnswerRecord {
  topicId: string;
  topicName: string;
  topicSlug: string;
  subjectName: string;
  subjectSlug: string;
  isCorrect: boolean;
  answeredAt: Date;
}

export interface TopicDiagnosis {
  topicId: string;
  topicName: string;
  topicSlug: string;
  subjectName: string;
  subjectSlug: string;
  answered: number;
  correct: number;
  /**
   * Plain percentage of answers correct, rounded. This is the number shown to a
   * student, because it is a fact about what they did rather than a model.
   */
  accuracy: number;
  /**
   * Recency-weighted accuracy, rounded. This is what `standing` is judged on, so
   * a topic recovers as soon as recent answers are good rather than waiting for
   * the historical average to catch up.
   */
  weightedAccuracy: number;
  /** True when the newest answer is older than `STALE_AFTER_DAYS`. */
  stale: boolean;
  standing: TopicStanding;
  trend: {
    direction: TrendDirection;
    /** Percentage-point change from the earlier window to the recent one. */
    delta: number | null;
    earlierAccuracy: number | null;
    recentAccuracy: number | null;
  };
  lastAnsweredAt: Date;
}

function accuracyOf(records: { isCorrect: boolean }[]): number {
  if (records.length === 0) return 0;
  const correct = records.filter((record) => record.isCorrect).length;
  return Math.round((correct / records.length) * 100);
}

/** Half-life decay: an answer `HALF_LIFE_DAYS` old is worth half a fresh one. */
function weightFor(answeredAt: Date, now: Date): number {
  const ageDays = Math.max(0, (now.getTime() - answeredAt.getTime()) / DAY_MS);
  return 0.5 ** (ageDays / DIAGNOSIS.HALF_LIFE_DAYS);
}

function weightedAccuracyOf(records: TopicAnswerRecord[], now: Date): number {
  let total = 0;
  let correct = 0;

  for (const record of records) {
    const weight = weightFor(record.answeredAt, now);
    total += weight;
    if (record.isCorrect) correct += weight;
  }

  // Every answer decayed to nothing: fall back to the plain figure rather than
  // dividing by zero and reporting a confident 0%.
  if (total === 0) return accuracyOf(records);

  return Math.round((correct / total) * 100);
}

function standingFor(accuracy: number, answered: number): TopicStanding {
  if (answered < DIAGNOSIS.MIN_EVIDENCE) return 'NOT_ENOUGH_EVIDENCE';
  if (accuracy < DIAGNOSIS.WEAK_ACCURACY) return 'NEEDS_WORK';
  if (accuracy >= DIAGNOSIS.STRONG_ACCURACY) return 'SECURE';
  return 'MIXED';
}

/**
 * Compares the most recent window against the one before it.
 *
 * Both halves need a full window, so a student with six answers gets no trend
 * rather than a trend drawn from two answers against four.
 */
function trendFor(sorted: TopicAnswerRecord[]): TopicDiagnosis['trend'] {
  const window = DIAGNOSIS.TREND_WINDOW;
  if (sorted.length < window * 2) {
    return { direction: 'UNKNOWN', delta: null, earlierAccuracy: null, recentAccuracy: null };
  }

  const recent = sorted.slice(-window);
  const earlier = sorted.slice(-window * 2, -window);

  const recentAccuracy = accuracyOf(recent);
  const earlierAccuracy = accuracyOf(earlier);
  const delta = recentAccuracy - earlierAccuracy;

  const direction: TrendDirection =
    delta >= DIAGNOSIS.TREND_SENSITIVITY
      ? 'IMPROVING'
      : delta <= -DIAGNOSIS.TREND_SENSITIVITY
        ? 'DECLINING'
        : 'STEADY';

  return { direction, delta, earlierAccuracy, recentAccuracy };
}

/**
 * Groups marked answers by topic and judges each one.
 *
 * Returned weakest-first, so the caller can take the top few without re-sorting
 * and a student is shown the thing most worth their next hour.
 */
export function diagnoseTopics(
  records: TopicAnswerRecord[],
  now: Date = new Date(),
): TopicDiagnosis[] {
  const byTopic = new Map<string, TopicAnswerRecord[]>();

  for (const record of records) {
    const existing = byTopic.get(record.topicId);
    if (existing) existing.push(record);
    else byTopic.set(record.topicId, [record]);
  }

  const diagnoses: TopicDiagnosis[] = [];

  for (const [topicId, topicRecords] of byTopic) {
    const sorted = [...topicRecords].sort(
      (a, b) => a.answeredAt.getTime() - b.answeredAt.getTime(),
    );
    const first = sorted[0]!;
    const lastAnsweredAt = sorted[sorted.length - 1]!.answeredAt;
    const weightedAccuracy = weightedAccuracyOf(sorted, now);

    diagnoses.push({
      topicId,
      topicName: first.topicName,
      topicSlug: first.topicSlug,
      subjectName: first.subjectName,
      subjectSlug: first.subjectSlug,
      answered: sorted.length,
      correct: sorted.filter((record) => record.isCorrect).length,
      accuracy: accuracyOf(sorted),
      weightedAccuracy,
      stale: now.getTime() - lastAnsweredAt.getTime() > DIAGNOSIS.STALE_AFTER_DAYS * DAY_MS,
      // Judged on the weighted figure, so a topic recovers as soon as recent
      // work is good rather than waiting for the lifetime average to catch up.
      standing: standingFor(weightedAccuracy, sorted.length),
      trend: trendFor(sorted),
      lastAnsweredAt,
    });
  }

  return diagnoses.sort((a, b) => a.weightedAccuracy - b.weightedAccuracy);
}

/** Topics worth studying next: judged weak, weakest first. */
export function weakTopics(diagnoses: TopicDiagnosis[], limit = 3): TopicDiagnosis[] {
  return diagnoses.filter((topic) => topic.standing === 'NEEDS_WORK').slice(0, limit);
}

/** Topics the student has genuinely secured, strongest first. */
export function secureTopics(diagnoses: TopicDiagnosis[], limit = 3): TopicDiagnosis[] {
  return diagnoses
    .filter((topic) => topic.standing === 'SECURE')
    .sort((a, b) => b.weightedAccuracy - a.weightedAccuracy)
    .slice(0, limit);
}

/**
 * A short, honest reason a topic is being recommended.
 * Never states or implies an examination outcome.
 */
export function describeWeakness(topic: TopicDiagnosis): string {
  const base = `You have answered ${topic.correct} of ${topic.answered} correctly on this topic.`;

  // Stale first: a months-old verdict should invite a fresh attempt rather than
  // assert what the student can do today.
  if (topic.stale) {
    return `${base} It has been a while, so a few questions would show where you stand now.`;
  }
  if (topic.trend.direction === 'IMPROVING' && topic.trend.delta !== null) {
    return `${base} You are improving — up ${topic.trend.delta} points recently. Keep going.`;
  }
  if (topic.trend.direction === 'DECLINING' && topic.trend.delta !== null) {
    return `${base} Recent attempts have slipped, so it is worth another look.`;
  }
  return base;
}
