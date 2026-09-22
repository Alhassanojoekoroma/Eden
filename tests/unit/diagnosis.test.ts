import { describe, expect, it } from 'vitest';
import {
  DIAGNOSIS,
  describeWeakness,
  diagnoseTopics,
  secureTopics,
  weakTopics,
  type TopicAnswerRecord,
} from '@/lib/learning/diagnosis';

/**
 * Topic diagnosis.
 *
 * These rules decide what a student is told to study, so the tests are written
 * around the ways a naive implementation gets it wrong: judging on one answer,
 * letting a bad day erase a good record, and reporting a trend from too little
 * data.
 */

const BASE = new Date('2026-05-01T09:00:00.000Z');

function answers(params: {
  topicId?: string;
  topicName?: string;
  results: boolean[];
  startAt?: number;
}): TopicAnswerRecord[] {
  return params.results.map((isCorrect, index) => ({
    topicId: params.topicId ?? 'topic-quadratics',
    topicName: params.topicName ?? 'Quadratic Equations',
    topicSlug: 'quadratic-equations',
    subjectName: 'Mathematics',
    subjectSlug: 'mathematics',
    isCorrect,
    answeredAt: new Date(BASE.getTime() + ((params.startAt ?? 0) + index) * 60_000),
  }));
}

/**
 * Fixed clock, a day after the fixture answers.
 *
 * Passing an explicit `now` keeps these deterministic. With the real clock the
 * fixtures age past the staleness window and the suite would start failing on a
 * date rather than on a change.
 */
const AT = new Date(BASE.getTime() + 24 * 60 * 60 * 1000);
const diagnose = (records: TopicAnswerRecord[]) => diagnoseTopics(records, AT);

describe('evidence before judgement', () => {
  it('refuses to judge a topic with too few answers', () => {
    const [topic] = diagnose(answers({ results: [false, false] }));

    expect(topic?.answered).toBe(2);
    expect(topic?.standing).toBe('NOT_ENOUGH_EVIDENCE');
    // Two wrong answers must not put it in front of the student as a weakness.
    expect(weakTopics(diagnose(answers({ results: [false, false] })))).toHaveLength(0);
  });

  it('judges a topic once there is enough evidence', () => {
    const [topic] = diagnose(answers({ results: [false, false, false, true] }));

    expect(topic?.answered).toBe(DIAGNOSIS.MIN_EVIDENCE);
    expect(topic?.accuracy).toBe(25);
    expect(topic?.standing).toBe('NEEDS_WORK');
  });

  it('calls a high-accuracy topic secure', () => {
    const [topic] = diagnose(answers({ results: [true, true, true, true, false] }));
    expect(topic?.accuracy).toBe(80);
    expect(topic?.standing).toBe('SECURE');
  });

  it('calls a middling topic mixed rather than weak', () => {
    const [topic] = diagnose(answers({ results: [true, true, true, false, false] }));
    expect(topic?.accuracy).toBe(60);
    expect(topic?.standing).toBe('MIXED');
    expect(weakTopics([topic!])).toHaveLength(0);
  });
});

describe('accumulated evidence, not the latest attempt', () => {
  it('does not let one bad quiz erase a strong record', () => {
    // Eight right, then four wrong: still 67% overall, so not a weakness.
    const history = answers({ results: [...Array(8).fill(true), ...Array(4).fill(false)] });
    const [topic] = diagnose(history);

    expect(topic?.answered).toBe(12);
    expect(topic?.accuracy).toBe(67);
    expect(topic?.standing).toBe('MIXED');
  });
});

describe('trend', () => {
  it('reports nothing until both windows are full', () => {
    const [topic] = diagnose(answers({ results: [false, false, false, true, true] }));
    expect(topic?.trend.direction).toBe('UNKNOWN');
    expect(topic?.trend.delta).toBeNull();
  });

  it('sees improvement across the two most recent windows', () => {
    // First four wrong, last four right.
    const [topic] = diagnose(
      answers({ results: [false, false, false, false, true, true, true, true] }),
    );

    expect(topic?.trend.earlierAccuracy).toBe(0);
    expect(topic?.trend.recentAccuracy).toBe(100);
    expect(topic?.trend.delta).toBe(100);
    expect(topic?.trend.direction).toBe('IMPROVING');
  });

  it('sees a decline', () => {
    const [topic] = diagnose(
      answers({ results: [true, true, true, true, false, false, false, false] }),
    );
    expect(topic?.trend.direction).toBe('DECLINING');
    expect(topic?.trend.delta).toBe(-100);
  });

  it('treats a small change as steady', () => {
    const [topic] = diagnose(
      answers({ results: [true, true, true, false, true, true, true, false] }),
    );
    expect(topic?.trend.delta).toBe(0);
    expect(topic?.trend.direction).toBe('STEADY');
  });

  it('orders answers by time, not by the order they arrive', () => {
    const early = answers({ results: [false, false, false, false], startAt: 0 });
    const late = answers({ results: [true, true, true, true], startAt: 100 });

    // Deliberately shuffled: recent-first.
    const [topic] = diagnose([...late, ...early]);
    expect(topic?.trend.direction).toBe('IMPROVING');
  });
});

describe('grouping and ranking', () => {
  it('separates topics and returns the weakest first', () => {
    const records = [
      ...answers({ topicId: 'a', topicName: 'Algebra', results: [true, true, true, true] }),
      ...answers({ topicId: 'b', topicName: 'Probability', results: [false, false, false, true] }),
    ];

    const diagnoses = diagnose(records);
    expect(diagnoses.map((topic) => topic.topicName)).toEqual(['Probability', 'Algebra']);
  });

  it('limits the weak list and keeps it weakest-first', () => {
    const records = [
      ...answers({ topicId: 'a', topicName: 'A', results: [false, false, false, false] }),
      ...answers({ topicId: 'b', topicName: 'B', results: [true, false, false, false] }),
      ...answers({ topicId: 'c', topicName: 'C', results: [true, true, false, false] }),
      ...answers({ topicId: 'd', topicName: 'D', results: [true, true, true, true] }),
    ];

    const weak = weakTopics(diagnose(records), 2);
    expect(weak.map((topic) => topic.topicName)).toEqual(['A', 'B']);
    expect(secureTopics(diagnose(records)).map((topic) => topic.topicName)).toEqual(['D']);
  });

  it('handles no records at all', () => {
    expect(diagnoseTopics([])).toEqual([]);
    expect(weakTopics([])).toEqual([]);
  });
});

describe('recency', () => {
  const NOW = new Date('2026-09-10T09:00:00.000Z');

  /** Answers a given number of days before NOW. */
  function aged(results: boolean[], daysAgo: number): TopicAnswerRecord[] {
    return results.map((isCorrect, index) => ({
      topicId: 'topic-fractions',
      topicName: 'Fractions',
      topicSlug: 'fractions',
      subjectName: 'Mathematics',
      subjectSlug: 'mathematics',
      isCorrect,
      answeredAt: new Date(NOW.getTime() - daysAgo * 86_400_000 + index * 60_000),
    }));
  }

  it('lets a student stop being weak once recent work is good', () => {
    // Six months ago: all wrong. This week: all right.
    const records = [...aged([false, false, false, false, false, false], 180), ...aged([true, true, true, true, true, true], 1)];
    const [topic] = diagnoseTopics(records, NOW);

    // The lifetime average is exactly 50% and would read as NEEDS_WORK.
    expect(topic?.accuracy).toBe(50);
    // Weighting by recency tells the truth about where they are now.
    expect(topic?.weightedAccuracy).toBeGreaterThan(90);
    expect(topic?.standing).toBe('SECURE');
  });

  it('does not let old success hide a current problem', () => {
    const records = [...aged([true, true, true, true, true, true], 180), ...aged([false, false, false, false, false, false], 1)];
    const [topic] = diagnoseTopics(records, NOW);

    expect(topic?.accuracy).toBe(50);
    expect(topic?.weightedAccuracy).toBeLessThan(10);
    expect(topic?.standing).toBe('NEEDS_WORK');
  });

  it('leaves a topic answered entirely today unweighted', () => {
    const [topic] = diagnoseTopics(aged([true, true, true, false], 0), NOW);
    expect(topic?.weightedAccuracy).toBe(topic?.accuracy);
  });

  it('treats evidence older than the stale window as stale', () => {
    const [fresh] = diagnoseTopics(aged([false, false, false, false], 10), NOW);
    const [old] = diagnoseTopics(aged([false, false, false, false], 200), NOW);

    expect(fresh?.stale).toBe(false);
    expect(old?.stale).toBe(true);
    // Stale says "check again", not "you are fine".
    expect(old?.standing).toBe('NEEDS_WORK');
    expect(describeWeakness(old!)).toMatch(/been a while/i);
  });

  it('ranks the topic that is currently worse above the one that used to be', () => {
    // Both sit at 50% for their lifetime, so an unweighted ranking cannot
    // separate them. Only the direction of travel distinguishes the two.
    const gettingWorse = [
      ...aged([true, true, true, true], 150),
      ...aged([false, false, false, false], 2),
    ].map((r) => ({ ...r, topicId: 'worse', topicName: 'Getting worse' }));

    const gettingBetter = [
      ...aged([false, false, false, false], 150),
      ...aged([true, true, true, true], 2),
    ].map((r) => ({ ...r, topicId: 'better', topicName: 'Getting better' }));

    const ranked = diagnoseTopics([...gettingBetter, ...gettingWorse], NOW);

    expect(ranked[0]?.accuracy).toBe(ranked[1]?.accuracy);
    expect(ranked[0]?.topicName).toBe('Getting worse');
    expect(ranked[0]?.standing).toBe('NEEDS_WORK');
    expect(ranked[1]?.standing).toBe('SECURE');
  });
});

describe('describeWeakness', () => {
  it('states the evidence and never predicts an outcome', () => {
    const [topic] = diagnose(answers({ results: [false, false, false, true] }));
    const text = describeWeakness(topic!);

    expect(text).toContain('1 of 4');
    expect(text).not.toMatch(/pass|fail|grade|ready/i);
  });

  it('acknowledges improvement rather than only the low score', () => {
    const [topic] = diagnose(
      answers({ results: [false, false, false, false, true, true, false, true] }),
    );
    expect(topic?.standing).toBe('NEEDS_WORK');
    expect(describeWeakness(topic!)).toMatch(/improving/i);
  });
});
