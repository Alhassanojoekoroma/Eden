'use client';
// Microscope viewer: tap a part to learn its job, or use it as a quiz stage. Six specimens (amoeba, paramecium,
// plant cell, animal cell, red blood cell, bacterium). Every part is a tutor target: data-tutor-id="spec.<specimen>.<part>".
import React, { useState, type ReactNode } from 'react';
import { SPECIMENS, partTutorId, specimen, type SpecPart, type Specimen as Spec } from './specimens';
import type { TutorQuestion } from './types';

type Draw = { base: ReactNode; shapes: Record<string, ReactNode>; anchors: Record<string, [number, number, number]> };
const ink = '#3b2a63';
const DRAW: Record<string, Draw> = {
  amoeba: {
    base: null,
    shapes: {
      cytoplasm: <path className="eden-wobble" d="M60 90 C55 60 90 45 115 55 C145 50 160 80 150 105 C165 130 135 155 105 150 C80 165 50 140 60 110 Z" fill="#cfe9d6" />,
      pseudopodium: <path d="M150 104 C176 96 190 112 180 126 C172 134 160 124 150 128 Z" fill="#cfe9d6" stroke="#4d8a63" strokeWidth="2.2" />,
      membrane: <path d="M60 90 C55 60 90 45 115 55 C145 50 160 80 150 105 C165 130 135 155 105 150 C80 165 50 140 60 110 Z" fill="none" stroke="#4d8a63" strokeWidth="3.2" />,
      nucleus: <g><circle cx="102" cy="98" r="15" fill="#8b6fd0" stroke={ink} strokeWidth="1.5" /><circle cx="105" cy="96" r="4.5" fill="#4b2f96" /></g>,
      'food-vacuole': <g><circle cx="128" cy="124" r="10" fill="#f6fbff" stroke="#6b9bc6" strokeWidth="1.6" /><circle cx="128" cy="124" r="3.5" fill="#a16a3a" /></g>,
      'contractile-vacuole': <circle className="eden-pulse" cx="76" cy="118" r="9" fill="#e9f6ff" stroke="#6b9bc6" strokeWidth="1.6" />,
    },
    anchors: { cytoplasm: [86, 80, 10], pseudopodium: [175, 118, 10], membrane: [62, 100, 9], nucleus: [102, 98, 20], 'food-vacuole': [128, 124, 14], 'contractile-vacuole': [76, 118, 13] },
  },
  paramecium: {
    base: <ellipse cx="100" cy="100" rx="72" ry="33" transform="rotate(-18 100 100)" fill="#e2efd9" stroke="#4d8a63" strokeWidth="2.5" />,
    shapes: {
      cilia: <g><ellipse cx="100" cy="100" rx="76" ry="37" transform="rotate(-18 100 100)" fill="none" stroke="transparent" strokeWidth="14" style={{ pointerEvents: 'stroke' }} />{Array.from({ length: 36 }).map((_, i) => { const a = (i / 36) * Math.PI * 2; const x = 100 + Math.cos(a) * 72, y = 100 + Math.sin(a) * 33; const rx = 100 + (x - 100) * Math.cos(-0.314) - (y - 100) * Math.sin(-0.314), ry = 100 + (x - 100) * Math.sin(-0.314) + (y - 100) * Math.cos(-0.314); return <line key={i} className="eden-cilia" x1={rx} y1={ry} x2={rx + Math.cos(a - 0.314) * 7} y2={ry + Math.sin(a - 0.314) * 7} stroke="#4d8a63" strokeWidth="1.4" strokeLinecap="round" />; })}</g>,
      macronucleus: <ellipse cx="100" cy="100" rx="15" ry="9" transform="rotate(-18 100 100)" fill="#8b6fd0" stroke={ink} strokeWidth="1.5" />,
      'oral-groove': <path d="M72 116 Q88 130 112 120" fill="none" stroke="#7a9a5c" strokeWidth="6" strokeLinecap="round" />,
      'food-vacuole': <g><circle cx="128" cy="92" r="7" fill="#f6fbff" stroke="#6b9bc6" strokeWidth="1.4" /><circle cx="76" cy="88" r="6" fill="#f6fbff" stroke="#6b9bc6" strokeWidth="1.4" /></g>,
      'contractile-vacuole': <g className="eden-pulse"><circle cx="46" cy="122" r="7" fill="#e9f6ff" stroke="#6b9bc6" strokeWidth="1.4" /><circle cx="154" cy="78" r="7" fill="#e9f6ff" stroke="#6b9bc6" strokeWidth="1.4" /></g>,
    },
    anchors: { cilia: [164, 72, 9], macronucleus: [100, 100, 16], 'oral-groove': [92, 127, 12], 'food-vacuole': [128, 92, 11], 'contractile-vacuole': [46, 122, 11] },
  },
  'plant-cell': {
    base: null,
    shapes: {
      'cell-wall': <g><rect x="28" y="38" width="144" height="124" rx="8" fill="#e6f4d7" stroke="#3f7d3a" strokeWidth="8" /></g>,
      membrane: <rect x="35" y="45" width="130" height="110" rx="5" fill="none" stroke="#8cae6a" strokeWidth="2.2" />,
      cytoplasm: <rect x="38" y="48" width="124" height="104" rx="4" fill="#f1f8e4" />,
      vacuole: <ellipse cx="100" cy="102" rx="40" ry="34" fill="#dff1ff" stroke="#7fb2d9" strokeWidth="1.6" />,
      nucleus: <g><circle cx="58" cy="70" r="13" fill="#8b6fd0" stroke={ink} strokeWidth="1.5" /><circle cx="60" cy="68" r="4" fill="#4b2f96" /></g>,
      chloroplast: <g fill="#3fae5a" stroke="#256f39" strokeWidth="1.2"><ellipse cx="142" cy="66" rx="9" ry="5.5" /><ellipse cx="148" cy="106" rx="9" ry="5.5" transform="rotate(30 148 106)" /><ellipse cx="136" cy="140" rx="9" ry="5.5" /><ellipse cx="62" cy="136" rx="9" ry="5.5" transform="rotate(-20 62 136)" /></g>,
    },
    anchors: { 'cell-wall': [29, 100, 9], membrane: [36, 130, 7], cytoplasm: [150, 130, 9], vacuole: [100, 102, 22], nucleus: [58, 70, 17], chloroplast: [145, 100, 13] },
  },
  'animal-cell': {
    base: null,
    shapes: {
      cytoplasm: <circle cx="100" cy="100" r="62" fill="#fbe3d6" />,
      membrane: <circle cx="100" cy="100" r="62" fill="none" stroke="#c9774a" strokeWidth="3" />,
      nucleus: <g><circle cx="100" cy="98" r="22" fill="#8b6fd0" stroke={ink} strokeWidth="1.5" /><circle cx="104" cy="94" r="6" fill="#4b2f96" /></g>,
      mitochondrion: <g fill="#e0883f" stroke="#a45313" strokeWidth="1.2"><ellipse cx="56" cy="120" rx="10" ry="5.5" transform="rotate(-25 56 120)" /><ellipse cx="144" cy="82" rx="10" ry="5.5" transform="rotate(30 144 82)" /><ellipse cx="132" cy="138" rx="10" ry="5.5" transform="rotate(-10 132 138)" /></g>,
    },
    anchors: { cytoplasm: [70, 70, 9], membrane: [100, 39, 8], nucleus: [100, 98, 26], mitochondrion: [56, 120, 13] },
  },
  'red-blood-cell': {
    base: null,
    shapes: {
      haemoglobin: <ellipse cx="100" cy="100" rx="56" ry="56" fill="#d93a3a" />,
      membrane: <ellipse cx="100" cy="100" rx="56" ry="56" fill="none" stroke="#a82424" strokeWidth="3.5" />,
      dent: <ellipse cx="100" cy="100" rx="24" ry="24" fill="#ee8a8a" stroke="#d96666" strokeWidth="1.2" />,
    },
    anchors: { haemoglobin: [72, 72, 10], membrane: [100, 44, 8], dent: [100, 100, 16] },
  },
  bacterium: {
    base: null,
    shapes: {
      'cell-wall': <rect x="40" y="75" width="120" height="50" rx="25" fill="#f2e7c9" stroke="#9a7b2a" strokeWidth="5" />,
      cytoplasm: <rect x="45" y="80" width="110" height="40" rx="20" fill="#fbf4de" />,
      dna: <path d="M85 100 C85 88 105 84 112 94 C120 104 100 114 92 106 C86 100 98 94 104 100" fill="none" stroke="#6b4fc0" strokeWidth="2.6" strokeLinecap="round" />,
      flagellum: <path className="eden-wave" d="M160 100 C172 88 180 112 190 100 C196 94 198 104 200 100" fill="none" stroke="#9a7b2a" strokeWidth="2.6" strokeLinecap="round" />,
    },
    anchors: { 'cell-wall': [60, 78, 8], cytoplasm: [138, 100, 9], dna: [100, 98, 14], flagellum: [182, 100, 8] },
  },
};
const MAG = [{ label: 'x40', k: 0.8 }, { label: 'x100', k: 1 }, { label: 'x400', k: 1.3 }];

export interface SpecimenViewerProps {
  specimenId: string;
  onSpecimenChange?: (id: string) => void;
  mode?: 'explore' | 'quiz';
  onPick?: (partId: string, p: SpecPart) => void;     // quiz: a part was tapped
  showPicker?: boolean;
}
export function SpecimenViewer({ specimenId, onSpecimenChange, mode = 'explore', onPick, showPicker = true }: SpecimenViewerProps) {
  const spec = specimen(specimenId); const d = DRAW[specimenId];
  const [sel, setSel] = useState<string>(''); const [mag, setMag] = useState(1);
  const part = spec.parts.find((p) => p.id === sel);
  const tap = (p: SpecPart) => { if (mode === 'explore') setSel(p.id); onPick?.(p.id, p); };
  const key = (p: SpecPart) => (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(p); } };
  return (
    <section aria-label={`${spec.name} under the microscope`} style={{ font: '15px system-ui, sans-serif', color: 'var(--eden-ink, #1f1235)', maxWidth: 460 }}>
      <style>{`.eden-wobble{transform-origin:100px 100px;animation:edenWobble 3.2s ease-in-out infinite}@keyframes edenWobble{0%,100%{transform:scale(1,1)}50%{transform:scale(1.025,.975)}}
.eden-pulse{transform-box:fill-box;transform-origin:center;animation:edenPulse 2.4s ease-in-out infinite}@keyframes edenPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.3)}}
.eden-cilia{animation:edenCilia .5s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center}@keyframes edenCilia{to{transform:rotate(14deg)}}
.eden-wave{animation:edenWave 1s ease-in-out infinite alternate}@keyframes edenWave{to{transform:translateY(3px)}}
.eden-part{cursor:pointer}.eden-part:hover,.eden-part:focus-visible{filter:drop-shadow(0 0 4px #8B5CF6);outline:none}
@media (prefers-reduced-motion: reduce){.eden-wobble,.eden-pulse,.eden-cilia,.eden-wave{animation:none}}`}</style>
      {showPicker && (
        <div role="tablist" aria-label="Specimens" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          {SPECIMENS.map((s) => (
            <button key={s.id} role="tab" aria-selected={s.id === specimenId} data-tutor-id={`spec.pick.${s.id}`} data-testid={`spec-pick-${s.id}`} onClick={() => { setSel(''); onSpecimenChange?.(s.id); }}
              style={{ font: '600 13px system-ui', padding: '7px 11px', minHeight: 36, borderRadius: 999, border: '1.5px solid var(--eden-primary, #8B5CF6)', background: s.id === specimenId ? 'var(--eden-primary, #8B5CF6)' : '#fff', color: s.id === specimenId ? '#fff' : 'var(--eden-primary, #6D3FE0)', cursor: 'pointer' }}>{s.name}</button>
          ))}
        </div>
      )}
      <div data-tutor-id={`spec.${spec.id}`} data-testid="spec-field" style={{ position: 'relative', width: '100%', maxWidth: 360, aspectRatio: '1 / 1', borderRadius: '50%', overflow: 'hidden', background: 'radial-gradient(circle at 40% 35%, #f4fbff, #cfe6f3 70%, #a9cbe0)', border: '8px solid #2f2a3f', boxShadow: 'inset 0 0 40px rgba(0,0,0,.25)' }}>
        <svg viewBox="0 0 200 200" width="100%" height="100%" role="group" aria-label={`${spec.name}, ${spec.size}`}>
          <g data-testid="spec-scale" style={{ transform: `scale(${mag})`, transformOrigin: '100px 100px', transition: 'transform .4s ease' }}>
            {d.base}
            {spec.parts.map((p) => (
              <g key={p.id} className="eden-part" data-part={p.id} data-testid={`part-${p.id}`} tabIndex={0} role="button" aria-label={mode === 'explore' ? `${p.name}` : `Part ${spec.parts.indexOf(p) + 1}`} onClick={() => tap(p)} onKeyDown={key(p)}>
                {d.shapes[p.id]}
              </g>
            ))}
            {spec.parts.map((p) => { const a = d.anchors[p.id]; return a ? <circle key={'a' + p.id} data-tutor-id={partTutorId(spec.id, p.id)} cx={a[0]} cy={a[1]} r={a[2]} fill="none" pointerEvents="none" /> : null; })}
          </g>
        </svg>
        <div aria-hidden="true" style={{ position: 'absolute', left: '50%', bottom: '8%', transform: 'translateX(-50%)', font: '600 11px system-ui', color: '#2f2a3f', background: 'rgba(255,255,255,.7)', padding: '2px 8px', borderRadius: 999 }}>{MAG.find((m) => m.k === mag)?.label} · {spec.size}</div>
      </div>
      <div style={{ display: 'flex', gap: 6, margin: '8px 0', alignItems: 'center' }}>
        <span style={{ fontSize: 13, color: '#6b6280' }}>Magnification</span>
        {MAG.map((m) => <button key={m.label} data-testid={`mag-${m.label}`} aria-pressed={mag === m.k} onClick={() => setMag(m.k)} style={{ font: '600 12px system-ui', padding: '5px 10px', borderRadius: 999, border: '1.5px solid #d9cffa', background: mag === m.k ? '#f3eeff' : '#fff', cursor: 'pointer' }}>{m.label}</button>)}
      </div>
      {mode === 'explore' && (
        <div data-testid="spec-info" role="status" aria-live="polite" style={{ border: '1.5px solid #e2dcf7', borderRadius: 12, padding: '8px 12px', background: '#fff' }}>
          {part ? (<><b style={{ textTransform: 'capitalize' }}>{part.name}</b><div>It {part.does}.</div><div style={{ color: '#6b6280' }}>Look for: {part.look}.</div></>)
                : (<><b>{spec.name}</b> <span style={{ color: '#6b6280' }}>({spec.group})</span><div>{spec.name} is {spec.blurb}</div><ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{spec.facts.map((f) => <li key={f}>{f}</li>)}</ul><div style={{ color: '#6b6280', marginTop: 4 }}>Tap a part to learn its job.</div></>)}
        </div>
      )}
    </section>
  );
}

/** A lint-clean practical question for one part: "Tap the part that <its job>". Wrong taps explain what THAT part does. */
export function buildPartQuestion(specId: string, targetId: string): TutorQuestion {
  const spec: Spec = specimen(specId); const t = spec.parts.find((p) => p.id === targetId)!;
  const others = spec.parts.filter((p) => p.id !== targetId);
  const optionFeedback: NonNullable<TutorQuestion['optionFeedback']> = {};
  for (const o of others) optionFeedback[o.id] = { say: `That is the ${o.name}. It ${o.does}. We are looking for the part that ${t.does}.`, actions: [{ a: 'point', target: partTutorId(specId, o.id) }] };
  const ref = others[0];
  return {
    id: `spec-${specId}-${targetId}`,
    speak: `Look at the ${spec.name.toLowerCase()} under the microscope. Tap the part that ${t.does}.`,
    introActions: [{ a: 'highlight', targets: [`spec.${specId}`] }],
    options: spec.parts.map((p) => ({ id: p.id, correct: p.id === targetId })),
    answers: [t.name],
    hints: [
      { say: `Every part of a cell has a job. Which part ${t.does}?`, actions: [{ a: 'highlight', targets: [`spec.${specId}`] }] },
      { say: `Look for ${t.look}. Tap it.`, actions: [{ a: 'highlight', targets: [partTutorId(specId, targetId)] }] },
    ],
    optionFeedback,
    teach: [
      { say: `A ${spec.name.toLowerCase()} is ${spec.blurb}`, actions: [{ a: 'highlight', targets: [`spec.${specId}`] }] },
      { say: `Every part of a cell has a job, like the workers in a factory. The job to find here is the part that ${t.does}.` },
      { say: 'Match the job to the picture. Tap a part in explore mode to read what each part does, then come back and answer.' },
    ],
    method: [
      { say: `Step 1. Find the job in the question: the part that ${t.does}.` },
      { say: `Step 2. Rule out parts whose job you know. For example, the ${ref.name} ${ref.does}, so it is a different job.`, actions: [{ a: 'point', target: partTutorId(specId, ref.id) }] },
      { say: `Step 3. Which part is left? Look for ${t.look}, then tap it.`, actions: [{ a: 'highlight', targets: [partTutorId(specId, targetId)] }] },
    ],
    explain: `The ${t.name} ${t.does}.`,
  };
}
