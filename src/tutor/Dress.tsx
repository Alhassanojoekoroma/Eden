'use client';
// EdenDress: draws what the student has unlocked on top of Eden: a colour (skin) and accessories.
// Works on both the Rive canvas and the static face. Accessories are simple SVG in a 100x100 box over the character.
import React from 'react';
import { CATALOG, type RewardState } from './rewards';

const ACC: Record<string, React.ReactNode> = {
  cap: (<g data-acc="cap"><path d="M33 18 v9 q17 7 34 0 v-9 z" fill="#2b1650" /><polygon points="22,15 50,3 78,15 50,27" fill="#1f1235" /><line x1="76" y1="15" x2="76" y2="30" stroke="#F5B301" strokeWidth="2" /><circle cx="76" cy="31" r="2.6" fill="#F5B301" /></g>),
  crown: (<g data-acc="crown"><polygon points="30,17 35,1 44,11 50,-1 56,11 65,1 70,17" fill="#F5B301" stroke="#b27b00" strokeWidth="1.5" strokeLinejoin="round" /><circle cx="35" cy="3" r="2" fill="#e11d48" /><circle cx="50" cy="1" r="2" fill="#2563eb" /><circle cx="65" cy="3" r="2" fill="#16a34a" /></g>),
  glasses: (<g data-acc="glasses" fill="rgba(255,255,255,.18)" stroke="#1f1235" strokeWidth="2.4"><circle cx="39" cy="43" r="8.5" /><circle cx="61" cy="43" r="8.5" /><line x1="47.5" y1="43" x2="52.5" y2="43" /></g>),
  scarf: (<g data-acc="scarf"><path d="M20 73 Q50 85 80 73 L80 82 Q50 94 20 82 Z" fill="#F5A524" stroke="#c77f0a" strokeWidth="1" /><rect x="64" y="80" width="10" height="16" rx="3" fill="#F5A524" stroke="#c77f0a" strokeWidth="1" /></g>),
};

export function EdenDress({ equipped, size, children }: { equipped?: RewardState['equipped']; size: number; children: React.ReactNode }) {
  const skin = equipped?.skin ? CATALOG.find((c) => c.id === equipped.skin) : undefined;
  const ids = [equipped?.neck, equipped?.glasses, equipped?.hat].filter(Boolean) as string[];
  return (
    <div style={{ position: 'relative', width: size, height: size }} data-skin={skin?.id ?? 'default'}>
      <div style={{ width: size, height: size, filter: skin?.hue ? `hue-rotate(${skin.hue}deg)` : undefined }}>{children}</div>
      {ids.length > 0 && (
        <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible' }}>
          {ids.map((id) => <g key={id} data-testid={`eden-acc-${id}`}>{ACC[id]}</g>)}
        </svg>
      )}
    </div>
  );
}
