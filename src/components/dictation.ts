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
  function toggle() {
    if (listening) {
      mic.current?.stop();
      return;
    }
    const Rec = recognition();
    if (!Rec) {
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
    r.onend = () => setListening(false);
    r.onerror = (e) => {
      setListening(false);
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
      setListening(false);
      notice("The microphone could not start. You can type instead.");
    }
  }
  return { listening, toggle, cancel };
}
