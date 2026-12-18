import { z } from "zod";
import { LESSONS, lessonById } from "@/tutor/lessons";
import { questionIntent, requestTutorModel } from "./dialogue";
import { catalogue, visibleVersions } from "./catalogue";
import { database } from "./db";

import { EDEN_PROMPT, screenState, type TutorContext } from "@/tutor/context";
const turn = z.object({ question: z.string().max(450), reply: z.string().max(700) });
export const coachRequest = z.object({
  question: z.string().trim().min(1).max(450), lessonId: z.string().max(120).optional(),
  boardResponse:z.object({attempts:z.int().min(0).max(200),lastAnswer:z.string().max(160)}).optional(),
  askId: z.string().max(100).optional(), topic: z.string().max(140).optional(),
  attemptId: z.string().min(1).max(120).optional(), stepIndex: z.number().int().nonnegative().optional(),
  previousTopic: z.string().max(120).optional(), view: screenState.optional(), history: z.array(turn).max(5).default([]),
});
type Request = z.infer<typeof coachRequest>;
const filler = new Set("what when where which how why can could you tell explain please would does do this that give another about example more again mean means should need want with from work help the are for and than have make has was does like show they their them into some something very will also different help understand".split(" "));
const words = (s: string) => new Set((s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(w => w.length > 2 && !filler.has(w)).map(w => w.replace(/s$/, "")));
const overlap = (a: Set<string>, b: Set<string>) => [...a].filter(w => b.has(w)).length;
const lessons = LESSONS.map(lesson => {
  const passages = lesson.steps.flatMap(step => {
    if (step.do === "ask" || step.do === "clear" || !step.say) return [];
    return [{ text: step.do === "write" && step.style !== "title" ? step.text + ". " + step.say : step.say, tokens: words(step.say + (step.do === "write" ? " " + step.text : "")) }];
  });
  return { lesson, passages, keywords: words([lesson.topic, ...lesson.keywords].join(" ")) };
});
const output = z.object({ reply: z.string().trim().min(2).max(700) });

// Read only the objective and recap of a course the learner can already open.
export async function courseNotes(track: string, question: string, previous?: string) {
  const current = (await catalogue()).find(t => t.code === track);
  const query = words(question);
  const candidates = current?.topics.flatMap(t => t.lessons.filter(l => l.lessonId.startsWith("course-")).map(l => ({
    id: l.id, title: l.title,
    score: 4 * overlap(query, words(l.title)) + 2 * overlap(query, words(t.title)) +
      (l.id === previous && /another|again|example|simpler|more|that/i.test(question) ? 4 : 0),
  }))).sort((a, b) => b.score - a.score);
  const match = candidates?.[0];
  if (!match?.score) return;
  const record = await database().lessonVersion.findFirst({ where: { id: match.id, ...visibleVersions() },
    select: { question: { select: { rubric: true } } } });
  const notes = z.object({ course: z.object({ objective: z.string(), recap: z.string() }) }).safeParse(record?.question.rubric);
  if (notes.success) return { ...match, facts: [notes.data.course.recap, notes.data.course.objective] };
}

function speedExample(question: string) {
  const distances = [...question.matchAll(/\b(\d+(?:\.\d+)?)\s*(km|kilometres?|kilometers?|m|metres?|meters?)\b/gi)];
  const times = [...question.matchAll(/\b(\d+(?:\.\d+)?)\s*(h|hours?|s|seconds?|minutes?)\b/gi)];
  if (distances.length !== 1 || times.length !== 1 || /\b(mph|miles?|feet|yards?)\b|[-−]\s*\d|\d\s*[/,]\s*\d/i.test(question)) return;
  const [distance] = distances, [time] = times;
  if (!/\bspeed\b/i.test(question) || !distance || !time || Number(time[1]) <= 0 ||
      /\b(acceleration|velocity change|speed of light)\b/i.test(question)) return;
  const metres = Number(distance[1]) * (/^k/i.test(distance[2]) ? 1000 : 1);
  const seconds = Number(time[1]) * (/^h/i.test(time[2]) ? 3600 : /^min/i.test(time[2]) ? 60 : 1);
  const inKmH = /km\s*\/\s*h|kilomet(?:re|er)s per hour/i.test(question) ||
    (!/m\s*\/\s*s|met(?:re|er)s per second/i.test(question) && /^k/i.test(distance[2]) && /^h/i.test(time[2]));
  const d = inKmH ? metres / 1000 : metres, t = inKmH ? seconds / 3600 : seconds;
  const unit = inKmH ? "km/h" : "m/s";
  return `Average speed is total distance divided by total time. In ${inKmH ? "kilometres and hours" : "metres and seconds"}, that is ${d} divided by ${t}, giving about ${Number((d / t).toPrecision(5))} ${unit}.`;
}

export async function studyCoach(input: Request, track: string, signal?: AbortSignal, provider: typeof requestTutorModel | null = requestTutorModel, library?: typeof courseNotes, tutorContext?: TutorContext) {
  const { question, history } = input;
  if (questionIntent(question) === "redirect") return { reply: "Keep personal details private. Which part of your schoolwork would you like to discuss?" };
  const query = words(question);
  const active = input.lessonId && lessonById(input.lessonId);
  const check = active ? active.steps.find(s => s.do === "ask" && s.id === input.askId) : undefined;
  const guided = check?.do === "ask" ? check : undefined;
  if (guided && /^(?:i (?:don.t|do not) (?:understand|get it)|help|hint|why|explain|another example|can you give (?:a|another) hint)[?.! ]*$/i.test(question.trim())) {
    const clues = [...guided.hints, ...((active && active.steps) || []).flatMap(s => s.do==="write" && s.say ? [s.say] : [])];
    return {reply:clues.find(h=>!history.some(t=>t.reply===h)) ?? clues[0],lessonId:input.lessonId};
  }
  const calculation = !guided && speedExample(question);
  if (calculation) return { reply: calculation, lessonId: "jss1-average-speed" };
  const followup = !query.size || /\b(it|that|this|again|example|simpler|another|why|mean by)\b/i.test(question);
  const sorted = lessons.map(entry => {
    const hits = overlap(query, entry.keywords);
    const detail = Math.max(0, ...entry.passages.map(p => overlap(query, p.tokens)));
    const contextual = entry.lesson.id === input.lessonId || entry.lesson.id === input.previousTopic;
    const topicMatch = input.topic ? overlap(words(input.topic), entry.keywords) : 0;
    return { ...entry, score: 4 * hits + detail + (contextual && followup ? 3 : 0) + topicMatch };
  }).sort((a, b) => b.score - a.score);
  const match = sorted[0]?.score > 0 ? sorted[0] : undefined;
  const course = !guided && library ? await library(track, question, input.previousTopic) : undefined;
  const useCourse = course && course.score > (match?.score ?? 0);
  const topicId = useCourse ? course.id : match?.lesson.id;
  const previous = new Set(history.map(h => h.reply));
  const passages = match?.passages.map((p, index) => ({
    ...p, score: overlap(query, p.tokens) + (/example|show me/i.test(question) && index > 0 ? 2 : 0),
  })).sort((a, b) => b.score - a.score) ?? [];
  const best = passages.find(p => !previous.has(p.text)) ?? passages[0];
  const context = { CONTEXT: tutorContext && {screen:tutorContext.screen,level:tutorContext.student.level,topic:tutorContext.topic}, track, question, history: history.filter(h => questionIntent(h.question) !== "redirect" && questionIntent(h.reply) !== "redirect"),
    topic: active ? active.topic : useCourse ? course.title : match?.lesson.topic,
    facts: useCourse ? course.facts : passages.slice(0, 3).map(p => p.text),
    currentQuestion: guided?.question, hints: guided?.hints };
  if (provider && process.env.EDEN_TUTOR_PROVIDER === "structured") {
    try {
      const reply = output.parse(await provider(
        EDEN_PROMPT + "\nReturn JSON with a plain-text reply. Use the supplied hints. Keep personal details private.",
        context, signal)).reply;
      if (reply.split(/\s+/).length < 60 && questionIntent(reply) !== "redirect" && !/[<>]/.test(reply) && !previous.has(reply) &&
          !guided?.answers.some(a => new RegExp("\\b" + a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(reply))) {
        return { reply, lessonId: topicId };
      }
    } catch { if (signal?.aborted) throw signal.reason; }
  }
  if (guided && ((followup && (!match || match.lesson.id === input.lessonId)) || /\b(answer|hint|stuck|mistake|wrong|check)\b/i.test(question))) {
    return { reply: guided.hints.find(h => !previous.has(h)) ?? guided.hints[0], lessonId: input.lessonId };
  }
  if (useCourse) return { reply: course.facts.find(f => !previous.has(f)) ?? course.facts[0], lessonId: course.id };
  if (best && match) return { reply: best.text.slice(0, 700), lessonId: match.lesson.id };
  const options = tutorContext?.today.plan.filter(p => !p.done).slice(0, 2).map(p => p.topic) ?? [];
  const suggestions = input.topic ? ["a worked example of " + input.topic, "a hint for the next step"] :
    options.length >= 2 ? options : ["a worked example", "today's practice"];
  const prompts = ["Would you like " + suggestions.join(" or ") + "?", "We can start with " + suggestions[0] + ". Shall we try it?", "Would you prefer a hint or today's plan?"];
  return { reply: prompts.find(p => !previous.has(p)) ?? "Say start to open today's first lesson." };
}
