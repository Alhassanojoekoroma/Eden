'use client';
// Buddy: plays eden-buddy.riv and sets its data-bound properties.
// Verified against the supplied file: artboard "EDEN Buddy", state machine "Buddy",
// view model properties: mood (enum), audioLevel, lookX, lookY, pointDir (numbers), blink (trigger), reducedMotion (boolean).
// Falls back to a simple static SVG face if the file or the Rive engine cannot load.
import React, { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Rive, RuntimeLoader } from '@rive-app/canvas-lite';
import type { Mood } from './types';

// Bundle the same runtime as the existing lesson mascot.
let wasmSet = false;
function setWasm(url: string) { if (!wasmSet) { RuntimeLoader.setWasmUrl(url); wasmSet = true; } }

/** Imperative bridge so the cursor/voice can drive Buddy every frame WITHOUT re-rendering React. */
export const buddyBridge: {
  setLevel(level: number): void;
  lookAt(screenX: number, screenY: number): void;
  blink(): void;
  setPointDir(direction: number): void;
} = {
  setLevel: () => {},                        // mouth opening 0..100
  lookAt: () => {},                          // eyes follow a screen point
  blink: () => {},
  setPointDir: () => {},                     // 0 right, 1 up, 2 left (if your .riv uses it)
};

export interface BuddyProps {
  mood: Mood;
  size?: number;
  src?: string;
  wasmUrl?: string;
  stateMachine?: string;
  reducedMotion?: boolean;
  dataSaver?: boolean;          // true => static fallback only (no .riv download)
  onStatus?: (s: 'loading' | 'ready' | 'fallback') => void;
}

export function Buddy({
  mood, size = 96, src = '/eden-buddy.riv', wasmUrl,
  stateMachine = 'Buddy', reducedMotion = false, dataSaver = false, onStatus,
}: BuddyProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const riveRef = useRef<Rive | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>(dataSaver ? 'fallback' : 'loading');
  const [drawn, setDrawn] = useState(false);   // true once the canvas shows the artboard (it can be black for a moment while Rive starts)
  const reportStatus = useEffectEvent(() => onStatus?.(status));
  useEffect(() => { reportStatus(); }, [status]);

  // create the Rive instance once
  useEffect(() => {
    if (dataSaver || !canvasRef.current) return;
    setWasm(wasmUrl ?? new URL('@rive-app/canvas-lite/rive.wasm', import.meta.url).href);
    let dead = false;
    let observer: ResizeObserver | undefined;
    let resizeFrame = 0;
    const rive = new Rive({
      src, canvas: canvasRef.current, artboard: 'EDEN Buddy', stateMachine,
      autoplay: true, autoBind: true,
      onLoad: () => {
        if (dead) return;
        rive.resizeDrawingSurfaceToCanvas();
        riveRef.current = rive;
        if (boxRef.current && typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() => {
            cancelAnimationFrame(resizeFrame);
            resizeFrame = requestAnimationFrame(() => { if (!dead) rive.resizeDrawingSurfaceToCanvas(); });
          });
          observer.observe(boxRef.current);
        }
        const vmi = rive.viewModelInstance;
        if (!vmi) { setStatus('fallback'); return; }
        buddyBridge.setLevel = (n) => { const p = vmi.number('audioLevel'); if (p) p.value = Math.max(0, Math.min(100, n)); };
        buddyBridge.setPointDir = (n) => { const p = vmi.number('pointDir'); if (p) p.value = n; };
        buddyBridge.blink = () => vmi.trigger('blink')?.trigger();
        buddyBridge.lookAt = (sx, sy) => {
          const r = boxRef.current?.getBoundingClientRect(); if (!r) return;
          const dx = sx - (r.left + r.width / 2), dy = sy - (r.top + r.height / 2);
          const k = 100 / Math.max(260, Math.hypot(dx, dy));   // gentle: farther = closer to the edge
          const X = vmi.number('lookX'), Y = vmi.number('lookY');
          if (X) X.value = Math.max(-100, Math.min(100, dx * k));
          if (Y) Y.value = Math.max(-100, Math.min(100, dy * k));
        };
        setStatus('ready');
      },
      onLoadError: () => { if (!dead) setStatus('fallback'); },
    });
    return () => {
      dead = true; observer?.disconnect(); cancelAnimationFrame(resizeFrame); riveRef.current = null;
      buddyBridge.setLevel = () => {}; buddyBridge.lookAt = () => {}; buddyBridge.blink = () => {}; buddyBridge.setPointDir = () => {};
      try { rive.cleanup(); } catch { /* ignore */ }
    };
  }, [src, wasmUrl, stateMachine, dataSaver]);

  // A blank frame is also transparent, so require visible body pixels before
  // swapping away the fallback. Reject black startup frames and tiny fragments.
  useEffect(() => {
    if (status !== 'ready') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const sample = document.createElement('canvas');
    sample.width = sample.height = 32;
    const ctx = sample.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    let valid = 0, invalid = 0;
    const check = () => {
      try {
        if (!canvas.width || !canvas.height) return;
        ctx.clearRect(0, 0, sample.width, sample.height);
        ctx.drawImage(canvas, 0, 0, sample.width, sample.height);
        const data = ctx.getImageData(0, 0, sample.width, sample.height).data;
        let transparent = 0, contrast = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
          if (a < 20) transparent++;
          else if (a > 150 && (Math.max(r, g, b) - Math.min(r, g, b) > 36 ||
            (r + g + b) / 3 < 155)) contrast++;
        }
        const pixels = data.length / 4;
        const visible = transparent > pixels * .1 && contrast > pixels * .115;
        if (visible) { invalid = 0; if (++valid >= 2) setDrawn(true); }
        else { valid = 0; if (++invalid >= 2) setDrawn(false); }
      } catch { /* Keep a visible fallback if the canvas is unreadable. */ }
    };
    const timer = setInterval(check, 450);
    return () => clearInterval(timer);
  }, [status]);

  // push mood into the file
  useEffect(() => {
    const vmi = riveRef.current?.viewModelInstance;
    const p = vmi?.enum('mood');
    if (p) p.value = mood;
  }, [mood, status]);

  // reduced motion flag inside the file
  useEffect(() => {
    const p = riveRef.current?.viewModelInstance?.boolean('reducedMotion');
    if (p) p.value = reducedMotion;
  }, [reducedMotion, status]);

  return (
    <div ref={boxRef} data-tutor-id="buddy" data-buddy-status={status} data-buddy-drawn={drawn ? 'yes' : 'no'} data-buddy-mood={mood}
      style={{ width: size, height: size, position: 'relative', pointerEvents: 'none' }}>
      {status !== 'fallback' && (
        <canvas ref={canvasRef} width={size * 2} height={size * 2} style={{ width: size, height: size, display: 'block', position: 'absolute', inset: 0, visibility: drawn ? 'visible' : 'hidden' }} aria-label="EDEN Buddy" />
      )}
      {(status === 'fallback' || !drawn) && <FallbackFace mood={mood} size={size} />}
    </div>
  );
}

/** Static fallback: simple purple book face. Different eyes/mouth per mood. No animation. */
export function FallbackFace({ mood, size }: { mood: Mood; size: number }) {
  const mouth: Record<string, string> = {
    happy: 'M38 62 Q50 74 62 62', proud: 'M38 62 Q50 74 62 62', celebrating: 'M36 60 Q50 80 64 60',
    speaking: 'M42 62 Q50 72 58 62 Q50 66 42 62', encouraging: 'M40 64 Q50 70 60 64',
    thinking: 'M42 66 L58 66', confused: 'M42 68 Q50 62 58 68', sleepy: 'M44 66 Q50 70 56 66',
    listening: 'M44 65 Q50 69 56 65', idle: 'M40 64 Q50 70 60 64', pointing: 'M40 64 Q50 70 60 64',
  };
  const closed = mood === 'sleepy';
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`EDEN Buddy (${mood})`}>
      <rect x="18" y="10" width="64" height="78" rx="10" fill="var(--eden-primary, #8B5CF6)" />
      <rect x="18" y="10" width="9" height="78" rx="4" fill="rgba(0,0,0,.18)" />
      {closed ? (<><path d="M36 44 Q41 48 46 44" stroke="#2b1650" strokeWidth="3" fill="none" /><path d="M54 44 Q59 48 64 44" stroke="#2b1650" strokeWidth="3" fill="none" /></>)
        : (<><circle cx="41" cy="44" r="7" fill="#fff" /><circle cx="59" cy="44" r="7" fill="#fff" /><circle className="eden-pupil" cx="42" cy="45" r="3.2" fill="#2b1650" /><circle className="eden-pupil" cx="60" cy="45" r="3.2" fill="#2b1650" /></>)}
      <path d={mouth[mood] ?? mouth.idle} stroke="#2b1650" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}
