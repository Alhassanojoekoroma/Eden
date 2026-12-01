"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Icon } from "./brand";
import { useDictation } from "./dictation";
export function GuideFace({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path
        d="M8 13q8-7 16 0 9-7 16 0v22q-8 5-16 1-8 4-16-1Z"
        fill="#f3edff"
        stroke="#5b3fd6"
        strokeWidth="2.4"
      />
      <path
        d="m24 14 1 8M10 34l10-2m8 1 9 2"
        fill="none"
        stroke="#9d8cda"
        strokeWidth="1.8"
      />
      <g fill="#34264d">
        <ellipse cx="17" cy="24" rx="2" ry="2.8" />
        <ellipse cx="31" cy="24" rx="2" ry="2.8" />
      </g>
      <path
        d="M21 29q3 3 6 0"
        fill="none"
        stroke="#5b3fd6"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function TutorDesk({
  busy,
  onAsk,
  onClose,
  onStop,
  onReplay,
  hasReplay,
  model,
  speaking,
  guiding,
  enableVoice,
  onListening,
}: {
  busy: boolean;
  onAsk: (t: string, via: "text" | "voice") => Promise<void>;
  onClose: () => void;
  onStop: () => void;
  onReplay: () => void;
  hasReplay: boolean;
  model: boolean;
  speaking: boolean;
  guiding: boolean;
  enableVoice: () => void;
  onListening?: (active:boolean)=>void;
}) {
  const [text, setText] = useState(""),
    [via, setVia] = useState<"text" | "voice">("text"),
    [notice, msg] = useState("");
  const entry = useRef<HTMLInputElement>(null);
  useEffect(() => {
    entry.current?.focus();
  }, []);
  const [handsFree, setHandsFree] = useState(false);
  const [session, setSession] = useState(false);
  const [sending, setSending] = useState(false);
  const active = useRef(false),
    inFlight = useRef(false);
  const [spoken, setSpoken] = useState<{ phrase: string }>();
  const { listening, toggle, cancel, start } = useDictation(
    (phrase) => {
      if (active.current) setSpoken({ phrase });
      else {
        setText(phrase);
        setVia("voice");
        msg("Edit your words, then send.");
      }
    },
    msg,
    () => {
      active.current = false;
      setSession(false);
    },
    () => active.current,
  );
  const listeningChanged = useEffectEvent((active:boolean)=>onListening?.(active));
  useEffect(()=>{listeningChanged(listening);return()=>listeningChanged(false);},[listening]);
  function endSession() {
    active.current = false;
    setSession(false);
    cancel();
  }
  async function submit(
    phrase: string,
    source: "text" | "voice",
    keepOpen: boolean,
  ) {
    const q = phrase.trim();
    if (!q || busy || inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    cancel();
    onStop();
    try {
      if (/^(stop|pause)[.!?]?$/i.test(q)) {
        endSession();
        msg("Tutor paused.");
      } else if (/^(repeat|replay|again)[.!?]?$/i.test(q) && hasReplay) {
        onReplay();
      } else {
        await onAsk(q, source);
      }
      setText("");
      if (!keepOpen) onClose();
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }
  const sendSpoken = useEffectEvent((phrase: string) => {
    if (active.current) void submit(phrase, "voice", true);
  });
  useEffect(() => {
    if (spoken) sendSpoken(spoken.phrase);
  }, [spoken]);
  const resumeMic = useEffectEvent(() => {
    if (active.current && !inFlight.current && !document.hidden) start();
  });
  const stopOnHide = useEffectEvent(() => {
    if (document.hidden) {
      endSession();
      onStop();
    }
  });
  useEffect(() => {
    document.addEventListener("visibilitychange", stopOnHide);
    return () => {
      active.current = false;
      document.removeEventListener("visibilitychange", stopOnHide);
    };
  }, []);
  useEffect(() => {
    if (!session || busy || sending || guiding || speaking || listening) return;
    const timer = setTimeout(() => resumeMic(), 450);
    return () => clearTimeout(timer);
  }, [session, busy, sending, guiding, speaking, listening]);
  function listen() {
    if (session) {
      endSession();
      return;
    }
    onStop();
    if (!handsFree) {
      toggle();
      return;
    }
    enableVoice();
    active.current = true;
    setSession(true);
    start();
  }
  return (
    <aside className="desk" aria-label="Tutor questions">
      <div className="desk-title">
        <strong>Ask EDEN</strong>
        <button
          type="button"
          className="icon-button"
          aria-label="Close tutor"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <small>
        {model
          ? "Lesson AI · guided fallback available"
          : "Lesson guide · authored hints"}
      </small>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(text, via, session);
        }}
      >
        <label htmlFor="tutor-question">Your question</label>
        <div className="tutor-composer">
          <input
            id="tutor-question"
            className="tutor-input"
            ref={entry}
            maxLength={240}
            value={text}
            placeholder="Ask about this exercise"
            onChange={(e) => {
              if (session || listening) endSession();
              setVia("text");
              setText(e.target.value);
            }}
          />
          <button
            type="button"
            className="icon-button"
            onClick={listen}
            aria-pressed={listening || session}
            aria-label={
              session
                ? "End voice session"
                : listening
                  ? "Stop listening"
                  : "Use microphone"
            }
          >
            <Icon name="mic" size={18} />
          </button>
          <button
            className="icon-button send-tutor"
            aria-label="Send"
            disabled={busy || sending || !text.trim()}
          >
            <Icon name="send" size={18} />
          </button>
        </div>
        <label className="checkline">
          <input
            type="checkbox"
            checked={handsFree}
            onChange={(e) => {
              endSession();
              setHandsFree(e.target.checked);
            }}
          />
          Hands-free conversation
        </label>
      </form>
      <p role="status" className="mic-state">
        {busy || sending
          ? "Preparing a reply…"
          : speaking
            ? "Speaking"
            : listening
              ? "Listening…"
              : session
                ? "Ready to listen again…"
                : "Microphone off"}
      </p>
      {speaking && (
        <button type="button" className="text-button" onClick={onStop}>
          Stop speaking
        </button>
      )}
      <small>
        {handsFree
          ? "Start the microphone to send each spoken question automatically. "
          : ""}
        Your browser may process speech online. EDEN keeps no recording.
      </small>
      {notice && <p role="status">{notice}</p>}
      {hasReplay && (
        <button
          className="text-button"
          onClick={() => {
            onReplay();
            if (!session) onClose();
          }}
        >
          Replay guidance
        </button>
      )}
    </aside>
  );
}
