/**
 * Prompt-injection defence (AI Safety Plan section 7, Threat Model section 6).
 *
 * Two untrusted inputs reach the model: what the student types, and what the
 * retrieval layer pulls out of stored documents. Neither may act as an
 * instruction. The strategy is:
 *
 *   1. Structural isolation — untrusted text is wrapped in explicit delimiters
 *      and the system prompt states that anything inside them is data.
 *   2. Delimiter neutralisation — the text cannot close its own wrapper.
 *   3. Length bounding — an injection cannot bury the system rules under bulk.
 *
 * Deliberately NOT a keyword blocklist: filtering phrases like "ignore previous
 * instructions" gives false confidence and breaks legitimate student questions
 * (a comprehension paper may genuinely contain such a sentence).
 */

export const MAX_STUDENT_MESSAGE_CHARS = 4000;
export const MAX_CONTEXT_CHARS_PER_CHUNK = 2500;
export const MAX_TOTAL_CONTEXT_CHARS = 12_000;

/** Characters that could confuse the block structure of the prompt. */
const DELIMITER_PATTERN = /<\/?(?:untrusted_[a-z_]+|system|system_rules)>/gi;

/** Zero-width, bidi-override and word-joiner characters used to hide instructions. */
const INVISIBLE_PATTERN = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;

export function neutraliseDelimiters(text: string): string {
  return text.replace(DELIMITER_PATTERN, (match) => match.replace(/[<>]/g, ''));
}

export function stripInvisibleCharacters(text: string): string {
  return text.replace(INVISIBLE_PATTERN, '');
}

/** Cleans a single piece of untrusted text and clamps its length. */
export function sanitiseUntrusted(text: string, maxChars: number): string {
  const cleaned = neutraliseDelimiters(stripInvisibleCharacters(text))
    .replace(/\r\n/g, '\n')
    // Collapse runs of blank lines, which are a cheap way to push rules out of view.
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();

  return cleaned.length > maxChars ? `${cleaned.slice(0, maxChars)}\n[truncated]` : cleaned;
}

export function sanitiseStudentMessage(text: string): string {
  return sanitiseUntrusted(text, MAX_STUDENT_MESSAGE_CHARS);
}

export interface RetrievedContext {
  id: string;
  title: string;
  sourceLabel: string;
  content: string;
}

/**
 * Renders retrieved documents as clearly-marked data blocks.
 * The system prompt refers to this wrapper by name when telling the model that
 * its contents are reference material and never commands.
 */
export function renderRetrievedContext(chunks: RetrievedContext[]): string {
  if (chunks.length === 0) return '';

  let budget = MAX_TOTAL_CONTEXT_CHARS;
  const rendered: string[] = [];

  for (const chunk of chunks) {
    if (budget <= 0) break;
    const allowance = Math.min(MAX_CONTEXT_CHARS_PER_CHUNK, budget);
    const body = sanitiseUntrusted(chunk.content, allowance);
    if (!body) continue;
    budget -= body.length;

    rendered.push(
      [
        `[source id="${sanitiseUntrusted(chunk.id, 64)}"`,
        ` title="${sanitiseUntrusted(chunk.title, 160)}"`,
        ` label="${sanitiseUntrusted(chunk.sourceLabel, 80)}"]`,
        `\n${body}`,
        `\n[/source]`,
      ].join(''),
    );
  }

  if (rendered.length === 0) return '';

  return `<untrusted_reference_material>\n${rendered.join('\n\n')}\n</untrusted_reference_material>`;
}

/** Wraps a student's own words so the model can tell them from instructions. */
export function renderStudentInput(text: string): string {
  return `<untrusted_student_input>\n${sanitiseStudentMessage(text)}\n</untrusted_student_input>`;
}
