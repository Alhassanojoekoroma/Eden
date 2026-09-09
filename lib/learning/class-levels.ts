import type { ClassLevel, Difficulty } from '@prisma/client';

/**
 * Class level: what the student is actually doing this year.
 *
 * Deliberately separate from `examFocus`. Two students can both be preparing for
 * BECE while sitting in JSS1 and JSS3, and pitching an explanation at the wrong
 * one is the difference between useful and useless. This module is plain shared
 * logic — no `server-only` — because both the forms and the AI layer need it.
 */

export const CLASS_LEVELS = ['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3'] as const;

export const CLASS_LEVEL_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Prefer not to say' },
  { value: 'JSS1', label: 'JSS 1' },
  { value: 'JSS2', label: 'JSS 2' },
  { value: 'JSS3', label: 'JSS 3' },
  { value: 'SS1', label: 'SS 1' },
  { value: 'SS2', label: 'SS 2' },
  { value: 'SS3', label: 'SS 3' },
];

export function formatClassLevel(level: ClassLevel | null | undefined): string | null {
  if (!level) return null;
  return `${level.slice(0, -1)} ${level.slice(-1)}`;
}

/**
 * The difficulty a quiz starts at for this class.
 *
 * A *default*, not a ceiling — the student can still choose any difficulty. The
 * point is that a JSS1 student should not have to know to pick FOUNDATION to get
 * something they can actually attempt.
 */
export function defaultDifficultyForClass(level: ClassLevel | null | undefined): Difficulty {
  switch (level) {
    case 'JSS1':
    case 'JSS2':
      return 'FOUNDATION';
    case 'JSS3':
    case 'SS1':
      return 'INTERMEDIATE';
    case 'SS2':
    case 'SS3':
      return 'ADVANCED';
    default:
      return 'INTERMEDIATE';
  }
}

/** A line the AI can use to pitch language and worked examples correctly. */
export function describeClassLevelForPrompt(level: ClassLevel | null | undefined): string | null {
  const formatted = formatClassLevel(level);
  if (!formatted) return null;
  const stage = level?.startsWith('JSS') ? 'junior secondary' : 'senior secondary';
  return `${formatted} (${stage})`;
}
