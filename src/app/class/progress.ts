"use server";

import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { requireConsent } from "@/server/catalogue";
import { database } from "@/server/db";
import { requireUser } from "@/server/session";
import { gradeAnswer, type Lesson } from "@/tutor/board";
import { lessonById } from "@/tutor/lessons";
import type { ClassBoardProps, ClassResult } from "@/tutor/ClassBoard";

export type BoardAnswer = Parameters<NonNullable<ClassBoardProps["onAnswer"]>>[0];
export type ClassRun = { runId: string; lessonId: string; answers: BoardAnswer[]; finish?: ClassResult };

// The board uses draft learning versions linked to the existing curriculum.
// Each Class lesson records progress against its curriculum topic.
const topics: Record<string, string> = {
  "maths-fraction-basics": "npse-mathematics-fractions",
  "maths-equivalent-fractions": "npse-mathematics-fractions",
  "maths-compare-fractions": "npse-mathematics-fractions",
  "maths-adding-fractions": "npse-mathematics-fractions",
  "maths-decimal-place-value": "npse-mathematics-decimals",
  "maths-algebra-intro": "bece-mathematics-linear-equations",
  "maths-simultaneous": "bece-mathematics-linear-equations",
  "chem-separating-mixtures": "bece-science-mixtures",
  "english-subject-verb": "bece-english-agreement",
};

async function registerBoard(tx: Prisma.TransactionClient, lesson: Lesson, versionId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${versionId}))`;
  if (await tx.lessonVersion.findUnique({ where: { id: versionId }, select: { id: true } })) return;
  let topicId = topics[lesson.id];
  if (!topicId) {
    const trackCode = lesson.level.startsWith("P") ? "NPSE" : lesson.level.startsWith("JSS") ? "BECE" : "WASSCE";
    const subjectCode = lesson.subject === "English Language" ? "english" : lesson.subject.toLowerCase();
    topicId = "board-topic-" + lesson.id;
    await tx.subject.upsert({ where: { code: subjectCode }, create: { code: subjectCode, name: lesson.subject }, update: {} });
    await tx.trackSubject.upsert({ where: { trackCode_subjectCode: { trackCode, subjectCode } }, create: { trackCode, subjectCode }, update: {} });
    await tx.topic.upsert({ where: { id: topicId }, create: { id: topicId, title: lesson.topic, trackCode, subjectCode }, update: {} });
  }
  const id = "class-board-" + lesson.id;
  await tx.lessonVersion.create({ data: {
    id: versionId, number: 1, title: lesson.title, purpose: "LEARNING", status: "DRAFT",
    definition: { id: lesson.id, level: lesson.level, subject: lesson.subject, topic: lesson.topic },
    lesson: { create: { id, topic: { connect: { id: topicId } } } },
    question: { create: {
      id: versionId, number: 1, provenance: "EDEN Tutor Kit v5", rights: "Unreviewed",
      rubric: { asks: lesson.steps.flatMap((step) => step.do === "ask" ? [{ id: step.id, answers: step.answers }] : []) },
      question: { create: { id } },
    } },
  } });
}

function checkedEvents(lesson: Lesson, run: ClassRun) {
  const asks = lesson.steps.filter((s) => s.do === "ask");
  const rows: Omit<Prisma.AttemptEventCreateManyInput, "attemptId">[] = [];
  let index = 0, tries = 0, firstTry = 0, usedSolution = 0;
  if (!Array.isArray(run.answers) || !run.answers.length || run.answers.length > 1000) {
    throw new Error("Invalid class answers.");
  }
  for (const [position, answer] of run.answers.entries()) {
    const step = asks[index];
    tries++;
    if (!step || answer?.lessonId !== lesson.id || answer.askId !== step.id || answer.attempts !== tries ||
        typeof answer.value !== "string" || answer.value.length > 4096 ||
        (answer.worked ? answer.worked !== true || answer.value !== "" : !answer.value.trim() ||
          (step.kind === "choice" && !step.options?.some((o) => o.id === answer.value)))) {
      throw new Error("Invalid class answer.");
    }
    const correct = !answer.worked && (step.kind === "choice" ? step.answers.includes(answer.value) : gradeAnswer(answer.value, step.answers));
    rows.push({
      eventId: step.id + "/" + tries, revision: rows.length + 1, kind: answer.worked ? "class-worked" : "class-answer", targetId: step.id,
      request: { value: answer.value }, result: { lessonId: lesson.id, askId: step.id, correct, attempts: tries },
    });
    if (correct && tries === 1) firstTry++;
    // Earlier clients advanced to a worked solution after exhausting the hints without recording that choice.
    const next = run.answers[position + 1];
    const oldLimit = step.kind === "text" ? step.hints.length + 1 : Math.min(2, (step.options?.length ?? 3) - 1);
    const legacyWorked = !correct && tries === oldLimit && (next ? next.askId !== step.id : Boolean(run.finish));
    if (answer.worked || legacyWorked) usedSolution++;
    if (correct || answer.worked || legacyWorked) { index++; tries = 0; }
  }
  if (run.finish) {
    if (index !== asks.length || run.finish.lessonId !== lesson.id || run.finish.asks !== index ||
        run.finish.firstTry !== firstTry || run.finish.usedSolution !== usedSolution) throw new Error("Invalid class result.");
    rows.push({
      eventId: "finish", revision: rows.length + 1, kind: "class-finish", targetId: lesson.id, request: {},
      result: { lessonId: lesson.id, asks: index, firstTry, usedSolution },
    });
  }
  return { rows, usedSolution };
}

export async function saveClassProgress(owner: string, run: ClassRun): Promise<void> {
  const userId = await requireUser();
  await requireConsent(userId);
  if (owner !== userId) throw new Error("Sign in to the original account to save.");
  if (!run || typeof run.runId !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(run.runId)) throw new Error("Invalid class session.");
  const lesson = lessonById(run.lessonId);
  if (!lesson) throw new Error("Unknown class lesson.");
  const { rows, usedSolution } = checkedEvents(lesson, run);
  const id = "class-" + createHash("sha256").update(userId + "/" + run.runId).digest("hex");
  const versionId = "class-v5-" + lesson.id;
  const runKey = "class/" + run.runId;
  await database().$transaction(async (tx) => {
    const lock = userId + "/" + versionId;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lock}))`;
    const fields = { id: true, revision: true, completedAt: true, worked: true } as const;
    const scope = { userId, lessonVersionId: versionId, mode: "PRACTICE" as const };
    const linked = await tx.attempt.findFirst({
      where: { ...scope, OR: [{ id }, { startRequests: { some: { userId, key: runKey } } }] }, select: fields,
    });
    let attempt = linked ?? await tx.attempt.findFirst({ where: { ...scope, completedAt: null }, select: fields });
    if (!attempt) {
      await registerBoard(tx, lesson, versionId);
      attempt = await tx.attempt.create({ data: { ...scope, id }, select: fields });
    }
    // The app permits one open attempt per learner, version and mode. A replay can
    // share that attempt, with its own start key, answer sequence and finish result.
    const prefix = attempt.id === id ? "" : "run:" + run.runId + "/";
    if (prefix && !linked) await tx.attemptStart.create({ data: { userId, key: runKey, attemptId: attempt.id } });
    const recorded = await tx.attemptEvent.findMany({
      where: { attemptId: attempt.id, ...(prefix ? { eventId: { startsWith: prefix } } : { NOT: { eventId: { startsWith: "run:" } } }) },
      orderBy: { revision: "asc" }, select: { eventId: true, request: true },
    });
    for (const [i, entry] of recorded.slice(0, rows.length).entries()) {
      if (entry.eventId !== prefix + rows[i].eventId ||
          (entry.request as { value?: string } | null)?.value !== (rows[i].request as { value?: string }).value) {
        throw new Error("Conflicting class answer.");
      }
    }
    const fresh = rows.slice(recorded.length);
    if (!fresh.length) return;
    await tx.attempt.update({ where: { id_userId: { id: attempt.id, userId } }, data: {
      revision: { increment: fresh.length }, submissions: { increment: fresh.filter((row) => row.kind === "class-answer").length },
      answer: run.answers[run.answers.length - 1].value, worked: attempt.worked || usedSolution > 0,
      ...(run.finish && !attempt.completedAt ? { completedAt: new Date(), score: Number(usedSolution === 0) } : {}),
    } });
    await tx.attemptEvent.createMany({ data: fresh.map((row, i) => ({
      ...row, attemptId: attempt.id, revision: attempt.revision + i + 1, eventId: prefix + row.eventId,
      request: { runId: run.runId, ...(row.request as { value?: string }) },
    })) });
  });
}
