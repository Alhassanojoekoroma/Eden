"use client";
import { useLayoutEffect, useRef } from "react";
import { safeAnchors, type CharacterCommand } from "./character-controller";
import * as registry from "./registry";
import type { CursorController } from "./cursor";

/** Moves the complete dock for a teaching cue, then returns it to its normal layout. */
export function useGuidanceDock(path: string, enabled: boolean, cursor: CursorController) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const group = ref.current;
    if (!enabled || !group) return;
    const dock = group;
    let target: Element | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let motion: Animation | undefined;
    let slot: HTMLDivElement | undefined;
    function settle() {
      clearTimeout(timer);
      motion?.cancel();
      if (target) cursor.hide();
      target?.classList.remove("eden-point-target");
      target = undefined;
      slot?.remove();
      slot = undefined;
      delete dock.dataset.cue;
      dock.style.removeProperty("--cue-x");
      dock.style.removeProperty("--cue-y");
      dock.style.removeProperty("--cue-width");
    }
    function place() {
      if (!target || !dock.dataset.cue) return;
      if (!target.isConnected) { settle(); return; }
      // Opening an explanation needs the reserved row below Check. Never
      // place the caption between the prompt and the learner's controls.
      if (target.closest(".question-first") && dock.querySelector("[data-testid=tutor-stack]")) {
        settle();
        return;
      }
      const r = target.getBoundingClientRect();
      const w = Math.min(290, document.documentElement.clientWidth - 24);
      dock.style.setProperty("--cue-width", w + "px");
      const h = dock.offsetHeight;
      const obstacles = Array.from(document.querySelectorAll("h1, .question-first .lesson-stage, .question-first .lesson-actions, .paper-help label, .paper-help h3, .paper-help p, [data-tutor-id^='paper.'], [data-eden-avoid], [data-scene], button, a[href], input, select, textarea"))
        .filter(n => !dock.contains(n)).map(n => n.getBoundingClientRect()).filter(b => b.width && b.height);
      obstacles.push(r);
      const x = Math.max(12, Math.min(innerWidth - w - 12, r.left));
      const y = Math.max(12, Math.min(innerHeight - h - 12, r.top));
      const positions = [{ x: r.left - w - 14, y }, { x: r.right + 14, y },
        { x, y: r.bottom + 12 }, { x, y: r.top - h - 12 }, ...safeAnchors(innerWidth, innerHeight, w, obstacles, h)];
      const position = positions.find(p => p.x >= 8 && p.y >= 8 && p.x + w <= innerWidth - 8 && p.y + h <= innerHeight - 8 &&
        obstacles.every(b => b.right <= p.x || b.left >= p.x + w || b.bottom <= p.y || b.top >= p.y + h));
      // Never insert a spacer between a question, its passage and answer.
      // In a full phone viewport the teaching ring can stand alone.
      if (!position && target.closest(".question-first")) {
        delete dock.dataset.cue;
        dock.style.removeProperty("--cue-width");
        return;
      }
      if (!position && !slot) {
        const section = target.closest(".lesson-stage, [data-testid=board-answer], [data-testid=board-paper], .paper-scroll, article, nav, header, h1");
        if (section) {
          slot = document.createElement("div");
          slot.className = "eden-cue-space";
          section.after(slot);
        }
      }
      if (slot) {
        const height = h + 12 + "px";
        if (slot.style.height !== height) {
          slot.style.height = height;
          // Only reveal the reserved space on a new cue or a newly opened panel.
          // Scrolling afterwards remains entirely under the learner's control.
          // Leave room for the entire dock when returning from the paper's Hint
          // button. Otherwise the cursor can centre a question near the top of
          // the page and push the dock below the phone viewport.
          const bottom = slot.getBoundingClientRect().bottom;
          const alignEnd = target.closest(".paper-scroll") &&
            r.top + innerHeight - bottom >= 64 && r.bottom + innerHeight - bottom <= innerHeight - 64;
          slot.scrollIntoView({block:alignEnd ? "end" : "nearest", behavior:"instant"});
        }
        const box = slot.getBoundingClientRect();
        dock.style.setProperty("--cue-x", Math.max(8, Math.min(innerWidth-w-8, box.left + (box.width - w) / 2)) + "px");
        dock.style.setProperty("--cue-y", box.top + 4 + "px");
      } else if (position) {
        dock.style.setProperty("--cue-x", position.x + "px");
        dock.style.setProperty("--cue-y", position.y + "px");
      } else { dock.style.setProperty("--cue-x", "8px"); dock.style.setProperty("--cue-y", Math.max(8, innerHeight-h-8)+"px"); }
    }
    function command(event: Event) {
      const c = (event as CustomEvent<CharacterCommand>).detail;
      if (c.type !== "point" && c.type !== "guide") return;
      if (document.querySelector('[data-tutor-silent="true"],[data-eden-muted="true"]')) return;
      const candidates = c.type === "point" ? Array.from(document.querySelectorAll('[data-eden-target="' + CSS.escape(c.target) + '"]')) : [];
      const el = c.type === "guide" ? registry.element(c.target) : candidates.find(n => n.getClientRects().length) ?? candidates[0];
      if (!el || dock.contains(el)) return;
      settle();
      el.closest("details")?.setAttribute("open", "");
      el.scrollIntoView({ block: "nearest", behavior: "instant" });
      const before = dock.getBoundingClientRect();
      target = el;
      target.classList.add("eden-point-target");
      dock.dataset.cue = c.target;
      place();
      if (!target) return;
      if (!dock.dataset.cue) { timer = setTimeout(settle, 2800); return; }
      const after = dock.getBoundingClientRect();
      if (!matchMedia("(prefers-reduced-motion:reduce)").matches && !document.querySelector('[data-eden-reduced="true"]')) {
        const dx = before.left - after.left, dy = before.top - after.top;
        // Only slide over clear space. A cross-page cue fades into place.
        motion = dock.animate(Math.abs(dx) < 5 && Math.abs(dy) < 100
          ? [{ transform: "translateY(" + dy + "px)" }, { transform: "none" }]
          : [{ opacity: .45 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
      }
      timer = setTimeout(settle, 2800);
    }
    const resize = new ResizeObserver(place);
    resize.observe(dock);
    window.addEventListener("eden:character", command);
    window.addEventListener("eden:clear-cue", settle);
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    return () => {
      resize.disconnect(); settle();
      window.removeEventListener("eden:character", command);
      window.removeEventListener("eden:clear-cue", settle);
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
    };
  }, [enabled, path, cursor]);
  return ref;
}
