"use client";
import { useEffect, useRef, useState } from "react";
import type { Rive } from "@rive-app/canvas-lite";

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

type BoundModel = { number?: (name:string)=>{value:number}|null; trigger?: (name:string)=>{trigger():void}|null };
export function BuddyFace({ mood = "idle", size = 32, reducedMotion = false, pointDir = 180, paused = false }: {
  mood?: Mood; size?: number; reducedMotion?: boolean; pointDir?: number; paused?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [visibleFrame, setVisibleFrame] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [sleepy, setSleepy] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(false);
  const shownMood = mood === "idle" && sleepy ? "sleepy" : mood;
  const instance = useRef<Rive | null>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let live = true;
    let probe = 0;
    let resize: ResizeObserver | undefined;
    void loadRuntime().then(({ Rive }) => {
      if (!live) return;
      const player = new Rive({
        src: "/eden-buddy.riv", artboard: "EDEN Buddy", stateMachine: "Buddy",
        autoBind: true, autoplay: false, canvas: element,
        shouldDisableRiveListeners: true, enableRiveAssetCDN: false,
        onLoad: () => {
          if (!live) return;
          const fit = () => player.resizeDrawingSurfaceToCanvas(Math.min(devicePixelRatio || 1, 2));
          fit();
          resize = new ResizeObserver(fit);
          resize.observe(element);
          setReady(true);
          player.play();
          // A loaded artboard is not proof of a visible character. Sample actual pixels.
          const sample = document.createElement("canvas");
          sample.width = sample.height = 24;
          const ctx = sample.getContext("2d", { willReadFrequently: true });
          let tries = 0;
          const check = () => {
            if (!live) return;
            try {
              ctx?.clearRect(0, 0, 24, 24);
              ctx?.drawImage(element, 0, 0, 24, 24);
              const rgba = ctx?.getImageData(0, 0, 24, 24).data;
              let colored = 0, visible = 0;
              if (rgba) for (let i = 0; i < rgba.length; i += 4) {
                if (rgba[i+3] > 30) {
                  visible++;
                  if (Math.max(rgba[i], rgba[i+1], rgba[i+2]) > 30) colored++;
                }
              }
              if (visible > 8 && colored > 8) { setVisibleFrame(true); return; }
            } catch { /* keep a visible fallback if the canvas cannot be sampled */ }
            if (++tries < 300) probe = requestAnimationFrame(check);
            else { setLoadFailed(true); console.warn("EDEN Buddy rendered no visible colored character."); }
          };
          probe = requestAnimationFrame(check);
        },
        onLoadError: () => { if (live) { setReady(false); setLoadFailed(true); console.warn("EDEN Buddy animation asset failed to load."); } },
      });
      instance.current = player;
    }).catch(() => { if (live) { setReady(false); setLoadFailed(true); console.warn("EDEN Buddy animation runtime failed to load."); } });
    return () => { live = false; cancelAnimationFrame(probe); resize?.disconnect(); instance.current?.cleanup(); instance.current = null; };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const update = () => {
      const player = instance.current;
      if (!player) return;
      if (paused && visibleFrame) { player.pause(); return; }
      const moodProperty = player.viewModelInstance?.enum("mood");
      const motion = player.viewModelInstance?.boolean("reducedMotion");
      if (motion) motion.value = reducedMotion || media.matches;
      if (moodProperty) { try { moodProperty.value = shownMood; } catch { moodProperty.value = "idle"; } }
      cancelAnimationFrame(frame);
      player.play();
      if (reducedMotion || media.matches)
        frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => player.pause()); });
    };
    update();
    media.addEventListener("change", update);
    return () => { cancelAnimationFrame(frame); media.removeEventListener("change", update); };
  }, [ready, shownMood, reducedMotion, paused, visibleFrame]);
  useEffect(()=>{
    if(mood!=="idle"||reducedMotion)return;
    let timer:ReturnType<typeof setTimeout>;
    const reset=()=>{setSleepy(false);clearTimeout(timer);timer=setTimeout(()=>setSleepy(true),45000);};
    reset();
    window.addEventListener("pointerdown",reset);window.addEventListener("keydown",reset);
    return()=>{clearTimeout(timer);window.removeEventListener("pointerdown",reset);window.removeEventListener("keydown",reset);};
  },[mood,reducedMotion]);
  useEffect(()=>{
    if(!ready)return;
    const model=instance.current?.viewModelInstance as unknown as BoundModel|undefined;
    const set=(key:string,value:number)=>{try{const prop=model?.number?.(key);if(prop)prop.value=value;}catch{/* older asset */}};
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    let blink:ReturnType<typeof setTimeout>;
    let x=0,y=0, targetX=0,targetY=0, frame=0;
    const clamp=(n:number)=>Math.min(100,Math.max(-100,n));
    const pointer=(e:PointerEvent)=>{
      if((e.pointerType !== "mouse" && !e.buttons)||!canvas.current||reducedMotion||motion.matches)return;
      const rect=canvas.current.getBoundingClientRect();
      targetX=clamp((e.clientX-rect.x-rect.width/2)*2);targetY=clamp((e.clientY-rect.y-rect.height/2)*2);
      if(!frame)frame=requestAnimationFrame(track);
    };
    const track=()=>{x+=(targetX-x)*.2;y+=(targetY-y)*.2;set("lookX",x);set("lookY",y);frame=Math.abs(targetX-x)+Math.abs(targetY-y)>.5?requestAnimationFrame(track):0;};
    const reset=()=>{targetX=0;targetY=0;if(!frame&&!motion.matches&&!reducedMotion)frame=requestAnimationFrame(track);};
    const schedule=()=>{blink=setTimeout(()=>{if(!motion.matches&&!reducedMotion){try{model?.trigger?.("blink")?.trigger();}catch{/* older asset */}}schedule();},3500+Math.random()*2000);};
    set("pointDir",pointDir);set("audioLevel",0);
    const speechLevel=(event:Event)=>{
      if(!reducedMotion&&!motion.matches&&(shownMood==="speaking"||shownMood==="pointing"||shownMood==="celebrating"))
        set("audioLevel",Math.max(0,Math.min(100,Number((event as CustomEvent<number>).detail)||0)));
    };
    window.addEventListener("eden-speech-level",speechLevel);
    if(!reducedMotion)schedule();
    window.addEventListener("pointermove",pointer,{passive:true});window.addEventListener("pointerup",reset);window.addEventListener("pointercancel",reset);
    return()=>{clearTimeout(blink);window.removeEventListener("eden-speech-level",speechLevel);cancelAnimationFrame(frame);set("audioLevel",0);set("lookX",0);set("lookY",0);window.removeEventListener("pointermove",pointer);window.removeEventListener("pointerup",reset);window.removeEventListener("pointercancel",reset);};
  },[ready,shownMood,reducedMotion,pointDir]);
  useEffect(() => {
    if (visibleFrame) return;
    const level=(event:Event)=>setMouthOpen(Number((event as CustomEvent<number>).detail)>18);
    window.addEventListener("eden-speech-level",level);
    return()=>window.removeEventListener("eden-speech-level",level);
  },[visibleFrame]);
  const pose = shownMood === "pointing" ? pointDir === 180 ? "left" : pointDir === 270 ? "up" : "pointing"
    : shownMood === "speaking" && !mouthOpen ? "idle" : shownMood;
  return <span aria-hidden="true" className="buddy-face" style={{ width: size, height: size }}
    data-buddy-art={visibleFrame ? "rive" : "svg"} data-animation-error={loadFailed || undefined} data-reduce={reducedMotion} data-mood={shownMood} title={loadFailed ? "Original artwork (SVG animation); Rive rendering unavailable" : undefined}>
    {!visibleFrame && <span className="buddy-original-svg" style={{ backgroundImage: `url("/buddy/${pose}.svg")` }} />}
    <canvas ref={canvas} width={size} height={size} style={{ opacity: visibleFrame ? 1 : 0 }} />
  </span>;
}
