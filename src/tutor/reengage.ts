// Dashboard "welcome back" logic. Pure functions. No AI, no network. Uses ONLY real records.
// Neglected subjects get Buddy 'sleepy' (never a sad face): gentle nudge, no guilt.
import type { Mood } from './types';

export interface SubjectStatus {
  id: string;
  name: string;
  lastActivityAt: number | null;                       // ms epoch, null = never practised
  unfinished?: { lessonId: string; lessonTitle: string };
}
export interface ExamInfo { name: string; date?: string } // ISO date. If missing, we never mention it.

export interface ReengageState {
  snoozedUntil: Record<string, number>;   // message key -> ms epoch
  lastShown: Record<string, number>;      // message key -> ms epoch
  disabled?: boolean;                     // "Don't remind me"
}

export interface DashboardMessage {
  key: string;
  text: string;
  mood: Mood;
  cta?: { label: string; action: 'resume' | 'open-subject'; subjectId?: string; lessonId?: string };
}

const DAY = 86_400_000;
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
export const daysSince = (t: number, now: number) => Math.floor((startOfDay(now) - startOfDay(t)) / DAY);
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const weekday = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'long' });

/** Mood for the small Buddy on each subject card. */
export function subjectMood(lastActivityAt: number | null, now: number): Extract<Mood, 'happy' | 'idle' | 'sleepy'> {
  if (lastActivityAt == null) return 'idle';
  if (sameDay(lastActivityAt, now)) return 'happy';
  return daysSince(lastActivityAt, now) >= 3 ? 'sleepy' : 'idle';
}

export function pickDashboardMessage(input: {
  name?: string; subjects: SubjectStatus[]; exam?: ExamInfo; now: number; state: ReengageState;
}): DashboardMessage | null {
  const { name, subjects, exam, now, state } = input;
  if (state.disabled) return null;
  const hi = name ? `Welcome back, ${name}. ` : 'Welcome back. ';
  const ok = (key: string) => !(state.snoozedUntil[key] && state.snoozedUntil[key] > now) && !(state.lastShown[key] && now - state.lastShown[key] < DAY);

  // a) unfinished lesson (most recent activity first)
  const unfinished = subjects.filter((s) => s.unfinished && s.lastActivityAt != null)
    .sort((a, b) => (b.lastActivityAt ?? 0) - (a.lastActivityAt ?? 0));
  for (const s of unfinished) {
    const key = `resume:${s.id}`;
    if (ok(key)) return {
      key, mood: 'happy',
      text: `${hi}You stopped at "${s.unfinished!.lessonTitle}" in ${s.name}. Want to continue?`,
      cta: { label: 'Continue', action: 'resume', subjectId: s.id, lessonId: s.unfinished!.lessonId },
    };
  }

  // b) neglected subject (3+ days since last activity), longest neglected first
  const neglected = subjects.filter((s) => s.lastActivityAt != null && daysSince(s.lastActivityAt, now) >= 3)
    .sort((a, b) => (a.lastActivityAt ?? 0) - (b.lastActivityAt ?? 0));
  for (const s of neglected) {
    const key = `neglected:${s.id}`;
    if (ok(key)) return {
      key, mood: 'sleepy',
      text: `${s.name} has been quiet since ${weekday(s.lastActivityAt!)}. Want to pick it up again?`,
      cta: { label: `Open ${s.name}`, action: 'open-subject', subjectId: s.id },
    };
  }

  // c) upcoming exam: ONLY with a real, valid, future date. Never invented.
  if (exam?.date) {
    const t = Date.parse(exam.date);
    if (!Number.isNaN(t) && t >= startOfDay(now)) {
      const days = Math.round((startOfDay(t) - startOfDay(now)) / DAY);
      const key = `exam:${exam.name}`;
      if (days <= 60 && ok(key)) return {
        key, mood: 'proud',
        text: days === 0 ? `Your ${exam.name} is today. You have got this.` : `Your ${exam.name} is in ${days} day${days === 1 ? '' : 's'}. A little practice each day helps.`,
      };
    }
  }

  // d) plain welcome
  const key = 'welcome';
  return ok(key) ? { key, mood: 'happy', text: `${hi}Ready to practise?` } : null;
}
