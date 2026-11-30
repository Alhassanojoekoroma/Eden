"use client";
import { markStudyOwner } from "./study-cache";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { withDestination } from "@/navigation";
import {
  isRejected,
  pendingEvents,
  retryQueue,
  sync,
  restoreSavedVersion,
  type PendingEvent,
} from "./outbox";

export function SyncStatus({
  owner,
  attempt,
  refreshOnSave = false,
}: {
  owner: string;
  attempt?: string;
  refreshOnSave?: boolean;
}) {
  const [jobs, setJobs] = useState<PendingEvent[]>([]);
  const router = useRouter();
  useEffect(() => {
    markStudyOwner(owner);
    let refresh: ReturnType<typeof setTimeout> | undefined;
    const update = () => setJobs(pendingEvents(owner, attempt));
    const retry = () => retryQueue(owner, attempt);
    const confirmed = (e: Event) => {
      const { owner: who, result } = (e as CustomEvent).detail;
      if (!attempt && who === owner && (refreshOnSave || result.state.completed)) {
        clearTimeout(refresh);
        refresh = setTimeout(() => router.refresh(), 100);
      }
    };
    update();
    // A fresh authenticated page can resume an event held for sign-in.
    retry();
    const timer = setInterval(() => {
      if (navigator.onLine && pendingEvents(owner).length) void sync(owner);
    }, 2000);
    window.addEventListener("eden-queue", update);
    window.addEventListener("eden-confirmed", confirmed);
    window.addEventListener("storage", update);
    window.addEventListener("online", retry);
    return () => {
      clearInterval(timer);
      clearTimeout(refresh);
      window.removeEventListener("eden-queue", update);
      window.removeEventListener("eden-confirmed", confirmed);
      window.removeEventListener("storage", update);
      window.removeEventListener("online", retry);
    };
  }, [owner, attempt, router, refreshOnSave]);
  if (!jobs.length) return null;
  const error = jobs.find((j) => j.code);
  if (!error) return <small role="status">Progress waiting to sync</small>;
  return (
    <div role="alert" className="error-line">
      {error.message}{" "}
      {error.code === "UNAUTHENTICATED" || error.code === "CONSENT_REQUIRED" ? (
        <Link
          href={withDestination(
            error.code === "UNAUTHENTICATED" ? "/signin" : "/onboarding",
            "/lesson/" + error.attempt,
          )}
        >
          {error.code === "UNAUTHENTICATED"
            ? "Sign in again"
            : "Complete your preferences"}
        </Link>
      ) : isRejected(error) ? (
        <button
          type="button"
          className="text-button"
          onClick={() => restoreSavedVersion(owner, error.attempt)}
        >
          Use saved version
        </button>
      ) : (
        <button
          type="button"
          className="text-button"
          onClick={() => retryQueue(owner, error.attempt)}
        >
          Retry sync
        </button>
      )}
    </div>
  );
}
