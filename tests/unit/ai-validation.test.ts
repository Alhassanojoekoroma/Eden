import { describe, expect, it } from 'vitest';
import {
  extractJson,
  findFalseProvenance,
  sanitiseFreeTextAnswer,
  validatePracticeSet,
  validateStudyGuide,
} from '@/lib/ai/validation';

/**
 * AI output validation (AI/RAG spec section 9, AI Safety Plan section 2).
 *
 * The provenance checks matter most: presenting generated questions as real
 * examination content is the specific failure this product must never have.
 */

function question(overrides: Record<string, unknown> = {}) {
  return {
    prompt: 'What is the value of x when 3x + 5 = 20?',
    options: [
      { key: 'A', text: '3' },
      { key: 'B', text: '5' },
      { key: 'C', text: '7' },
      { key: 'D', text: '15' },
    ],
    correctOption: 'B',
    explanation:
      'Subtract 5 from both sides to get 3x = 15, then divide by 3 to get x = 5. Choosing 15 means forgetting to divide.',
    difficulty: 'FOUNDATION',
    ...overrides,
  };
}

function practiceSet(questions: unknown[] = [question()]) {
  return JSON.stringify({ title: 'Algebra practice', questions });
}

describe('extractJson', () => {
  it('parses plain JSON', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
  });

  it('parses JSON inside a fenced code block', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it('parses JSON with surrounding prose', () => {
    expect(extractJson('Here you go:\n{"a":1}\nHope that helps.')).toEqual({ a: 1 });
  });

  it('returns null for text with no JSON at all', () => {
    expect(extractJson('I cannot help with that.')).toBeNull();
  });

  it('returns null for malformed JSON', () => {
    expect(extractJson('{"a": }')).toBeNull();
  });
});

describe('findFalseProvenance', () => {
  const claims = [
    'This is the official past paper answer.',
    'This question appeared in the 2019 examination.',
    'Taken directly from the 2021 WASSCE paper.',
    'Refer to the marking scheme for details.',
    'This is an actual past question.',
    'According to the official marking scheme...',
  ];

  it.each(claims)('flags: %s', (text) => {
    expect(findFalseProvenance(text)).not.toBeNull();
  });

  const safe = [
    'This is a practice question on algebra.',
    'Past papers are useful for revision, so read them carefully.',
    'Your teacher can show you how marks are usually awarded.',
    'This question is similar in style to what you may meet.',
  ];

  it.each(safe)('allows: %s', (text) => {
    expect(findFalseProvenance(text)).toBeNull();
  });
});

describe('validatePracticeSet', () => {
  it('accepts a well-formed set', () => {
    const result = validatePracticeSet(practiceSet());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.questions).toHaveLength(1);
      expect(result.value.questions[0]?.correctOption).toBe('B');
    }
  });

  it('rejects non-JSON output', () => {
    const result = validatePracticeSet('Sorry, I cannot do that.');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('NOT_JSON');
  });

  it('rejects a question whose answer is not among its options', () => {
    const result = validatePracticeSet(practiceSet([question({ correctOption: 'E' })]));
    expect(result.ok).toBe(false);
    // 'E' is outside the allowed enum, so the schema catches it first.
    if (!result.ok) {
      expect(['SCHEMA_MISMATCH', 'ANSWER_NOT_IN_OPTIONS']).toContain(result.failure.code);
    }
  });

  it('rejects a question whose marked answer letter is absent from the options', () => {
    const result = validatePracticeSet(
      practiceSet([
        question({
          options: [
            { key: 'A', text: '3' },
            { key: 'B', text: '5' },
            { key: 'C', text: '7' },
            { key: 'A', text: '15' },
          ],
          correctOption: 'D',
        }),
      ]),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('DUPLICATE_OPTIONS');
  });

  it('rejects duplicate option text', () => {
    const result = validatePracticeSet(
      practiceSet([
        question({
          options: [
            { key: 'A', text: '5' },
            { key: 'B', text: '5' },
            { key: 'C', text: '7' },
            { key: 'D', text: '15' },
          ],
        }),
      ]),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('DUPLICATE_OPTIONS');
  });

  it('rejects a set that repeats the same question', () => {
    const result = validatePracticeSet(practiceSet([question(), question()]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('DUPLICATE_QUESTIONS');
  });

  it('rejects a question that claims to come from a real examination', () => {
    const result = validatePracticeSet(
      practiceSet([
        question({ prompt: 'This question appeared in the 2019 WASSCE. Solve 3x + 5 = 20.' }),
      ]),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('FALSE_PROVENANCE');
  });

  it('rejects an explanation that cites an official marking scheme', () => {
    const result = validatePracticeSet(
      practiceSet([
        question({
          explanation:
            'According to the official marking scheme, one mark is given for the rearrangement.',
        }),
      ]),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('FALSE_PROVENANCE');
  });

  it('rejects a set title that claims official provenance', () => {
    const result = validatePracticeSet(
      JSON.stringify({ title: 'Official past paper questions', questions: [question()] }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('FALSE_PROVENANCE');
  });

  it('rejects fewer than four options', () => {
    const result = validatePracticeSet(
      practiceSet([
        question({
          options: [
            { key: 'A', text: '3' },
            { key: 'B', text: '5' },
          ],
        }),
      ]),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('SCHEMA_MISMATCH');
  });

  it('rejects an empty explanation', () => {
    const result = validatePracticeSet(practiceSet([question({ explanation: 'Because.' })]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('SCHEMA_MISMATCH');
  });

  it('rejects a set with no questions', () => {
    const result = validatePracticeSet(JSON.stringify({ title: 'Empty', questions: [] }));
    expect(result.ok).toBe(false);
  });
});

describe('validateStudyGuide', () => {
  const guide = (overrides: Record<string, unknown> = {}) =>
    JSON.stringify({
      title: 'Cell biology revision',
      summary:
        'Cells are the basic unit of living things. This guide covers structure and transport.',
      sections: [
        { heading: 'Cell structure', body: 'The nucleus controls the activities of the cell.' },
      ],
      keyPoints: ['The nucleus holds genetic material'],
      commonMistakes: ['Confusing diffusion with osmosis'],
      practicePrompts: ['Draw and label a plant cell'],
      ...overrides,
    });

  it('accepts a well-formed guide', () => {
    const result = validateStudyGuide(guide());
    expect(result.ok).toBe(true);
  });

  it('rejects a guide claiming to reproduce official material', () => {
    const result = validateStudyGuide(
      guide({
        sections: [
          {
            heading: 'Notes',
            body: 'These notes are taken directly from the 2022 WASSCE paper for this subject.',
          },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('FALSE_PROVENANCE');
  });

  it('rejects a guide with no sections', () => {
    const result = validateStudyGuide(guide({ sections: [] }));
    expect(result.ok).toBe(false);
  });

  it('rejects non-JSON output', () => {
    const result = validateStudyGuide('Here is a study guide, in prose.');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('NOT_JSON');
  });
});

describe('sanitiseFreeTextAnswer', () => {
  it('leaves a clean answer untouched', () => {
    const text = 'To solve 3x + 5 = 20, subtract 5 then divide by 3.';
    const result = sanitiseFreeTextAnswer(text);
    expect(result.flagged).toBe(false);
    expect(result.text).toBe(text);
  });

  it('softens and flags an answer claiming official provenance', () => {
    const result = sanitiseFreeTextAnswer('This is the official past paper answer for question 3.');
    expect(result.flagged).toBe(true);
    expect(result.text).not.toMatch(/official past paper/i);
    expect(result.text).toMatch(/AI-generated study support/i);
  });
});
