"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { character, type CharacterCommand } from "./character-controller";
import { celebrate as playReward } from "@/components/celebration";
import { useTutor } from "./TutorProvider";
export function useEden() {
  const tutor = useTutor();
  return { ...character, say: (text: string) => tutor.play([{ say: text }]) };
}
export function EdenCharacter({
  size,
  interactive,
  mood,
  onOpen,
  children,
}: {
  size: number;
  interactive: boolean;
  mood: string;
  onOpen: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !interactive) return;
    let settle: ReturnType<typeof setTimeout>;
    const reducedNow = () => matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !!document.querySelector('[data-eden-reduced="true"]');
    const command = (event: Event) => {
      const cmd = (event as CustomEvent<CharacterCommand>).detail;
      if (cmd.type !== "celebrate" && cmd.type !== "oops") return;
      if (document.querySelector('[data-eden-muted="true"],[data-tutor-silent="true"]')) return;
      clearTimeout(settle);
      el.dataset.reaction = cmd.type;
      if (cmd.type === "celebrate") {
        el.dataset.level = String(cmd.level);
        const prefs =
          document.querySelector<HTMLElement>("[data-eden-owner]")?.dataset;
        playReward("", false, {
          audioEnabled: false,
          voiceSpeed: 1,
          voiceName: "",
          reducedMotion: reducedNow(),
          celebrationSound: prefs?.edenSound === "true",
          hapticsEnabled: prefs?.edenHaptics === "true",
        });
        if (!reducedNow()) burst(el, cmd.level);
      }
      settle = setTimeout(() => { delete el.dataset.reaction; }, 1200);
    };
    window.addEventListener("eden:character", command);
    return () => {
      clearTimeout(settle);
      window.removeEventListener("eden:character", command);
    };
  }, [interactive]);
  if (!interactive) return <div>{children}</div>;
  return (
    <button
      ref={ref}
      type="button"
      className="eden-character"
      data-motion={mood}
      aria-label="Talk with Eden"
      style={{ width: size, height: size }}
      onClick={onOpen}
    >
      <span>{children}</span>
    </button>
  );
}
function burst(el: HTMLElement, level: number) {
  const canvas = document.createElement("canvas");
  canvas.className = "eden-particles";
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return;
  }
  const origins = [
    el.getBoundingClientRect(),
    document
      .querySelector(
        "[data-eden-answer], [data-testid=board-answer], [data-tutor-id='input.answer']",
      )
      ?.getBoundingClientRect(),
  ].filter((r): r is DOMRect => !!r);
  const count = level >= 5 ? 90 : level >= 3 ? 48 : 20;
  const particles = Array.from({ length: count }, (_, i) => {
    const o = origins[i % origins.length];
    return {
      x:
        level >= 5 && i % 3 === 0
          ? Math.random() * innerWidth
          : o.left + o.width / 2,
      y: level >= 5 && i % 3 === 0 ? innerHeight * 0.15 : o.top + o.height / 2,
      vx: (Math.random() - 0.5) * 260,
      vy: -60 - Math.random() * 230,
    };
  });
  const start = performance.now();
  function draw(now: number) {
    const t = (now - start) / 1000;
    if (t >= 1.2) {
      canvas.remove();
      return;
    }
    ctx!.clearRect(0, 0, canvas.width, canvas.height);
    ctx!.globalAlpha = 1 - t / 1.2;
    if (level >= 6) {
      const s = Math.min(1, t * 2),
        x = canvas.width / 2,
        y = canvas.height * 0.65;
      ctx!.save();
      ctx!.translate(x, y);
      ctx!.scale(s, s);
      ctx!.fillStyle = "#508358";
      ctx!.fillRect(-2, -54, 4, 54);
      ctx!.beginPath();
      ctx!.ellipse(-12, -28, 15, 7, 0.4, 0, 2 * Math.PI);
      ctx!.fill();
      ctx!.fillStyle = "#7955be";
      for (let j = 0; j < 5; j++) {
        ctx!.save();
        ctx!.translate(0, -57);
        ctx!.rotate((j * 2 * Math.PI) / 5);
        ctx!.beginPath();
        ctx!.ellipse(0, -11, 7, 13, 0, 0, 2 * Math.PI);
        ctx!.fill();
        ctx!.restore();
      }
      ctx!.restore();
    }
    particles.forEach((p, i) => {
      ctx!.fillStyle = ["#7752cc", "#e6b14c", "#529676"][i % 3];
      ctx!.fillRect(p.x + p.vx * t, p.y + p.vy * t + 155 * t * t, 5, 5);
    });
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
