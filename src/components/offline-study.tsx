"use client";
import { useEffect, useState } from "react";
import { type Packet, slot, identity } from "./study-cache";
import { LessonRoom } from "./lesson-room";

export function OfflineStudy() {
  const [packet, setPacket] = useState<Packet | null | undefined>(undefined);
  useEffect(() => {
    function restore() {
      try {
        const p = JSON.parse(
          sessionStorage.getItem(slot) || "null",
        ) as Packet | null;
        setPacket(
          p &&
            p.expires > Date.now() &&
            p.path === location.pathname &&
            p.props.owner === localStorage.getItem(identity)
            ? p
            : null,
        );
      } catch {
        setPacket(null);
      }
    }
    restore();
    window.addEventListener("storage", restore);
    return () => window.removeEventListener("storage", restore);
  }, []);
  if (!packet)
    return (
      <main id="main" className="account-panel">
        <h1>
          {packet === undefined
            ? "Opening exercise"
            : "Reconnect to open this lesson"}
        </h1>
      </main>
    );
  return <LessonRoom {...packet.props} />;
}
