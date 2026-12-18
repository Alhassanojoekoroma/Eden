// Subject identity: every subject (and exercise type) gets its own colour, icon and short label, so a student sees at a glance
// "this is Chemistry" or "this is a General Paper". Resolve any app string ("General Maths", "integrated science", "bio") with subjectOf().
export interface SubjectInfo { id: string; name: string; short: string; icon: string; colour: string; soft: string; aliases: string[] }
export interface KindInfo { id: string; label: string; icon: string }

export const SUBJECTS: SubjectInfo[] = [
  { id: 'math',      name: 'Mathematics',        short: 'MATHS', icon: '∑',  colour: '#2563EB', soft: '#E3ECFD', aliases: ['math', 'maths', 'mathematics', 'general mathematics', 'general maths', 'core maths', 'core mathematics', 'arithmetic', 'algebra', 'geometry'] },
  { id: 'further-mathematics', name: 'Further Mathematics', short: 'FM', icon: '∑', colour: '#5347a0', soft: '#efebfa', aliases: ['further math', 'further maths'] },
  { id: 'general-paper', name: 'General Paper', short: 'GP', icon: '✎', colour: '#645680', soft: '#efeafa', aliases: ['general paper'] },
  { id: 'quantitative-reasoning', name: 'Quantitative Reasoning', short: 'QR', icon: '∑', colour: '#514782', soft: '#efeafa', aliases: ['quantitative', 'number reasoning'] },
  { id: 'verbal-reasoning', name: 'Verbal Reasoning', short: 'VR', icon: 'Aa', colour: '#514782', soft: '#efeafa', aliases: ['verbal reasoning'] },
  { id: 'english',   name: 'English Language',   short: 'ENG',   icon: 'Aa', colour: '#E11D74', soft: '#FDE4F0', aliases: ['english', 'english language', 'language', 'literature', 'comprehension', 'grammar'] },
  { id: 'biology',   name: 'Biology',            short: 'BIO',   icon: '🧬', colour: '#16A34A', soft: '#DCF5E4', aliases: ['biology', 'bio', 'life science', 'life sciences'] },
  { id: 'chemistry', name: 'Chemistry',          short: 'CHEM',  icon: '⚗',  colour: '#EA580C', soft: '#FEE9DA', aliases: ['chemistry', 'chem'] },
  { id: 'physics',   name: 'Physics',            short: 'PHY',   icon: '⚛',  colour: '#0891B2', soft: '#D8F3F8', aliases: ['physics', 'phy', 'physical science'] },
  { id: 'science',   name: 'Integrated Science', short: 'SCI',   icon: '🔬', colour: '#7C3AED', soft: '#EDE5FD', aliases: ['science', 'integrated science', 'general science', 'basic science', 'basic science and technology'] },
  { id: 'social',    name: 'Social Studies',     short: 'SOC',   icon: '🌍', colour: '#CA8A04', soft: '#FBF1CC', aliases: ['social studies', 'social', 'geography', 'history', 'government', 'civic education', 'civics', 'economics'] },
  { id: 'ict',       name: 'ICT',                short: 'ICT',   icon: '💻', colour: '#475569', soft: '#E6EAF0', aliases: ['ict', 'computer', 'computing', 'computer studies', 'technology'] },
  { id: 'krio',      name: 'Krio',               short: 'KRIO',  icon: '🗣', colour: '#B45309', soft: '#FBE8D0', aliases: ['krio', 'local language', 'mende', 'temne'] },
];
export const GENERIC_SUBJECT: SubjectInfo = { id: 'general', name: 'General', short: 'GEN', icon: '★', colour: '#8B5CF6', soft: '#F1EBFE', aliases: [] };

export const KINDS: KindInfo[] = [
  { id: 'practical', label: 'Practical', icon: '🧪' },
  { id: 'quiz',      label: 'Quiz',      icon: '❓' },
  { id: 'lesson',    label: 'Lesson',    icon: '📖' },
  { id: 'paper1',    label: 'Paper 1',   icon: '📝' },
  { id: 'paper2',    label: 'Paper 2',   icon: '✍' },
  { id: 'general',   label: 'General Paper', icon: '📄' },
  { id: 'past',      label: 'Past Question', icon: '🗂' },
  { id: 'listening', label: 'Listening', icon: '🎧' },
  { id: 'speaking',  label: 'Speaking',  icon: '🎤' },
  { id: 'review',    label: 'Review',    icon: '🔁' },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Resolve any subject text to its identity. Exact id/alias first, then whole-word contains ("WASSCE Chemistry Paper 2" -> chemistry). Never throws. */
export function subjectOf(text: string | undefined | null): SubjectInfo {
  const t = norm(text ?? ''); if (!t) return GENERIC_SUBJECT;
  const exact = SUBJECTS.find((s) => s.id === t || norm(s.name) === t || s.aliases.includes(t));
  if (exact) return exact;
  let best: { s: SubjectInfo; len: number } | null = null;                 // longest alias wins ("integrated science" beats "science")
  for (const s of SUBJECTS) for (const a of [norm(s.name), ...s.aliases]) {
    if (a.length >= 3 && (` ${t} `).includes(` ${a} `) && (!best || a.length > best.len)) best = { s, len: a.length };
  }
  return best ? best.s : GENERIC_SUBJECT;
}
export function kindOf(id: string | undefined | null): KindInfo | null { return KINDS.find((k) => k.id === id) ?? null; }
