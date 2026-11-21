"use client";
import { useEffect, useRef, useState } from "react";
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
type ResultEvent = {
  results: {
    length: number;
    [key: number]: { [key: number]: { transcript: string } };
  };
};
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: ResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
function recognition() {
  const api = window as Window & {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return api.SpeechRecognition || api.webkitSpeechRecognition;
}
export function TutorDesk({
  busy,
  onAsk,
  onClose,
  onStop,
  onReplay,
  hasReplay,
  model,
}: {
  busy: boolean;
  onAsk: (t: string, via: "text" | "voice") => Promise<void>;
  onClose: () => void;
  onStop: () => void;
  onReplay: () => void;
  hasReplay: boolean;
  model: boolean;
}) {
  const [text, setText] = useState(""),
    [via, setVia] = useState<"text" | "voice">("text"),
    [listening, setListening] = useState(false),
    [notice, msg] = useState("");
  const mic = useRef<Recognition | null>(null);
  const entry = useRef<HTMLInputElement>(null);
  useEffect(() => {
    entry.current?.focus();
    return () => {
      const r = mic.current;
      if (r) {
        r.onresult = null;
        r.onend = null;
        r.onerror = null;
        r.abort();
      }
      mic.current = null;
    };
  }, []);
  function listen() {
    if (listening) {
      mic.current?.stop();
      return;
    }
    onStop();
    const Rec = recognition();
    if (!Rec) {
      msg(
        "Voice input is unavailable in this browser. Type your question below.",
      );
      entry.current?.focus();
      return;
    }
    const r = new Rec();
    mic.current = r;
    r.lang = "en";
    r.continuous = false;
    r.interimResults = false;
    r.onresult = (e) => {
      const phrase = Array.from(
        { length: e.results.length },
        (_, i) => e.results[i][0].transcript,
      )
        .join(" ")
        .trim()
        .slice(0, 240);
      setText(phrase);
      setVia("voice");
      msg("Edit your words, then send.");
    };
    r.onend = () => setListening(false);
    r.onerror = (e) => {
      setListening(false);
      msg(
        e.error === "not-allowed"
          ? "Microphone permission was declined. You can type instead."
          : "Speech was unavailable. Try again or type your question.",
      );
    };
    try {
      r.start();
      setListening(true);
      msg("");
    } catch {
      setListening(false);
      msg("The microphone could not start. You can type instead.");
    }
  }
  async function ask() {
    const q = text.trim();
    if (!q || busy) return;
    mic.current?.abort();
    if (/^(stop|pause)[.!?]?$/i.test(q)) {
      onStop();
      msg("Tutor paused.");
    } else if (/^(repeat|replay|again)[.!?]?$/i.test(q) && hasReplay) {
      onReplay();
      onClose();
    } else {
      await onAsk(q, via);
      onClose();
    }
    setText("");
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
          void ask();
        }}
      >
        <label htmlFor="tutor-question">Your question</label>
        <input
          id="tutor-question"
          className="tutor-input"
          ref={entry}
          maxLength={240}
          value={text}
          placeholder="Show me the first step"
          onChange={(e) => {
            setText(e.target.value);
            if (!text.trim()) setVia("text");
          }}
        />
        <div className="desk-tools">
          <button
            type="button"
            className="text-button"
            onClick={listen}
            aria-pressed={listening}
          >
            {listening ? "Stop listening" : "Use microphone"}
          </button>
          <button
            className="outline-button"
            disabled={busy || !text.trim() || listening}
          >
            Send
          </button>
        </div>
      </form>
      <small>
        The browser’s speech service may process audio online. EDEN keeps no
        recording.
      </small>
      {notice && <p role="status">{notice}</p>}
      {hasReplay && (
        <button className="text-button" onClick={onReplay}>
          Replay guidance
        </button>
      )}
    </aside>
  );
}
