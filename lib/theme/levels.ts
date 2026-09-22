/**
 * Level-aware theming.
 *
 * One component library, three token sets — never three dashboards. A
 * `<QuestionCard>` exists once; what changes underneath it is type scale, density
 * and tap-target size, expressed as CSS custom properties on a single
 * `data-exam-level` attribute.
 *
 * BECE is the middle ground and deliberately equals the values already in the
 * design system, so the existing interface renders unchanged for BECE students
 * and for signed-out visitors. NPSE scales up, WASSCE tightens. The palette,
 * typeface and component shapes are not touched by any of them: this adjusts how
 * large and how dense the interface is, not what it looks like.
 */

export const EXAM_LEVELS = ['NPSE', 'BECE', 'WASSCE'] as const;
export type ExamLevel = (typeof EXAM_LEVELS)[number];

export interface LevelTokens {
  /** Type scale. Values are CSS lengths. */
  typeCaption: string;
  typeCaptionLh: string;
  typeBody: string;
  typeBodyLh: string;
  typeTitle: string;
  typeTitleLh: string;
  typeHeading: string;
  typeHeadingLh: string;
  /** Minimum height for anything tappable. */
  tapMin: string;
  /** Multiplier applied to vertical rhythm in level-aware containers. */
  density: string;
  /** Corner radius for cards. */
  radiusCard: string;
}

export const LEVEL_TOKENS: Record<ExamLevel, LevelTokens> = {
  // Ages ~10-12. Bigger text, more air, larger targets for smaller hands and
  // shared low-end phones.
  NPSE: {
    typeCaption: '0.8125rem',
    typeCaptionLh: '1.25rem',
    typeBody: '1.0625rem',
    typeBodyLh: '1.6rem',
    typeTitle: '1.5rem',
    typeTitleLh: '1.9rem',
    typeHeading: '2.25rem',
    typeHeadingLh: '2.5rem',
    tapMin: '52px',
    density: '1.25',
    radiusCard: '22px',
  },
  // The existing design system, unchanged.
  BECE: {
    typeCaption: '0.6875rem',
    typeCaptionLh: '1rem',
    typeBody: '0.875rem',
    typeBodyLh: '1.25rem',
    typeTitle: '1.25rem',
    typeTitleLh: '1.6rem',
    typeHeading: '2rem',
    typeHeadingLh: '2.25rem',
    tapMin: '44px',
    density: '1',
    radiusCard: '18px',
  },
  // Ages ~16-19. More information per screen, because a candidate revising a
  // syllabus wants to see more of it at once.
  WASSCE: {
    typeCaption: '0.6875rem',
    typeCaptionLh: '0.95rem',
    typeBody: '0.8125rem',
    typeBodyLh: '1.15rem',
    typeTitle: '1.125rem',
    typeTitleLh: '1.45rem',
    typeHeading: '1.75rem',
    typeHeadingLh: '2rem',
    tapMin: '44px',
    density: '0.9',
    radiusCard: '14px',
  },
};

/** Copy tone, so wording can vary without forking a component. */
export const LEVEL_TONE: Record<ExamLevel, { greeting: string; nextStep: string }> = {
  NPSE: { greeting: 'Let us learn something today', nextStep: 'What to try next' },
  BECE: { greeting: 'Ready to revise', nextStep: 'What to study next' },
  WASSCE: { greeting: 'Preparation overview', nextStep: 'Priority topics' },
};

/**
 * Narrows whatever is on the user record to a level this theme knows about.
 *
 * `examFocus` also carries PRIVATE_WASSCE, which is the same syllabus and the
 * same experience, so it maps onto WASSCE rather than earning a fourth token set.
 */
export function toExamLevel(value: string | null | undefined): ExamLevel {
  if (value === 'NPSE' || value === 'BECE' || value === 'WASSCE') return value;
  if (value === 'PRIVATE_WASSCE') return 'WASSCE';
  return 'BECE';
}

/** The CSS custom-property block for one level. Used to emit the stylesheet. */
export function tokensToCss(tokens: LevelTokens): string {
  return [
    `--type-caption: ${tokens.typeCaption}`,
    `--type-caption-lh: ${tokens.typeCaptionLh}`,
    `--type-body: ${tokens.typeBody}`,
    `--type-body-lh: ${tokens.typeBodyLh}`,
    `--type-title: ${tokens.typeTitle}`,
    `--type-title-lh: ${tokens.typeTitleLh}`,
    `--type-heading: ${tokens.typeHeading}`,
    `--type-heading-lh: ${tokens.typeHeadingLh}`,
    `--tap-min: ${tokens.tapMin}`,
    `--density: ${tokens.density}`,
    `--radius-card: ${tokens.radiusCard}`,
  ].join('; ');
}
