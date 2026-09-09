import { z } from 'zod';

/**
 * Generated-content schemas (AI/RAG spec sections 8 and 9).
 *
 * Each shape is declared twice on purpose:
 *  - a JSON Schema handed to the provider so it emits conforming JSON;
 *  - a Zod schema used to re-validate what actually came back.
 * The provider is never trusted to have honoured the schema.
 */

export const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;
export const DIFFICULTIES = ['FOUNDATION', 'INTERMEDIATE', 'ADVANCED'] as const;

export const MIN_QUESTIONS = 3;
export const MAX_QUESTIONS = 20;

// --- Practice questions ------------------------------------------------------

export const generatedOptionSchema = z.object({
  key: z.enum(OPTION_KEYS),
  text: z.string().trim().min(1).max(500),
});

export const generatedQuestionSchema = z.object({
  prompt: z.string().trim().min(10).max(1200),
  options: z.array(generatedOptionSchema).length(4),
  correctOption: z.enum(OPTION_KEYS),
  explanation: z.string().trim().min(20).max(1500),
  difficulty: z.enum(DIFFICULTIES),
  /**
   * The topic this question tests, as a label the model chose from the list it
   * was given. It is a hint, not a key: the server resolves it against real
   * Topic rows and discards anything that does not match, so a hallucinated
   * topic name can never create taxonomy.
   */
  topic: z.string().trim().max(120).optional(),
});

export const generatedPracticeSetSchema = z.object({
  title: z.string().trim().min(3).max(140),
  questions: z.array(generatedQuestionSchema).min(1).max(MAX_QUESTIONS),
});

export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;
export type GeneratedPracticeSet = z.infer<typeof generatedPracticeSetSchema>;

export const practiceSetJsonSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'questions'],
  properties: {
    title: { type: 'string', description: 'Short title for this practice set.' },
    questions: {
      type: 'array',
      minItems: 1,
      maxItems: MAX_QUESTIONS,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['prompt', 'options', 'correctOption', 'explanation', 'difficulty', 'topic'],
        properties: {
          prompt: { type: 'string', description: 'The question itself.' },
          options: {
            type: 'array',
            minItems: 4,
            maxItems: 4,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['key', 'text'],
              properties: {
                key: { type: 'string', enum: [...OPTION_KEYS] },
                text: { type: 'string' },
              },
            },
          },
          correctOption: { type: 'string', enum: [...OPTION_KEYS] },
          explanation: {
            type: 'string',
            description: 'Why the correct option is right and the best distractor is wrong.',
          },
          difficulty: { type: 'string', enum: [...DIFFICULTIES] },
          topic: {
            type: 'string',
            description:
              'Which topic from the supplied topic list this question tests. Copy the topic name exactly.',
          },
        },
      },
    },
  },
};

// --- Study guides ------------------------------------------------------------

export const studyGuideSectionSchema = z.object({
  heading: z.string().trim().min(2).max(140),
  body: z.string().trim().min(20).max(4000),
});

export const generatedStudyGuideSchema = z.object({
  title: z.string().trim().min(3).max(140),
  summary: z.string().trim().min(20).max(1200),
  sections: z.array(studyGuideSectionSchema).min(1).max(8),
  keyPoints: z.array(z.string().trim().min(3).max(400)).min(1).max(12),
  commonMistakes: z.array(z.string().trim().min(3).max(400)).max(10).default([]),
  practicePrompts: z.array(z.string().trim().min(3).max(400)).max(10).default([]),
});

export type GeneratedStudyGuide = z.infer<typeof generatedStudyGuideSchema>;

export const studyGuideJsonSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'summary', 'sections', 'keyPoints', 'commonMistakes', 'practicePrompts'],
  properties: {
    title: { type: 'string' },
    summary: { type: 'string', description: 'What this topic is and why it matters.' },
    sections: {
      type: 'array',
      minItems: 1,
      maxItems: 8,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['heading', 'body'],
        properties: {
          heading: { type: 'string' },
          body: { type: 'string', description: 'Markdown-formatted explanation.' },
        },
      },
    },
    keyPoints: { type: 'array', minItems: 1, maxItems: 12, items: { type: 'string' } },
    commonMistakes: { type: 'array', maxItems: 10, items: { type: 'string' } },
    practicePrompts: { type: 'array', maxItems: 10, items: { type: 'string' } },
  },
};

// --- Request schemas (API input validation) ---------------------------------

export const aiChatRequestSchema = z.object({
  message: z.string().trim().min(2, 'Type a question first.').max(4000),
  conversationId: z.string().cuid().optional(),
  examType: z.enum(['NPSE', 'BECE', 'WASSCE', 'PRIVATE_WASSCE']).optional(),
  subjectSlug: z
    .string()
    .max(64)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  topicSlug: z
    .string()
    .max(64)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
});

export const aiExplainRequestSchema = z.object({
  /** The question text or extract the student wants explained. */
  material: z.string().trim().min(5, 'Paste the question you want explained.').max(4000),
  paperId: z.string().cuid().optional(),
  examType: z.enum(['NPSE', 'BECE', 'WASSCE', 'PRIVATE_WASSCE']).optional(),
  subjectSlug: z
    .string()
    .max(64)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
});

export const practiceGenerateRequestSchema = z.object({
  subjectSlug: z
    .string()
    .min(1, 'Choose a subject.')
    .max(64)
    .regex(/^[a-z0-9-]+$/, 'Choose a subject.'),
  examType: z.enum(['NPSE', 'BECE', 'WASSCE', 'PRIVATE_WASSCE']).optional(),
  topicSlug: z
    .string()
    .max(64)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  difficulty: z.enum(DIFFICULTIES).default('INTERMEDIATE'),
  questionCount: z.coerce.number().int().min(MIN_QUESTIONS).max(MAX_QUESTIONS).default(5),
});

export const studyGuideRequestSchema = z.object({
  subjectSlug: z
    .string()
    .min(1, 'Choose a subject.')
    .max(64)
    .regex(/^[a-z0-9-]+$/, 'Choose a subject.'),
  topicSlug: z
    .string()
    .max(64)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  examType: z.enum(['NPSE', 'BECE', 'WASSCE', 'PRIVATE_WASSCE']).optional(),
  focus: z.string().trim().max(300).optional(),
});

export type AIChatRequest = z.infer<typeof aiChatRequestSchema>;
export type AIExplainRequest = z.infer<typeof aiExplainRequestSchema>;
export type PracticeGenerateRequest = z.infer<typeof practiceGenerateRequestSchema>;
export type StudyGuideRequest = z.infer<typeof studyGuideRequestSchema>;
