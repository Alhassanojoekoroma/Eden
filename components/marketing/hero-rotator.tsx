'use client';

import { useEffect, useState } from 'react';
import { LEARNERS } from './learners';

const INTERVAL_MS = 6000;

/**
 * Cross-fades through the three learners the platform serves.
 *
 * The point is to say "this is for all three examinations" without three separate
 * pages of marketing. It rotates slowly — six seconds — because it is scene-setting
 * rather than something a visitor is meant to watch.
 *
 * Rotation stops entirely under `prefers-reduced-motion`, showing the first learner
 * and the full caption list instead. That is a real accommodation rather than a
 * faster animation: for a visitor who gets motion sick, a slower fade is still a
 * fade. The media query is also re-read live, so changing the system setting takes
 * effect without a reload.
 *
 * Every learner is rendered and stacked; only opacity changes. That avoids a layout
 * shift as the image swaps, which on a slow connection is the difference between a
 * calm hero and a jumping one.
 */
export function HeroRotator() {
  const [index, setIndex] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (reduced) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % LEARNERS.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [reduced]);

  const active = reduced ? 0 : index;

  return (
    <div className="mx-auto w-full max-w-[320px]">
      <div className="relative aspect-square">
        {LEARNERS.map((learner, position) => (
          <div
            key={learner.level}
            aria-hidden={position !== active}
            className="absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none"
            style={{ opacity: position === active ? 1 : 0 }}
          >
            <learner.Illustration />
          </div>
        ))}
      </div>

      {/* The caption carries the meaning, so it is announced rather than decorative. */}
      <p
        aria-live={reduced ? 'off' : 'polite'}
        className="mt-3 text-center text-caption font-semibold text-primary-ink"
      >
        {reduced
          ? 'For NPSE, BECE and WASSCE candidates'
          : LEARNERS[active]!.caption}
      </p>
    </div>
  );
}
