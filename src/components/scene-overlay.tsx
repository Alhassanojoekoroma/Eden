"use client";
import { useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref, type RefObject } from "react";
import { createPortal } from "react-dom";
import type { SceneTarget } from "@/lesson/widget-base";
import { BuddyFace } from "./buddy-face";

type RingStyle = "ring" | "dashed";
type Cue = { kind: "point" | "highlight" | "connect"; ids: string[]; style: RingStyle };
type Box = { x: number; y: number; width: number; height: number };
type Placement = { x: number; y: number; side: string };
type Frame = { cue: Cue; boxes: Box[]; pointer?: Placement; glide?: boolean; reducedMotion?: boolean; returning?: boolean };
const markerSize = 36;

export function placePointer(target: Box, view: Box, input?: Box): Placement | undefined {
  const gap = 7;
  const left = Math.max(target.x, view.x), right = Math.min(target.x + target.width, view.x + view.width);
  const top = Math.max(target.y, view.y), bottom = Math.min(target.y + target.height, view.y + view.height);
  if (left >= right || top >= bottom || view.width < markerSize || view.height < markerSize) return;
  const x = Math.max(view.x, Math.min((left + right - markerSize) / 2, view.x + view.width - markerSize));
  const y = Math.max(view.y, Math.min((top + bottom - markerSize) / 2, view.y + view.height - markerSize));
  return [
    { x: right + gap, y, side: "right" }, { x: left - gap - markerSize, y, side: "left" },
    { x, y: top - gap - markerSize, side: "above" }, { x, y: bottom + gap, side: "below" },
  ].find((p) => p.x >= view.x && p.y >= view.y &&
    p.x + markerSize <= view.x + view.width && p.y + markerSize <= view.y + view.height &&
    (!input || p.x + markerSize <= input.x || p.x >= input.x + input.width ||
      p.y + markerSize <= input.y || p.y >= input.y + input.height));
}
export type OverlayActions = {
  point(id: string): void;
  highlight(ids: string[], style: RingStyle): void;
  connect(from: string, to: string): void;
  clear(): void;
};

export function overlayActions(
  exists: (id: string) => boolean,
  show: (cue: Cue | null) => void,
  unknown = (id: string) => console.warn("Unknown tutor target", id),
): OverlayActions {
  function known(id: string) {
    if (exists(id)) return true;
    unknown(id);
    return false;
  }
  return {
    point(id) { if (known(id)) show({ kind: "point", ids: [id], style: "ring" }); },
    highlight(ids, style) {
      const found = [...new Set(ids)].filter(known);
      if (found.length) show({ kind: "highlight", ids: found, style });
    },
    connect(from, to) {
      const ids = [from, to].filter(known);
      if (ids.length === 2) show({ kind: "connect", ids, style: "ring" });
    },
    clear() { show(null); },
  };
}

export function OverlayMarks({ cue, boxes, pointer, glide, reducedMotion, returning }: Frame) {
  const marker = useId();
  const floating = useRef<HTMLSpanElement>(null);
  const previous = useRef<Placement | undefined>(undefined);
  const flight = useRef<Animation | undefined>(undefined);
  useLayoutEffect(() => {
    const node = floating.current;
    if (!pointer || !node) { flight.current?.cancel(); previous.current = undefined; return; }
    const prior = previous.current;
    const running = flight.current;
    let from = prior;
    if (!from) {
      const dock=document.querySelector(".room .buddy-controls .buddy-face")?.getBoundingClientRect();
      if (dock && dock.top>=0 && dock.bottom<=innerHeight) from={x:dock.left,y:dock.top,side:"above"};
    }
    if (running && running.playState === "running") {
      const rect = node.getBoundingClientRect();
      from = { x: rect.left, y: rect.top, side: pointer.side };
    }
    running?.cancel();
    previous.current = pointer;
    if (!from || (prior && !glide) || reducedMotion || matchMedia("(prefers-reduced-motion: reduce)").matches || !node.animate) return;
    const dx = pointer.x - from.x, dy = pointer.y - from.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 4) return;
    const bend = Math.min(52, distance * .24);
    const midX = Math.max(0, Math.min(innerWidth - markerSize, (from.x + pointer.x) / 2 - dy / distance * bend));
    const midY = Math.max(0, Math.min(innerHeight - markerSize, (from.y + pointer.y) / 2 + dx / distance * bend));
    const transform = (x: number, y: number) => `translate(${x}px, ${y}px)`;
    const start = from;
    const keyframes=Array.from({length:17},(_,i)=>{
      const t=i/16,u=1-t;
      return {transform:transform(u*u*start.x+2*u*t*midX+t*t*pointer.x,
        u*u*start.y+2*u*t*midY+t*t*pointer.y),offset:t};
    });
    flight.current = node.animate(keyframes, { duration: Math.min(650, 280 + distance), easing: "cubic-bezier(.22,.75,.25,1)" });
  }, [pointer, glide, reducedMotion]);
  useEffect(() => () => flight.current?.cancel(), []);
  const center = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  const start = center(boxes[0]);
  if (cue.kind === "connect") {
    const end = center(boxes[1]);
    return <svg className="scene-connection" width="100%" height="100%">
      <defs><marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0 0 L10 5 L0 10 Z" fill="var(--accent)" />
      </marker></defs>
      <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} markerEnd={`url(#${marker})`} />
    </svg>;
  }
  return <>
    {!returning && boxes.map((box, i) => <span key={cue.ids[i]} data-ring={cue.ids[i]} className={"scene-ring " + cue.style}
      style={{ left: box.x, top: box.y, width: box.width, height: box.height }} />)}
    {pointer && <span ref={floating} className="scene-guide" data-testid="tutor-pointer"
      data-target={returning ? "buddy.dock" : cue.ids[0]} data-side={pointer.side} data-glide={!!glide}
      style={{ width: markerSize, height: markerSize, transform: `translate(${pointer.x}px, ${pointer.y}px)` }}>
      <span className="scene-hover"><BuddyFace size={markerSize} mood={returning ? "idle" : "pointing"} reducedMotion={reducedMotion}
        pointDir={pointer.side === "right" ? 180 : pointer.side === "left" ? 0 : pointer.side === "above" ? 90 : 270} /></span>
      {!returning && <svg className="scene-cursor" viewBox="0 0 18 18" width="18" height="18"><path d="M2 2L15 9L9 10L7 16Z" fill="var(--accent)" stroke="white" strokeWidth="1.4" strokeLinejoin="round"/></svg>}
    </span>}
  </>;
}

export function SceneOverlay({ ref, stage, targets, demo, reducedMotion }: {
  ref: Ref<OverlayActions>; stage: RefObject<HTMLDivElement | null>; targets: SceneTarget[];
  demo: boolean; reducedMotion?: boolean;
}) {
  const active = useRef<Cue | null>(null);
  const contacts = useRef(new Set<number>());
  const fingers = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [frame, setFrame] = useState<Frame | null>(null);
  const ids = useMemo(() => new Set(targets.map((t) => t.id)), [targets]);
  const locate = useCallback((id: string) => ids.has(id) && stage.current
    ? Array.from((stage.current.closest("[data-buddy-scene]") ?? stage.current).querySelectorAll("[data-scene]"))
      .find((el) => el.getAttribute("data-scene") === id)
    : undefined, [ids, stage]);

  const measure = useCallback(() => {
    const cue = active.current;
    if (!cue) return;
    const boxes: Box[] = [];
    for (const id of cue.ids) {
      const rect = locate(id)?.getBoundingClientRect();
      if (!rect) { active.current = null; setFrame(null); return; }
      boxes.push({ x: rect.left, y: rect.top, width: rect.width, height: rect.height });
    }
    const viewport = window.visualViewport;
    const view = { x: viewport?.offsetLeft ?? 0, y: viewport?.offsetTop ?? 0,
      width: viewport?.width ?? window.innerWidth, height: viewport?.height ?? window.innerHeight };
    const focus = document.activeElement;
    const input = focus?.matches("input,textarea,select,[contenteditable=true]") ? focus.getBoundingClientRect() : undefined;
    const pointer = cue.kind !== "connect" && !fingers.current && contacts.current.size === 0
      ? placePointer(boxes[0], view, input) : undefined;
    setFrame((old) => old?.cue === cue && old.pointer?.x === pointer?.x && old.pointer?.y === pointer?.y &&
      old.pointer?.side === pointer?.side && boxes.every((b, i) => {
      const a = old.boxes[i];
      return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
    }) ? old : { cue, boxes, pointer, glide: !!old?.pointer && old.cue !== cue });
  }, [locate]);
  const makeActions = useCallback(() => overlayActions((id) => !!locate(id), (cue) => {
    active.current = cue;
    if (!cue) {
      timers.current.splice(0).forEach(clearTimeout);
      const dock=stage.current?.closest("main")?.querySelector(".buddy-controls .buddy-face")?.getBoundingClientRect();
      if (!dock || reducedMotion || matchMedia("(prefers-reduced-motion: reduce)").matches || dock.top<0 || dock.bottom>innerHeight) {
        setFrame(null); return;
      }
      setFrame(old=>old?.pointer&&!old.returning ? {...old, pointer:{x:dock.left,y:dock.top,side:"above"},glide:true,returning:true} : null);
      timers.current.push(setTimeout(()=>{if(!active.current)setFrame(null);},680));
      return;
    }
    measure();
  }), [locate, measure, reducedMotion, stage]);
  useImperativeHandle(ref, makeActions, [makeActions]);
  useEffect(() => {
    const pointers = contacts.current;
    const touch = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      if (e.type === "pointerdown") pointers.add(e.pointerId);
      else pointers.delete(e.pointerId);
      if (active.current) measure();
    };
    const updateFingers = (event: TouchEvent) => {
      fingers.current = event.touches.length;
      if (active.current) measure();
    };
    const reset = () => { pointers.clear(); fingers.current = 0; if (active.current) measure(); };
    const options = { capture: true, passive: true };
    window.addEventListener("pointerdown", touch, options);
    window.addEventListener("pointerup", touch, options);
    window.addEventListener("pointercancel", touch, options);
    window.addEventListener("touchstart", updateFingers, options);
    window.addEventListener("touchend", updateFingers, options);
    window.addEventListener("touchcancel", updateFingers, options);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("pointerdown", touch, true);
      window.removeEventListener("pointerup", touch, true);
      window.removeEventListener("pointercancel", touch, true);
      window.removeEventListener("touchstart", updateFingers, true);
      window.removeEventListener("touchend", updateFingers, true);
      window.removeEventListener("touchcancel", updateFingers, true);
      window.removeEventListener("blur", reset);
      pointers.clear();
      fingers.current = 0;
    };
  }, [measure]);
  const visible = frame !== null;
  useEffect(() => {
    if (!visible) return;
    let tick = 0;
    const draw = () => { measure(); tick = requestAnimationFrame(draw); };
    tick = requestAnimationFrame(draw);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    window.visualViewport?.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("scroll", measure);
    return () => {
      cancelAnimationFrame(tick);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      window.visualViewport?.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("scroll", measure);
    };
  }, [visible, measure]);
  useEffect(() => {
    const pending = timers.current;
    return () => pending.splice(0).forEach(clearTimeout);
  }, []);
  function playDemo() {
    const actions = makeActions();
    actions.clear();
    const [a, b] = targets.filter((t) => t.kind === "part").map((t) => t.id);
    if (!a || !b) return;
    actions.point(a);
    timers.current.push(
      setTimeout(() => actions.highlight([a, b], "ring"), 800),
      setTimeout(() => actions.connect(a, b), 1600),
      setTimeout(actions.clear, 3000),
    );
  }
  return <>
    {process.env.NODE_ENV === "development" && demo &&
      <button type="button" className="text-button" onClick={playDemo}>Play demo</button>}
    {frame && createPortal(<div className="scene-overlay" aria-hidden="true" data-reduce={!!reducedMotion}>
      <OverlayMarks {...frame} reducedMotion={reducedMotion} />
    </div>, document.body)}
  </>;
}
