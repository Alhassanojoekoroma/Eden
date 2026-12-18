import { requireStudyHelp } from "@/server/study-help";
import { endpoint, body } from "@/server/http";
import { requireUser } from "@/server/session";
import { requireConsent } from "@/server/catalogue";
import { database } from "@/server/db";
import { budget, readAttempt } from "@/server/attempts";
import { hintCaption, namesSolution } from "@/lesson/feedback";
import { AppError } from "@/server/errors";
import { coachRequest, courseNotes, studyCoach } from "@/server/study-coach";

import { subjectsFor } from "@/server/roadmap";
import { isNavigationRequest, resolveStudentTool } from "@/tutor/student-tools";
import { getTutorContext } from "@/server/tutor-context";
import { isPlanRequest, planReply } from "@/tutor/context";
import { lessonById } from "@/tutor/lessons";
export const POST = endpoint(async req => {
  const id = await requireUser();
  const profile = await requireConsent(id);
  const input = await body(req, coachRequest, 16384);
  const db = database();
  await requireStudyHelp(id, profile.buddyMode);
  if (!await db.$transaction(tx => budget(tx, "study-conversation/" + id, 30, 60000))) throw new AppError("RATE_LIMIT", 429, "Give me a moment before your next question.");
  const view = input.view ?? {screen:"home" as const,recentMessages:[]};
  if (!input.attemptId) {
    const board = input.lessonId && lessonById(input.lessonId);
    const step = board ? board.steps.find(s=>s.do==="ask" && s.id===input.askId) : undefined;
    const ctx = await getTutorContext(id, {...view, topic:board ? board.topic : input.topic ?? view.topic, subject:board ? board.subject : view.subject},
      step?.do==="ask" ? {id:step.id,text:step.question,type:step.kind,attempts:input.boardResponse?.attempts??0,lastAnswer:input.boardResponse?.lastAnswer} : undefined);
    if(isNavigationRequest(input.question)){
      const catalogue=await subjectsFor(id);
      const tool=resolveStudentTool(input.question,catalogue.track.topics,ctx);
      if(tool) return tool;
    }
    if (isPlanRequest(input.question)) return {...planReply(ctx),tool:{name:"show_today_plan"},name:ctx.student.name};
    return studyCoach(input, profile.trackCode, req.signal, undefined, courseNotes, ctx);
  }
  const attempt = await readAttempt(id, input.attemptId, true);
  if (!attempt.formative || attempt.state.mode === "EXAM") throw new AppError("TUTOR_DISABLED", 403, "Study assistance is paused.");
  const index = attempt.state.stepIndex ?? 0;
  if (input.stepIndex !== index) throw new AppError("STALE_QUESTION", 409, "The lesson has moved to a new question.");
  const step = attempt.formative.course?.steps[index];
  const lesson = step?.lesson ?? attempt.lesson, rubric = step?.rubric ?? attempt.formative;
  const ctx = await getTutorContext(id, {...view,screen:"question",subject:attempt.topic.subjectCode,topic:attempt.topic.title},
    {id:lesson.id,text:lesson.prompt,type:lesson.widgetType,attempts:attempt.state.submissions-(attempt.state.priorSubmissions??0),
    lastAnswer:attempt.state.answer || undefined,isCorrect:attempt.state.stepPassed});
  if (isPlanRequest(input.question)) return {...planReply(ctx),tool:{name:"show_today_plan"}};
  if(isNavigationRequest(input.question)){
    const tool=resolveStudentTool(input.question,(await subjectsFor(id)).track.topics,ctx);
    if(tool)return tool;
  }
  if(/\b(help|hint|explain|why|don.t understand|do not understand|don.t get it|stuck)\b/i.test(input.question)){
    const seen=new Set(view.recentMessages.filter(m=>m.role==="assistant").map(m=>m.text));
    const hints=[1,2,3].map(n=>hintCaption(lesson,rubric,n,attempt.state.answer));
    const allowed=hints.filter(h=>!namesSolution(h,lesson,rubric));
    return {reply:allowed.find(h=>!seen.has(h))??(allowed[0]??"Look at the given quantities and identify what the question asks you to find.")};
  }
  const reply = await studyCoach({ ...input, topic: attempt.topic.title }, profile.trackCode, req.signal,
    attempt.approved ? undefined : null, courseNotes, ctx);
  return !attempt.state.completed && !attempt.state.stepPassed && namesSolution(reply.reply, lesson, rubric)
    ? { reply: hintCaption(lesson, rubric, 1) } : reply;
});
