import { clearSpeechCache } from "./speech";
import type { ComponentProps } from "react";
import type { LessonRoom } from "./lesson-room";
type Props = Pick<
  ComponentProps<typeof LessonRoom>,
  "lesson" | "owner" | "initial" | "formative" | "prefs" | "paths"
>;
export type Packet = { path: string; expires: number; props: Props };
export const slot = "eden.offline.study";
export const identity = "eden.offline.owner";
export function markStudyOwner(owner: string) {
  if (localStorage.getItem(identity) !== owner) {
    sessionStorage.removeItem(slot);
    localStorage.setItem(identity, owner);
  }
}
export function clearStudyAccess() {
  clearSpeechCache();
  try {
    sessionStorage.removeItem(slot);
    localStorage.removeItem(identity);
  } catch {
    /* Device storage can be disabled. */
  }
}
export function cacheStudy(props: Props) {
  if (!props.owner || !props.formative) return;
  if (localStorage.getItem(identity) !== props.owner) return;
  const packet: Packet = {
    path: "/lesson/" + props.initial.state.id,
    expires: Date.now() + 4 * 3600000,
    props: {
      ...props,
      initial: {
        state: props.initial.state,
        feedback: props.initial.feedback,
        explanation: props.initial.explanation,
      },
    },
  };
  sessionStorage.setItem(slot, JSON.stringify(packet));
}
export function enableOfflineStudy() {
  if (
    process.env.NODE_ENV !== "production" ||
    !("serviceWorker" in navigator) ||
    !navigator.onLine
  )
    return;
  void navigator.serviceWorker
    .register("/eden-offline.js")
    .then(async (registration) => {
      if (!registration.active || sessionStorage.getItem("eden.shell.checked"))
        return;
      sessionStorage.setItem("eden.shell.checked", "1");
      registration.active.postMessage("refresh-study-shell");
    })
    .catch(() => {
      /* Online assessment and the durable queue are still available. */
    });
}
