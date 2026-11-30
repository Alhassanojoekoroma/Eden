import { eventSchema, type StudentEvent } from "@/lesson/contracts";
import type { Outcome } from "@/server/engine";
import { identity } from "./study-cache";
import { RequestError, send } from "./api";
import { syncBuddyMode } from "./buddy-preference";

export type PendingEvent = {
  attempt: string;
  event: StudentEvent;
  failures: number;
  due: number;
  code?: string;
  message?: string;
};
const prefix = (owner: string) => "eden.events.v1." + owner + ".";
const key = (owner: string, job: PendingEvent) =>
  prefix(owner) + job.event.eventId;
const retryable = new Set(["NETWORK", "SERVICE_UNAVAILABLE", "RATE_LIMIT"]);
export const notifyQueue = () => window.dispatchEvent(new Event("eden-queue"));
export function pendingEvents(owner: string, attempt?: string): PendingEvent[] {
  const jobs: PendingEvent[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(prefix(owner))) continue;
    const job = JSON.parse(localStorage.getItem(k)!) as PendingEvent;
    if (
      (!attempt || job.attempt === attempt) &&
      eventSchema.safeParse(job.event).success
    )
      jobs.push(job);
  }
  return jobs.sort(
    (a, b) => a.event.expectedRevision - b.event.expectedRevision,
  );
}
export function retain(owner: string, attempt: string, event: StudentEvent) {
  if (event.action.kind === "ask")
    throw Error("Tutor messages require a live connection.");
  if (pendingEvents(owner).length >= 240)
    throw Error(
      "This device has 240 changes waiting. Reconnect and retry this answer.",
    );
  const job = { attempt, event, failures: 0, due: 0 };
  localStorage.setItem(key(owner, job), JSON.stringify(job));
  notifyQueue();
}
const active = new Map<string, Promise<void>>();
export function sync(owner: string): Promise<void> {
  const running = active.get(owner);
  if (running) return running;
  async function drain() {
    if (!navigator.onLine) return;
    if (localStorage.getItem(identity) === owner) await syncBuddyMode(owner).catch(() => {});
    const stopped = new Set<string>();
    for (;;) {
      // Another tab may have signed this browser into a different account.
      if (localStorage.getItem(identity) !== owner) break;
      const job = pendingEvents(owner).find((j) => !stopped.has(j.attempt));
      if (!job) break;
      if (job.due > Date.now() || (job.code && !retryable.has(job.code))) {
        stopped.add(job.attempt);
        continue;
      }
      try {
        const result = await send<Outcome>(
          "/api/v1/attempts/" + job.attempt + "/events",
          job.event,
        );
        localStorage.removeItem(key(owner, job));
        window.dispatchEvent(
          new CustomEvent("eden-confirmed", { detail: { owner, job, result } }),
        );
      } catch (error) {
        const e = error as RequestError;
        if (localStorage.getItem(identity) !== owner) break;
        job.code = e.code || "NETWORK";
        job.message = e.message;
        job.failures++;
        job.due =
          Date.now() +
          Math.min(60000, 1000 * 2 ** Math.min(job.failures, 6)) +
          Math.random() * 500;
        localStorage.setItem(key(owner, job), JSON.stringify(job));
        stopped.add(job.attempt);
        if (isRejected(job)) {
          const response = await fetch("/api/v1/attempts/" + job.attempt, {
            cache: "no-store",
          }).catch(() => null);
          window.dispatchEvent(
            new CustomEvent("eden-rejected", {
              detail: {
                owner,
                job,
                result: response?.ok ? await response.json() : undefined,
              },
            }),
          );
        }
      }
      notifyQueue();
    }
  }
  const task = (async () => {
    if (navigator.locks) await navigator.locks.request(prefix(owner), drain);
    else await drain();
  })().finally(() => active.delete(owner));
  active.set(owner, task);
  return task;
}
export function retryQueue(owner: string, attempt?: string) {
  for (const job of pendingEvents(owner, attempt)) {
    if (
      !job.code ||
      retryable.has(job.code) ||
      ["UNAUTHENTICATED", "CONSENT_REQUIRED"].includes(job.code)
    ) {
      delete job.code;
      delete job.message;
      job.due = 0;
      localStorage.setItem(key(owner, job), JSON.stringify(job));
    }
  }
  notifyQueue();
  void sync(owner);
}
// Only discard a rejected branch after the learner explicitly chooses the saved server version.
export function restoreSavedVersion(owner: string, attempt: string) {
  for (const job of pendingEvents(owner, attempt))
    localStorage.removeItem(key(owner, job));
  location.reload();
}
export function isRejected(job: PendingEvent) {
  return (
    !!job.code &&
    !retryable.has(job.code) &&
    !["UNAUTHENTICATED", "CONSENT_REQUIRED"].includes(job.code)
  );
}
