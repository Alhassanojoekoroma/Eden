"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Catalogue } from "@/lesson/contracts";
import { RequestError, send } from "./api";
import { SubjectChoices } from "./subject-choices";
import { Icon } from "./brand";
import { onboardingDestination, withDestination } from "@/navigation";
type Saved = {
  trackCode: string;
  subjectCode: string;
  topicId: string;
  experience: string;
  audioEnabled?: boolean;
  displayName: string;
  subjects: { trackCode: string; subjectCode: string }[];
};
export function Preferences({
  catalogue,
  saved,
  next,
  initialSearch,
}: {
  catalogue: Catalogue;
  saved?: Saved;
  next: string;
  initialSearch: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);
  const params = new URLSearchParams(search);
  useEffect(() => {
    const restore = () => setSearch(window.location.search.slice(1));
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  const track = params.get("track") ?? saved?.trackCode;
  const [name, setName] = useState(saved?.displayName || ""),
    [consent, setConsent] = useState(Boolean(saved)),
    [audioEnabled, setAudioEnabled] = useState(saved?.audioEnabled ?? true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [expired, setExpired] = useState(false),
    [confirm, setConfirm] = useState(false);
  const selection = catalogue.find((t) => t.code === track),
    topics = selection?.topics || [];
  const subjects = [
    ...new Map(topics.map((t) => [t.subjectCode, t.subject])).entries(),
  ];
  const step = params.get("step") === "subjects" && topics.length ? 2 : 1;
  const prior =
    saved?.subjects
      .filter((s) => s.trackCode === track)
      .map((s) => s.subjectCode) ?? [];
  const explicit = params.has("subject") || params.has("also");
  const codes = explicit
    ? [params.get("subject"), ...(params.get("also")?.split(",") ?? [])]
    : [saved && saved.trackCode === track ? saved.subjectCode : undefined, ...prior];
  const chosen = [...new Set(codes.filter((code): code is string => !!code && subjects.some(([id]) => id === code)))];
  const main = chosen[0];
  function select(
    changes: Record<string, string | null>,
    historyMode: "push" | "replace" = "replace",
  ) {
    const query = new URLSearchParams(search);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) query.delete(key);
      else query.set(key, value);
    }
    const url = onboardingDestination(query);
    // These are steps of the same form. Commit the URL before showing the
    // updated controls so a quick edit, reload or Back uses the same draft.
    if (historyMode === "push") window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
    setSearch(url.split("?")[1] ?? "");
  }
  function chooseTrack(code: string) {
    if (code !== track) select({ track: code, subject: null, also: null });
  }
  async function save() {
    if (!main || !consent || busy) return;
    setBusy(true);
    setError("");
    try {
      await send(
        "/api/v1/me/profile",
        {
          trackCode: track,
          subjectCode: main,
          subjectCodes: [...new Set([main, ...chosen])],
          topicId: (topics.find(
            (t) => t.id === saved?.topicId && t.subjectCode === main,
          ) || topics.find((t) => t.subjectCode === main))!.id,
          experience: saved?.experience || "STARTING",
          displayName: name,
          audioEnabled,
          consent,
        },
        "PUT",
      );
      router.replace(next);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setExpired(e instanceof RequestError && e.code === "UNAUTHENTICATED");
      setBusy(false);
    }
  }
  async function withdraw() {
    setBusy(true);
    try {
      await send("/api/v1/me/profile", {}, "DELETE");
      router.replace("/");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <main id="main" className="preferences">
      <div className="step-mark" aria-label={`Step ${step} of 2`}>
        <i />
        <i className={step === 2 ? "filled" : ""} />
      </div>
      <h1>
        {step === 1
          ? "Which exam are you preparing for?"
          : "Choose your subjects."}
      </h1>
      {step === 1 ? (
        <>
          <div className="track-list" role="group" aria-label="Exam track">
            {catalogue.map((t) => (
              <button
                type="button"
                key={t.code}
                className={
                  "track-choice " + (track === t.code ? "selected" : "")
                }
                aria-pressed={track === t.code}
                onClick={() => chooseTrack(t.code)}
              >
                <span>
                  <strong>{t.code}</strong>
                  <small>{t.name}</small>
                </span>
                <span className="radio-mark">
                  {track === t.code && <Icon name="check" size={15} />}
                </span>
              </button>
            ))}
          </div>
          <button
            className="button"
            disabled={!topics.length}
            onClick={() => select({ step: "subjects" }, "push")}
          >
            Continue
          </button>
        </>
      ) : (
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <SubjectChoices subjects={subjects} chosen={chosen}
            onChange={codes => select({subject: codes[0] ?? null, also: codes.slice(1).join(",")})} />
          {chosen.length > 1 && (
            <label>
              Starting subject
              <select
                value={main}
                onChange={(event) => {
                  const first = event.target.value;
                  select({ subject: first, also: chosen.filter((code) => code !== first).join(",") });
                }}
              >
                {chosen.map((code) => (
                  <option key={code} value={code}>
                    {subjects.find(([id]) => id === code)?.[1]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <details>
            <summary>Display name (optional)</summary>
            <label className="alias-label">
              Study name
              <input
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          </details>
          <label className="checkline">
            <input type="checkbox" checked={audioEnabled} onChange={(e) => setAudioEnabled(e.target.checked)} />
            <span>Let Buddy read questions and guide me automatically.</span>
          </label>
          <label className="checkline">
            <input
              type="checkbox"
              required
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>I agree to save my practice answers and progress.</span>
          </label>
          <Link
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Privacy and terms (opens in a new tab)"
            className="subtle-link"
          >
            Privacy &amp; terms
          </Link>
          <div className="actions">
            <button className="button" disabled={busy || !consent || !main}>
              {busy ? "Saving…" : "Save and continue"}
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => select({ step: null })}
            >
              Back
            </button>
          </div>
        </form>
      )}
      {saved && (
        <div className="withdraw">
          {confirm ? (
            <>
              <p>Withdraw consent and sign out on all devices?</p>
              <button
                className="outline-button"
                disabled={busy}
                onClick={withdraw}
              >
                Withdraw and sign out
              </button>
              <button className="text-button" onClick={() => setConfirm(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button className="text-button" onClick={() => setConfirm(true)}>
              Withdraw consent
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert">
          {error}{" "}
          {expired && (
            <Link
              href={withDestination("/signin", onboardingDestination(params))}
            >
              Sign in again
            </Link>
          )}
        </p>
      )}
    </main>
  );
}
