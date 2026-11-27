"use client";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import type { MockView } from "@/server/mocks";
import { Widget } from "./widget";
import { Brand } from "./brand";
import { RequestError, send } from "./api";

function subscribeFlags(update: () => void) {
  window.addEventListener("eden-mock-flags", update);
  return () => window.removeEventListener("eden-mock-flags", update);
}

type Draft = { answers: string[]; currentIndex: number };
type Write = Draft & {
  key: string;
  expectedRevision: number;
  kind: "save" | "submit";
};
const draftOf = (exam: MockView): Draft => ({
  answers: exam.items.map((i) => i.answer),
  currentIndex: exam.currentIndex,
});
function MockResult({ exam }: { exam: MockView }) {
  const groups = [...new Set(exam.items.map((i) => i.section))];
  return (
    <main id="main" className="mock-main">
      <Link href="/results">My results</Link>
      <p className="eyebrow">{exam.track} · Original EDEN mock</p>
      <h1>Mock result</h1>
      <p className="mock-score">
        {exam.score} / {exam.items.length}
      </p>
      {groups.map((group) => {
        const items = exam.items.filter((i) => i.section === group);
        return (
          <section key={group}>
            <h2>
              {group}{" "}
              <small>
                {items.filter((i) => i.correct).length} / {items.length}
              </small>
            </h2>
            {items.map((i) => (
              <details key={i.position} className="review-item">
                <summary>
                  {i.position + 1}. {i.lesson.prompt} ·{" "}
                  {i.correct ? "Correct" : "Review"}
                </summary>
                <p>Your answer: {i.answer || "Unanswered"}</p>
                <p>{i.explanation}</p>
                {i.reviewHref && (
                  <Link href={i.reviewHref}>Review this topic</Link>
                )}
              </details>
            ))}
          </section>
        );
      })}
    </main>
  );
}
export function MockRunner({ initial }: { initial: MockView }) {
  const router = useRouter(),
    [exam, setExam] = useState(initial),
    [draft, setDraft] = useState(() => draftOf(initial)),
    [review, setReview] = useState(false),
    [status, setStatus] = useState("Saved"),
    [error, setError] = useState(""),
    [conflict, setConflict] = useState(false),
    [submitting, setSubmitting] = useState(false);
  const flagKey = "eden.mock.flags." + initial.id;
  const flagData = useSyncExternalStore(
    subscribeFlags,
    () => sessionStorage.getItem(flagKey) || "[]",
    () => "[]",
  );
  const flags: number[] = JSON.parse(flagData);
  function flag(position: number) {
    const next = flags.includes(position)
      ? flags.filter((i) => i !== position)
      : [...flags, position];
    sessionStorage.setItem(flagKey, JSON.stringify(next));
    window.dispatchEvent(new Event("eden-mock-flags"));
  }
  const examRef = useRef(initial),
    draftRef = useRef(draft),
    dirty = useRef(false),
    inFlight = useRef<Promise<boolean> | null>(null),
    pending = useRef<Write | null>(null),
    submitRequested = useRef(false),
    debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialRemaining =
    Date.parse(initial.deadline) - Date.parse(initial.serverNow);
  const clock = useRef({ remaining: initialRemaining, start: 0 });
  const [seconds, setSeconds] = useState(
    Math.max(0, Math.ceil(initialRemaining / 1000)),
  );
  const path = "/api/v1/mocks/" + exam.id;
  const flush = useCallback(
    async (kind: "save" | "submit" = "save"): Promise<boolean> => {
      if (debounce.current) clearTimeout(debounce.current);
      if (kind === "submit") {
        submitRequested.current = true;
        setSubmitting(true);
      }
      if (inFlight.current) return inFlight.current;
      async function write() {
        setError("");
        setConflict(false);
        try {
          while (
            !examRef.current.submittedAt &&
            (pending.current || dirty.current || submitRequested.current)
          ) {
            if (!pending.current) {
              pending.current = {
                ...draftRef.current,
                kind: submitRequested.current ? "submit" : "save",
                expectedRevision: examRef.current.revision,
                key: crypto.randomUUID(),
              };
              dirty.current = false;
            }
            const message = pending.current;
            setStatus(message.kind === "submit" ? "Submitting…" : "Saving…");
            const saved = await send<MockView>(path, message);
            pending.current = null;
            if (saved.revision < examRef.current.revision) continue;
            examRef.current = saved;
            setExam(saved);
            if (saved.submittedAt) {
              submitRequested.current = false;
              dirty.current = false;
            }
          }
          setStatus("Saved");
          return true;
        } catch (e) {
          setError((e as Error).message);
          setStatus("Changes awaiting save");
          setConflict(e instanceof RequestError && e.code === "STALE_REVISION");
          return false;
        } finally {
          setSubmitting(submitRequested.current);
        }
      }
      const work = write();
      inFlight.current = work;
      try {
        return await work;
      } finally {
        inFlight.current = null;
      }
    },
    [path],
  );
  const refresh = useCallback(async () => {
    try {
      const result = await fetch(path, {
        cache: "no-store",
        credentials: "same-origin",
        signal: AbortSignal.timeout(12000),
      });
      if (!result.ok) throw Error();
      const latest: MockView = await result.json();
      if (latest.revision < examRef.current.revision) return;
      if (debounce.current) clearTimeout(debounce.current);
      examRef.current = latest;
      setExam(latest);
      draftRef.current = draftOf(latest);
      setDraft(draftRef.current);
      pending.current = null;
      submitRequested.current = false;
      dirty.current = false;
      setError("");
      setStatus("Saved");
      setConflict(false);
      setSubmitting(false);
      const remaining =
        Date.parse(latest.deadline) - Date.parse(latest.serverNow);
      clock.current = { remaining, start: performance.now() };
      setSeconds(Math.max(0, Math.ceil(remaining / 1000)));
    } catch {
      setError("Reconnect to load your saved answers and time.");
    }
  }, [path]);
  useEffect(() => {
    if (initial.submittedAt) return;
    clock.current.start = performance.now();
    const timer = setInterval(() => {
      const left = Math.max(
        0,
        Math.ceil(
          (clock.current.remaining -
            (performance.now() - clock.current.start)) /
            1000,
        ),
      );
      setSeconds(left);
      if (!left) {
        clearInterval(timer);
        void refresh();
      }
    }, 400);
    return () => clearInterval(timer);
  }, [initial.submittedAt, refresh]);
  useEffect(() => {
    function leaving(event: BeforeUnloadEvent) {
      if (dirty.current || pending.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", leaving);
    return () => {
      window.removeEventListener("beforeunload", leaving);
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, []);
  function edit(next: Draft) {
    if (submitRequested.current || !seconds || conflict) return;
    draftRef.current = next;
    setDraft(next);
    dirty.current = true;
    setStatus("Saving…");
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      void flush();
    }, 350);
  }
  if (exam.submittedAt) return <MockResult exam={exam} />;
  const item = exam.items[draft.currentIndex],
    sections = [...new Set(exam.items.map((i) => i.section))];
  const disabled = submitting || !seconds || conflict;
  return (
    <>
      <header className="mock-bar">
        <Brand />
        <button
          type="button"
          className="text-button"
          onClick={async () => {
            if (await flush()) router.push("/mocks");
          }}
        >
          Save and exit
        </button>
      </header>
      <main id="main" className="mock-main">
        <div className="mock-meta">
          <span>{exam.track} · Timed mock</span>
          <span role="timer" aria-label="Time remaining">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </span>
        </div>
        <h1>{review ? "Review your answers" : item.lesson.prompt}</h1>
        {review ? (
          <>
            <p>
              {draft.answers.filter(Boolean).length} of {exam.items.length}{" "}
              answered.
            </p>
            {sections.map((section) => (
              <section key={section}>
                <h2>{section}</h2>
                <ul className="result-list">
                  {exam.items
                    .filter((i) => i.section === section)
                    .map((i) => (
                      <li key={i.position}>
                        <button
                          className="text-button"
                          disabled={disabled}
                          onClick={() => {
                            edit({
                              ...draftRef.current,
                              currentIndex: i.position,
                            });
                            setReview(false);
                          }}
                        >
                          Question {i.position + 1}
                          {flags.includes(i.position) ? " · Flagged" : ""}
                        </button>
                        <span>{draft.answers[i.position] || "Unanswered"}</span>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
            <button
              className="button"
              disabled={disabled}
              onClick={() => void flush("submit")}
            >
              Submit mock
            </button>
          </>
        ) : (
          <>
            <p className="mock-position">
              {item.section} · Question {draft.currentIndex + 1} of{" "}
              {exam.items.length}
            </p>
            <Widget
              key={item.position}
              lesson={item.lesson}
              value={draft.answers[item.position]}
              confirmed={false}
              selected=""
              onInspect={() => {}}
              onChange={(answer) => {
                const answers = [...draftRef.current.answers];
                answers[item.position] = answer;
                edit({ ...draftRef.current, answers });
              }}
              disabled={disabled}
            />
            <button
              type="button"
              className="text-button"
              aria-pressed={flags.includes(item.position)}
              disabled={disabled}
              onClick={() => flag(item.position)}
            >
              {flags.includes(item.position)
                ? "Remove flag"
                : "Flag for review"}
            </button>
            <div className="mock-nav">
              <button
                className="outline-button"
                disabled={disabled || draft.currentIndex === 0}
                onClick={() =>
                  edit({
                    ...draftRef.current,
                    currentIndex: draft.currentIndex - 1,
                  })
                }
              >
                Previous
              </button>
              {draft.currentIndex < exam.items.length - 1 ? (
                <button
                  className="button"
                  disabled={disabled}
                  onClick={() =>
                    edit({
                      ...draftRef.current,
                      currentIndex: draft.currentIndex + 1,
                    })
                  }
                >
                  Next question
                </button>
              ) : (
                <button
                  className="button"
                  disabled={disabled}
                  onClick={() => setReview(true)}
                >
                  Review answers
                </button>
              )}
            </div>
            {draft.currentIndex < exam.items.length - 1 && (
              <button className="text-button" onClick={() => setReview(true)}>
                Review all questions
              </button>
            )}
          </>
        )}
        <div role="status" className="save-state">
          {status}
        </div>
        {error && (
          <div role="alert">
            <p>{error}</p>
            <button
              className="outline-button"
              onClick={() =>
                conflict || !seconds ? void refresh() : void flush()
              }
            >
              {conflict
                ? "Load saved answers"
                : !seconds
                  ? "Check result"
                  : "Retry save"}
            </button>
          </div>
        )}
      </main>
    </>
  );
}
