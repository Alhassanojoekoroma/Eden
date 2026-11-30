"use client";
import { useEffect, useSyncExternalStore } from "react";
import { buddyModeSchema, type BuddyMode } from "@/lesson/buddy";
import { send } from "./api";

type Selection = { mode: BuddyMode; pending: boolean; id: string; updatedAt?: string };
const memory = new Map<string, Selection>();
const memoryOnly = new Set<string>();
const writes = new Map<string, Promise<void>>();
const key = (owner?: string) => "eden.buddy.v1." + (owner ?? "guest");
const notify = () => window.dispatchEvent(new Event("eden-buddy-mode"));

function load(owner?: string): Selection | undefined {
  if (memoryOnly.has(key(owner))) return memory.get(key(owner));
  try {
    const raw = localStorage.getItem(key(owner));
    if (raw) {
      const value = JSON.parse(raw) as Selection;
      if (buddyModeSchema.safeParse(value.mode).success) return value;
    }
  } catch { /* A private browser can still keep a selection for this visit. */ }
  return memory.get(key(owner));
}
function store(owner: string | undefined, value: Selection) {
  memory.set(key(owner), value);
  try {
    localStorage.setItem(key(owner), JSON.stringify(value));
    memoryOnly.delete(key(owner));
  } catch {
    memoryOnly.add(key(owner));
  }
  notify();
}
function subscribe(listener: () => void) {
  const changed = (event: StorageEvent) => {
    if (event.key === null) { memory.clear(); memoryOnly.clear(); listener(); return; }
    if (!event.key?.startsWith("eden.buddy.v1.")) return;
    memoryOnly.delete(event.key);
    if (event.newValue) {
      try {
        const value = JSON.parse(event.newValue) as Selection;
        if (buddyModeSchema.safeParse(value.mode).success) memory.set(event.key, value);
      } catch { /* Ignore malformed values. */ }
    } else memory.delete(event.key);
    listener();
  };
  window.addEventListener("eden-buddy-mode", listener);
  window.addEventListener("storage", changed);
  return () => {
    window.removeEventListener("eden-buddy-mode", listener);
    window.removeEventListener("storage", changed);
  };
}
export function syncBuddyMode(owner: string) {
  const existing = writes.get(owner);
  if (existing) return existing;
  if (!load(owner)?.pending) return Promise.resolve();
  async function flush() {
    while (navigator.onLine) {
      const choice = load(owner);
      if (!choice?.pending) break;
      const { updatedAt } = await send<{ updatedAt: string }>("/api/v1/me/settings", { buddyMode: choice.mode, owner }, "PATCH");
      if (load(owner)?.id === choice.id) store(owner, { ...choice, updatedAt, pending: false });
    }
  }
  const promise = (async () => {
    if (navigator.locks) await navigator.locks.request(key(owner), flush);
    else await flush();
  })().finally(() => writes.delete(owner));
  writes.set(owner, promise);
  return promise;
}

export function useBuddyPreference(owner?: string, initial: BuddyMode = "GUIDED", updatedAt?: string) {
  const mode = useSyncExternalStore(subscribe, () => {
    const saved = load(owner);
    if (owner && !saved?.pending && navigator.onLine && (!saved?.updatedAt || (updatedAt && saved.updatedAt < updatedAt))) return initial;
    return saved?.mode ?? initial;
  }, () => owner ? initial : "OFF");
  useEffect(() => {
    if (!owner) return;
    const retry = () => { void syncBuddyMode(owner).catch(() => {}); };
    retry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [owner]);
  function select(next: BuddyMode) {
    store(owner, { mode: next, pending: !!owner, id: crypto.randomUUID() });
    if (owner) void syncBuddyMode(owner).catch(() => {});
  }
  return { mode, select };
}
