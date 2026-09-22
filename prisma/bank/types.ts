import type { ExamType, PaperType, QuestionFormat } from '@prisma/client';

/**
 * Seeded question bank.
 *
 * Stand-in content until real papers are collected and digitised. Every row it
 * produces is flagged `isMockData`, so `npm run seed:purge-mock` removes all of it
 * in one query without touching anything else.
 *
 * Written by hand rather than generated. The point of this data is to exercise the
 * interaction toolkit, the weakness map and the three explanation registers, and
 * generated filler would exercise none of them convincingly.
 */

export interface SeedSolution {
  officialAnswer: string;
  /** What a marker awards a mark for, in order. */
  markingPoints: string[];
  /** The method. Also the target that step-by-step working is checked against. */
  workingSteps: string[];
  /**
   * The same answer at three reading levels. Served by matching the student's own
   * examination level — never chosen by the client.
   *
   *  - `npse`   short sentences, everyday words, one idea at a time, encouraging
   *  - `bece`   fuller reasoning, some subject vocabulary, still explained
   *  - `wassce` mark-scheme register: why each point earns its mark
   */
  npse: string;
  bece: string;
  wassce: string;
}

export interface SeedBankQuestion {
  /** Position as printed on the paper: "4", "4(b)", "4(b)(ii)". */
  questionNumber: string;
  prompt: string;
  questionType: QuestionFormat;
  /** Must be a topic slug that exists under the paper's subject. */
  topicSlug: string;
  /** Finer than the topic. Free text, drawn from the syllabus wording. */
  subTopic: string;
  /** 1 (easiest) to 5 (hardest). A database check constraint enforces the range. */
  difficultyLevel: number;
  marks: number;
  diagramUrl?: string;
  options?: Array<{ label: string; text: string; isCorrect?: boolean }>;
  solution: SeedSolution;
}

export interface SeedBankPaper {
  examType: ExamType;
  subjectSlug: string;
  year: number;
  paperNumber: string;
  type: PaperType;
  questions: SeedBankQuestion[];
}

/** Four options, exactly one correct. Keeps the MCQ entries short to read. */
export function mcq(correct: string, options: Record<string, string>): SeedBankQuestion['options'] {
  return Object.entries(options).map(([label, text]) => ({
    label,
    text,
    isCorrect: label === correct,
  }));
}
