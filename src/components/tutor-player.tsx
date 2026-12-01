"use client";
import { useEffect, useState, type RefObject } from "react";
import type { Plan, VisualAction } from "@/lesson/visual";
import { Icon } from "./brand";

import { deviceSpeech, lessonSpeech, speechNotice, type SpeechSource } from "./speech";
import type { OverlayActions } from "./scene-overlay";
import type { teachingStep } from "@/lesson/buddy";
import type { VoicePrefs } from "./settings";
type Rect = { x: number; y: number; w: number; h: number };
type Cue = { action: VisualAction; box: Rect; nativeShape: boolean };
function locate(stage: HTMLElement, node: Element): Rect {
  const box = node.getBoundingClientRect(),
    frame = stage.getBoundingClientRect();
  return {
    x: box.left - frame.left,
    y: box.top - frame.top,
    w: box.width,
    h: box.height,
  };
}
export function TutorPlayback({
  plan,
  stage,
  overlay,
  context,
  voice,
  paused,
  onFinish,
  prefs,
  speechAttempt,
  beforeRequest,
}: {
  plan: Plan;
  stage: RefObject<HTMLDivElement | null>;
  overlay: RefObject<OverlayActions | null>;
  context?: ReturnType<typeof teachingStep>;
  voice: boolean;
  paused: boolean;
  onFinish: () => void;
  prefs?: VoicePrefs;
  speechAttempt?: string;
  beforeRequest?: () => Promise<void>;
}) {
  const [cue, setCue] = useState<Cue | null>(null);
  const [speechSource, setSpeechSource] = useState<SpeechSource>();
  useEffect(() => {
    if (paused || !stage.current) return;
    const teachingOverlay = overlay.current;
    let timer: ReturnType<typeof setTimeout>,
      active = true,
      step = 0,
      current: VisualAction | undefined;
    const speech = voice
      ? speechAttempt
        ? lessonSpeech(speechAttempt, plan.expectedRevision, prefs, "hint", setSpeechSource, beforeRequest)
        : deviceSpeech(prefs)
      : undefined;
    let marked: Element | undefined;
    let voiceEnded = !speech;
    let visualsEnded = false;
    const finishSpeech = () => {
      voiceEnded = true;
      if (active && visualsEnded) {
        clearTimeout(timer);
        onFinish();
      }
    };
    function show(action: VisualAction) {
      if (!stage.current) return;
      const scene = stage.current.closest("[data-buddy-scene]") ?? stage.current;
      const node = Array.from(
        scene.querySelectorAll("[data-scene]"),
      ).find((n) => n.getAttribute("data-scene") === action.targetId);
      if (!node) { console.warn("Unknown tutor target", action.targetId); return; }
      marked?.removeAttribute("data-tutor-active");
      marked = node;
      const nativeShape = Boolean(node.querySelector(".sector"));
      if (nativeShape) node.setAttribute("data-tutor-active", "true");
      if (action.type === "point_to" || action.type === "highlight" || action.type === "ghost_drag") {
        if (action.type === "highlight") teachingOverlay?.highlight([action.targetId], "ring");
        else teachingOverlay?.point(action.targetId);
        setCue(action.type === "ghost_drag" ? { action, box: locate(stage.current, node), nativeShape } : null);
        return;
      }
      teachingOverlay?.clear();
      const box = locate(stage.current, node);
      setCue({ action, box, nativeShape });
    }
    function next() {
      if (!active) return;
      const action = plan.actions[step++];
      if (!action || action.type === "pause_for_student") {
        visualsEnded = true;
        if (voiceEnded) onFinish();
        else timer = setTimeout(onFinish, 16000);
        return;
      }
      if (action.type === "speak") {
        let started = false;
        const beginVisuals = () => { if (!active || started) return; started = true; timer = setTimeout(next, 60); };
        if (speech) speech.speak(action.text, finishSpeech, () => { finishSpeech(); beginVisuals(); }, beginVisuals);
        else beginVisuals();
        return;
      }
      current = action;
      show(action);
      timer = setTimeout(next, action.durationMs);
    }
    const resize = () => {
      if (!current || current.type === "point_to" || current.type === "highlight") return;
      if (current.type === "ghost_drag") {
        if (stage.current && marked) setCue({ action: current, box: locate(stage.current, marked), nativeShape: false });
      } else show(current);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(stage.current);
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", resize, true);
    timer = setTimeout(next, 0);
    return () => {
      active = false;
      teachingOverlay?.clear();
      marked?.removeAttribute("data-tutor-active");
      clearTimeout(timer);
      speech?.stop();
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", resize, true);
    };
  }, [plan, stage, overlay, voice, paused, onFinish, prefs, speechAttempt, beforeRequest]);
  if (paused) return null;
  return (<>
    {speechAttempt && speechNotice(speechSource) && speechSource !== "provider" && <span className="voice-notice" role="status">{speechNotice(speechSource)}</span>}
    <div
      aria-hidden="true"
      className="tutor-overlay"
      data-testid="tutor-overlay"
      data-question={context?.questionId} data-teaching-step={context?.step}
      data-expected-interaction={context?.expectedInteraction}
    >
      {cue && <CueGraphic cue={cue} />}
    </div></>
  );
}
function CueGraphic({ cue: { action, box, nativeShape } }: { cue: Cue }) {
  const style = { left: box.x, top: box.y, width: box.w, height: box.h };
  if (action.type === "draw_path")
    return (
      <svg
        className="draw-cue"
        style={style}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <polyline
          points={action.points
            .map((p) => p.x * 100 + "," + p.y * 100)
            .join(" ")}
          pathLength={1}
          style={{ animationDuration: action.durationMs + "ms" }}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="3"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  if (action.type === "ghost_drag")
    return (
      <span
        className="ghost-token"
        style={
          {
            left: box.x + box.w * 0.18,
            top: box.y + box.h * 0.45,
            "--travel": Math.max(16, box.w * 0.55) + "px",
            animationDuration: action.durationMs + "ms",
          } as React.CSSProperties
        }
      >
        …
      </span>
    );
  if ("text" in action)
    return (
      <span className="symbol-cue" style={{ left: box.x, top: box.y }}>
        {action.text}
      </span>
    );
  if (nativeShape) return null;
  return (
    <span
      className={
        "outline-cue " + (action.targetId === "full-turn-arc" ? "circle" : "")
      }
      style={style}
    />
  );
}
export function Caption({
  plan,
  playing,
  source,
  onReplay,
  onStop,
}: {
  plan: Plan;
  playing: boolean;
  source?: "static" | "model";
  onReplay: () => void;
  onStop: () => void;
}) {
  const caption = plan.actions.find((a) => a.type === "speak");
  return (
    <div className="caption">
      <span
        className="caption-glyph"
        title={
          source === "model"
            ? "AI-assisted guidance"
            : "Authored lesson guidance"
        }
      >
        <Icon name="compass" size={18} />
      </span>
      <span role="status">{caption?.text}</span>
      <button
        type="button"
        className="icon-button"
        aria-label={playing ? "Pause hint" : "Replay hint"}
        onClick={playing ? onStop : onReplay}
      >
        <Icon name={playing ? "pause" : "replay"} size={17} />
      </button>
    </div>
  );
}
