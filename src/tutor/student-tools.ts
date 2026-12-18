import { z } from "zod";
import type { TutorContext } from "./context";
const text = z.string().min(1).max(160);
export const studentTool = z.discriminatedUnion("name", [
  z.object({
    name: z.literal("navigate"),
    subject: text,
    topic: text.optional(),
  }),
  z.object({ name: z.literal("open_lesson"), lessonId: text }),
  z.object({
    name: z.literal("start_practice"),
    subject: text,
    topic: text,
    count: z.number().int().min(1).max(15).optional(),
  }),
  z.object({ name: z.literal("show_today_plan") }),
  z.object({ name: z.literal("point_at"), target: text }),
  z.object({ name: z.literal("set_voice"), on: z.boolean() }),
]);
export const isNavigationRequest = (q: string) =>
  /^(?:(?:please|eden)\s+)*(?:open\b|go to\b|take me to\b|(?:i want to )?practi[cs]e\b|start\b|show me how|show today|i.m lost|turn (?:the )?voice (?:on|off)|voice (?:on|off)|point (?:to|at))/i.test(
    q.trim(),
  );
type Topic = {
  id: string;
  title: string;
  subjectCode: string;
  subject: string;
  lessons: { id: string; lessonId: string; title: string }[];
};
export function resolveStudentTool(
  raw: string,
  topics: Topic[],
  ctx: TutorContext,
) {
  const q = raw
    .toLowerCase()
    .replace(/\bmaths?\b/g, "mathematics")
    .trim();
  const terms = q
    .split(/\W+/)
    .filter(
      (w) =>
        w.length >= 4 &&
        ![
          "please",
          "open",
          "want",
          "with",
          "start",
          "take",
          "lesson",
          "practise",
          "practice",
          "questions",
          "point",
          "show",
          "from",
          "today",
          "subject",
          "board",
        ].includes(w),
    );
  const selectedSubject = topics.find((t) =>
    q.includes(t.subject.toLowerCase()),
  );
  const candidates = selectedSubject
    ? topics.filter((t) => t.subjectCode === selectedSubject.subjectCode)
    : topics;
  const subjectWords =
    selectedSubject?.subject.toLowerCase().split(/\W+/) ?? [];
  const topic =
    candidates.find(
      (t) =>
        q.includes(t.title.toLowerCase()) &&
        t.title.toLowerCase() !== selectedSubject?.subject.toLowerCase(),
    ) ??
    candidates.find((t) =>
      t.title
        .toLowerCase()
        .split(/\W+/)
        .some((w) => terms.includes(w) && !subjectWords.includes(w)),
    );
  const subject = selectedSubject ?? topic;
  const subjectTarget = subject
    ? "subject-" +
      (subject.subjectCode === "mathematics"
        ? "maths"
        : subject.subjectCode.replaceAll(" ", "-"))
    : "nav-subjects";
  const announce = (
    reply: string,
    tool: z.infer<typeof studentTool>,
    target?: string,
    href?: string,
  ) => ({ reply, tool: studentTool.parse(tool), target, href });
  if (/voice (?:on|off)/.test(q))
    return announce(q.includes("off") ? "Voice is off." : "Voice is on.", {
      name: "set_voice",
      on: !q.includes("off"),
    });
  if (/show me how|lost|point (?:at|to)/.test(q)) {
    const target = q.includes("practice") ? "nav-practice" : subjectTarget;
    return announce(
      subject
        ? "Find " + subject.subject + " here."
        : target === "nav-practice"
          ? "Practice opens your activities."
          : "Start with Subjects to see your learning paths.",
      { name: "point_at", target },
    );
  }
  if (/practi[cs]e/.test(q)) {
    const params = new URLSearchParams({ view: "bank" });
    const n = q.match(/\b(\d{1,2})\s*(questions?|exercises?)/);
    const count = n ? Math.max(1, Math.min(15, Number(n[1]))) : undefined;
    if (subject) params.set("subject", subject.subjectCode);
    if (topic) params.set("topic", topic.id);
    if (count) params.set("count", String(count));
    return announce(
      "Open Practice" + (topic ? " for " + topic.title : "") + ".",
      {
        name: "start_practice",
        subject: subject?.subject ?? ctx.student.level,
        topic: topic?.title ?? "Mixed practice",
        count,
      },
      "nav-practice",
      "/practice?" + params,
    );
  }
  if (subject && /open|go to|take me to|start/.test(q)) {
    const path =
      "/subjects/" +
      encodeURIComponent(subject.subjectCode.replaceAll(" ", "-"));
    const first = topic?.lessons[0];
    return announce(
      "Here is " + (topic?.title ?? subject.subject) + ".",
      { name: "navigate", subject: subject.subject, topic: topic?.title },
      subjectTarget,
      path + (first ? "?lesson=" + encodeURIComponent(first.id) : ""),
    );
  }
  if (/^start|open (?:it|my lesson)/.test(q)) {
    const first = ctx.today.plan.find((p) => !p.done);
    if (first) {
      const url = new URL(first.href, "https://eden.invalid");
      const lessonId =
        url.searchParams.get("lesson") ?? url.pathname.split("/").at(-1)!;
      return announce(
        "Let's open " + first.topic + ".",
        { name: "open_lesson", lessonId },
        "nav-subjects",
        first.href,
      );
    }
  }
}
