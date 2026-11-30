"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Mode, Snapshot, StartingCheck } from "@/lesson/contracts";
import { exercisePath } from "@/navigation";
import { send } from "./api";

export function Launch({
  versionId,
  startingCheck,
  label = "Start lesson",
  modes = false,
  initialMode = "LEARN",
}: (
  | { versionId: string; startingCheck?: never }
  | { versionId?: never; startingCheck: StartingCheck }
) & {
  label?: string;
  modes?: boolean;
  initialMode?: Mode;
}) {
  const router = useRouter(),
    key = useRef("");
  const [mode, setMode] = useState<Mode>(initialMode),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function start() {
    if (busy) return;
    setBusy(true);
    setError("");
    key.current ||= crypto.randomUUID();
    try {
      const result = await send<Snapshot>(
        "/api/v1/attempts",
        startingCheck ?? {
          lessonVersionId: versionId,
          mode,
          key: key.current,
        },
      );
      router.push(exercisePath(result.id));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="launch">
      {modes && (
        <label className="mode-label">
          Mode
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as Mode);
              key.current = "";
            }}
          >
            <option value="LEARN">Learn</option>
            <option value="PRACTICE">Practice</option>
            <option value="EXAM">Exam</option>
          </select>
        </label>
      )}
      <button
        className={modes ? "outline-button" : "button"}
        disabled={busy}
        onClick={start}
      >
        {busy ? "Opening…" : label}
      </button>
      {error && (
        <p className="error-line" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
