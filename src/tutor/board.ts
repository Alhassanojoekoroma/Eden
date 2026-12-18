// Class mode: the lesson format, validator, answer grading and maths tokenizer. Pure logic, no React.
// The AI (or an author) only produces a LESSON = list of Steps. The board decides where everything goes and Eden's pencil does the writing.
// The AI never gives coordinates and never touches the DOM.
import type { Mood } from './types';

export type LevelId = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6' | 'JSS1' | 'JSS2' | 'JSS3' | 'SS1' | 'SS2' | 'SS3';
export const LEVELS: { id: LevelId; label: string; exam?: string }[] = [
  { id: 'P1', label: 'Primary 1' }, { id: 'P2', label: 'Primary 2' }, { id: 'P3', label: 'Primary 3' }, { id: 'P4', label: 'Primary 4' },
  { id: 'P5', label: 'Primary 5' }, { id: 'P6', label: 'Primary 6', exam: 'NPSE' },
  { id: 'JSS1', label: 'JSS 1' }, { id: 'JSS2', label: 'JSS 2' }, { id: 'JSS3', label: 'JSS 3', exam: 'BECE' },
  { id: 'SS1', label: 'SS 1' }, { id: 'SS2', label: 'SS 2' }, { id: 'SS3', label: 'SS 3', exam: 'WASSCE' },
];
export const levelIndex = (l: string) => LEVELS.findIndex((x) => x.id === l);

export type Ink = 'pencil' | 'red' | 'blue' | 'green';
export interface Option { id: string; label: string; why?: string }          // why: shown when this wrong option is tapped (specific to THIS question)

export type Step =
  | { do: 'say'; say: string; mood?: Mood }
  | { do: 'write'; text: string; id?: string; style?: 'title' | 'normal' | 'note'; ink?: Ink; say?: string; indent?: number }
  | { do: 'mark'; target: string; how: 'underline' | 'circle' | 'box'; ink?: Ink; say?: string }
  | { do: 'arrow'; from: string; to: string; ink?: Ink; say?: string }
  | { do: 'draw'; shape: 'pie' | 'bar' | 'numberline' | 'beaker'; id?: string; parts?: number; filled?: number; from?: number; to?: number; marks?: number[]; level?: number; colour?: string; label?: string; say?: string }
  | { do: 'clear' }
  | { do: 'ask'; id: string; question: string; kind: 'text' | 'choice'; answers: string[]; options?: Option[]; hints: string[]; solution: Step[]; explain: string; placeholder?: string };

export interface Lesson {
  id: string; level: LevelId; subject: string; topic: string; title: string; keywords: string[];
  steps: Step[];
}

// ---------------------------------------------------------------------------------------------------------------- grading
const MINUS = /[−–—]/g;
function num(s: string): string {
  const t = s.trim();
  const f = t.match(/^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  if (f && Number(f[2]) !== 0) return String(Math.round((Number(f[1]) / Number(f[2])) * 1e6) / 1e6);
  if (/^-?\d+(?:\.\d+)?$/.test(t)) return String(Number(t));
  return t;
}
/** Canonical form of an answer: "A = 3, B=2" and "b=2 and a=3" are the same; "6/8" equals "3/4"; "x = 4" equals "4". */
export function canon(input: string): string {
  const s = input.toLowerCase().replace(MINUS, '-').replace(/×/g, '*').replace(/[.\s]+$/g, '').replace(/\s+/g, ' ').trim();
  const parts = s.split(/\s*(?:,|;|\band\b)\s*/).map((p) => p.replace(/\s+/g, '')).filter(Boolean);
  const out = parts.map((p) => { const m = p.match(/^([a-z])=(.+)$/); return m ? `${m[1]}=${num(m[2])}` : num(p); });
  return out.sort().join('|');
}
export function gradeAnswer(input: string, answers: string[]): boolean {
  const c = canon(input); if (!c) return false;
  const strip = (x: string) => (/^[a-z]=[^|]+$/.test(x) ? x.slice(2) : x);                   // "x=4" vs answer "4"
  return answers.some((a) => { const ca = canon(a); return c === ca || strip(c) === strip(ca); });
}

// ---------------------------------------------------------------------------------------------------------------- maths tokens
export type Tok = { t: 'text'; v: string } | { t: 'frac'; n: string; d: string } | { t: 'sup'; v: string };
/** "1/2 + x^2" -> [frac 1 over 2, text " + x", sup 2]. Letters/letters inside words (km/h, and/or) stay text. */
export function mathTokens(text: string): Tok[] {
  const re = /(?<![A-Za-z0-9])(\d+|[a-zA-Z])\/(\d+|[a-zA-Z])(?![A-Za-z0-9])|\^(\d+|[a-zA-Z])/g;
  const out: Tok[] = []; let last = 0; let m: RegExpExecArray | null;
  const clean = (s: string) => s.replace(/\*/g, '×').replace(/(?<=\s)-(?=\s)/g, '−');
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ t: 'text', v: clean(text.slice(last, m.index)) });
    out.push(m[3] !== undefined ? { t: 'sup', v: m[3] } : { t: 'frac', n: m[1], d: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: 'text', v: clean(text.slice(last)) });
  return out;
}

// ---------------------------------------------------------------------------------------------------------------- validation
const MAX_TEXT = 140;
export type Validation = { ok: true; lesson: Lesson } | { ok: false; errors: string[] };
const isStr = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;

/** Strict check for any lesson, especially AI-generated ones. Returns every problem found (so the AI can be asked to fix them). */
export function validateLesson(x: unknown): Validation {
  const errors: string[] = []; const e = (m: string) => { if (errors.length < 25) errors.push(m); };
  const L = x as Partial<Lesson> | null;
  if (!L || typeof L !== 'object') return { ok: false, errors: ['lesson is not an object'] };
  if (!isStr(L.id)) e('id missing'); if (!isStr(L.title)) e('title missing'); if (!isStr(L.subject)) e('subject missing'); if (!isStr(L.topic)) e('topic missing');
  if (!LEVELS.some((l) => l.id === L.level)) e(`level must be one of ${LEVELS.map((l) => l.id).join(',')}`);
  if (!Array.isArray(L.keywords)) L.keywords = [];
  if (!Array.isArray(L.steps) || L.steps.length < 4 || L.steps.length > 80) { e('steps must be an array of 4 to 80 steps'); return { ok: false, errors }; }
  const known = new Set<string>(); let asks = 0; let writes = 0; const askIds = new Set<string>();
  const checkSteps = (steps: Step[], inSolution: boolean, path: string) => {
    steps.forEach((s, i) => {
      const at = `${path}[${i}]`;
      if (!s || typeof s !== 'object') return e(`${at} is not an object`);
      const text = (v: unknown, name: string, max = MAX_TEXT) => { if (v === undefined) return; if (!isStr(v)) e(`${at}.${name} must be text`); else if (v.length > max) e(`${at}.${name} is longer than ${max} characters`); };
      switch (s.do) {
        case 'say': text(s.say, 'say', 300); if (!isStr(s.say)) e(`${at}.say missing`); break;
        case 'write': if (!isStr(s.text)) e(`${at}.text missing`); text(s.text, 'text'); text(s.say, 'say', 300); writes++; if (s.id) { if (known.has(s.id)) e(`${at}: duplicate id ${s.id}`); known.add(s.id); } break;
        case 'draw': if (!['pie', 'bar', 'numberline', 'beaker'].includes(s.shape)) e(`${at}.shape unknown`);
          if ((s.shape === 'pie' || s.shape === 'bar') && !(Number.isInteger(s.parts) && s.parts! >= 1 && s.parts! <= 12)) e(`${at}.parts must be 1..12`);
          if ((s.shape === 'pie' || s.shape === 'bar') && !(Number.isInteger(s.filled) && s.filled! >= 0 && s.filled! <= (s.parts ?? 12))) e(`${at}.filled must be 0..parts`);
          text(s.say, 'say', 300); text(s.label, 'label', 40); if (s.id) { if (known.has(s.id)) e(`${at}: duplicate id ${s.id}`); known.add(s.id); } break;
        case 'mark': if (!['underline', 'circle', 'box'].includes(s.how)) e(`${at}.how unknown`); if (!known.has(s.target)) e(`${at}.target "${s.target}" is not an earlier write/draw id`); text(s.say, 'say', 300); break;
        case 'arrow': if (!known.has(s.from) || !known.has(s.to)) e(`${at}: from/to must be earlier write/draw ids`); text(s.say, 'say', 300); break;
        case 'clear': break;
        case 'ask': {
          if (inSolution) { e(`${at}: ask not allowed inside a solution`); break; }
          asks++; if (!isStr(s.id) || askIds.has(s.id)) e(`${at}.id missing or duplicate`); else { askIds.add(s.id); known.add(s.id); }
          text(s.question, 'question'); if (!isStr(s.question)) e(`${at}.question missing`);
          if (!Array.isArray(s.answers) || !s.answers.length || !s.answers.every(isStr)) e(`${at}.answers must be a non-empty list of text`);
          if (!Array.isArray(s.hints) || s.hints.length < 2 || !s.hints.every((h) => isStr(h) && h.trim().length >= 15)) e(`${at}.hints needs at least 2 specific hints (15+ characters each)`);
          if (!isStr(s.explain)) e(`${at}.explain missing`);
          if (!Array.isArray(s.solution) || !s.solution.length) e(`${at}.solution needs at least 1 step`); else checkSteps(s.solution, true, `${at}.solution`);
          if (s.kind === 'choice') {
            const o = s.options; if (!Array.isArray(o) || o.length < 2 || o.length > 5) e(`${at}.options needs 2 to 5 options`);
            else {
              const ids = new Set(o.map((q) => q.id)); if (ids.size !== o.length) e(`${at}: duplicate option ids`);
              if (!Array.isArray(s.answers) || s.answers.length !== 1 || !ids.has(s.answers[0])) e(`${at}.answers must be exactly one option id`);
              for (const q of o) { if (!isStr(q.id) || !isStr(q.label)) e(`${at}: option needs id and label`); else if (!s.answers?.includes(q.id) && !isStr(q.why)) e(`${at}: wrong option "${q.id}" needs its own "why" explanation`); }
            }
          } else if (s.kind === 'text') {
            const flat = String(s.question).toLowerCase().replace(/\s+/g, ''); for (const a of s.answers ?? []) if (isStr(a) && a.replace(/\s+/g, '').length >= 3 && flat.includes(a.toLowerCase().replace(/\s+/g, ''))) e(`${at}: the question gives away the answer "${a}"`);
          } else e(`${at}.kind must be text or choice`);
          break;
        }
        default: e(`${at}.do "${(s as { do?: string }).do}" is not a known step`);
      }
    });
  };
  checkSteps(L.steps as Step[], false, 'steps');
  if (!writes) e('lesson must write something on the board'); if (!asks) e('lesson needs at least one "ask" (your turn) step');
  return errors.length ? { ok: false, errors } : { ok: true, lesson: L as Lesson };
}

/** Parse a model reply (may be wrapped in ``` fences) into a validated lesson. */
export function parseLesson(raw: string): Validation {
  const m = raw.match(/```(?:json)?\s*([\s\S]*?)```/); const body = (m ? m[1] : raw).trim();
  const s = body.indexOf('{'), e = body.lastIndexOf('}');
  if (s < 0 || e < s) return { ok: false, errors: ['no JSON object found'] };
  try { return validateLesson(JSON.parse(body.slice(s, e + 1))); } catch (err) { return { ok: false, errors: ['invalid JSON: ' + (err as Error).message] }; }
}
export function countSteps(l: Lesson): number { return l.steps.length; }

/** Make board text readable aloud: "2/5 + 1/5 = ?" -> "2 over 5 plus 1 over 5 equals what". Used for every spoken line. */
export function speakable(text: string): string {
  return text
    .replace(/−|–/g, ' minus ').replace(/×|\*/g, ' times ').replace(/→/g, ' gives ')
    .replace(/(?<![A-Za-z0-9])(\d+|[a-zA-Z])\/(\d+|[a-zA-Z])(?![A-Za-z0-9])/g, '$1 over $2')
    .replace(/\^2\b/g, ' squared').replace(/\^3\b/g, ' cubed').replace(/\^(\w+)/g, ' to the power $1')
    .replace(/=\s*\?/g, ' equals what').replace(/\s\+\s/g, ' plus ').replace(/\s-\s/g, ' minus ').replace(/\s=\s/g, ' equals ')
    .replace(/_{2,}/g, ' blank ').replace(/\?/g, '').replace(/\s+/g, ' ').trim();
}
