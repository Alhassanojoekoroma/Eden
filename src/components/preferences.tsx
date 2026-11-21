"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Catalogue, ProfileInput } from "@/lesson/contracts";
import { send } from "./api";
import { Icon } from "./brand";

export function Preferences({
  catalogue,
  saved,
}: {
  catalogue: Catalogue;
  saved?: {
    trackCode: string;
    subjectCode: string;
    topicId: string;
    experience: string;
  };
}) {
  const router = useRouter();
  const [track, setTrack] = useState(saved?.trackCode || "");
  const [subject, setSubject] = useState(saved?.subjectCode || "");
  const [topic, setTopic] = useState(saved?.topicId || "");
  const [experience, setExperience] = useState(saved?.experience || "STARTING");
  const [consent, setConsent] = useState(Boolean(saved));
  const [step, setStep] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [revoke, setRevoke] = useState(false);
  const selected = catalogue.find((t) => t.code === track);
  const subjects = [
    ...new Map(
      selected?.topics.map((t) => [t.subjectCode, t.subject] as const),
    ).entries(),
  ];
  const topics =
    selected?.topics.filter((t) => t.subjectCode === subject) || [];
  function choose(code: string) {
    setTrack(code);
    const first = catalogue.find((t) => t.code === code)?.topics[0];
    setSubject(first?.subjectCode || "");
    setTopic(first?.id || "");
    setError("");
  }
  async function save() {
    if (!consent || !topic || busy) return;
    setBusy(true);
    setError("");
    try {
      await send(
        "/api/v1/me/profile",
        {
          trackCode: track,
          subjectCode: subject,
          topicId: topic,
          experience,
          consent,
        } as ProfileInput,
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
        {step === 1 ? "Which exam are you preparing for?" : "Make it your own."}
      </h1>
      {step === 1 ? (
        <>
          <div className="track-list" role="group" aria-label="Exam track">
            {catalogue.map((t) => (
              <button
                key={t.code}
                className={
                  "track-choice " + (track === t.code ? "selected" : "")
                }
                aria-pressed={track === t.code}
                onClick={() => choose(t.code)}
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
          {selected && !selected.topics.length && (
            <p className="notice" role="status">
              There are no lessons for this track yet. Choose another to get
              started.
            </p>
          )}
          <button
            className="button"
            disabled={!selected?.topics.length}
            onClick={() => setStep(2)}
          >
            Continue
          </button>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="form-stack"
        >
          <label>
            Subject
            <select
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setTopic(
                  selected?.topics.find((t) => t.subjectCode === e.target.value)
                    ?.id || "",
                );
              }}
            >
              {subjects.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            First topic
            <select value={topic} onChange={(e) => setTopic(e.target.value)}>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Experience
            <select
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
            >
              <option value="STARTING">
                I’m learning this for the first time
              </option>
              <option value="REVISING">I’m revising</option>
            </select>
          </label>
          <label className="checkline">
            <input
              type="checkbox"
              required
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>
              I have permission to use EDEN and agree to save my answers and
              progress.
            </span>
          </label>
          <Link className="subtle-link" href="/privacy" target="_blank">
            Read the privacy notice
          </Link>
          <div className="actions">
            <button className="button" disabled={!consent || busy}>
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
          {revoke ? (
            <>
              <p>Withdraw consent and sign out on all devices?</p>
              <button
                className="outline-button"
                disabled={busy}
                onClick={withdraw}
              >
                Withdraw and sign out
              </button>
              <button className="text-button" onClick={() => setRevoke(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button className="text-button" onClick={() => setRevoke(true)}>
              Withdraw consent
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="error-line">
          {error}
        </p>
      )}
    </main>
  );
}
