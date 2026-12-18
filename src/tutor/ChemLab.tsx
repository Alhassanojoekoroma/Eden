'use client';
// Virtual chemistry lab: tap or drag substances into a beaker, stir, filter, evaporate, and watch what really happens.
// Every control is a tutor target (data-tutor-id="lab.*") so Eden can point at it. Works with touch (tap) and mouse (drag).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LAB_TASKS, MAX_SCOOPS, MAX_TOTAL, SUBSTANCES, analyse, evaporate, filter, sub, total, type LabState, type LabTask, type Outcome } from './chem';

export interface ChemLabProps {
  task?: LabTask;                          // the practical to complete; graded the moment the beaker shows the result
  onChange?: (o: Outcome, s: LabState) => void;
  onGoal?: (task: LabTask) => void;
  onAdd?: (id: string, o: Outcome) => void;   // a substance was added (use for tutor feedback)
}
const empty = (): LabState => ({ contents: {}, residue: {}, crystals: [], filtered: false, evaporated: false });

export function ChemLab({ task, onChange, onGoal, onAdd }: ChemLabProps) {
  const [st, setSt] = useState<LabState>(empty());
  const [stirring, setStirring] = useState(false);
  const [note, setNote] = useState('');
  const solved = useRef<string>('');
  const out = useMemo(() => analyse(st.contents), [st.contents]);
  const reduced = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => { onChange?.(out, st); }, [out, st]);                 // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (task && solved.current !== task.id && task.goal(out, st)) { solved.current = task.id; onGoal?.(task); }
  }, [out, st, task]);                                                    // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { solved.current = ''; }, [task?.id]);

  const add = (id: string) => {
    if (st.evaporated) { setNote('Press Empty to start again.'); return; }
    const c = st.contents;
    if ((c[id] ?? 0) >= MAX_SCOOPS) { setNote(`That is enough ${sub(id).name.toLowerCase()}.`); return; }
    if (total(c) >= MAX_TOTAL) { setNote('The beaker is full.'); return; }
    const next = { ...c, [id]: (c[id] ?? 0) + 1 };
    setNote(''); setSt({ ...st, contents: next }); onAdd?.(id, analyse(next));
  };
  const stir = () => { setStirring(true); setTimeout(() => setStirring(false), reduced ? 100 : 1400); };
  const doFilter = () => { const f = filter(st.contents); setSt({ ...st, contents: f.filtrate, residue: { ...st.residue, ...f.residue }, filtered: true }); setNote(Object.keys(f.residue).length ? 'The solid stayed on the filter paper.' : 'Nothing was caught by the paper: everything passed through.'); };
  const doEvap = () => { const e = evaporate(st.contents); setSt({ ...st, contents: e.remaining, crystals: e.crystals, evaporated: true }); setNote(e.crystals.length ? 'The water boiled away and crystals were left.' : 'The liquid boiled away.'); };
  const reset = () => { setSt(empty()); setNote(''); };

  const h = 150, w = 120, liqH = out.level * h;
  const bubbles = out.bubbling ? Array.from({ length: 9 }) : [];
  return (
    <section aria-label="Chemistry lab" style={{ font: '15px system-ui, sans-serif', color: 'var(--eden-ink, #1f1235)', maxWidth: 560, overflowWrap: 'anywhere' }}>
      <style>{`.eden-bub{animation:edenBub 1.6s ease-in infinite}@keyframes edenBub{0%{transform:translateY(0);opacity:.9}100%{transform:translateY(-110px);opacity:0}}
.eden-swirl{transform-origin:60px 100px;animation:edenSwirl .7s linear infinite}@keyframes edenSwirl{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.eden-bub,.eden-swirl{animation:none}}`}</style>
      {task && <div data-tutor-id="lab.task" style={{ background: '#f3eeff', border: '1.5px solid var(--eden-primary, #8B5CF6)', borderRadius: 12, padding: '8px 12px', marginBottom: 10, fontWeight: 600 }}>Practical: {task.prompt}</div>}
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div data-tutor-id="lab.shelf" role="group" aria-label="Substances" style={{ display: 'grid', gap: 6, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', flex: '1 1 260px', minWidth: 0 }}>
          {SUBSTANCES.map((s) => (
            <button key={s.id} data-tutor-id={`lab.sub.${s.id}`} data-testid={`lab-sub-${s.id}`} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', s.id)} onClick={() => add(s.id)}
              aria-label={`Add ${s.name}${s.formula ? ', ' + s.formula : ''}`}
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 6px', minWidth: 0, minHeight: 44, borderRadius: 12, border: '1.5px solid #d9cffa', background: '#fff', cursor: 'pointer', textAlign: 'left', font: '600 13px system-ui' }}>
              <span aria-hidden="true" style={{ width: 18, height: 18, borderRadius: s.kind === 'liquid' ? '50% 50% 50% 50%' : 4, background: s.colour, border: '1.5px solid #8a8aa0', flex: 'none' }} />
              <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{s.name}<br /><span style={{ fontWeight: 400, color: '#6b6280' }}>{s.formula}</span></span>
            </button>
          ))}
        </div>
        <div style={{ flex: '0 1 auto', minWidth: 0, maxWidth: '100%' }}>
          <div data-tutor-id="lab.beaker" data-testid="lab-beaker" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (id) add(id); }}
            style={{ width: w + 60, maxWidth: '100%', padding: '10px 30px 0', position: 'relative' }}>
            <svg viewBox={`0 0 ${w} ${h + 20}`} width={w} height={h + 20} role="img" aria-label={`Beaker. ${out.observations.join(' ')}`}>
              <defs><clipPath id="beakerClip"><path d={`M12 8 L12 ${h - 6} Q12 ${h + 6} 24 ${h + 6} L${w - 24} ${h + 6} Q${w - 12} ${h + 6} ${w - 12} ${h - 6} L${w - 12} 8 Z`} /></clipPath></defs>
              <g clipPath="url(#beakerClip)">
                {out.level > 0 && <rect data-testid="lab-liquid" data-colour={out.liquidColour} x="10" y={h + 6 - liqH} width={w - 20} height={liqH} fill={out.liquidColour} opacity={out.indicator ? 0.9 : 0.85} />}
                {out.settled.flatMap((s, si) => Array.from({ length: s.count * 4 }).map((_, i) => (
                  <circle key={s.id + i} cx={22 + ((i * 13 + si * 29) % (w - 44))} cy={h - 2 - ((i * 7) % 12)} r={3.2} fill={out.coated && s.id === 'iron' ? '#b45309' : sub(s.id).colour} stroke="#6b7280" strokeWidth=".6" />
                )))}
                {out.level === 0 && Object.entries(st.contents).filter(([i]) => sub(i).kind === 'solid').flatMap(([id, n], si) => Array.from({ length: n * 4 }).map((_, i) => (
                  <circle key={id + i} cx={22 + ((i * 11 + si * 31) % (w - 44))} cy={h - 2 - ((i * 5) % 10)} r={3.4} fill={sub(id).colour} stroke="#6b7280" strokeWidth=".6" />
                )))}
                {st.crystals.length > 0 && Array.from({ length: 10 }).map((_, i) => <rect key={i} x={20 + i * 8} y={h - 4 - (i % 3) * 3} width="5" height="5" fill="#fff" stroke="#9ca3af" strokeWidth=".6" transform={`rotate(${i * 17} ${22 + i * 8} ${h - 2})`} />)}
                {bubbles.map((_, i) => <circle key={i} className="eden-bub" cx={26 + ((i * 37) % (w - 52))} cy={h - 6} r={2.4 + (i % 3)} fill="#fff" stroke="#9ec5ea" style={{ animationDelay: `${(i % 5) * 0.25}s` }} />)}
                {stirring && <g className="eden-swirl"><line x1="60" y1="100" x2="94" y2="100" stroke="#fff" strokeWidth="2" opacity=".7" /></g>}
              </g>
              <path d={`M12 8 L12 ${h - 6} Q12 ${h + 6} 24 ${h + 6} L${w - 24} ${h + 6} Q${w - 12} ${h + 6} ${w - 12} ${h - 6} L${w - 12} 8`} fill="none" stroke="#5b5b7a" strokeWidth="3" strokeLinecap="round" />
              <path d={`M8 8 L${w - 8} 8`} stroke="#5b5b7a" strokeWidth="3" strokeLinecap="round" />
              {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="12" x2="24" y1={h - f * h * 0.9} y2={h - f * h * 0.9} stroke="#5b5b7a" strokeWidth="1.2" />)}
              {stirring && <rect x="58" y="-4" width="4" height={h - 40} rx="2" fill="#9a8c7a" transform="rotate(8 60 60)" />}
            </svg>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
            {([['stir', 'Stir', stir], ['filter', 'Filter', doFilter], ['heat', 'Evaporate', doEvap], ['reset', 'Empty', reset]] as const).map(([id, label, fn]) => (
              <button key={id} data-tutor-id={`lab.${id}`} data-testid={`lab-${id}`} onClick={fn} style={{ font: '600 13px system-ui', padding: '8px 12px', minHeight: 40, borderRadius: 999, border: '1.5px solid var(--eden-primary, #8B5CF6)', background: '#fff', color: 'var(--eden-primary, #6D3FE0)', cursor: 'pointer' }}>{label}</button>
            ))}
          </div>
          {Object.keys(st.residue).length > 0 && <div data-testid="lab-residue" style={{ marginTop: 8, fontSize: 13 }}>On the filter paper: {Object.entries(st.residue).map(([i, n]) => `${sub(i).name} x${n}`).join(', ')}</div>}
        </div>
      </div>
      <div data-tutor-id="lab.observations" data-testid="lab-observations" role="status" aria-live="polite" style={{ marginTop: 10, border: '1.5px solid #e2dcf7', borderRadius: 12, padding: '8px 12px', background: '#fff' }}>
        <b>What you see</b>
        <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{out.observations.map((o, i) => <li key={i}>{o}</li>)}{note && <li style={{ color: '#6b6280' }}>{note}</li>}</ul>
        {out.kind !== 'empty' && <div data-testid="lab-kind" style={{ marginTop: 4, color: '#6b6280' }}>This is: <b>{({ pure: 'a pure substance', 'dry-mixture': 'a mixture', solution: 'a solution', suspension: 'a suspension (insoluble solid in a liquid)', reaction: 'a chemical reaction' } as Record<string, string>)[out.kind]}</b></div>}
        {out.equation && <div data-testid="lab-equation" style={{ marginTop: 4 }}>Equation: <code>{out.equation}</code></div>}
      </div>
    </section>
  );
}
export { LAB_TASKS };
