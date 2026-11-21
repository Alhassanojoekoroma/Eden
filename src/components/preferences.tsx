"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Catalogue } from "@/lesson/contracts";
import { send } from "./api";
import { Icon } from "./brand";
type Saved = {
  trackCode: string;
  subjectCode: string;
  topicId: string;
  experience: string;
  displayName: string;
  subjects: { trackCode: string; subjectCode: string }[];
};
export function Preferences({
  catalogue,
  saved,
}: {
  catalogue: Catalogue;
  saved?: Saved;
}) {
  const router = useRouter();
  const [step, setStep] = useState(1),
    [track, setTrack] = useState(saved?.trackCode || "");
  const [main, setMain] = useState(saved?.subjectCode || ""),
    [chosen, setChosen] = useState<string[]>(
      saved?.subjects
        .filter((s) => s.trackCode === saved.trackCode)
        .map((s) => s.subjectCode) || [],
    );
  const [name, setName] = useState(saved?.displayName || ""),
    [consent, setConsent] = useState(Boolean(saved)),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [confirm, setConfirm] = useState(false);
  const selection = catalogue.find((t) => t.code === track),
    topics = selection?.topics || [];
  const subjects = [
    ...new Map(topics.map((t) => [t.subjectCode, t.subject])).entries(),
  ];
  function chooseTrack(code: string) {
    setTrack(code);
    const prior =
      saved?.subjects
        .filter((s) => s.trackCode === code)
        .map((s) => s.subjectCode) || [];
    setChosen(prior);
    setMain(prior[0] || "");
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
          consent,
        },
        "PUT",
      );
      router.replace("/home");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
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
            onClick={() => setStep(2)}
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
          <label>
            Subject
            <select
              value={main}
              onChange={(e) => {
                setMain(e.target.value);
                setChosen(chosen.filter((c) => c !== main));
              }}
              required
            >
              <option value="">Choose your first subject</option>
              {subjects.map(([code, title]) => (
                <option key={code} value={code}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          {main && subjects.length > 1 && (
            <fieldset className="subject-checks">
              <legend>Also study</legend>
              {subjects
                .filter(([c]) => c !== main)
                .map(([c, title]) => (
                  <label className="checkline" key={c}>
                    <input
                      type="checkbox"
                      checked={chosen.includes(c)}
                      onChange={(e) =>
                        setChosen(
                          e.target.checked
                            ? [...chosen, c]
                            : chosen.filter((v) => v !== c),
                        )
                      }
                    />
                    {title}
                  </label>
                ))}
            </fieldset>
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
            <input
              type="checkbox"
              required
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>I agree to save my practice answers and progress.</span>
          </label>
          <Link href="/privacy" target="_blank" className="subtle-link">
            Privacy &amp; terms
          </Link>
          <div className="actions">
            <button className="button" disabled={busy || !consent || !main}>
              {busy ? "Saving…" : "Save and continue"}
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => setStep(1)}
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
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
