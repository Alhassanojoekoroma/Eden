// Deterministic coaching rules. NO AI calls. Turns "what just happened" into a Script for the Director.
//
//  - startQuestion(q)   -> read the question aloud (+ optional ring/point)         [learn mode only]
//  - onResult(q, r)     -> correct: happy + short praise
//                          wrong #1: encouraging, short line
//                          wrong #COACH_AFTER_WRONG and later: Buddy comes in on his own, points at the
//                          problem, explains the likely mistake (authored) and gives the next hint.
//  - dismiss(q)         -> student said "Not now": no more auto-coaching on this question
//  - Exam mode ('exam') -> always returns empty scripts (silent).
//  - Leak guard: a beat is dropped if it contains a final answer, unless its hint has revealsAnswer.
import type { Action, Beat, Hint, ResultInfo, Script, TutorQuestion } from './types';

export const COACH_AFTER_WRONG = 2;

export const CORRECT_LINES = [
  'Yes, well done!', "That's right. Nice work.", "Exactly! You've got it.",
  'Great thinking. Correct!', 'Correct. Keep it going!',
];
export const WRONG_LINES = [
  "Not quite yet. Have another look.", "Good try. Let's check that again.",
  'Close! Take another look.', 'Almost there. Try once more.',
];

interface QState { wrong: number; dismissed: boolean; lastLine: number }

export class Coach {
  private q = new Map<string, QState>();
  private lastCorrect = -1;
  private lastWrong = -1;
  constructor(private coachAfter = COACH_AFTER_WRONG) {}

  private st(id: string): QState {
    let s = this.q.get(id);
    if (!s) { s = { wrong: 0, dismissed: false, lastLine: -1 }; this.q.set(id, s); }
    return s;
  }

  wrongCount(id: string) { return this.st(id).wrong; }

  startQuestion(q: TutorQuestion): Script {
    this.q.set(q.id, { wrong: 0, dismissed: false, lastLine: -1 });
    if (q.mode === 'exam') return [];
    // The question text is authored without the answer, so it is NOT leak-guarded
    // (a one-digit answer like "4" would wrongly match numbers inside the question itself).
    const beat: Beat = { say: q.speak, mood: 'speaking', actions: q.introActions };
    return [beat];
  }

  dismiss(q: TutorQuestion) { this.st(q.id).dismissed = true; }

  onResult(q: TutorQuestion, r: ResultInfo): { kind: 'correct' | 'wrong' | 'coach' | 'none'; script: Script } {
    if (q.mode === 'exam') return { kind: 'none', script: [] };
    const s = this.st(q.id);

    const mark = (style: 'good' | 'bad'): Action[] => (r.targetId ? [{ a: 'highlight', targets: [r.targetId], style }] : []);
    if (r.correct) {
      const line = this.rotate(CORRECT_LINES, 'c');
      const script: Script = [{ say: line, mood: 'happy', actions: [{ a: 'clear' }, ...mark('good'), ...(r.targetId ? [{ a: 'sparkle', target: r.targetId } as Action] : [])] }];
      if (q.explain) script.push({ say: q.explain, mood: 'happy' });
      s.wrong = 0;
      return { kind: 'correct', script: this.guard(q, script, true) };
    }

    s.wrong += 1;
    // Multiple choice: the moment a wrong option is tapped, Eden explains why THAT option is wrong (authored, specific).
    const opt = r.optionId ? q.optionFeedback?.[r.optionId] : undefined;
    if (opt && !s.dismissed) {
      const script: Script = [
        { say: opt.say, mood: 'encouraging', actions: [{ a: 'clear' }, ...mark('bad'), ...(opt.actions ?? [])] },
        { say: "Try another answer, or tap \"I don't get it\" and I'll explain the idea.", mood: 'encouraging' },
      ];
      return { kind: 'coach', script: this.guard(q, script, false, opt.revealsAnswer) };
    }
    const coachNow = s.wrong >= this.coachAfter && !s.dismissed;
    if (!coachNow) {
      return { kind: 'wrong', script: [{ say: this.rotate(WRONG_LINES, 'w'), mood: 'encouraging', actions: [{ a: 'clear' }, ...mark('bad')] }] };
    }

    // pick the hint: authored misconception first, otherwise the ladder (advances with every extra wrong answer)
    const mis = r.misconceptionId ? q.misconceptions?.find((m) => m.id === r.misconceptionId)?.hint : undefined;
    const level = Math.min(s.wrong - this.coachAfter, Math.max(0, q.hints.length - 1));
    const hint: Hint | undefined = mis ?? q.hints[level];
    if (!hint) return { kind: 'wrong', script: [{ say: this.rotate(WRONG_LINES, 'w'), mood: 'encouraging' }] };

    const script: Script = [];
    if (s.wrong === this.coachAfter) script.push({ say: "Let's look at this together.", mood: 'encouraging', actions: [{ a: 'clear' }] });
    script.push({ say: hint.say, mood: 'encouraging', actions: hint.actions });
    script.push({ say: 'Try again when you are ready.', mood: 'encouraging' });
    const safe = this.guard(q, script, false, hint.revealsAnswer);
    return { kind: 'coach', script: safe };
  }

  /** "I don't get it": teach the idea (authored, about this question). */
  teach(q: TutorQuestion): Script {
    if (q.mode === 'exam' || !q.teach?.length) return [];
    return this.guard(q, q.teach.map((b) => ({ say: b.say, mood: 'speaking' as const, actions: b.actions })), false);
  }
  /** "Show me the method": one worked step at a time. */
  method(q: TutorQuestion, step: number): { script: Script; hasNext: boolean } {
    const steps = q.method ?? [];
    if (q.mode === 'exam' || !steps[step]) return { script: [], hasNext: false };
    const h = steps[step];
    return { script: this.guard(q, [{ say: h.say, mood: 'encouraging', actions: [{ a: 'clear' } as Action, ...(h.actions ?? [])] }], false, h.revealsAnswer), hasNext: step + 1 < steps.length };
  }

  private rotate(lines: string[], which: 'c' | 'w'): string {
    let i = Math.floor(Math.random() * lines.length);
    const last = which === 'c' ? this.lastCorrect : this.lastWrong;
    if (i === last) i = (i + 1) % lines.length;
    if (which === 'c') this.lastCorrect = i; else this.lastWrong = i;
    return lines[i];
  }

  /** Drop any beat that says a final answer, unless allowed (after a correct answer, or hint.revealsAnswer). */
  private guard(q: TutorQuestion, script: Script, allowAnswer = false, revealsAnswer = false): Script {
    if (allowAnswer || revealsAnswer || !q.answers?.length) return script;
    // Same normalisation for speech and answers: lower-case, sentence punctuation removed ("is 4." -> "is 4"),
    // decimals/fractions/signs kept ("3.5", "1/2", "-4"), spaces collapsed, padded so "4" never matches inside "14".
    const norm = (t: string) => ` ${t.toLowerCase().replace(/[.,;:!?]+(?=\s|$)/g, ' ').replace(/[^a-z0-9.\-/+=]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
    const answers = q.answers.map(norm);
    return script.filter((b) => !b.say || !answers.some((a) => norm(b.say!).includes(a)));
  }
}
