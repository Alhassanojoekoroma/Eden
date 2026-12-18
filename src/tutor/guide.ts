// EDEN guide: understands short typed/spoken requests about the APP ("continue my maths", "help me sign up",
// "start geometry") and turns them into a Script + optional app action. Deterministic keyword rules, NO AI call.
// Anything it does not understand returns kind:'unknown' so the app can hand it to an AI router (see AI_ROUTER.md).
import { learningRequest } from './learning-request';
import { onboardingScript } from './onboarding';
import { findConcept, isExactTerm, type KnowledgeBase } from './knowledge';
import { TUTOR_NAME, type Script, type Suggestion } from './types';

export interface GuideSubject { id: string; name: string; lastActivityAt: number | null; resume?: { lessonId: string; title: string } }
export interface GuideContext { nickname?: string; subjects: GuideSubject[]; knowledge?: KnowledgeBase }

export type Intent =
  | { type: 'greeting' }
  | { type: 'continue'; subjectId?: string }
  | { type: 'open-subject'; subjectId: string }
  | { type: 'explain'; conceptId: string } | { type: 'read'; resourceId: string } | { type: 'practice'; conceptId: string }
  | { type: 'class'; topic: string; subjectId?: string }
  | { type: 'signup' } | { type: 'exam' } | { type: 'subjects' } | { type: 'help' } | { type: 'stop' }
  | { type: 'unscoped-study' } | { type: 'unknown' };

/** What the app should do. Eden only ever asks for these; the app decides how to navigate. */
export type GuideAction =
  | { type: 'resume'; subjectId: string; lessonId?: string }
  | { type: 'open-subject'; subjectId: string }
  | { type: 'open-resource'; resourceId: string; url?: string }       // open the book / PDF / lesson Eden pointed to
  | { type: 'practice'; conceptId: string; subjectId?: string; questionId?: string }
  | { type: 'class'; topic: string; subjectId?: string };   // open Class mode (whiteboard lesson) on this topic   // go to practice questions on this idea

export interface GuideReply { script: Script; suggestions: Suggestion[]; action?: GuideAction; unknown?: boolean; stop?: boolean }

const clean = (t: string) => ` ${t.toLowerCase().replace(new RegExp(`\\b(hey|hi|hello|ok|okay)?\\s*${TUTOR_NAME.toLowerCase()}\\b`, 'g'), ' ').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()} `;

/** Find a subject mentioned in the text ("maths" -> Mathematics, "geom" -> Geometry). */
export function findSubject(text: string, subjects: GuideSubject[]): GuideSubject | undefined {
  const tokens = clean(text).trim().split(' ').filter((t) => t.length >= 4);
  return subjects.find((s) => {
    const n = s.name.toLowerCase();
    return tokens.some((t) => n.startsWith(t) || t.startsWith(n.slice(0, 4)) || n.includes(t));
  });
}

export function matchIntent(raw: string, ctx: GuideContext): Intent {
  const t = clean(raw);
  const subj = findSubject(raw, ctx.subjects);
  if (/\b(stop|be quiet|quiet|mute|shut up|enough)\b/.test(t)) return { type: 'stop' };
  if (/\b(sign ?up|register|create (an |my )?account|make (an |my )?account)\b/.test(t)) return { type: 'signup' };
  if (/\b(npse|bece|wassce|which exam|choose (an |my )?exam|pick (an |my )?exam)\b/.test(t)) return { type: 'exam' };
  if (/\b(choose|pick|select|add)\b.*\bsubjects?\b/.test(t)) return { type: 'subjects' };
  const concept = findConcept(raw, ctx.knowledge);
  if (concept && (/\b(what is|what are|what's|whats|what does|explain|define|definition|meaning of|tell me about|teach me|describe|things? (found )?in|parts? of)\b/.test(t) || isExactTerm(raw, concept))) return { type: 'explain', conceptId: concept.id };
  const topic = t.match(/\b(adding fractions|equivalent fractions|comparing fractions|fraction basics|decimal place value|decimals?|fractions?)\b/);
  if (topic && (/^(?:decimals?|decimal place value|fractions?|fraction basics|adding fractions|equivalent fractions|comparing fractions)$/i.test(t.trim()) || /\b(?:teach|learn|study|explain|understand|what (?:is|are)|definition of|how (?:do|to))\b/.test(t))) {
    return { type: 'class', topic: topic[1], subjectId: 'math' };
  }
  const cls = t.match(/\b(?:i (?:want|wanna|need|would like) to (?:learn|study|understand|revise)|teach me|help me (?:to )?(?:learn|understand)|(?:start|begin|open|give me) (?:a |an )?(?:class|lesson) (?:on|about|for)|class on|lesson on|we (?:were )?taught|i (?:was|were) taught|today we (?:learned|learnt|did))\s+(.+)$/);
  if (cls) {
    const topic = cls[1].replace(/\b(about|the|some|a|an|to|in|today|at school|please)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const only = findSubject(topic, ctx.subjects);
    if (topic && !(only && topic.split(' ').length <= 2)) return { type: 'class', topic, subjectId: subj?.id };
  }
  if (/\b(continue|resume|carry on|keep going|where i stopped|where i left)\b/.test(t)) return { type: 'continue', subjectId: subj?.id };
  if (subj && /\b(start|open|study|learn|practi[sc]e|begin|do|go to|let's|lets|revise)\b/.test(t)) return { type: 'open-subject', subjectId: subj.id };
  if (/\b(help|what can you do|how do i use|how does this work)\b/.test(t)) return { type: 'help' };
  if (subj) return { type: 'open-subject', subjectId: subj.id };
  if (/\b(hi|hello|hey|how are you|good (morning|afternoon|evening)|what('s| is) up)\b/.test(t) || t.trim() === '') return { type: 'greeting' };
  if (['coach', 'check', 'question', 'next', 'repeat', 'board'].includes(learningRequest(raw))) return { type: 'unscoped-study' };
  return { type: 'unknown' };
}

function mostRecent(subjects: GuideSubject[]) {
  return [...subjects].filter((s) => s.lastActivityAt != null).sort((a, b) => (b.lastActivityAt ?? 0) - (a.lastActivityAt ?? 0))[0];
}
function leastRecent(subjects: GuideSubject[], not?: string) {
  return [...subjects].filter((s) => s.id !== not).sort((a, b) => (a.lastActivityAt ?? -1) - (b.lastActivityAt ?? -1))[0];
}

/** "Hi Mariama! How are you? ... continue Mathematics or start English today?" built from REAL progress only. */
export function greeting(ctx: GuideContext): GuideReply {
  const n = ctx.nickname ? ` ${ctx.nickname}` : '';
  const cont = ctx.subjects.find((s) => s.resume) ?? mostRecent(ctx.subjects);
  const other = cont ? leastRecent(ctx.subjects, cont.id) : undefined;
  if (!cont) {
    return { script: [{ say: `Hi${n}! How are you? What would you like to learn today?`, mood: 'happy' }], suggestions: ctx.subjects.slice(0, 3).map((s) => ({ id: `open:${s.id}`, label: `Start ${s.name}` })) };
  }
  const suggestions: Suggestion[] = [{ id: `resume:${cont.id}`, label: `Continue ${cont.name}` }];
  let say = `Hi${n}! How are you? What do you want to learn today? Shall we continue with ${cont.name}`;
  if (other) { say += `, or start ${other.name}?`; suggestions.push({ id: `open:${other.id}`, label: `Start ${other.name}` }); } else say += '?';
  return { script: [{ say, mood: 'happy' }], suggestions };
}

export function respond(intent: Intent, ctx: GuideContext): GuideReply {
  const byId = (id?: string) => ctx.subjects.find((s) => s.id === id);
  switch (intent.type) {
    case 'greeting': return greeting(ctx);
    case 'stop': return { script: [], suggestions: [], stop: true };
    case 'signup': return { script: [{ say: "Sure, I'll show you.", mood: 'happy' }, ...onboardingScript('account', { nickname: ctx.nickname })], suggestions: [] };
    case 'exam': return { script: onboardingScript('exam'), suggestions: [] };
    case 'subjects': return { script: onboardingScript('subjects'), suggestions: [] };
    case 'explain': return explain(intent.conceptId, ctx);
    case 'read': {
      const r = ctx.knowledge?.resources.find((x) => x.id === intent.resourceId);
      if (!r) return respond({ type: 'unknown' }, ctx);
      return { script: [{ say: `Opening ${r.title}${r.pages ? `, ${r.pages}` : ''}. Read it, then come back and try the question.`, mood: 'encouraging' }], suggestions: [], action: { type: 'open-resource', resourceId: r.id, url: r.url } };
    }
    case 'practice': {
      const c = ctx.knowledge?.concepts.find((x) => x.id === intent.conceptId);
      if (!c) return respond({ type: 'unknown' }, ctx);
      return { script: [{ say: `Good idea. Let's practise ${c.term}.`, mood: 'happy' }], suggestions: [], action: { type: 'practice', conceptId: c.id, subjectId: c.subjectId, questionId: c.practiceQuestionId } };
    }
    case 'class': return /^fractions?$/.test(intent.topic)
      ? { script: [], suggestions: [], action: { type: 'class', topic: intent.topic, subjectId: intent.subjectId } }
      : { script: [{ say: `Good choice. Let's have a class on ${intent.topic}. I will teach you on the board.`, mood: 'happy' }], suggestions: [], action: { type: 'class', topic: intent.topic, subjectId: intent.subjectId } };
    case 'unscoped-study':
      return { script: [{ say: 'Open the question you are working on and ask me there. If this is a new topic, tell me its name.', mood: 'encouraging' }], suggestions: [] };
    case 'help':
      return { script: [{ say: `I'm ${TUTOR_NAME}. I can help you sign up, choose your exam and subjects, continue a lesson, or start a new subject. Just ask me.`, mood: 'speaking' }], suggestions: [] };
    case 'continue': {
      const s = byId(intent.subjectId) ?? ctx.subjects.find((x) => x.resume) ?? mostRecent(ctx.subjects);
      if (!s) return { script: [{ say: 'Which subject would you like to start with?', mood: 'speaking' }], suggestions: ctx.subjects.slice(0, 3).map((x) => ({ id: `open:${x.id}`, label: `Start ${x.name}` })) };
      return { script: [{ say: s.resume ? `Okay, continuing ${s.name}: ${s.resume.title}.` : `Okay, let's continue with ${s.name}.`, mood: 'happy' }], suggestions: [], action: { type: 'resume', subjectId: s.id, lessonId: s.resume?.lessonId } };
    }
    case 'open-subject': {
      const s = byId(intent.subjectId);
      if (!s) return respond({ type: 'unknown' }, ctx);
      return { script: [{ say: `Great, let's open ${s.name}.`, mood: 'happy' }], suggestions: [], action: { type: 'open-subject', subjectId: s.id } };
    }
    default:
      return { script: [{ say: "Which topic or question are you working on?", mood: 'confused' }], suggestions: [], unknown: true };
  }
}

/** Eden explains a concept from the app's own knowledge base: definition, key points, example, then where to read more. */
export function explain(conceptId: string, ctx: GuideContext): GuideReply {
  const c = ctx.knowledge?.concepts.find((x) => x.id === conceptId);
  if (!c) return respond({ type: 'unknown' }, ctx);
  const script: Script = [{ say: c.definition, mood: 'speaking' }];
  if (c.points?.length) script.push({ say: `Key things to know: ${c.points.slice(0, 3).join('. ')}.`, mood: 'speaking' });
  if (c.example) script.push({ say: `For example: ${c.example}`, mood: 'speaking' });
  const res = (c.resourceIds ?? []).map((id) => ctx.knowledge?.resources.find((r) => r.id === id)).filter((r): r is NonNullable<typeof r> => !!r).slice(0, 2);
  const suggestions: Suggestion[] = res.map((r) => ({ id: `read:${r.id}`, label: `Read: ${r.title}` }));
  if (res[0]) script.push({ say: `To read more, open ${res[0].title}${res[0].pages ? `, ${res[0].pages}` : ''}. Then come back and try a question.`, mood: 'encouraging' });
  else script.push({ say: 'Shall we try a question on it?', mood: 'encouraging' });
  suggestions.push({ id: `practice:${c.id}`, label: 'Try a question' });
  return { script, suggestions };
}

/** A tapped suggestion chip becomes an intent. */
export function intentFromSuggestion(id: string): Intent {
  const [kind, subjectId] = id.split(':');
  if (kind === 'resume') return { type: 'continue', subjectId };
  if (kind === 'open' && subjectId) return { type: 'open-subject', subjectId };
  if (kind === 'read' && subjectId) return { type: 'read', resourceId: subjectId };
  if (kind === 'practice' && subjectId) return { type: 'practice', conceptId: subjectId };
  if (kind === 'explain' && subjectId) return { type: 'explain', conceptId: subjectId };
  return { type: 'unknown' };
}

/** Eden explains the learning path and points at the current stop. */
export function pathIntro(currentId?: string): Script {
  return [
    { say: 'This is your path. Finished steps are checked off and later ones unlock as you go.', mood: 'speaking', actions: [{ a: 'highlight', targets: ['path.map'] }] },
    ...(currentId ? [{ say: "You are here. Tap Start when you're ready.", mood: 'encouraging' as const, actions: [{ a: 'point' as const, target: `path.${currentId}` }] }] : []),
  ];
}
