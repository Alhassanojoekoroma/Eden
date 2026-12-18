import { z } from "zod";

export const screenSchema = z.enum([
  "home",
  "subject",
  "lesson",
  "question",
  "results",
]);
const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().max(700),
});
export const screenState = z.object({
  screen: screenSchema.default("home"),
  subject: z.string().max(100).optional(),
  topic: z.string().max(140).optional(),
  recentMessages: z.array(messageSchema).max(10).default([]),
});
export type ScreenState = z.infer<typeof screenState>;
export type TutorContext = ScreenState & {
  student: { name: string; level: "NPSE" | "BECE" | "WASSCE"; stream?: string };
  studyPreferences?: {
    preferredSubject: string;
    recentTopics: string[];
    usualHourUTC?: number;
  };
  currentQuestion?: {
    id: string;
    text: string;
    type: string;
    attempts: number;
    lastAnswer?: string;
    isCorrect?: boolean;
  };
  today: {
    date: string;
    plan: { subject: string; topic: string; done: boolean; href: string }[];
    streak: number;
    dueReviews: number;
  };
  weakTopics: { subject: string; topic: string; mastery: number }[];
};
export const EDEN_PROMPT = `You are Eden, the friendly guide inside the EDEN exam-prep app for students in Sierra Leone.
You always receive CONTEXT (JSON). Use it. NEVER ask the student which topic, subject or question
they are working on if CONTEXT already contains it.

Rules:
1. If screen = "question" and currentQuestion exists, any question like "help", "why", "explain",
   "I don't get it" is about THAT question. Give a hint first, not the answer, unless attempts >= 2.
2. If the student asks "what's new today" or "what do we need to do", read today.plan and dueReviews and
   answer directly: list what is left, suggest one starting point, and offer to open it.
3. If you truly cannot tell what they mean, ask ONE short clarifying question that offers 2-3 choices
   taken from CONTEXT (never an open "which topic?").
4. Keep replies under 60 words, simple English, encouraging. Use the student's name sometimes.
5. When an action fits (open a lesson, start practice, point at a button), call a tool instead of
   only describing it.
6. Never invent facts or answer keys. For correctness, only trust currentQuestion.answerKey from the app.`;

export function isPlanRequest(text: string) {
  return /what.*(?:today|new|(?:need|have) to do)|today.s plan|^start[.!? ]*$/i.test(
    text,
  );
}
export function planReply(ctx: TutorContext) {
  const left = ctx.today.plan.filter((p) => !p.done);
  const reviews = ctx.today.dueReviews;
  return {
    reply:
      (left.length
        ? "Today: " +
          left.map((p) => p.subject + " — " + p.topic).join("; ") +
          "."
        : "Today's planned lessons are complete.") +
      (reviews
        ? " You have " +
          reviews +
          " review" +
          (reviews === 1 ? "" : "s") +
          " due."
        : "") +
      (left.length ? " Shall we open " + left[0].topic + "?" : ""),
    href: left[0]?.href,
  };
}
export function readScreen(): ScreenState {
  const path = location.pathname;
  const screen = path.startsWith("/lesson/") ||
        document.querySelector("[data-testid=board-answer]")
      ? "question"
      : path.startsWith("/class")
        ? "lesson"
        : path.startsWith("/results")
          ? "results"
          : /^\/(subjects|practice)/.test(path)
            ? "subject"
            : "home";
  const owner =
    document.querySelector<HTMLElement>("[data-eden-owner]")?.dataset.edenOwner;
  let recentMessages: ScreenState["recentMessages"] = [];
  if (owner)
    try {
      recentMessages = screenState.shape.recentMessages.parse(
        JSON.parse(sessionStorage.getItem("eden.chat." + owner) ?? "[]"),
      );
    } catch {}
  return {
    screen,
    topic:
      document.querySelector<HTMLElement>("[data-eden-topic]")?.dataset
        .edenTopic,
    subject:
      document.querySelector<HTMLElement>("[data-eden-subject]")?.dataset
        .edenSubject ??
      path.match(/^\/subjects\/([^/]+)/)?.[1]?.replaceAll("-", " "),
    recentMessages,
  };
}
export function rememberTurn(
  owner: string | undefined,
  question: string,
  reply: string,
) {
  if (
    !owner ||
    document.querySelector<HTMLElement>("[data-eden-owner]")?.dataset
      .edenOwner !== owner ||
    !reply
  )
    return;
  const history = readScreen().recentMessages;
  if (
    history.at(-2)?.text === question.slice(0, 450) &&
    history.at(-1)?.text === reply.slice(0, 700)
  )
    return;
  const recent = [
    ...history,
    { role: "user", text: question.slice(0, 450) },
    { role: "assistant", text: reply.slice(0, 700) },
  ].slice(-10);
  try {
    sessionStorage.setItem("eden.chat." + owner, JSON.stringify(recent));
  } catch {}
}
