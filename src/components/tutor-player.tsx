"use client";
import { useEffect, useState, type RefObject } from "react";
import type { Plan, VisualAction } from "@/lesson/visual";
import { Icon } from "./brand";

import { deviceSpeech, lessonSpeech } from "./speech";
import { GuideFace } from "./tutor-desk";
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
  voice,
  paused,
  onFinish,
  prefs,
  speechAttempt,
}: {
  plan: Plan;
  stage: RefObject<HTMLDivElement | null>;
  voice: boolean;
  paused: boolean;
  onFinish: () => void;
  prefs?: VoicePrefs;
  speechAttempt?: string;
}) {
  const [cue, setCue] = useState<Cue | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (paused || !stage.current) return;
    let timer: ReturnType<typeof setTimeout>,
      active = true,
      step = 0,
      current: VisualAction | undefined;
    const speech = voice
      ? speechAttempt
        ? lessonSpeech(speechAttempt, plan.expectedRevision, prefs)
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
      const node = Array.from(
        stage.current.querySelectorAll("[data-scene]"),
      ).find((n) => n.getAttribute("data-scene") === action.targetId);
      if (!node) return;
      marked?.removeAttribute("data-tutor-active");
      marked = node;
      const nativeShape = Boolean(node.querySelector(".sector"));
      if (nativeShape) node.setAttribute("data-tutor-active", "true");
      const box = locate(stage.current, node);
      setCue({ action, box, nativeShape });
      if (action.type === "point_to" || action.type === "ghost_drag") {
        const arc = action.targetId === "full-turn-arc";
        setPointer({
          x: box.x + box.w * (arc ? 0.5 : 0.65),
          y: box.y + box.h * (arc ? 0.02 : 0.45),
        });
      }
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
        speech?.speak(action.text, finishSpeech);
        timer = setTimeout(next, 60);
        return;
      }
      current = action;
      show(action);
      timer = setTimeout(next, action.durationMs);
    }
    const resize = () => {
      if (current) show(current);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(stage.current);
    window.addEventListener("resize", resize);
    timer = setTimeout(next, 0);
    return () => {
      active = false;
      marked?.removeAttribute("data-tutor-active");
      clearTimeout(timer);
      speech?.stop();
      observer.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [plan, stage, voice, paused, onFinish, prefs, speechAttempt]);
  if (paused) return null;
  return (
    <div
      aria-hidden="true"
      className="tutor-overlay"
      data-testid="tutor-overlay"
    >
      {pointer && (
        <span
          className="moving-guide"
          style={{
            transform:
              "translate(" +
              Math.max(0, pointer.x - 31) +
              "px," +
              Math.max(0, pointer.y - 22) +
              "px)",
          }}
        >
          <GuideFace size={25} />
        </span>
      )}
      {pointer && (
        <svg
          className="tutor-pointer"
          data-testid="tutor-pointer"
          style={{ transform: `translate(${pointer.x}px,${pointer.y}px)` }}
          width="26"
          height="32"
          viewBox="0 0 26 32"
        >
          <path
            d="M2 2 23 14l-10 2-5 10z"
            fill="#5b3fd6"
            stroke="white"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {cue && <CueGraphic cue={cue} />}
    </div>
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
          stroke="#5b3fd6"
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
