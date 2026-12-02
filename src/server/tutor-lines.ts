import { CORRECT_LINES, WRONG_LINES } from "../tutor/coach";
import { greeting, pathIntro, respond } from "../tutor/guide";
import { onboardingScript, type OnboardingStep } from "../tutor/onboarding";

const steps: OnboardingStep[] = ["guide-on", "account", "exam", "subjects", "roadmap", "start"];
const genericContext = { subjects: [] };

export const fixedTutorLines = new Set([
  ...CORRECT_LINES,
  ...WRONG_LINES,
  ...steps.flatMap(step => onboardingScript(step)),
  ...["NPSE", "BECE", "WASSCE"].flatMap(exam => onboardingScript("subjects", { exam })),
  ...greeting(genericContext).script,
  ...pathIntro("current"),
  ...(["help", "signup", "unknown", "continue"] as const).flatMap(type => respond({ type }, genericContext).script),
].map(line => typeof line === "string" ? line : line.say).filter((line): line is string => !!line));

for (const line of [
  "Voice is on. I'll read things out for you.",
  "Let's look at this together.",
  "Try again when you are ready.",
  'Try another answer, or tap "I don\'t get it" and I\'ll explain the idea.',
  "Angles around a point add up to 360 degrees. Look at the marked angles and the missing angle.",
  "Look closely at the marked part of the problem and check your first step.",
  "Check your entry and try again when you are ready.",
]) fixedTutorLines.add(line);

// Only narration from published lesson content may leave the server. Learner input
// (including an arbitrary name in otherwise plausible prose) cannot qualify.
export function addLessonLines(value: unknown, lines: Set<string>) {
  if (!value || typeof value !== "object") return;
  for (const [field, child] of Object.entries(value)) {
    if (typeof child === "string" && ["prompt", "say", "hint", "explanation"].includes(field)) lines.add(child);
    else if (field === "hints" && Array.isArray(child)) {
      for (const hint of child) {
        if (typeof hint === "string") lines.add(hint);
        else addLessonLines(hint, lines);
      }
    } else addLessonLines(child, lines);
  }
}

export function addSubjectGreetings(names: string[], lines: Set<string>) {
  for (const name of names) {
    const subject = { id: name, name, lastActivityAt: 1 };
    for (const other of [undefined, ...names.filter(other => other !== name)]) {
      const subjects = other ? [subject, { id: other, name: other, lastActivityAt: null }] : [subject];
      for (const beat of greeting({ subjects }).script) if (beat.say) lines.add(beat.say);
    }
    lines.add(`Great, let's open ${name}.`);
    lines.add(`Okay, let's continue with ${name}.`);
  }
}
