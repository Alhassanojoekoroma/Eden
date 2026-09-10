'use client';

import { useEffect, useRef } from 'react';

/**
 * Fades a section in as it scrolls into view.
 *
 * Two rules make this safe rather than decorative:
 *
 * 1. **Content is never hidden by default in the markup.** The element ships
 *    visible; JavaScript hides it and then reveals it. The common version of this
 *    effect ships `opacity: 0` in CSS, which means a visitor whose JavaScript
 *    failed — a real outcome on a poor connection — gets a blank page rather than
 *    a slow one.
 * 2. **Nothing moves under `prefers-reduced-motion`.** The animation is skipped
 *    entirely rather than shortened; for someone who gets motion sick a slower
 *    fade is still a fade.
 *
 * Driven through the DOM node rather than React state on purpose: the hidden phase
 * exists only between "JavaScript is running" and "the section has been seen", which
 * is not application state and does not need a re-render.
 *
 * Small translate, short duration, once only. No parallax.
 */
export function Reveal({
  children,
  className,
  delayMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Only hide it now that we know we can bring it back.
    node.style.opacity = '0';
    node.style.transform = 'translateY(12px)';
    node.style.transition = `opacity 520ms ease-out ${delayMs}ms, transform 520ms ease-out ${delayMs}ms`;

    const reveal = () => {
      node.style.opacity = '1';
      node.style.transform = 'none';
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          reveal();
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.05 },
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      // Leave nothing hidden behind if this unmounts mid-animation.
      reveal();
    };
  }, [delayMs]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
