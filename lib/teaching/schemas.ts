import { z } from 'zod';

/**
 * Input validation for Phase 2.
 *
 * Everything a teacher or student sends arrives through one of these. Note what
 * is absent: no schema accepts a score, a mark, a deadline or a status the
 * server did not compute. A client supplies content and selections; the server
 * owns every value that decides an outcome.
 */

const trimmed = (max: number) => z.string().trim().min(1).max(max);

export const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'] as const;

export const examDetailsSchema = z
  .object({
    title: trimmed(160),
    subjectId: z.string().cuid(),
    examId: z.string().cuid().optional().nullable(),
    instructions: z.string().trim().max(4000).optional().nullable(),
    durationMinutes: z.coerce.number().int().min(5).max(360),
    opensAt: z.coerce.date().optional().nullable(),
    closesAt: z.coerce.date().optional().nullable(),
    shuffleQuestions: z.coerce.boolean().default(false),
  })
  .refine(
    (value) => !value.opensAt || !value.closesAt || value.closesAt > value.opensAt,
    { path: ['closesAt'], message: 'The closing time must be after the opening time.' },
  );

export type ExamDetailsInput = z.infer<typeof examDetailsSchema>;

const optionSchema = z.object({
  key: z.enum(OPTION_KEYS),
  text: trimmed(400),
});

export const questionSchema = z
  .object({
    type: z.enum(['OBJECTIVE', 'SHORT_ANSWER']),
    prompt: trimmed(2000),
    marks: z.coerce.number().int().min(1).max(50).default(1),
    options: z.array(optionSchema).max(5).default([]),
    correctOption: z.enum(OPTION_KEYS).optional().nullable(),
    /// Optional. Resolved against the examination's subject before it is stored.
    topicId: z.string().cuid().optional().nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.type !== 'OBJECTIVE') return;

    if (value.options.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['options'],
        message: 'An objective question needs at least two options.',
      });
      return;
    }

    const keys = value.options.map((option) => option.key);
    if (new Set(keys).size !== keys.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['options'],
        message: 'Each option needs its own letter.',
      });
    }

    // An objective question the machine cannot mark would silently become a
    // question no one marks, so the answer key is required up front.
    if (!value.correctOption || !keys.includes(value.correctOption)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['correctOption'],
        message: 'Choose which option is correct.',
      });
    }
  });

export type QuestionInput = z.infer<typeof questionSchema>;

export const classSchema = z.object({
  name: trimmed(120),
  year: z.coerce.number().int().min(1).max(13).optional().nullable(),
});

export const enrolmentSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
});

/** A student's autosave. Selections and text only — never a mark. */
export const saveAnswerSchema = z.object({
  questionId: z.string().cuid(),
  selectedOption: z.enum(OPTION_KEYS).optional().nullable(),
  answerText: z.string().max(5000).optional().nullable(),
});

export const examStatusSchema = z.enum(['DRAFT', 'SCHEDULED', 'OPEN', 'CLOSED', 'ARCHIVED']);

export const integritySignalSchema = z.object({
  signal: z.enum(['TAB_HIDDEN', 'TAB_VISIBLE', 'WINDOW_BLUR', 'WINDOW_FOCUS', 'PASTE', 'RECONNECTED']),
  occurredAt: z.coerce.date(),
});
