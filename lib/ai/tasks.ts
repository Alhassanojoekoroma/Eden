import 'server-only';
import type { ClassLevel, Difficulty, ExamType } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { badRequest, notFound } from '@/lib/http/errors';
import { evaluatePaperAccess } from '@/lib/content/rights';
import {
  EXPLAIN_SYSTEM_PROMPT,
  PRACTICE_SYSTEM_PROMPT,
  STUDY_GUIDE_SYSTEM_PROMPT,
  TUTOR_SYSTEM_PROMPT,
  renderAvailableTopics,
  renderStudyContext,
} from './prompts';
import { describeClassLevelForPrompt } from '@/lib/learning/class-levels';
import { renderRetrievedContext, renderStudentInput } from './sanitize';
import { retrieveContext, toCitations, type Citation } from './retrieval';
import { runGeneration, type GenerationMeta } from './service';
import {
  practiceSetJsonSchema,
  studyGuideJsonSchema,
  type AIChatRequest,
  type AIExplainRequest,
  type GeneratedPracticeSet,
  type GeneratedStudyGuide,
  type PracticeGenerateRequest,
  type StudyGuideRequest,
} from './schemas';
import { sanitiseFreeTextAnswer, validatePracticeSet, validateStudyGuide } from './validation';

/**
 * The four Phase 1 AI tasks. Each one resolves its own study context from the
 * database (never from client-supplied names), retrieves eligible grounding
 * material, and returns a result already labelled with its provenance.
 */

interface StudyContext {
  examId: string | null;
  examName: string | null;
  examType: ExamType | null;
  subjectId: string | null;
  subjectName: string | null;
  subjectCode: string | null;
  topicId: string | null;
  topicName: string | null;
  level: string | null;
  /** From the student's own record, never from the request body. */
  classLevel: string | null;
}

const EMPTY_CONTEXT: StudyContext = {
  examId: null,
  examName: null,
  examType: null,
  subjectId: null,
  subjectName: null,
  subjectCode: null,
  topicId: null,
  topicName: null,
  level: null,
  classLevel: null,
};

/**
 * Resolves slugs to real rows. A student can only ever reference taxonomy that
 * exists, so a crafted slug cannot smuggle text into the prompt.
 */
async function resolveContext(input: {
  examType?: string | null;
  subjectSlug?: string | null;
  topicSlug?: string | null;
  classLevel?: ClassLevel | null;
}): Promise<StudyContext> {
  const context: StudyContext = { ...EMPTY_CONTEXT };
  context.classLevel = describeClassLevelForPrompt(input.classLevel);

  if (input.examType) {
    const exam = await prisma.exam.findUnique({
      where: { examType: input.examType as ExamType },
      select: { id: true, name: true, examType: true, level: true },
    });
    if (exam) {
      context.examId = exam.id;
      context.examName = exam.name;
      context.examType = exam.examType;
      context.level = exam.level;
    }
  }

  if (input.subjectSlug) {
    const subject = await prisma.subject.findUnique({
      where: { slug: input.subjectSlug },
      select: { id: true, name: true, code: true, level: true },
    });
    if (!subject) throw badRequest('That subject is not available.');
    context.subjectId = subject.id;
    context.subjectName = subject.name;
    context.subjectCode = subject.code;
    context.level ??= subject.level;

    if (input.topicSlug) {
      const topic = await prisma.topic.findUnique({
        where: { subjectId_slug: { subjectId: subject.id, slug: input.topicSlug } },
        select: { id: true, name: true },
      });
      if (!topic) throw badRequest('That topic is not available for this subject.');
      context.topicId = topic.id;
      context.topicName = topic.name;
    }
  }

  return context;
}

// --- Tutor chat --------------------------------------------------------------

export interface TutorAnswer {
  answer: string;
  citations: Citation[];
  grounded: boolean;
  flagged: boolean;
  meta: GenerationMeta;
}

export async function runTutorChat(params: {
  userId: string;
  input: AIChatRequest;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  classLevel?: ClassLevel | null;
}): Promise<TutorAnswer> {
  const context = await resolveContext({
    examType: params.input.examType,
    subjectSlug: params.input.subjectSlug,
    topicSlug: params.input.topicSlug,
    classLevel: params.classLevel,
  });

  const retrieval = await retrieveContext({
    text: params.input.message,
    examType: context.examType,
    subjectCode: context.subjectCode,
    topicId: context.topicId,
  });

  const contextLine = renderStudyContext(context);
  const referenceBlock = renderRetrievedContext(retrieval.chunks);

  const userContent = [
    contextLine,
    referenceBlock,
    referenceBlock
      ? 'Use the reference material above where it is relevant, and name the source you used.'
      : 'No reference material was found for this question. Answer from general subject knowledge and say so.',
    renderStudentInput(params.input.message),
  ]
    .filter(Boolean)
    .join('\n\n');

  // Only the recent turns are replayed, bounded so a long thread cannot push the
  // system rules out of the useful context.
  const history = params.history.slice(-6);

  const result = await runGeneration<string>({
    operation: 'CHAT',
    userId: params.userId,
    request: {
      system: TUTOR_SYSTEM_PROMPT,
      messages: [...history, { role: 'user', content: userContent }],
    },
    validate: (raw) => {
      const text = raw.trim();
      if (text.length < 10) {
        return { ok: false, failure: { message: 'The answer was too short to be useful.' } };
      }
      return { ok: true, value: text };
    },
  });

  const { text, flagged } = sanitiseFreeTextAnswer(result.value);

  return {
    answer: text,
    citations: toCitations(retrieval.chunks),
    grounded: retrieval.grounded,
    flagged,
    meta: result.meta,
  };
}

// --- Explain a question ------------------------------------------------------

export async function runExplain(params: {
  userId: string;
  input: AIExplainRequest;
  classLevel?: ClassLevel | null;
}): Promise<TutorAnswer> {
  const context = await resolveContext({
    examType: params.input.examType,
    subjectSlug: params.input.subjectSlug,
    classLevel: params.classLevel,
  });

  // If the student is looking at a specific paper, confirm they are allowed to
  // see it before any of its content can influence the answer.
  let paperTitle: string | null = null;
  if (params.input.paperId) {
    const paper = await prisma.paper.findUnique({
      where: { id: params.input.paperId },
      select: {
        title: true,
        publicationStatus: true,
        verificationStatus: true,
        rightsStatus: true,
        distributionMode: true,
      },
    });
    if (!paper) throw notFound('That paper is not available.');
    const access = evaluatePaperAccess(paper);
    if (!access.canView) {
      throw badRequest('That paper cannot be used for AI explanations.');
    }
    paperTitle = paper.title;
  }

  const retrieval = await retrieveContext({
    text: params.input.material,
    examType: context.examType,
    subjectCode: context.subjectCode,
  });

  const userContent = [
    renderStudyContext(context),
    paperTitle ? `[the student is reading: ${paperTitle}]` : '',
    renderRetrievedContext(retrieval.chunks),
    'Explain the following question or extract so the student understands how to approach it.',
    renderStudentInput(params.input.material),
  ]
    .filter(Boolean)
    .join('\n\n');

  const result = await runGeneration<string>({
    operation: 'EXPLAIN',
    userId: params.userId,
    request: {
      system: EXPLAIN_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userContent }],
    },
    validate: (raw) => {
      const text = raw.trim();
      if (text.length < 10) {
        return { ok: false, failure: { message: 'The explanation was too short.' } };
      }
      return { ok: true, value: text };
    },
  });

  const { text, flagged } = sanitiseFreeTextAnswer(result.value);

  return {
    answer: text,
    citations: toCitations(retrieval.chunks),
    grounded: retrieval.grounded,
    flagged,
    meta: result.meta,
  };
}

// --- Practice generation -----------------------------------------------------

export interface GeneratedPracticeOutcome {
  set: GeneratedPracticeSet;
  context: StudyContext;
  meta: GenerationMeta;
  grounding: { grounded: boolean; sources: ReturnType<typeof toCitations> };
}

export async function runPracticeGeneration(params: {
  userId: string;
  input: PracticeGenerateRequest;
  classLevel?: ClassLevel | null;
}): Promise<GeneratedPracticeOutcome> {
  const context = await resolveContext({
    examType: params.input.examType,
    subjectSlug: params.input.subjectSlug,
    topicSlug: params.input.topicSlug,
    classLevel: params.classLevel,
  });

  if (!context.subjectId) throw badRequest('Choose a subject before generating practice.');

  // The closed list the model must tag from. When the student picked one topic
  // the set is that topic by definition; otherwise every topic in the subject is
  // fair game and the tag is what makes the spread diagnosable.
  const topics = await prisma.topic.findMany({
    where: context.topicId
      ? { id: context.topicId }
      : { subjectId: context.subjectId },
    orderBy: { sortOrder: 'asc' },
    select: { name: true },
  });
  const topicNames = topics.map((topic) => topic.name);

  const retrieval = await retrieveContext({
    text: [context.topicName, context.subjectName].filter(Boolean).join(' '),
    examType: context.examType,
    subjectCode: context.subjectCode,
    topicId: context.topicId,
    limit: 4,
  });

  const instruction = [
    `Write exactly ${params.input.questionCount} multiple-choice practice questions.`,
    `Subject: ${context.subjectName}.`,
    context.topicName ? `Topic: ${context.topicName}.` : 'Cover a spread of core topics in this subject.',
    context.examName ? `Pitched for students preparing for ${context.examName}.` : '',
    `Difficulty: ${params.input.difficulty}.`,
  ]
    .filter(Boolean)
    .join(' ');

  const userContent = [
    renderStudyContext(context),
    renderAvailableTopics(topicNames),
    renderRetrievedContext(retrieval.chunks),
    retrieval.grounded
      ? 'You may use the reference material above to choose realistic subject matter, but the questions you write must be your own new questions, not copies.'
      : '',
    instruction,
  ]
    .filter(Boolean)
    .join('\n\n');

  const result = await runGeneration<GeneratedPracticeSet>({
    operation: 'PRACTICE_GENERATE',
    userId: params.userId,
    request: {
      system: PRACTICE_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userContent }],
      outputSchema: practiceSetJsonSchema,
      maxOutputTokens: Math.min(8000, 700 * params.input.questionCount + 800),
    },
    validate: (raw) => {
      const validated = validatePracticeSet(raw);
      if (!validated.ok) return { ok: false, failure: { message: validated.failure.message } };
      if (validated.value.questions.length < Math.min(3, params.input.questionCount)) {
        return { ok: false, failure: { message: 'Too few questions were generated.' } };
      }
      return { ok: true, value: validated.value };
    },
  });

  return {
    set: {
      ...result.value,
      questions: result.value.questions.slice(0, params.input.questionCount),
    },
    context,
    meta: result.meta,
    grounding: { grounded: retrieval.grounded, sources: toCitations(retrieval.chunks) },
  };
}

// --- Study guide -------------------------------------------------------------

export interface GeneratedGuideOutcome {
  guide: GeneratedStudyGuide;
  context: StudyContext;
  meta: GenerationMeta;
  grounding: { grounded: boolean; sources: ReturnType<typeof toCitations> };
}

export async function runStudyGuideGeneration(params: {
  userId: string;
  input: StudyGuideRequest;
  classLevel?: ClassLevel | null;
}): Promise<GeneratedGuideOutcome> {
  const context = await resolveContext({
    examType: params.input.examType,
    subjectSlug: params.input.subjectSlug,
    topicSlug: params.input.topicSlug,
    classLevel: params.classLevel,
  });

  if (!context.subjectId) throw badRequest('Choose a subject before generating a study guide.');

  const retrieval = await retrieveContext({
    text: [context.topicName, context.subjectName, params.input.focus].filter(Boolean).join(' '),
    examType: context.examType,
    subjectCode: context.subjectCode,
    topicId: context.topicId,
    limit: 4,
  });

  const userContent = [
    renderStudyContext(context),
    renderRetrievedContext(retrieval.chunks),
    `Write a revision study guide for ${context.subjectName}${
      context.topicName ? `, focused on ${context.topicName}` : ''
    }.`,
    params.input.focus ? renderStudentInput(`The student asked to focus on: ${params.input.focus}`) : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const result = await runGeneration<GeneratedStudyGuide>({
    operation: 'STUDY_GUIDE',
    userId: params.userId,
    request: {
      system: STUDY_GUIDE_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userContent }],
      outputSchema: studyGuideJsonSchema,
      maxOutputTokens: 4000,
    },
    validate: (raw) => {
      const validated = validateStudyGuide(raw);
      if (!validated.ok) return { ok: false, failure: { message: validated.failure.message } };
      return { ok: true, value: validated.value };
    },
  });

  return {
    guide: result.value,
    context,
    meta: result.meta,
    grounding: { grounded: retrieval.grounded, sources: toCitations(retrieval.chunks) },
  };
}

export type { StudyContext, Difficulty };
