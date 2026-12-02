// Knowledge base: the concepts and study materials the app owns. Eden answers "what is a cell?" from THIS data
// (definition, key points, example) and points to real materials. Nothing here is invented at run time.
export interface Resource {
  id: string; title: string;
  kind: 'lesson' | 'book' | 'pdf' | 'video' | 'link';
  url?: string;           // where the app opens it (internal route or external link). Only use real links.
  pages?: string;         // "pages 42 to 45"
  topics?: string[];
}
export interface Concept {
  id: string; term: string; aliases?: string[]; subjectId?: string;
  definition: string;          // 1-2 sentences, simple English
  points?: string[];           // key characteristics, short
  example?: string;
  resourceIds?: string[];
  practiceQuestionId?: string;
}
export interface KnowledgeBase { concepts: Concept[]; resources: Resource[] }

const stem = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
export const words = (t: string) => t.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean).map(stem);

/** Find the concept the text is about: whole-word match of the term or an alias; the longest match wins. */
export function findConcept(text: string, kb?: KnowledgeBase): Concept | undefined {
  if (!kb) return undefined;
  const hay = ` ${words(text).join(' ')} `;
  let best: { c: Concept; len: number } | undefined;
  for (const c of kb.concepts) {
    for (const cand of [c.term, ...(c.aliases ?? [])]) {
      const w = words(cand).join(' ');
      if (w && hay.includes(` ${w} `) && (!best || w.length > best.len)) best = { c, len: w.length };
    }
  }
  return best?.c;
}
/** True when the text is exactly the concept's name or alias ("cell membrane"). */
export function isExactTerm(text: string, c: Concept): boolean {
  const h = words(text).join(' ');
  return [c.term, ...(c.aliases ?? [])].some((x) => words(x).join(' ') === h);
}
