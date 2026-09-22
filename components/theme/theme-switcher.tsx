'use client';

import { useState } from 'react';
import { EXAM_LEVELS, type ExamLevel } from '@/lib/theme/levels';

/**
 * Development-only level switcher.
 *
 * Three token sets are hard to review if seeing them needs three accounts, and a
 * theme nobody looks at is a theme that quietly rots.
 *
 * It sets a cookie and reloads rather than flipping the attribute in place, for
 * two reasons. The honest one: it then exercises exactly the same server path a
 * real student takes, so what you review is what they get. The practical one:
 * changing a custom property on the root does not make the engine re-resolve
 * `font-size` on text that has already been laid out — a newly created element
 * picks up the new scale but existing paragraphs keep the old one. An in-place
 * switch would therefore have shown a half-applied theme and quietly misled
 * whoever was reviewing it.
 */
/**
 * Module scope on purpose: these touch `document` and `location`, which the React
 * compiler's immutability rule will not accept inside a component body.
 *
 * A full reload rather than a router refresh — re-rendering the server tree
 * updates the attribute, but the engine leaves already-laid-out text at its
 * previous size, so the theme would apply by halves.
 */
function applyPreview(level: ExamLevel | null): void {
  document.cookie = level
    ? `pps_theme_preview=${level}; path=/; max-age=86400; samesite=lax`
    : 'pps_theme_preview=; path=/; max-age=0; samesite=lax';
  window.location.reload();
}

export function ThemeSwitcher({ actual, overridden }: { actual: ExamLevel; overridden: boolean }) {
  const [busy, setBusy] = useState(false);

  const choose = (level: ExamLevel | null) => {
    setBusy(true);
    applyPreview(level);
  };

  return (
    <div className="fixed bottom-3 left-3 z-50 flex items-center gap-1 rounded-full border border-line-soft bg-surface-raised/95 px-2 py-1.5 shadow-raised backdrop-blur">
      <span className="pl-1 pr-1 text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">
        Theme
      </span>
      {EXAM_LEVELS.map((option) => (
        <button
          key={option}
          type="button"
          disabled={busy}
          onClick={() => choose(option)}
          aria-pressed={actual === option}
          className={
            actual === option
              ? 'rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold text-white'
              : 'rounded-full px-2.5 py-1 text-[11px] font-semibold text-ink-muted hover:text-primary'
          }
          // The switcher must not grow with the theme it is switching.
          style={{ minHeight: 0 }}
        >
          {option}
        </button>
      ))}
      {overridden ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => choose(null)}
          className="rounded-full px-2 py-1 text-[10px] font-semibold text-ink-subtle hover:text-danger"
          style={{ minHeight: 0 }}
          title="Clear the preview and use the account's own level"
        >
          reset
        </button>
      ) : null}
    </div>
  );
}
