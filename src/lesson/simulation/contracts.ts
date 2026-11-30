import { z } from "zod";

export const examLevelSchema = z.enum(["NPSE", "BECE", "WASSCE"]);
export const subjectSchema = z.enum(["Physics", "Mathematics", "IntegratedScience"]);
export const engineTypeSchema = z.enum(["pulley", "hydraulic_jack", "lever_moments", "ohms_circuit", "algebra_area", "coordinate_graph", "token_slot"]);
export type ExamLevel = z.infer<typeof examLevelSchema>;
export type Subject = z.infer<typeof subjectSchema>;
export type EngineType = z.infer<typeof engineTypeSchema>;
const number = z.number().finite().min(-1e6).max(1e6);
const value = z.union([number, z.string().max(240)]);
const parameter = z.union([value, z.boolean(), z.array(number).min(1).max(12)]);
export const simulationStateSchema = z.strictObject({
  questionId: z.string().min(1).max(100),
  examLevel: examLevelSchema,
  subject: subjectSchema,
  engineType: engineTypeSchema,
  promptText: z.string().min(1).max(1000),
  parameters: z.record(z.string().max(80), parameter),
  targetState: z.record(z.string().max(80), value),
  studentState: z.record(z.string().max(80), value),
  attemptCount: z.int().min(0).max(100),
  lastAction: z.string().max(100),
  questionToken: z.string().max(4000).optional(),
});
export type SimulationState = z.infer<typeof simulationStateSchema>;
export type SimulationTarget = SimulationState["targetState"];
export type SimulationParameters = SimulationState["parameters"];
export const generateQuestionSchema = z.strictObject({
  examLevel: examLevelSchema, subject: subjectSchema, topic: z.string().trim().min(1).max(100), engineType: engineTypeSchema,
});
export type GenerateQuestionRequest = z.infer<typeof generateQuestionSchema>;
export const tutorRequestSchema = z.strictObject({
  simulationState: simulationStateSchema,
  userMessage: z.string().trim().max(240).optional(),
  mode: z.enum(["check", "hint", "why", "remediate", "homework_review"]),
  imageBase64: z.string().max(1400000).optional(),
  photoConsent: z.literal(true).optional(),
});
export type TutorRequest = z.infer<typeof tutorRequestSchema>;
export type TutorResponse = {
  isCorrect: boolean; speechText: string; mood: "idle" | "pointing" | "encouraging" | "celebrating" | "proud" | "speaking";
  pointDir: number; lookTarget: { x: number; y: number };
  canvasHighlight: { targetId: string; hintLabel: string; testPoints: { x: number; y: number }[] } | null;
  remediationDrill: { id: string; prompt: string; options: string[] } | null;
  actionSuggestions: string[];
  reviewObservations?: string[];
};
