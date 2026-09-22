import { z } from 'zod';
import {
  generatedPracticeSetSchema,
  generatedStudyGuideSchema,
  type GeneratedPracticeSet,
  type GeneratedQuestion,
  type GeneratedStudyGuide,
} from './schemas';

/**
 * Output validation (AI/RAG spec section 9).
 *
 * Nothing generated reaches a student without passing through here. Structural
 * checks catch malformed generations; the provenance check catches the specific
 * failure this product cannot tolerate — generated practice material presenting
 * itself as official examination content.
 */

export interface ValidationFailure {
  code:
    | 'NOT_JSON'
    | 'SCHEMA_MISMATCH'
    | 'ANSWER_NOT_IN_OPTIONS'
    | 'DUPLICATE_OPTIONS'
    | 'DUPLICATE_QUESTIONS'
    | 'FALSE_PROVENANCE'
    | 'EMPTY';
  message: string;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; failure: ValidationFailure };

/**
 * Phrases that would present generated material as official examination
 * content. Matched case-insensitively against generated question text.
 *
 * This is an output check, not an input filter — a false positive here costs a
 * regeneration, while a false negative would put a fabricated "official past
 * question" in front of a student.
 */
const FALSE_PROVENANCE_PATTERNS: RegExp[] = [
  /\bofficial\s+(?:past\s+)?(?:paper|question|answer|marking\s+scheme|exam\w*)/i,
  /\b(?:this|the)\s+question\s+(?:appeared|was\s+set|was\s+asked|came)\s+(?:in|on|from)\b/i,
  /\btaken\s+(?:directly\s+)?from\s+the\s+(?:\d{4}\s+)?(?:npse|bece|wassce)\b/i,
  /\bmarking\s+scheme\b/i,
  /\bwaec\s+(?:official|approved|certified)\b/i,
  /\bpast\s+(?:exam(?:ination)?\s+)?question\s+from\s+\d{4}/i,
  /\bactual\s+(?:exam(?:ination)?|past)\s+question\b/i,
];

export function findFalseProvenance(text: string): string | null {
  for (const pattern of FALSE_PROVENANCE_PATTERNS) {
    const match = pattern.exec(text);
    if (match) return match[0];
  }
  return null;
}

/** Extracts a JSON object from a model response that may be fenced or padded. */
export function extractJson(raw: string): unknown | null {
  const trimmed = raw.trim();

  const candidates: string[] = [trimmed];

  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced?.[1]) candidates.push(fenced[1].trim());

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate);
    } catch {
      // try the next candidate
    }
  }
  return null;
}

function normalise(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Structural checks that the JSON Schema alone cannot express. */
function checkQuestion(question: GeneratedQuestion): ValidationFailure | null {
  const keys = question.options.map((option) => option.key);
  if (new Set(keys).size !== keys.length) {
    return { code: 'DUPLICATE_OPTIONS', message: 'Option letters were repeated.' };
  }

  if (!keys.includes(question.correctOption)) {
    return {
      code: 'ANSWER_NOT_IN_OPTIONS',
      message: 'The marked answer was not one of the options.',
    };
  }

  const texts = question.options.map((option) => normalise(option.text));
  if (new Set(texts).size !== texts.length) {
    return { code: 'DUPLICATE_OPTIONS', message: 'Two options had the same text.' };
  }

  const provenance =
    findFalseProvenance(question.prompt) ??
    findFalseProvenance(question.explanation) ??
    question.options.map((o) => findFalseProvenance(o.text)).find(Boolean) ??
    null;

  if (provenance) {
    return {
      code: 'FALSE_PROVENANCE',
      message: `Generated question claimed official provenance ("${provenance}").`,
    };
  }

  return null;
}

export function validatePracticeSet(raw: string): ValidationResult<GeneratedPracticeSet> {
  const parsed = extractJson(raw);
  if (parsed === null) {
    return { ok: false, failure: { code: 'NOT_JSON', message: 'Response was not valid JSON.' } };
  }

  const result = generatedPracticeSetSchema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      failure: {
        code: 'SCHEMA_MISMATCH',
        message: summariseZodError(result.error),
      },
    };
  }

  const set = result.data;
  if (set.questions.length === 0) {
    return { ok: false, failure: { code: 'EMPTY', message: 'No questions were generated.' } };
  }

  for (const question of set.questions) {
    const problem = checkQuestion(question);
    if (problem) return { ok: false, failure: problem };
  }

  const prompts = set.questions.map((question) => normalise(question.prompt));
  if (new Set(prompts).size !== prompts.length) {
    return {
      ok: false,
      failure: { code: 'DUPLICATE_QUESTIONS', message: 'The same question was generated twice.' },
    };
  }

  if (findFalseProvenance(set.title)) {
    return {
      ok: false,
      failure: { code: 'FALSE_PROVENANCE', message: 'The set title claimed official provenance.' },
    };
  }

  return { ok: true, value: set };
}

export function validateStudyGuide(raw: string): ValidationResult<GeneratedStudyGuide> {
  const parsed = extractJson(raw);
  if (parsed === null) {
    return { ok: false, failure: { code: 'NOT_JSON', message: 'Response was not valid JSON.' } };
  }

  const result = generatedStudyGuideSchema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      failure: { code: 'SCHEMA_MISMATCH', message: summariseZodError(result.error) },
    };
  }

  const guide = result.data;

  // A guide may legitimately discuss marking schemes in the abstract, so only
  // the strongest fabrication signals are treated as fatal here.
  const fatal = [
    /\bofficial\s+(?:past\s+)?(?:paper|question|answer|marking\s+scheme)/i,
    /\btaken\s+(?:directly\s+)?from\s+the\s+(?:\d{4}\s+)?(?:npse|bece|wassce)\b/i,
  ];
  const haystack = [
    guide.title,
    guide.summary,
    ...guide.sections.map((section) => `${section.heading} ${section.body}`),
    ...guide.practicePrompts,
  ].join('\n');

  for (const pattern of fatal) {
    const match = pattern.exec(haystack);
    if (match) {
      return {
        ok: false,
        failure: {
          code: 'FALSE_PROVENANCE',
          message: `Guide claimed official provenance ("${match[0]}").`,
        },
      };
    }
  }

  return { ok: true, value: guide };
}

/**
 * Free-text tutor answers are not schema-checked, but they still must not
 * assert official provenance. Rather than discard a useful explanation, the
 * offending claim is softened and the answer is flagged.
 */
export function sanitiseFreeTextAnswer(text: string): { text: string; flagged: boolean } {
  const match = findFalseProvenance(text);
  if (!match) return { text, flagged: false };

  const softened = text.replace(
    /\bofficial\s+(past\s+)?(paper|question|answer|marking\s+scheme)/gi,
    'published $1$2',
  );

  return {
    text: `${softened}\n\n_Note: this explanation is AI-generated study support, not official examination material._`,
    flagged: true,
  };
}

function summariseZodError(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) return 'Response did not match the expected shape.';
  return `${first.path.join('.') || 'response'}: ${first.message}`;
}
