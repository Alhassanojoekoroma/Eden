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

describe('evidence before judgement', () => {
  it('refuses to judge a topic with too few answers', () => {
    const [topic] = diagnoseTopics(answers({ results: [false, false] }));

    expect(topic?.answered).toBe(2);
    expect(topic?.standing).toBe('NOT_ENOUGH_EVIDENCE');
    // Two wrong answers must not put it in front of the student as a weakness.
    expect(weakTopics(diagnoseTopics(answers({ results: [false, false] })))).toHaveLength(0);
  });

  it('judges a topic once there is enough evidence', () => {
    const [topic] = diagnoseTopics(answers({ results: [false, false, false, true] }));

    expect(topic?.answered).toBe(DIAGNOSIS.MIN_EVIDENCE);
    expect(topic?.accuracy).toBe(25);
    expect(topic?.standing).toBe('NEEDS_WORK');
  });

  it('calls a high-accuracy topic secure', () => {
    const [topic] = diagnoseTopics(answers({ results: [true, true, true, true, false] }));
    expect(topic?.accuracy).toBe(80);
    expect(topic?.standing).toBe('SECURE');
  });

  it('calls a middling topic mixed rather than weak', () => {
    const [topic] = diagnoseTopics(answers({ results: [true, true, true, false, false] }));
    expect(topic?.accuracy).toBe(60);
    expect(topic?.standing).toBe('MIXED');
    expect(weakTopics([topic!])).toHaveLength(0);
  });
});

describe('accumulated evidence, not the latest attempt', () => {
  it('does not let one bad quiz erase a strong record', () => {
    // Eight right, then four wrong: still 67% overall, so not a weakness.
    const history = answers({ results: [...Array(8).fill(true), ...Array(4).fill(false)] });
    const [topic] = diagnoseTopics(history);

    expect(topic?.answered).toBe(12);
    expect(topic?.accuracy).toBe(67);
    expect(topic?.standing).toBe('MIXED');
  });
});

describe('trend', () => {
  it('reports nothing until both windows are full', () => {
    const [topic] = diagnoseTopics(answers({ results: [false, false, false, true, true] }));
    expect(topic?.trend.direction).toBe('UNKNOWN');
    expect(topic?.trend.delta).toBeNull();
  });

  it('sees improvement across the two most recent windows', () => {
    // First four wrong, last four right.
    const [topic] = diagnoseTopics(
      answers({ results: [false, false, false, false, true, true, true, true] }),
    );

    expect(topic?.trend.earlierAccuracy).toBe(0);
    expect(topic?.trend.recentAccuracy).toBe(100);
    expect(topic?.trend.delta).toBe(100);
    expect(topic?.trend.direction).toBe('IMPROVING');
  });

  it('sees a decline', () => {
    const [topic] = diagnoseTopics(
      answers({ results: [true, true, true, true, false, false, false, false] }),
    );
    expect(topic?.trend.direction).toBe('DECLINING');
    expect(topic?.trend.delta).toBe(-100);
  });

  it('treats a small change as steady', () => {
    const [topic] = diagnoseTopics(
      answers({ results: [true, true, true, false, true, true, true, false] }),
    );
    expect(topic?.trend.delta).toBe(0);
    expect(topic?.trend.direction).toBe('STEADY');
  });

  it('orders answers by time, not by the order they arrive', () => {
    const early = answers({ results: [false, false, false, false], startAt: 0 });
    const late = answers({ results: [true, true, true, true], startAt: 100 });

    // Deliberately shuffled: recent-first.
    const [topic] = diagnoseTopics([...late, ...early]);
    expect(topic?.trend.direction).toBe('IMPROVING');
  });
});

describe('grouping and ranking', () => {
  it('separates topics and returns the weakest first', () => {
    const records = [
      ...answers({ topicId: 'a', topicName: 'Algebra', results: [true, true, true, true] }),
      ...answers({ topicId: 'b', topicName: 'Probability', results: [false, false, false, true] }),
    ];

    const diagnoses = diagnoseTopics(records);
    expect(diagnoses.map((topic) => topic.topicName)).toEqual(['Probability', 'Algebra']);
  });

  it('limits the weak list and keeps it weakest-first', () => {
    const records = [
      ...answers({ topicId: 'a', topicName: 'A', results: [false, false, false, false] }),
      ...answers({ topicId: 'b', topicName: 'B', results: [true, false, false, false] }),
      ...answers({ topicId: 'c', topicName: 'C', results: [true, true, false, false] }),
      ...answers({ topicId: 'd', topicName: 'D', results: [true, true, true, true] }),
    ];

    const weak = weakTopics(diagnoseTopics(records), 2);
    expect(weak.map((topic) => topic.topicName)).toEqual(['A', 'B']);
    expect(secureTopics(diagnoseTopics(records)).map((topic) => topic.topicName)).toEqual(['D']);
  });

  it('handles no records at all', () => {
    expect(diagnoseTopics([])).toEqual([]);
    expect(weakTopics([])).toEqual([]);
  });
});

describe('describeWeakness', () => {
  it('states the evidence and never predicts an outcome', () => {
    const [topic] = diagnoseTopics(answers({ results: [false, false, false, true] }));
    const text = describeWeakness(topic!);

    expect(text).toContain('1 of 4');
    expect(text).not.toMatch(/pass|fail|grade|ready/i);
  });

  it('acknowledges improvement rather than only the low score', () => {
    const [topic] = diagnoseTopics(
      answers({ results: [false, false, false, false, true, true, false, true] }),
    );
    expect(topic?.standing).toBe('NEEDS_WORK');
    expect(describeWeakness(topic!)).toMatch(/improving/i);
  });
});
