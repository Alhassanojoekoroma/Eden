"use client";
import { useState, useEffect, useRef } from "react";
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

export function useDictation(
  onText: (value: string) => void,
  notice: (message: string) => void,
  onFailure?: () => void,
) {
  const [listening, setListening] = useState(false),
    mic = useRef<Recognition | null>(null);
  function cancel() {
    const r = mic.current;
    if (r) {
      r.onresult = null;
      r.onerror = null;
      r.onend = null;
      r.abort();
      mic.current = null;
    }
    setListening(false);
  }
  useEffect(
    () => () => {
      const r = mic.current;
      if (r) {
        r.onresult = null;
        r.onerror = null;
        r.onend = null;
        r.abort();
      }
    },
    [],
  );
  function start() {
    if (mic.current) return;
    const Rec = recognition();
    if (!Rec) {
      onFailure?.();
      notice(
        "Voice input is unavailable in this browser. You can type instead.",
      );
      return;
    }
    cancel();
    const r = new Rec();
    mic.current = r;
    r.lang = "en";
    r.continuous = false;
    r.interimResults = false;
    r.onresult = (e) =>
      onText(
        Array.from(
          { length: e.results.length },
          (_, i) => e.results[i][0].transcript,
        )
          .join(" ")
          .trim()
          .slice(0, 240),
      );
    r.onend = () => {
      if (mic.current === r) mic.current = null;
      setListening(false);
    };
    r.onerror = (e) => {
      cancel();
      onFailure?.();
      notice(
        e.error === "not-allowed"
          ? "Microphone permission was declined. You can type instead."
          : "Speech was unavailable. Try again or type instead.",
      );
    };
    try {
      setListening(true);
      notice("");
      r.start();
    } catch {
      cancel();
      onFailure?.();
      notice("The microphone could not start. You can type instead.");
    }
  }
  function toggle() {
    if (mic.current) mic.current.stop();
    else start();
  }
  return { listening, toggle, cancel, start };
}
