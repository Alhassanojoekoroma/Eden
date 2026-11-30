"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { send } from "./api";
export function MockLaunch({ form = "core" }: { form?: "core" | "revision" }) {
  const router = useRouter(),
    key = useRef("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function start() {
    if (busy) return;
    key.current ||= crypto.randomUUID();
    setBusy(true);
    setError("");
    try {
      const exam = await send<{ id: string }>("/api/v1/mocks", {
        key: key.current,
        form,
      });
      router.push("/mocks/" + exam.id);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div>
      <button type="button" className="button" onClick={start} disabled={busy}>
        {busy
          ? "Opening…"
          : form === "revision"
            ? "Start revision mock"
            : "Start mock"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
