'use client';
// Class mode: a paper whiteboard where Eden teaches with a pencil. The lesson is a list of Steps (see board.ts).
// Eden's pencil writes in handwriting, circles, underlines, draws arrows and shapes, speaks (ElevenLabs via the tutor voice),
// then says "your turn": the student answers on the board, Eden reacts instantly and re-teaches if needed.
import { ConceptReview, contrasts } from "./ConceptReview";
import {ClassModel} from "@/components/interactive/ClassModel";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { character } from "./character-controller";
import { useTutor } from './TutorProvider';
import { gradeAnswer, mathTokens, speakable, LEVELS, type Ink, type Lesson, type Step } from './board';
import styles from './class-board.module.css';
import { subjectOf } from './subjects';

const INK: Record<Ink, string> = { pencil: '#33303d', red: '#d6322e', blue: '#2456c8', green: '#1f8a4c' };
type DrawStep = Extract<Step, { do: 'draw' }>; type AskStep = Extract<Step, { do: 'ask' }>;
type Item =
  | { key: number; kind: 'write'; id: string; text: string; style: 'title' | 'normal' | 'note'; ink: Ink; indent: number; shown: boolean; dur: number }
  | { key: number; kind: 'draw'; id: string; step: DrawStep; shown: boolean; dur: number }
  | { key: number; kind: 'student'; id: string; text: string; shown: boolean; dur: number };
type Ann = { key: number; kind: 'mark' | 'arrow'; how?: 'underline' | 'circle' | 'box'; target?: string; from?: string; to?: string; ink: Ink; shown: boolean; dur: number };
type Pt = { x: number; y: number };

export interface ClassResult { lessonId: string; asks: number; firstTry: number; usedSolution: number }
export interface ClassBoardProps {
  lesson: Lesson;
  onAnswer?: (e: { lessonId: string; askId: string; correct: boolean; attempts: number; value: string; worked?: true }) => void;
  onFinish?: (r: ClassResult) => void;
  onExit?: () => void;
  nextLesson?: { title: string; open: () => void };
  autoStart?: boolean;                       // default true
}

const frame = () => new Promise<void>((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 16)));

function MathText({ text }: { text: string }) {
  return <>{mathTokens(text).map((t, i) => t.t === 'text' ? <span key={i} style={{ whiteSpace: 'pre-wrap' }}>{t.v}</span>
    : t.t === 'sup' ? <sup key={i} style={{ fontSize: '.65em' }}>{t.v}</sup>
    : <span key={i} data-frac style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', verticalAlign: 'middle', margin: '0 .12em', lineHeight: 1, fontSize: '.86em' }}><span style={{ padding: '0 .12em', borderBottom: '.09em solid currentColor' }}>{t.n}</span><span style={{ padding: '.08em .12em 0' }}>{t.d}</span></span>)}</>;
}

function Shape({ s }: { s: DrawStep }) {
  const C = '#8B5CF6';
  if (s.shape === 'pie') {
    const n = s.parts ?? 4, f = s.filled ?? 0, R = 56;
    const slice = (i: number) => { const a0 = (i / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2; const big = a1 - a0 > Math.PI ? 1 : 0;
      return n === 1 ? `M 60 60 m -${R} 0 a ${R} ${R} 0 1 0 ${R * 2} 0 a ${R} ${R} 0 1 0 -${R * 2} 0` : `M60 60 L${60 + R * Math.cos(a0)} ${60 + R * Math.sin(a0)} A${R} ${R} 0 ${big} 1 ${60 + R * Math.cos(a1)} ${60 + R * Math.sin(a1)} Z`; };
    return <svg data-shape="pie" data-parts={n} data-filled={f} width="130" height="130" viewBox="0 0 120 120" role="img" aria-label={`${f} of ${n} parts shaded`}>{Array.from({ length: n }).map((_, i) => <path key={i} d={slice(i)} fill={i < f ? C : '#fff'} fillOpacity={i < f ? 0.55 : 1} stroke="#33303d" strokeWidth="2.2" strokeLinejoin="round" />)}</svg>;
  }
  if (s.shape === 'bar') {
    const n = s.parts ?? 4, f = s.filled ?? 0, W = 260, w = W / n;
    return <svg data-shape="bar" data-parts={n} data-filled={f} width={W + 4} height="50" viewBox={`0 0 ${W + 4} 50`} role="img" aria-label={`${f} of ${n} parts shaded`}>{Array.from({ length: n }).map((_, i) => <rect key={i} x={2 + i * w} y="4" width={w} height="42" fill={i < f ? C : '#fff'} fillOpacity={i < f ? 0.55 : 1} stroke="#33303d" strokeWidth="2.2" />)}</svg>;
  }
  if (s.shape === 'numberline') {
    const a = s.from ?? 0, b = s.to ?? 10, marks = s.marks ?? [], W = 320, x = (v: number) => 12 + ((v - a) / (b - a || 1)) * (W - 24);
    const ticks: number[] = []; for (let v = a; v <= b + 1e-9; v += (b - a) / 10) ticks.push(v);
    return <svg data-shape="numberline" width={W} height="64" viewBox={`0 0 ${W} 64`}><line x1="8" x2={W - 8} y1="24" y2="24" stroke="#33303d" strokeWidth="2.2" />{ticks.map((v, i) => <g key={i}><line x1={x(v)} x2={x(v)} y1="18" y2="30" stroke="#33303d" strokeWidth="2" /><text x={x(v)} y="48" fontSize="13" textAnchor="middle" fill="#33303d">{Math.round(v * 100) / 100}</text></g>)}{marks.map((m, i) => <circle key={i} cx={x(m)} cy="24" r="6" fill={C} />)}</svg>;
  }
  const lv = Math.max(0, Math.min(1, s.level ?? 0.5)), col = s.colour ?? '#cde8ff', h = 96;
  return <svg data-shape="beaker" data-level={lv} width="150" height="150" viewBox="0 0 120 130" role="img" aria-label={s.label ?? 'beaker'}>
    <path d="M26 12 V104 Q26 116 38 116 H82 Q94 116 94 104 V12" fill="none" stroke="#33303d" strokeWidth="3" strokeLinecap="round" />
    <rect x="28" y={116 - h * lv} width="64" height={h * lv} fill={col} fillOpacity=".85" />
    {[30, 52, 74].map((y) => <line key={y} x1="26" x2="38" y1={y} y2={y} stroke="#33303d" strokeWidth="1.6" />)}
    {s.label && <text x="60" y="130" fontSize="10.5" textAnchor="middle" fill="#33303d">{s.label.length > 22 ? s.label.slice(0, 21) + '…' : s.label}</text>}
  </svg>;
}


export function ClassBoard({ lesson, onAnswer, onFinish, onExit, nextLesson, autoStart = true }: ClassBoardProps) {
  const tutor = useTutor();
  const subj = subjectOf(lesson.subject);
  const level = LEVELS.find((l) => l.id === lesson.level)?.label ?? lesson.level;
  const [items, setItems] = useState<Item[]>([]);
  const [anns, setAnns] = useState<Ann[]>([]);
  const [asking, setAsking] = useState<{ step: AskStep; struck: string[]; value: string; busy: boolean } | null>(null);
  const [teachingLine, setTeachingLine] = useState('');
  const [hint, setHint] = useState('');
  const [progress, setProgress] = useState(0);
  const [finished, setFinished] = useState<ClassResult | null>(null);
  const [restart, setRestart] = useState(0);
  const [drawMode, setDrawMode] = useState(false);
  const [strokes, setStrokes] = useState<Pt[][]>([]);
  const [, setTick] = useState(0);

  const boardRef = useRef<HTMLDivElement>(null); const pencilRef = useRef<HTMLDivElement>(null); const bottomRef = useRef<HTMLDivElement>(null);
  const run = useRef(0); const key = useRef(0);
  const answerWaiter = useRef<((v: string | null) => void) | null>(null);
  const pendingAnswer = useRef<string | null>(null);
  const activeQuestion = useRef<AskStep | null>(null);
  const hintIndex = useRef(0);
  const recentAnswer=useRef({attempts:0,lastAnswer:""});
  const lastLine = useRef('');
  const discussion = useRef<Promise<void> | null>(null);
  const manual = useRef(false);
  const advance = useRef<(() => void) | null>(null);
  const [manualPace, setManualPace] = useState(false);
  const priorPace = useRef(false);
  const reviewWaiter = useRef<(() => void) | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const reduced = typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !!document.querySelector('[data-eden-reduced=true]');
  const tip = useRef<Pt | null>(null);
  const motionId = useRef(0);
  const drawing = useRef(false);
  const [rate, setRate] = useState(1);
  const pace = useRef(1);
  const total = lesson.steps.length;

  useEffect(() => {
    const watch = new ResizeObserver(() => setTick(n => n + 1));
    if (boardRef.current) watch.observe(boardRef.current);
    return () => watch.disconnect();
  }, []);

  // ---------- geometry (read from the DOM so marks always sit on the real handwriting) ----------
  const rectOf = useCallback((id: string) => {
    const b = boardRef.current; const el = b?.querySelector(`[data-board-id="${id}"]`) as HTMLElement | null; if (!b || !el) return null;
    const r = el.getBoundingClientRect(), o = b.getBoundingClientRect(); return { left: r.left - o.left, top: r.top - o.top, right: r.right - o.left, bottom: r.bottom - o.top, w: r.width, h: r.height };
  }, []);
  const pointsOf = useCallback((a: Ann): Pt[] => {
    if (a.kind === 'mark' && a.target) {
      const r = rectOf(a.target); if (!r) return [];
      if (a.how === 'underline') return [{ x: r.left - 2, y: r.bottom - 3 }, { x: r.left + r.w / 2, y: r.bottom + 1 }, { x: r.right + 4, y: r.bottom - 4 }];
      if (a.how === 'box') return [{ x: r.left - 8, y: r.top + 3 }, { x: r.right + 8, y: r.top - 1 }, { x: r.right + 6, y: r.bottom + 3 }, { x: r.left - 6, y: r.bottom + 1 }, { x: r.left - 9, y: r.top + 1 }];
      const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2, rx = r.w / 2 + 16, ry = r.h / 2 + 8; const pts: Pt[] = [];
      for (let i = 0; i <= 48; i++) { const t = (i / 48) * Math.PI * 2.15 - Math.PI / 2; const k = 1 + i * 0.0016; pts.push({ x: cx + Math.cos(t) * rx * k, y: cy + Math.sin(t) * ry * k }); }
      return pts;
    }
    if (a.kind === 'arrow' && a.from && a.to) {
      const A = rectOf(a.from), B = rectOf(a.to); if (!A || !B) return [];
      const p0 = { x: A.right + 10, y: (A.top + A.bottom) / 2 }, p2 = { x: B.right + 10, y: (B.top + B.bottom) / 2 }; const c = { x: Math.min((boardRef.current?.clientWidth ?? 360) - 6, Math.max(p0.x, p2.x) + 70), y: (p0.y + p2.y) / 2 };
      const pts: Pt[] = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push({ x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * c.x + t * t * p2.x, y: (1 - t) ** 2 * p0.y + 2 * (1 - t) * t * c.y + t * t * p2.y }); } return pts;
    }
    return [];
  }, [rectOf]);

  // The pointer has its own local coordinates. It only visits authored board items.
  const placePencil = (p: Pt | null, hold = true) => {
    const el = pencilRef.current, paper = boardRef.current;
    if (!el || !paper) return;
    if (!p || reduced || drawing.current) { el.style.opacity = '0'; return; }
    const x = Math.max(2, Math.min(paper.clientWidth - 6, p.x));
    const y = Math.max(2, Math.min(paper.clientHeight - 6, p.y));
    tip.current = {x, y};
    el.dataset.flip = String(x > paper.clientWidth - 79);
    el.style.opacity = hold ? '1' : '0.6';
    el.style.transform = `translate3d(${x}px,${y}px,0)`;
  };
  const movePencil = async (my: number, at: (t: number) => Pt, dur: number) => {
    if (reduced || drawing.current || !alive(my)) return;
    const token = ++motionId.current;
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const tick = (now: number) => {
        if (!alive(my) || token !== motionId.current) return resolve();
        const t = dur <= 0 ? 1 : Math.min(1, Math.max(0, (now - t0) / dur));
        placePencil(at(t));
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
  };
  const approach = async (my: number, end: Pt) => {
    const start = tip.current ?? {x:end.x + 74, y:end.y + 34};
    const distance = Math.hypot(end.x-start.x, end.y-start.y);
    const bend = Math.min(36, distance/5);
    await movePencil(my, t => {
      const k = t*t*(3-2*t);
      return {x:start.x+(end.x-start.x)*k, y:start.y+(end.y-start.y)*k - bend*4*k*(1-k)};
    }, Math.min(480, 150 + distance*.75) / pace.current);
  };
  const along = (pts: Pt[]) => (t: number): Pt => { if (!pts.length) return { x: 0, y: 0 }; const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)); if (pts.length === 1) return pts[0]; const u = f - i; return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * u, y: pts[i].y + (pts[i + 1].y - pts[i].y) * u }; };

  // ---------- the runner ----------
  const alive = (my: number) => my === run.current;
  // Automatic speech accompanies writing or feedback already visible on the board.
  // Only an explicit question to Buddy uses the separate tutor caption.
  const say = (text: string, mood?: 'celebrating' | 'encouraging' | 'thinking' | 'happy', actions?: { a: 'sparkle' | 'point'; target: string }[]) => tutor.play([{ say: text, mood, actions }], { caption: false });
  const teach = (text: string) => {
    lastLine.current = text;
    setTeachingLine(text);
    return say(speakable(text));
  };
  const giveHint = useCallback(async (caption = true) => {
    const step = activeQuestion.current;
    if (!step) return;
    const text = step.hints[Math.min(hintIndex.current++, step.hints.length - 1)];
    if (!text) return;
    setHint(text);
    await tutor.play([{ say: speakable(text), mood: 'encouraging', actions:[{a:'point',target:'board.hint'}] }], { caption });
  }, [tutor]);
  useEffect(() => tutor.guide.setLearningHandler(async (question, _ctx, options) => {
    if (options.signal?.aborted) return;
    const again = /\b(?:repeat|read (?:it|that|the question)|say (?:it|that) again)\b/i.test(question);
    const step = activeQuestion.current;
    if (reviewWaiter.current && /^(?:i(?: am|.m) )?ready(?: to practi[cs]e)?[.! ]*$/i.test(question.trim())) {
      reviewWaiter.current();
      reviewWaiter.current = null;
      return;
    }
    if (again) {
      const line = step?.question ?? lastLine.current;
      if (line) await tutor.play([{ say: speakable(line) }]);
    } else if (step && /^(?:(?:a |another )?hint|i don.t know(?: the answer)?|enlighten me more|i.m stuck|help me)[.!? ]*$/i.test(question.trim())) {
      await giveHint();
    } else {
      const pending = tutor.guide.discuss(question, { lessonId: lesson.id, askId: step?.id, boardResponse:step?recentAnswer.current:undefined, topic: lesson.topic }, options.signal);
      discussion.current = pending;
      try { await pending; } finally { if (discussion.current === pending) discussion.current = null; }
    }
  }), [giveHint, tutor, lesson.id, lesson.topic]);
  useEffect(() => {
    if (reviewing || asking?.step.id || teachingLine || waiting || finished) {
      boardRef.current?.closest("section")?.querySelector<HTMLElement>(
        finished ? "[data-testid=board-finished]" : waiting ? "[data-board-next]" : reviewing ? ".concept-review" : asking?.step.id ? "[data-testid=board-answer]" : "[data-testid=board-teaching-line]",
      )?.scrollIntoView({block:"nearest", behavior: reduced ? "instant" : "smooth"});
    }
  }, [reviewing, asking?.step.id, teachingLine, reduced, waiting, finished]);
  const scrollEnd = () => { try { bottomRef.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); } catch { /* ignore */ } };

  const addItem = async (my: number, mk: (k: number) => Item): Promise<Item> => {
    const it = mk(++key.current); setItems((p) => [...p, it]); await frame(); await frame(); if (!alive(my)) return it;
    scrollEnd();
    const r = rectOf(it.id);
    if (r && it.kind !== "student") await approach(my, {x:r.left + 2, y:r.top + r.h * .76});
    if (!alive(my)) return it;
    setItems((p) => p.map((x) => (x.key === it.key ? { ...x, shown: true } : x))); return it;
  };
  const addAnn = async (my: number, a: Omit<Ann, 'key' | 'shown' | 'dur'>) => {
    const full: Ann = { ...a, key: ++key.current, shown: false, dur: reduced ? 0 : 750 / pace.current }; setAnns((p) => [...p, full]); await frame(); await frame(); if (!alive(my)) return;
    const pts = pointsOf(full);
    if (pts.length) await approach(my, pts[0]);
    if (!alive(my)) return;
    setAnns((p) => p.map((x) => (x.key === full.key ? { ...x, shown: true } : x)));
    if (pts.length) await movePencil(my, along(pts), full.dur);
  };

  const runSteps = async (my: number, steps: Step[], top = false): Promise<void> => {
    for (let i = 0; i < steps.length; i++) {
      while (discussion.current && alive(my)) await discussion.current;
      if (!alive(my)) return;
      const s = steps[i];
      const started = performance.now();
      if (!((s.do === 'mark' || s.do === 'arrow') && !s.say)) setTeachingLine('');
      setHint('');
      switch (s.do) {
        case 'say': await teach(s.say); break;
        case 'clear': setItems([]); setAnns([]); setStrokes([]); tip.current = null; placePencil(null); break;
        case 'write': {
          const dur = reduced ? 0 : Math.min(2600, Math.max(450, s.text.length * 55)) / pace.current;
          const id = s.id ?? `w${key.current + 1}`;
          const talk = s.say ? teach(s.say) : Promise.resolve('done' as const);
          if (!s.say) lastLine.current = s.text;
          const it = await addItem(my, (k) => ({ key: k, kind: 'write', id, text: s.text, style: s.style ?? 'normal', ink: s.ink ?? 'pencil', indent: s.indent ?? 0, shown: false, dur }));
          const r = rectOf(id); if (r) await movePencil(my, (t) => ({ x: r.left + 6 + t * (r.w - 6), y: r.top + r.h * 0.78 + Math.sin(t * 22) * 2.5 }), dur);
          await talk; void it; break;
        }
        case 'draw': {
          const id = s.id ?? `d${key.current + 1}`; const talk = s.say ? teach(s.say) : Promise.resolve('done' as const); const dur = reduced ? 0 : 900 / pace.current;
          await addItem(my, (k) => ({ key: k, kind: 'draw', id, step: s, shown: false, dur }));
          const r = rectOf(id);
          if (r) await movePencil(my, t => ({x:r.left + r.w*t, y:r.top + r.h*.78}), dur);
          await talk; break;
        }
        case 'mark': { const talk = s.say ? teach(s.say) : Promise.resolve('done' as const); await addAnn(my, { kind: 'mark', how: s.how, target: s.target, ink: s.ink ?? 'red' }); await talk; break; }
        case 'arrow': { const talk = s.say ? teach(s.say) : Promise.resolve('done' as const); await addAnn(my, { kind: 'arrow', from: s.from, to: s.to, ink: s.ink ?? 'red' }); await talk; break; }
        case 'ask': {
          if (top && stats.current.asks === 0) {
            placePencil(null);
            setReviewing(true);
            if (contrasts[lesson.topic]) void say(speakable(contrasts[lesson.topic]));
            await new Promise<void>(resolve => { reviewWaiter.current = resolve; });
            if (!alive(my)) return;
            setReviewing(false);
          }
          await runAsk(my, s);
          break;
        }
      }
      if (!alive(my)) return;
      if (top) setProgress(i + 1);
      // Eden continues after the drawing and narration. Give the current idea
      // reading time even when voice is muted; questions already wait in runAsk.
      const following = steps[i + 1];
      const annotation = following && (following.do === 'mark' || following.do === 'arrow') && !following.say;
      if (following && !annotation && s.do !== 'clear' && s.do !== 'ask') {
        const narration = s.say ?? (s.do === 'write' ? speakable(s.text) : '');
        const words = narration.trim() ? narration.trim().split(/\s+/).length : 0;
        const readingMs = Math.max(1800, words * 390) / pace.current;
        const remainder = Math.max(0, readingMs - (performance.now() - started));
        placePencil(null);
        await new Promise<void>((resolve) => setTimeout(resolve, remainder + 350 / pace.current));
        if (manual.current && alive(my)) {
          setWaiting(true);
          await new Promise<void>(resolve => { advance.current = resolve; });
          advance.current = null;
          if (alive(my)) setWaiting(false);
        }
      }
    }
  };

  const stats = useRef({ asks: 0, firstTry: 0, usedSolution: 0 });
  const runAsk = async (my: number, s: AskStep) => {
    stats.current.asks++;
    lastLine.current = s.question;
    const qDur = reduced ? 0 : Math.min(2600, Math.max(450, s.question.length * 55)) / pace.current;
    await addItem(my, (k) => ({ key: k, kind: 'write', id: s.id, text: s.question, style: 'normal', ink: 'pencil', indent: 0, shown: false, dur: qDur }));
    if (!alive(my)) return;
    const talk = say('Your turn. ' + speakable(s.question.replace(/^your turn:?\s*/i, '')));
    const r = rectOf(s.id); if (r) await movePencil(my, (t) => ({ x: r.left + 6 + t * (r.w - 6), y: r.top + r.h * 0.78 }), qDur);
    await talk; if (!alive(my)) return;
    placePencil(null);
    activeQuestion.current = s;
    recentAnswer.current={attempts:0,lastAnswer:""};
    hintIndex.current = 0;
    setAsking({ step: s, struck: [], value: '', busy: false });
    let wrong = 0;
    for (;;) {
      const value = pendingAnswer.current ?? await new Promise<string | null>((res) => { answerWaiter.current = res; }); pendingAnswer.current = null; if (!alive(my)) return;
      if (value === null) {
        onAnswer?.({ lessonId: lesson.id, askId: s.id, correct: false, attempts: wrong + 1, value: '', worked: true });
        activeQuestion.current = null;
        setAsking(null);
        setHint('');
        stats.current.usedSolution++;
        await runSteps(my, s.solution);
        if (alive(my)) await teach(s.explain);
        return;
      }
      setAsking((a) => (a ? { ...a, busy: true } : a));
      recentAnswer.current={attempts:wrong+1,lastAnswer:value};
      const label = s.kind === 'choice' ? s.options?.find((o) => o.id === value)?.label ?? value : value;
      await addItem(my, (k) => ({ key: k, kind: 'student', id: `${s.id}-r${k}`, text: label, shown: false, dur: reduced ? 0 : 300 }));
      const correct = s.kind === 'choice' ? s.answers.includes(value) : gradeAnswer(value, s.answers);
      onAnswer?.({ lessonId: lesson.id, askId: s.id, correct, attempts: wrong + 1, value });
      if (correct) {
        activeQuestion.current = null;
        setAsking(null); setHint(''); if (wrong === 0) stats.current.firstTry++;
        const t = tutor.rewards.record({ type: 'correct' }); void t;
        lastLine.current = s.explain || 'Well done.';
        setTeachingLine(s.explain);
        await say(s.explain ? `Yes! ${s.explain}` : 'Yes! Well done.', 'celebrating', [{ a: 'sparkle', target: `board.${s.id}` }]); return;
      }
      document.body.dataset.edenResetStreak="1"; character.oops();
      wrong++;
      if (s.kind === 'choice') {
        const why = s.options?.find((o) => o.id === value)?.why ?? 'Not quite. Look again.';
        setHint(why);
        await say(speakable(why), 'encouraging');
        if (alive(my)) setAsking((a) => (a ? { ...a, struck: [...a.struck, value], busy: false, value: '' } : a));
      } else {
        if (wrong === 1) await addAnn(my, { kind: 'mark', how: 'circle', target: s.id, ink: 'red' });
        if (!alive(my)) return;
        placePencil(null);
        await giveHint(false);
        if (alive(my)) setAsking((a) => (a ? { ...a, busy: false, value: '' } : a));
      }
    }
  };

  useEffect(() => {
    if (!autoStart) return;
    const my = ++run.current; pendingAnswer.current = null; stats.current = { asks: 0, firstTry: 0, usedSolution: 0 };
    activeQuestion.current = null; lastLine.current = '';
    (async () => {
      await frame(); if (!alive(my)) return;
      setReviewing(false); setWaiting(false); setItems([]); setAnns([]); setAsking(null); setFinished(null); setProgress(0); setStrokes([]); setTeachingLine(''); setHint(''); placePencil(null);
      await runSteps(my, lesson.steps, true); if (!alive(my)) return;
      setProgress(total); placePencil(null);
      const res: ClassResult = { lessonId: lesson.id, ...stats.current }; setFinished(res); tutor.rewards.record({ type: 'lesson-complete' }); onFinish?.(res);
      await say(`Well done! You finished the lesson on ${lesson.title}.`, 'celebrating');
    })();
    return () => {
      run.current = my + 1;
      tip.current = null;
      advance.current?.(); advance.current = null;
      reviewWaiter.current?.(); reviewWaiter.current = null;
      activeQuestion.current = null;
      answerWaiter.current?.(null); answerWaiter.current = null;
      tutor.stop();
    };
  }, [lesson.id, restart, autoStart]);                                       // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (v: string) => { if (!asking || asking.busy || !v.trim()) return; const w = answerWaiter.current; answerWaiter.current = null; if (w) w(v.trim()); else pendingAnswer.current = v.trim(); setAsking((a) => (a ? { ...a, busy: true } : a)); };

  // ---------- freehand pencil for the student ----------
  const stroke = useRef<Pt[] | null>(null);
  const local = (e: React.PointerEvent) => { const o = boardRef.current!.getBoundingClientRect(); return { x: e.clientX - o.left, y: e.clientY - o.top }; };

  const anns2 = anns.map((a) => ({ a, pts: pointsOf(a) }));
  const handFont = "var(--eden-hand, 'Caveat', 'Patrick Hand', 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive)";
  const pct = Math.round((Math.min(progress, total) / total) * 100);

  return (
    <section aria-label={`Class: ${lesson.title}`} data-testid="class-board" className={styles.classroom}>
      <style>{`@font-face{font-family:'Caveat';font-weight:500;font-display:swap;src:url('/fonts/caveat-500.woff2') format('woff2')}@font-face{font-family:'Caveat';font-weight:700;font-display:swap;src:url('/fonts/caveat-700.woff2') format('woff2')}`}</style>
      <header className={styles.heading}>
        <div><small>{level} · {lesson.subject}</small><h1>{lesson.title}</h1></div>
        {onExit && <button data-testid="board-exit" onClick={onExit}>Leave class</button>}
      </header>
      <progress aria-label="Class progress" data-testid="board-progress" value={pct} max={100}/>
      <div className={styles.toolbar} role="group" aria-label="Board controls">
        <button type="button" disabled={drawMode} aria-pressed={manualPace} onClick={() => {
          manual.current = !manual.current; setManualPace(manual.current);
          if (!manual.current) advance.current?.();
        }}>Wait for me</button>
        <button data-testid="board-draw" aria-pressed={drawMode} onClick={() => {
          drawing.current = !drawMode; setDrawMode(!drawMode);
          if (!drawMode) {
            motionId.current++; placePencil(null);
            priorPace.current = manual.current;
            manual.current = true; setManualPace(true);
          } else if (!priorPace.current) {
            manual.current = false; setManualPace(false); advance.current?.();
          }
        }}>Draw</button>
        <select aria-label="Board speed" value={rate} onChange={e => {
          pace.current = Number(e.target.value); setRate(pace.current);
        }}>
          {[.75,1,1.5,2].map(n => <option key={n} value={n}>{n}×</option>)}
        </select>
        <button data-testid="board-replay" aria-label="Restart class" title="Restart class" onClick={() => {
          drawing.current = false; setDrawMode(false); setRestart(n => n+1);
        }}>
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/></svg>
        </button>
        {strokes.length > 0 && <><button onClick={() => setStrokes(s => s.slice(0,-1))}>Undo</button>
          <button data-testid="board-erase" onClick={() => setStrokes([])}>Erase drawing</button></>}
      </div>
      <div className={styles.viewport} role="region" aria-label="Worked example" tabIndex={0}>
      <div ref={boardRef} data-tutor-id="board.paper" data-eden-avoid data-testid="board-paper"
        className={styles.paper} style={{fontFamily:handFont}}>
        {items.map((it) => (
          <div key={it.key} data-board-id={it.id} data-tutor-id={`board.${it.id}`} data-testid={`board-${it.kind}`} data-shown={it.shown}
            style={{ display: 'block', width: 'fit-content', maxWidth: '100%', margin: it.kind === 'draw' ? '8px 0' : it.kind === 'write' && it.style === 'title' ? '6px 0 8px' : '6px 0', paddingLeft: it.kind === 'write' ? it.indent * 28 : 0,
              color: it.kind === 'student' ? INK.blue : it.kind === 'write' ? INK[it.ink] : undefined, fontSize: it.kind === 'write' && it.style === 'title' ? '1.35em' : it.kind === 'write' && it.style === 'note' ? '.85em' : undefined,
              fontWeight: it.kind === 'write' && it.style === 'title' ? 700 : 500, lineHeight: 1.5, textDecoration: it.kind === 'write' && it.style === 'title' ? 'none' : undefined,
              clipPath: it.shown ? 'inset(-10px -10px -10px -10px)' : 'inset(-10px 100% -10px 0)', transition: `clip-path ${it.dur}ms linear` }}>
            {it.kind === 'write' && <MathText text={it.text} />}
            {it.kind === 'student' && <><span style={{ opacity: .7, fontSize: '.8em' }}>you: </span><MathText text={it.text} /></>}
            {it.kind === 'draw' && <Shape s={it.step} />}
          </div>
        ))}
        <svg aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
          {anns2.map(({ a, pts }) => pts.length ? (
            <g key={a.key} data-testid={`board-${a.kind}`} data-shown={a.shown}>
              <path d={'M' + pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L')} pathLength={1} fill="none" stroke={INK[a.ink]} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1" strokeDashoffset={a.shown ? 0 : 1} style={{ transition: `stroke-dashoffset ${a.dur}ms linear` }} />
              {a.kind === 'arrow' && a.shown && pts.length > 2 && (() => { const e = pts[pts.length - 1], p = pts[pts.length - 3]; const ang = Math.atan2(e.y - p.y, e.x - p.x); const h = (d: number) => `${(e.x - Math.cos(ang + d) * 14).toFixed(1)} ${(e.y - Math.sin(ang + d) * 14).toFixed(1)}`; return <path d={`M${h(0.5)} L${e.x.toFixed(1)} ${e.y.toFixed(1)} L${h(-0.5)}`} fill="none" stroke={INK[a.ink]} strokeWidth="3" strokeLinecap="round" />; })()}
            </g>) : null)}
          {strokes.map((s, i) => <path key={i} d={'M' + s.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L')} fill="none" stroke={INK.blue} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />)}
        </svg>
        {drawMode && <svg data-testid="board-sketch" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none', cursor: 'crosshair' }}
          onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); stroke.current = [local(e)]; setStrokes((s) => [...s, stroke.current!]); }}
          onPointerMove={(e) => { if (!stroke.current) return; stroke.current = [...stroke.current, local(e)]; setStrokes((s) => [...s.slice(0, -1), stroke.current!]); }}
          onPointerUp={() => { stroke.current = null; }} onPointerCancel={() => { stroke.current = null; }} />}
        <div ref={pencilRef} aria-hidden="true" data-testid="board-pencil" style={{ position: 'absolute', left: 0, top: 0, opacity: 0, pointerEvents: 'none', transition: reduced ? 'none' : 'opacity .3s', zIndex: 3 }}>
          <svg className={styles.pointer} width="25" height="28" viewBox="0 0 25 28">
            <path d="M2 2 5 24 11 17 21 15Z" fill="#5B3FD6" stroke="#fff" strokeWidth="2" strokeLinejoin="round"/>
          </svg>
          <span className={styles.name}>Eden</span>
        </div>
        <div ref={bottomRef} style={{ height: 1 }} />
      </div>
      </div>

      {teachingLine && <p data-testid="board-teaching-line" style={{ margin: '12px 0 0' }}>{teachingLine}</p>}
      {waiting && !drawMode && <button data-board-next type="button" className="button" onClick={() => advance.current?.()}>Next step</button>}
      {reviewing && <ConceptReview lesson={lesson}
        read={lines => void tutor.play(lines.map(line => ({ say: speakable(line) })), {caption: false})}
        ready={() => {
          if (!reviewWaiter.current) return;
          tutor.stop();
          reviewWaiter.current();
          reviewWaiter.current = null;
        }} />}
      {asking && (
        <div data-tutor-id="board.answer" data-eden-avoid data-eden-answer data-testid="board-answer" style={{ marginTop: 12, padding: 14, border: `2px solid ${subj.colour}`, background: subj.soft, borderRadius: 14 }}>
          <ClassModel key={asking.step.id} lessonId={lesson.id} question={asking.step.question}/>
          {asking.step.kind === 'choice' ? (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{asking.step.options!.map((o) => (
              <button key={o.id} data-testid={`board-opt-${o.id}`} disabled={asking.busy || asking.struck.includes(o.id)} onClick={() => submit(o.id)}
                style={{ ...btn, fontFamily: handFont, fontSize: 24, padding: '10px 18px', minHeight: 48, textDecoration: asking.struck.includes(o.id) ? 'line-through' : 'none', opacity: asking.struck.includes(o.id) ? .5 : 1 }}>{o.label}</button>))}
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); submit(asking.value); }} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input data-testid="board-input" aria-label="Your answer" autoFocus value={asking.value} disabled={asking.busy} placeholder={asking.step.placeholder ?? 'Write your answer'} onChange={(e) => setAsking((a) => (a ? { ...a, value: e.target.value } : a))}
                style={{ flex: '1 1 180px', minWidth: 0, fontFamily: handFont, fontSize: 26, color: INK.blue, padding: '8px 12px', border: '2px solid #cfc4f5', borderRadius: 10, background: '#fff' }} />
              <button data-testid="board-check" type="submit" disabled={asking.busy || !asking.value.trim()} style={{ ...btn, background: 'var(--eden-primary, #8B5CF6)', color: '#fff', border: 'none', padding: '10px 20px', minHeight: 48, font: '700 16px system-ui' }}>Check</button>
            </form>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <button type="button" disabled={asking.busy} onClick={() => void giveHint()} style={btn}>Hint</button>
            {hint && <button type="button" disabled={asking.busy} onClick={() => {
              const work = answerWaiter.current;
              answerWaiter.current = null;
              work?.(null);
            }} style={btn}>Work it out with me</button>}
          </div>
          {hint && <p data-tutor-id="board.hint" data-testid="board-hint" role="status" style={{ margin: '8px 0 0' }}>{hint}</p>}
        </div>
      )}
      {finished && (
        <div data-testid="board-finished" style={{ marginTop: 14, padding: 16, borderRadius: 14, background: '#f3eeff', border: '2px solid #8B5CF6' }}>
          <b>Lesson complete!</b> You answered {finished.firstTry} of {finished.asks} questions on the first try{finished.usedSolution ? `, and we worked ${finished.usedSolution} out together` : ''}.
          <div style={{ marginTop: 8, display: 'flex', flexWrap:"wrap", gap: 8 }}>
            {nextLesson && <button type="button" className="button" onClick={nextLesson.open}>Next · {nextLesson.title}</button>}
            <button data-testid="board-again" onClick={() => setRestart((n) => n + 1)} style={btn}>Play again</button>{onExit && <button onClick={onExit} style={btn}>Back</button>}</div>
        </div>
      )}
    </section>
  );
}
const btn: React.CSSProperties = { font: '600 14px system-ui', padding: '7px 13px', minHeight: 44, borderRadius: 999, border: '1.5px solid #cfc4f5', background: '#fff', color: '#4b2f96', cursor: 'pointer' };
