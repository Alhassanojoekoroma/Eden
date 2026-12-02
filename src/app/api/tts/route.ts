import { sessionId } from "@/server/session";
import { database } from "@/server/db";
import { budget } from "@/server/attempts";
import { addLessonLines, addSubjectGreetings, fixedTutorLines } from "@/server/tutor-lines";
import { createAudioCache, createTutorTts } from "@/server/tutor-tts";
import { join } from "node:path";

export const runtime = "nodejs";

let catalogue: { expires: number; lines: Set<string> } | undefined;
async function allowed(text: string) {
  if (fixedTutorLines.has(text)) return true;
  if (!catalogue || catalogue.expires < Date.now()) {
    const db = database();
    const [lessons, subjects] = await Promise.all([
      db.lessonVersion.findMany({ where: { status: "APPROVED", purpose: "LEARNING" }, select: { definition: true } }),
      db.subject.findMany({ select: { name: true } }),
    ]);
    const lines = new Set<string>();
    lessons.forEach(({ definition }) => addLessonLines(definition, lines));
    addSubjectGreetings(subjects.map(subject => subject.name), lines);
    catalogue = { expires: Date.now() + 60000, lines };
  }
  return catalogue.lines.has(text);
}

export const POST = createTutorTts({
  session: sessionId,
  allowed,
  withinLimit: user => budget(database(), "tutor-tts/" + user, 60, 600000),
  audio: createAudioCache(join(process.cwd(), ".next", "cache", "tutor-tts")),
});
