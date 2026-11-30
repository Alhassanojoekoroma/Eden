"use client";
import { useEffect, useRef, useState } from "react";
import type { Rive } from "@rive-app/canvas-lite";
import { GuideFace } from "./tutor-desk";

export type Mood = "idle" | "listening" | "thinking" | "speaking" | "happy" | "proud" | "encouraging" | "confused" | "sleepy" | "celebrating" | "pointing";
let runtime: Promise<typeof import("@rive-app/canvas-lite")> | undefined;
function loadRuntime() {
  runtime ??= import("@rive-app/canvas-lite").then((module) => {
    module.RuntimeLoader.setWasmUrl(new URL("@rive-app/canvas-lite/rive.wasm", import.meta.url).href);
    module.RuntimeLoader.setWasmFallbackUrl(null);
    return module;
  });
  return runtime;
}

export function BuddyFace({ mood = "idle", size = 32, reducedMotion = false }: {
  mood?: Mood; size?: number; reducedMotion?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const instance = useRef<Rive | null>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let live = true;
    void loadRuntime().then(({ Rive }) => {
      if (!live) return;
      const player = new Rive({
        src: "/eden-buddy.riv", artboard: "EDEN Buddy", stateMachine: "Buddy",
        autoBind: true, autoplay: false, canvas: element,
        shouldDisableRiveListeners: true, enableRiveAssetCDN: false,
        onLoad: () => {
          if (!live) return;
          player.resizeDrawingSurfaceToCanvas(Math.min(devicePixelRatio || 1, 2));
          setReady(true);
        },
        onLoadError: () => { if (live) setReady(false); },
      });
      instance.current = player;
    }).catch(() => { if (live) setReady(false); });
    return () => { live = false; instance.current?.cleanup(); instance.current = null; };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const update = () => {
      const player = instance.current;
      if (!player) return;
      const moodProperty = player.viewModelInstance?.enum("mood");
      const motion = player.viewModelInstance?.boolean("reducedMotion");
      if (motion) motion.value = reducedMotion || media.matches;
      if (moodProperty) { try { moodProperty.value = mood; } catch { moodProperty.value = "idle"; } }
      cancelAnimationFrame(frame);
      player.play();
      if (reducedMotion || media.matches)
        frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => player.pause()); });
    };
    update();
    media.addEventListener("change", update);
    return () => { cancelAnimationFrame(frame); media.removeEventListener("change", update); };
  }, [ready, mood, reducedMotion]);
  return <span aria-hidden="true" className="buddy-face" style={{ width: size, height: size }}
    data-buddy-art={ready ? "rive" : "static"} data-mood={mood}>
    {!ready && <GuideFace size={size} />}
    <canvas ref={canvas} width={size} height={size} style={{ opacity: ready ? 1 : 0 }} />
  </span>;
}
