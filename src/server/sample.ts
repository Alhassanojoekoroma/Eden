import { createHmac, timingSafeEqual } from "node:crypto";
import {
  emptyState,
  type Snapshot,
  type StudentEvent,
} from "@/lesson/contracts";
import { angles } from "./content";
import { transition } from "./engine";
import { authoredPlan } from "./tutor";
import { AppError, missing } from "./errors";

export function sampleEnabled() {
  return (
    process.env.EDEN_PREVIEW_CONTENT === "true" &&
    Boolean(process.env.AUTH_SECRET)
  );
}
function signature(payload: string) {
  return createHmac("sha256", process.env.AUTH_SECRET!)
    .update("eden-unsaved-sample-v1/" + payload)
    .digest("base64url");
}
function ticket(state: Snapshot, expires: number) {
  const payload = Buffer.from(JSON.stringify({ state, expires })).toString(
    "base64url",
  );
  return payload + "." + signature(payload);
}
export function openSample() {
  if (!sampleEnabled()) missing();
  const state = emptyState(crypto.randomUUID(), "LEARN");
  return {
    state,
    token: ticket(state, Date.now() + 3600000),
    lesson: angles.lesson,
  };
}
export function sampleEvent(token: string, event: StudentEvent) {
  if (!sampleEnabled()) missing();
  const [payload, sig] = token.split(".");
  const expected = Buffer.from(signature(payload)),
    supplied = Buffer.from(sig || "");
  if (
    expected.length !== supplied.length ||
    !timingSafeEqual(expected, supplied)
  )
    missing();
  const { state, expires } = JSON.parse(
    Buffer.from(payload, "base64url").toString(),
  ) as { state: Snapshot; expires: number };
  if (expires <= Date.now())
    throw new AppError(
      "SAMPLE_EXPIRED",
      409,
      "Reload to start a fresh sample.",
    );
  if (state.revision !== event.expectedRevision)
    throw new AppError(
      "STALE_LESSON_REVISION",
      409,
      "Reload the sample to continue.",
    );
  const { outcome, offerHint } = transition(
    state,
    angles.lesson,
    angles.rubric,
    event.action,
  );
  if (event.action.kind === "ask")
    throw new AppError(
      "SIGN_IN_REQUIRED",
      401,
      "Sign in to ask a tutor question.",
    );
  if (offerHint) {
    outcome.plan = authoredPlan(
      angles.lesson,
      angles.rubric,
      outcome.state.hintCount,
      outcome.state.revision,
    );
    outcome.source = "static";
  }
  return { ...outcome, token: ticket(outcome.state, expires) };
}
