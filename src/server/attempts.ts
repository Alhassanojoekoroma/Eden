import type { Attempt, Prisma } from "@/generated/prisma/client";
import {
  lessonSchema,
  type Lesson,
  type Mode,
  type Snapshot,
  type StudentEvent,
  type StartingCheck,
} from "@/lesson/contracts";
import { database } from "./db";
import { privateQuestion, tutorReply, modelReply } from "./dialogue";
import { privacyVersion } from "@/lesson/contracts";
import { requireConsent, roadmapLessons, visibleVersions } from "./catalogue";
import { AppError, missing } from "./errors";
import { rubricSchema, type Rubric } from "./content";
import { independentWin, transition, type Outcome } from "./engine";
import { ladderPlan } from "@/lesson/authored-plan";
import { hintLevelOf } from "@/lesson/hint-ladder";
import { effectiveBuddyMode, isTutorRequest, type BuddyMode } from "@/lesson/buddy";
import { fractionWidget } from "@/lesson/fraction-widget";
import { saveSkillGrade } from "./skill-progress";
import { safeMethod, namesSolution } from "@/lesson/feedback";

export const startingCheckFilter = { key: { startsWith: "starting-check/" } };
export const startingCheckRequests = {
  where: startingCheckFilter,
  select: { key: true },
  take: 1,
} as const;
export function startingLessonFor(requests: { key: string }[]) {
  return requests[0]?.key.split("/")[3];
}

function snapshot(row: Attempt): Snapshot {
  const {
    id,
    mode,
    revision,
    answer,
    submissions,
    hintCount,
    worked,
    score,
    completedAt,
  } = row;
  return {
    id,
    mode,
    revision,
    answer,
    submissions,
    hintCount,
    worked,
    score,
    completed: completedAt !== null,
  };
}
async function owned(tx: Prisma.TransactionClient, userId: string, id: string) {
  const attempt = await tx.attempt.findFirst({
    where: { id, userId, lessonVersion: visibleVersions() },
    include: {
      lessonVersion: {
        include: {
          question: true,
          lesson: {
            include: {
              topic: {
                select: { subjectCode: true, trackCode: true, title: true },
              },
            },
          },
        },
      },
      startRequests: startingCheckRequests,
      events: {
        orderBy: { revision: "desc" },
        take: 1,
        select: { result: true, kind: true },
      },
    },
  });
  if (!attempt) missing();
  return attempt;
}
function currentState(row: Awaited<ReturnType<typeof owned>>) {
  const latest = row.events[0]?.result as unknown as Outcome | undefined;
  // Step position belongs to the same immutable, versioned event as the saved answer.
  return { ...latest?.state, ...snapshot(row) };
}
// Apply today's reveal rules when replaying an older event, without rewriting its history.
function presentSavedOutcome(
  saved: Outcome,
  base: Lesson,
  marking: Rubric,
  kind?: string,
  buddyMode: BuddyMode = "GUIDED",
): Outcome {
  const state = saved.state;
  if (buddyMode === "OFF" || (buddyMode === "QUIET" && (kind === "check" || kind === "unmatched_wrong")))
    return { ...saved, plan: undefined, source: undefined, substepPrompt: undefined,
      explanation: state.completed || state.stepPassed ? saved.explanation : undefined };
  if (state.completed || state.stepPassed) return saved;
  if (state.mode === "EXAM") return { state };
  const step = marking.course?.steps[state.stepIndex ?? 0];
  const lesson = step?.lesson ?? base;
  const rubric = step?.rubric ?? marking;
  if (kind === "worked") return { state, explanation: safeMethod(lesson, rubric) };
  const result = { ...saved };
  if (saved.explanation)
    result.explanation = state.worked
      ? safeMethod(lesson, rubric)
      : undefined;
  const plan = saved.plan;
  const allowSolution = kind === "hint" && state.mode === "LEARN" && hintLevelOf(state) === 3;
  if (
    !allowSolution && plan?.actions.some(
      (action) =>
        "text" in action && namesSolution(action.text, lesson, rubric),
    )
  ) {
    result.plan = ladderPlan(
      lesson,
      rubric,
      hintLevelOf(state),
      state.revision,
      state.mode, state.answer, undefined, false,
    );
    result.plan.actionBatchId = plan.actionBatchId;
    result.source = "static";
  }
  return result;
}
export async function readAttempt(
  userId: string,
  id: string,
  forLessonRoom = false,
) {
  const profile = await requireConsent(userId);
  const row = await owned(database(), userId, id);
  const state = currentState(row);
  const lesson = lessonSchema.parse(row.lessonVersion.definition);
  const marking = rubricSchema.parse(row.lessonVersion.question.rubric);
  const step = marking.course?.steps[state.stepIndex ?? 0];
  const saved = row.events[0]?.result as unknown as Outcome | undefined;
  const result = saved && presentSavedOutcome(saved, lesson, marking, row.events[0]?.kind, profile.buddyMode);
  const startingLesson = startingLessonFor(row.startRequests);
  return {
    startingLesson,
    state,
    lesson,
    versionId: row.lessonVersionId,
    approved: row.lessonVersion.status === "APPROVED",
    topicId: row.lessonVersion.lesson.topicId,
    topic: row.lessonVersion.lesson.topic,
    title: row.lessonVersion.title,
    formative: forLessonRoom && state.mode !== "EXAM" ? marking : undefined,
    feedback: result?.feedback,
    plan: result?.plan,
    source: result?.source,
    explanation:
      state.completed || state.stepPassed
        ? (step?.rubric ?? marking).explanation
        : state.worked && profile.buddyMode !== "OFF"
          ? safeMethod(step?.lesson ?? lesson, step?.rubric ?? marking)
          : undefined,
  };
}
export async function budget(
  tx: Prisma.TransactionClient,
  key: string,
  maximum: number,
  windowMs: number,
) {
  const now = Date.now(),
    interval = Math.floor(now / windowMs);
  const expires = new Date((interval + 1) * windowMs);
  const rows = await tx.$queryRaw<{ count: number }[]>`
    INSERT INTO "UsageBucket" ("key", "count", "expiresAt") VALUES (${key + "/" + interval}, 1, ${expires})
    ON CONFLICT ("key") DO UPDATE SET "count" = "UsageBucket"."count" + 1
    WHERE "UsageBucket"."count" < ${maximum} RETURNING "count"`;
  return rows.length === 1;
}
export async function lockedProfile(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  const rows = await tx.$queryRaw<
    { trackCode: string; buddyMode: BuddyMode }[]
  >`SELECT "trackCode", "buddyMode" FROM "LearnerProfile"
    WHERE "userId" = ${userId} AND "consentVersion" = ${privacyVersion} FOR SHARE`;
  if (!rows.length)
    throw new AppError(
      "CONSENT_REQUIRED",
      403,
      "Complete your learning preferences first.",
    );
  return rows[0];
}
export async function startSubjectCheck(userId: string, input: StartingCheck) {
  const profile = await requireConsent(userId);
  const { trackCode, subjectCode } = input;
  if (
    trackCode !== profile.trackCode ||
    !(
      profile.subjectCode === subjectCode ||
      profile.subjects.some(
        (s) => s.trackCode === trackCode && s.subjectCode === subjectCode,
      )
    )
  )
    missing();
  const prefix = "starting-check/" + trackCode + "/" + subjectCode + "/";
  const previous = await database().attemptStart.findFirst({
    where: { userId, key: { startsWith: prefix } },
    select: { key: true, attempt: { select: { lessonVersionId: true } } },
  });
  if (previous)
    return startAttempt(
      userId,
      previous.attempt.lessonVersionId,
      "PRACTICE",
      previous.key,
    );
  const available = {
    ...visibleVersions(),
    lesson: { ...roadmapLessons, topic: { trackCode, subjectCode } },
  };
  const options = {
    orderBy: [
      { lesson: { position: "asc" } },
      { lessonId: "asc" },
      { number: "desc" },
    ],
    select: { id: true, question: { select: { rubric: true } } },
  } satisfies Prisma.LessonVersionFindFirstArgs;
  const versions = database().lessonVersion;
  // A subject may contain only standalone activities, as NPSE Science does.
  const first =
    (await versions.findFirst({
      ...options,
      where: { ...available, lessonId: { startsWith: "course-" } },
    })) ?? (await versions.findFirst({ ...options, where: available }));
  if (!first) missing();
  const step = rubricSchema.parse(first.question.rubric).course?.steps[0]
    ?.lesson;
  return startAttempt(
    userId,
    step ? step.id + "-v" + step.version : first.id,
    "PRACTICE",
    prefix + first.id,
  );
}

export async function startAttempt(
  userId: string,
  versionId: string,
  mode: Mode,
  key: string,
) {
  return database().$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const profile = await lockedProfile(tx, userId);
      const request = await tx.attemptStart.findUnique({
        where: { userId_key: { userId, key } },
        include: { attempt: true },
      });
      const requested = request?.attempt;
      if (
        requested &&
        (requested.lessonVersionId !== versionId || requested.mode !== mode)
      )
        throw new AppError("KEY_CONFLICT", 409, "Start a new request.");
      const version = await tx.lessonVersion.findFirst({
        where: {
          id: versionId,
          ...visibleVersions(),
          lesson: { topic: { trackCode: profile.trackCode } },
        },
        include: { lesson: true },
      });
      if (!version) missing();
      if (mode === "EXAM" && /^(course|mix)-/.test(version.lessonId))
        throw new AppError(
          "MOCK_REQUIRED",
          422,
          "Open a timed mock for a multi-question exam.",
        );
      const check = key.startsWith("starting-check/");
      if (check) {
        const [, track, subject] = key.split("/");
        const selected = await tx.learnerProfile.findFirst({
          where: {
            userId,
            trackCode: track,
            OR: [
              { subjectCode: subject },
              {
                subjects: { some: { trackCode: track, subjectCode: subject } },
              },
            ],
          },
          select: { userId: true },
        });
        if (!selected) missing();
        if (!requested) {
          const prior = await tx.attemptStart.findFirst({
            where: {
              userId,
              key: {
                startsWith: "starting-check/" + track + "/" + subject + "/",
              },
            },
            select: { attemptId: true },
          });
          if (prior)
            return currentState(await owned(tx, userId, prior.attemptId));
        }
      }
      if (requested) return currentState(await owned(tx, userId, requested.id));
      const active = await tx.attempt.findFirst({
        where: { userId, lessonVersionId: versionId, mode, completedAt: null },
      });
      if (!active && version.lessonId.startsWith("course-")) {
        const completed = {
          userId,
          mode: "LEARN" as const,
          completedAt: { not: null },
        };
        const own = await tx.attempt.findFirst({
          where: {
            ...completed,
            lessonVersion: { lessonId: version.lessonId },
          },
          select: { id: true },
        });
        if (!own) {
          const required = await tx.lesson.findFirst({
            where: {
              topicId: version.lesson.topicId,
              id: { startsWith: "course-" },
              OR: [
                { position: { lt: version.lesson.position } },
                {
                  position: version.lesson.position,
                  id: { lt: version.lessonId },
                },
              ],
              versions: {
                some: visibleVersions(),
                none: { attempts: { some: completed } },
              },
            },
            select: { id: true },
          });
          if (required)
            throw new AppError(
              "LESSON_LOCKED",
              403,
              "Complete the preceding lesson in this topic first.",
            );
        }
      }
      if (!(await budget(tx, "start/" + userId, 40, 3600000)))
        throw new AppError(
          "RATE_LIMIT",
          429,
          "Take a break and try again later.",
        );
      const attempt =
        active ||
        (await tx.attempt.create({
          data: { userId, lessonVersionId: versionId, mode },
        }));
      await tx.attemptStart.create({
        data: { userId, key, attemptId: attempt.id },
      });
      return active
        ? currentState(await owned(tx, userId, attempt.id))
        : snapshot(attempt);
    },
    { timeout: 12000, maxWait: 10000 },
  );
}
export async function applyEvent(
  userId: string,
  id: string,
  event: StudentEvent,
  requestSignal?: AbortSignal,
): Promise<Outcome> {
  const dialogueSignal = event.action.kind === "ask" ? requestSignal : undefined;
  return database().$transaction(
    async (tx) => {
      const profile = await lockedProfile(tx, userId);
      dialogueSignal?.throwIfAborted();
      const buddyMode = effectiveBuddyMode(profile.buddyMode, event.buddyMode);
      // Serialize the read/evaluate/write, including mastery and retries, across tabs and instances.
      await tx.$queryRaw`SELECT id FROM "Attempt" WHERE id = ${id} AND "userId" = ${userId} FOR UPDATE`;
      const row = await owned(tx, userId, id);
      const duplicate = await tx.attemptEvent.findUnique({
        where: { attemptId_eventId: { attemptId: id, eventId: event.eventId } },
      });
      const savedRequest =
        event.action.kind === "ask"
          ? { ...event, action: privateQuestion(event.action) }
          : event;
      if (duplicate) {
        const original = duplicate.request as unknown as StudentEvent;
        if (
          original.expectedRevision !== event.expectedRevision ||
          original.action.kind !== event.action.kind ||
          original.buddyMode !== event.buddyMode ||
          (original.action.kind === "hint" && event.action.kind === "hint" &&
            (original.action.again !== event.action.again || original.action.offer !== event.action.offer)) ||
          (event.action.kind === "ask" &&
            (original.action as unknown as { digest?: string }).digest !==
              privateQuestion(event.action).digest) ||
          ("value" in original.action ? original.action.value : undefined) !==
            ("value" in event.action ? event.action.value : undefined)
        )
          throw new AppError(
            "KEY_CONFLICT",
            409,
            "This request identifier has already been used.",
          );
        return presentSavedOutcome(
          duplicate.result as unknown as Outcome,
          lessonSchema.parse(row.lessonVersion.definition),
          rubricSchema.parse(row.lessonVersion.question.rubric),
          duplicate.kind,
          buddyMode,
        );
      }
      if (row.revision !== event.expectedRevision)
        throw new AppError(
          "STALE_LESSON_REVISION",
          409,
          "This lesson changed in another tab. Reload to continue.",
        );
      if (!(await budget(tx, "events/" + userId, 180, 60000)))
        throw new AppError(
          "RATE_LIMIT",
          429,
          "Please wait a moment and try again.",
        );
      const canonical = rubricSchema.parse(row.lessonVersion.question.rubric);
      const previous = currentState(row);
      const step = canonical.course?.steps[previous.stepIndex ?? 0];
      const lesson =
        step?.lesson ?? lessonSchema.parse(row.lessonVersion.definition);
      const rubric = step?.rubric ?? canonical;
      // An authored hint queued offline still needs a revision receipt after the learner turns Buddy off.
      const cancelled = previous.mode !== "EXAM" && !previous.completed && !previous.stepPassed &&
        profile.buddyMode === "OFF" && event.buddyMode !== undefined && event.buddyMode !== "OFF" &&
        event.action.kind !== "ask" && isTutorRequest(event.action);
      const { outcome, offerHint }: { outcome: Outcome; offerHint: boolean } = cancelled
        ? { outcome: { state: { ...previous, revision: previous.revision + 1 } }, offerHint: false }
        : transition(
        previous,
        lesson,
        canonical,
        event.action,
        event.eventId,
        buddyMode,
      );
      const state = outcome.state;
      if (offerHint || outcome.plan) {
        if (offerHint && event.action.kind === "ask") {
          if (!(await budget(tx, "talk/" + userId, 24, 15 * 60000)))
            throw new AppError(
              "RATE_LIMIT",
              429,
              "Take a short break before asking again.",
            );
          const history = await tx.attemptEvent.findMany({
            where: { attemptId: id, kind: { in: ["ask", "hint", "check", "unmatched_wrong"] } },
            orderBy: { revision: "desc" },
            select: { result: true },
            take: 3,
          });
          const captions = history.flatMap((r) => {
            const prior = r.result as unknown as Outcome;
            if ((prior.state.stepIndex ?? 0) !== (state.stepIndex ?? 0)) return [];
            const a = prior.plan?.actions[0];
            return a?.type === "speak" ? [a.text] : [];
          });
          const question = privateQuestion(event.action);
          const canUseModel = question.intent === "question" &&
            process.env.EDEN_TUTOR_PROVIDER === "structured" && row.lessonVersion.status === "APPROVED";
          const previousAsks = canUseModel ? await tx.attemptEvent.findMany({
            where: { attemptId: id, kind: "ask", request: { path: ["action", "digest"], equals: question.digest },
              result: { path: ["state", "answer"], equals: state.answer } },
            select: { result: true },
          }) : [];
          const repeated = previousAsks.some((e) => ((e.result as unknown as Outcome).state.stepIndex ?? 0) === (state.stepIndex ?? 0));
          const cloud = canUseModel && !repeated && await budget(tx, "model/" + userId, 8, 86400000)
            && await budget(tx, "model/global", 200, 86400000);
          Object.assign(
            outcome,
            await tutorReply(
              lesson,
              rubric,
              state,
              event.action,
              captions,
              cloud ? (context) => modelReply(context, dialogueSignal) : undefined,
              {
                subject: row.lessonVersion.lesson.topic.subjectCode,
                track: row.lessonVersion.lesson.topic.trackCode,
                objective: [canonical.course?.objective ?? lesson.title,
                  lesson.widgetType === "fraction_shading" && fractionWidget.describe({ parts: lesson.parts }, state.answer),
                ].filter(Boolean).join(". "),
                checks: state.submissions - (state.priorSubmissions ?? 0),
                hintsUsed: state.stepHints ?? state.hintCount,
              },
            ),
          );
          Object.assign(outcome, presentSavedOutcome(outcome, lesson, rubric, "ask"));
        }
        await tx.tutorSession.upsert({
          where: { attemptId: id },
          create: { attemptId: id, turns: 1, lastSource: outcome.source! },
          update: { turns: { increment: 1 }, lastSource: outcome.source! },
        });
      }
      await tx.attempt.update({
        where: { id, userId },
        data: {
          answer: state.answer,
          revision: state.revision,
          submissions: state.submissions,
          hintCount: state.hintCount,
          worked: state.worked,
          score: state.score,
          completedAt: state.completed ? new Date() : null,
        },
      });
      // A bank entry and its optional starting check can share one open practice
      // attempt. Preserve normal progress if the learner opened it from the bank.
      if (
        state.completed &&
        (!row.startRequests.length ||
          (await tx.attemptStart.findFirst({
            where: {
              attemptId: id,
              NOT: startingCheckFilter,
            },
            select: { attemptId: true },
          })))
      ) {
        const topicId = row.lessonVersion.lesson.topicId,
          win = Number(independentWin(state));
        await tx.mastery.upsert({
          where: { userId_topicId: { userId, topicId } },
          create: { userId, topicId, completions: 1, independentWins: win },
          update: {
            completions: { increment: 1 },
            independentWins: { increment: win },
          },
        });
      }
      if (event.action.kind === "check") {
        const used = previous.maxHintLevel ?? ((previous.stepHints ?? previous.hintCount) ? hintLevelOf(previous) : 0);
        await saveSkillGrade(tx, userId, row.lessonVersion.lesson.topicId, id + "/" + event.eventId,
          { correct: outcome.feedback === "correct", misconceptionId: outcome.misconceptionId }, used, new Date());
      }
      await tx.attemptEvent.create({
        data: {
          attemptId: id,
          eventId: event.eventId,
          revision: state.revision,
          kind: cancelled ? "guidance_cancelled" : outcome.eventType ?? event.action.kind,
          targetId: outcome.plan?.actions.find((a) => "targetId" in a)?.targetId ?? "answer-input",
          request: savedRequest,
          result: outcome as unknown as Prisma.InputJsonValue,
        },
      });
      dialogueSignal?.throwIfAborted();
      return outcome;
    },
    { timeout: 18000, maxWait: 10000 },
  );
}
