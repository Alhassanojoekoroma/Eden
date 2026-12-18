"use client";
import { useEffect, useState } from "react";
import { subjectMood } from "@/tutor/reengage";

export function SubjectMoodChip({ lastActivityAt }: { lastActivityAt: number | null }) {
  const [mood, setMood] = useState<'happy' | 'idle' | 'sleepy'>('idle');
  useEffect(() => {
    const raf = requestAnimationFrame(() => setMood(subjectMood(lastActivityAt, Date.now())));
    return () => cancelAnimationFrame(raf);
  }, [lastActivityAt]);
  return (
    <span
      data-subject-mood={mood}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        marginTop: 4,
        fontSize: '0.8rem',
        color: 'var(--muted)',
      }}
    >
      <span>{mood === 'happy' ? 'Studied today' : mood === 'sleepy' ? 'Ready to revisit' : lastActivityAt ? 'In progress' : 'Not started'}</span>
    </span>
  );
}
