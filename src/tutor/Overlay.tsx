'use client';
// Draws the TUTOR cursor, highlight rings and dashed connector arrows on top of the page.
// The whole layer is pointer-events:none, so it can never block the student's clicks or taps.
import React, { useEffect, useRef } from 'react';
import * as registry from './registry';
import type { CursorController } from './cursor';
import type { TutorState } from './types';

export function Overlay({ cursor, state }: { cursor: CursorController; state: TutorState }) {
  const cursorRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const ringRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pathRefs = useRef<Record<string, SVGPathElement | null>>({});

  useEffect(() => { cursor.attach(cursorRef.current); return () => cursor.attach(null); }, [cursor]);

  // keep rings and arrows glued to their targets (layout can move while scrolling or resizing)
  useEffect(() => {
    if (!state.highlights.length && !state.connectors.length) return;
    let raf = 0;
    const tick = () => {
      for (const h of state.highlights) {
        const el = ringRefs.current[h.id], r = registry.rect(h.id);
        if (!el) continue;
        if (!r) { el.style.opacity = '0'; continue; }
        el.style.opacity = '1';
        el.style.transform = `translate3d(${r.left - 6}px, ${r.top - 6}px, 0)`;
        el.style.width = `${r.width + 12}px`; el.style.height = `${r.height + 12}px`;
      }
      for (const c of state.connectors) {
        const key = `${c.from}>${c.to}`, p = pathRefs.current[key];
        const a = registry.point(c.from, { x: 0.5, y: 1 }), b = registry.point(c.to, { x: 0.5, y: 0 });
        if (!p || !a || !b) continue;
        const mx = (a.x + b.x) / 2, my = Math.max(a.y, b.y) + 24;
        p.setAttribute('d', `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [state.highlights, state.connectors]);

  return (
    <div aria-hidden="true" data-testid="guidance-overlay" style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2147483000 }}>
      <svg ref={svgRef} width="100%" height="100%" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <marker id="eden-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill="var(--eden-accent, #F5A524)" />
          </marker>
        </defs>
        {state.connectors.map((c) => (
          <path key={`${c.from}>${c.to}`} ref={(el) => { pathRefs.current[`${c.from}>${c.to}`] = el; }}
            data-testid="tutor-connector" className="eden-connector"
            fill="none" stroke="var(--eden-accent, #F5A524)" strokeWidth="3" strokeLinecap="round" strokeDasharray="7 7" markerEnd="url(#eden-arrow)" />
        ))}
      </svg>

      {state.highlights.map((h) => (
        <div key={h.id} ref={(el) => { ringRefs.current[h.id] = el; }} data-testid="tutor-ring" data-ring-for={h.id}
          className={`eden-ring eden-ring-${h.style}`} style={{ position: 'absolute', left: 0, top: 0, opacity: 0 }} />
      ))}

      {(state.sparkles ?? []).map((sp) => (
        <div key={sp.key} data-testid="tutor-sparkle" style={{ position: 'absolute', left: sp.x, top: sp.y, width: 0, height: 0 }}>
          {Array.from({ length: 12 }).map((_, i) => (
            <span key={i} className="eden-spark" style={{ '--a': `${i * 30}deg`, '--d': `${44 + (i % 3) * 20}px`, animationDelay: `${(i % 4) * 40}ms`, background: i % 2 ? 'var(--eden-accent, #F5A524)' : 'var(--eden-primary, #8B5CF6)' } as React.CSSProperties} />
          ))}
        </div>
      ))}

      <div ref={cursorRef} data-testid="tutor-cursor" className="eden-cursor"
        style={{ position: 'absolute', left: 0, top: 0, opacity: 0, willChange: 'transform' }}>
        <svg width="30" height="34" viewBox="0 0 30 34" style={{ display: 'block', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.35))' }}>
          <path d="M2 2 L2 26 L8.5 20.5 L13 31 L18 29 L13.5 18.8 L22 18.5 Z" fill="var(--eden-primary, #8B5CF6)" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        <span className="eden-cursor-chip">EDEN</span>
        <span className="eden-click-ring" />
      </div>
    </div>
  );
}

export const TUTOR_CSS = `
.eden-cursor-chip{position:absolute;left:22px;top:24px;font:600 11px/1 system-ui,sans-serif;color:#fff;background:var(--eden-primary,#8B5CF6);padding:4px 7px;border-radius:999px;letter-spacing:.04em}
.eden-click-ring{position:absolute;left:-6px;top:-6px;width:20px;height:20px;border-radius:50%;border:3px solid var(--eden-primary,#8B5CF6);opacity:0}
.eden-click .eden-click-ring{animation:edenClick .6s ease-out}
@keyframes edenClick{0%{transform:scale(.4);opacity:.9}100%{transform:scale(2.6);opacity:0}}
.eden-ring{box-sizing:border-box;border-radius:12px;border:3px solid var(--eden-accent,#F5A524);background:rgba(245,165,36,.10);transition:opacity .2s;animation:edenRing 1.6s ease-in-out infinite}
.eden-ring-glow{box-shadow:0 0 0 4px rgba(245,165,36,.25),0 0 22px rgba(245,165,36,.55);border-color:transparent}
@keyframes edenRing{0%,100%{box-shadow:0 0 0 0 rgba(245,165,36,.45)}50%{box-shadow:0 0 0 7px rgba(245,165,36,0)}}
.eden-ring-good{border-color:#16a34a;background:rgba(22,163,74,.12);animation:none;box-shadow:0 0 0 4px rgba(22,163,74,.22)}
.eden-ring-bad{border-color:#dc2626;background:rgba(220,38,38,.10);animation:edenShake .45s ease-in-out 1;box-shadow:0 0 0 4px rgba(220,38,38,.18)}
@keyframes edenShake{0%,100%{margin-left:0}20%{margin-left:-6px}40%{margin-left:6px}60%{margin-left:-4px}80%{margin-left:4px}}
.eden-spark{position:absolute;left:-8px;top:-8px;width:16px;height:16px;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);opacity:0;animation:edenSpark 1s ease-out forwards}
@keyframes edenSpark{0%{transform:rotate(var(--a)) translateY(0) scale(.3);opacity:1}100%{transform:rotate(var(--a)) translateY(calc(var(--d) * -1)) scale(1.4);opacity:0}}
.eden-connector{animation:edenDash 1s linear infinite}
@keyframes edenDash{to{stroke-dashoffset:-28}}
@media (prefers-reduced-motion: reduce){.eden-spark,.eden-ring-bad,.eden-ring,.eden-connector,.eden-click .eden-click-ring{animation:none}}
`;
