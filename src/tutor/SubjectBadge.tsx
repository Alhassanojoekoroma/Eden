import type { ReactNode } from "react";
import { kindOf, subjectOf } from "./subjects";
import styles from "@/components/study-sections.module.css";

const subjectPaths: Record<string, string> = {
  math: "M5 4h14v16H5zM8 8h8M8 12h2m4 0h2m-8 4h2m4 0h2",
  english: "M12 6v14M12 6C9.4 4.3 6.7 4 3 5v13c3.7-1 6.4-.7 9 2 2.6-2.7 5.3-3 9-2V5c-3.7-1-6.4-.7-9 1ZM6.5 9.5c1-.1 2 .1 2.8.4m5.4 0c.8-.3 1.8-.5 2.8-.4",
  biology: "M5 19C3 9 11 5 20 4c-1 9-5 17-15 15Zm0 0 8-8",
  chemistry: "M9 3h6m-5 0v7l-6 9a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3M7 15h10",
  physics: "m13 3-8 11h6l-1 7 9-11h-6l1-7Z",
  science: "M3 12 7.5 4h9l4.5 8-4.5 8h-9L3 12Zm5 0h8m-4-4v8",
  social: "M3 20h18M5 16v-5m7 5v-5m7 5v-5M4 8l8-4 8 4H4Z",
  ict: "M3 4h18v12H3Zm5 16h8m-4-4v4",
  krio: "M4 5h16v11h-9l-5 4v-4H4ZM8 10h8",
  quantitative: "M4 20V4m0 16h16M9 15v2m5-6v6m5-10v10",
  verbal: "M4 5h16v11h-9l-5 4v-4H4ZM8 9h8m-8 3h5",
  general: "M6 3h9l4 4v14H6Zm9 0v5h4M9 12h7m-7 4h7",
};

function iconFor(subject: string) {
  if (/\bquantitative\b/i.test(subject)) return subjectPaths.quantitative;
  if (/\bverbal\b/i.test(subject)) return subjectPaths.verbal;
  return subjectPaths[subjectOf(subject).id] ?? subjectPaths.general;
}

export function SubjectLineIcon({ subject, size = 16 }: { subject: string; size?: number }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width={size} height={size}
      fill="none" stroke="currentColor" strokeWidth="2.35" strokeLinecap="round" strokeLinejoin="round">
      <path d={iconFor(subject)} />
    </svg>
  );
}

export interface SubjectBadgeProps {
  subject: string;
  kind?: string;
  size?: "sm" | "md";
  showName?: boolean;
}

export function SubjectBadge({ subject, kind, size = "md", showName = false }: SubjectBadgeProps) {
  const s = subjectOf(subject);
  const k = kindOf(kind);
  return (
    <span className={styles.identity} data-testid="subject-badge" data-subject={s.id} data-kind={k?.id ?? ""} data-size={size}>
      <span className={styles.identitySubject}>
        <SubjectLineIcon subject={subject} size={size === "sm" ? 14 : 16} />
        {showName ? s.name : s.short}
      </span>
      {k && <span className={styles.identityKind}>{k.label}</span>}
    </span>
  );
}

export function SubjectCard({ subject, kind, title, children }: { subject: string; kind?: string; title: string; children?: ReactNode }) {
  const s = subjectOf(subject);
  return (
    <div className={styles.identityCard} data-testid="subject-card" data-subject={s.id}>
      <SubjectBadge subject={subject} kind={kind} size="sm" />
      <strong>{title}</strong>
      {children}
    </div>
  );
}
