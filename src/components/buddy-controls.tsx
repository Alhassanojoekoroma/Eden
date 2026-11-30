"use client";
import { buddyModeSchema, type BuddyMode } from "@/lesson/buddy";
import { BuddyFace, type Mood } from "./buddy-face";

export function BuddyControls({ mode, select, onAsk, expanded, speaking, reducedMotion, mood }: {
  mode: BuddyMode; select: (mode: BuddyMode) => void; onAsk?: () => void; expanded?: boolean;
  speaking?: boolean; reducedMotion?: boolean; mood?: Mood;
}) {
  const face = mode !== "OFF" && <BuddyFace mood={mood ?? (speaking ? "speaking" : "idle")} reducedMotion={reducedMotion} />;
  return <div className="buddy-controls">
    {face && (onAsk ? <button className="icon-button guide-toggle" type="button" aria-label="Ask EDEN tutor"
      aria-expanded={!!expanded} onClick={onAsk}>{face}</button> : face)}
    <select aria-label="Buddy mode" value={mode} onChange={(e) => select(buddyModeSchema.parse(e.target.value))}>
      <option value="GUIDED">Guided</option><option value="QUIET">Quiet</option><option value="OFF">Buddy off</option>
    </select>
  </div>;
}

export function BuddyOffer({ kind, accept, dismiss, busy }: {
  kind: "hint" | "steps"; accept: () => void; dismiss: () => void; busy?: boolean;
}) {
  return <div className="buddy-offer" aria-label="Optional Buddy help">
    <span role="status">{kind === "hint" ? "Would you like a hint?" : "Would you like to work through the next step together?"}</span>
    <button className="text-button" type="button" onClick={accept} disabled={busy}>{kind === "hint" ? "Show hint" : "Guide me"}</button>
    <button className="text-button" type="button" onClick={dismiss} disabled={busy}>Dismiss</button>
  </div>;
}
