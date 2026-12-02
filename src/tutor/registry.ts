// Finds elements the tutor may point at. The ONLY thing the app has to do is put
// data-tutor-id="some.id" on the element. No hooks, no refs needed.
import type { Anchor } from './types';

const getters = new Map<string, () => Element | null>();

/** Optional: register via a getter instead of a data attribute (e.g. SVG nodes created in code). */
export function registerTarget(id: string, getter: () => Element | null): () => void {
  getters.set(id, getter);
  return () => { getters.delete(id); };
}

export function element(id: string): Element | null {
  const g = getters.get(id)?.() ?? null;
  if (g && g.isConnected) return g;
  if (typeof document === 'undefined') return null;
  return document.querySelector(`[data-tutor-id="${id.replace(/"/g, '\\"')}"]`);
}

export function has(id: string): boolean {
  return element(id) !== null;
}

export function rect(id: string): DOMRect | null {
  const el = element(id);
  return el ? el.getBoundingClientRect() : null;
}

/** Viewport coordinates of the anchor point on the target (what the cursor tip moves to). */
export function point(id: string, anchor: Anchor = { x: 0.5, y: 0.6 }): { x: number; y: number } | null {
  const r = rect(id);
  if (!r) return null;
  return { x: r.left + r.width * anchor.x, y: r.top + r.height * anchor.y };
}

export function ids(): string[] {
  if (typeof document === 'undefined') return [];
  return Array.from(document.querySelectorAll('[data-tutor-id]')).map((e) => e.getAttribute('data-tutor-id') || '');
}
