import Link from "next/link";
import Image from "next/image";
import { subjectIllustration } from "@/lib/subject-illustrations";
import type { ReactNode } from "react";
import { SubjectLineIcon } from "@/tutor/SubjectBadge";
import { subjectOf } from "@/tutor/subjects";
import styles from "./study-sections.module.css";

export function activityKind(title: string, fallback: "lesson" | "quiz") {
  if (/\bpaper\s*(?:1|one|i)\b/i.test(title)) return "paper1";
  if (/\bpaper\s*(?:2|two|ii)\b/i.test(title)) return "paper2";
  if (/\bpast (?:paper|question)s?\b/i.test(title)) return "past";
  if (/\bgeneral paper\b/i.test(title)) return "general";
  if (/\bpracticals?\b/i.test(title)) return "practical";
  if (/\b(?:quiz|quizzes|mock|assessment)\b/i.test(title)) return "quiz";
  return fallback;
}

function sciencePractice(subject: string) {
  switch (subjectOf(subject).id) {
    case "biology": return "/practice/biology";
    case "chemistry": return "/practice/chemistry";
    case "physics": return "/practice/physics";
    case "science": return "/practice?view=labs";
    default: return null;
  }
}

export function SubjectTile({ subject, href, children, tutorId }: {
  subject: { code: string; name: string };
  href: string;
  children: ReactNode;
  tutorId?: string;
}) {
  const practice = sciencePractice(subject.name);
  const illustration = subjectIllustration(subject.code);
  return (
    <article className={"subject-tile " + styles.subjectTile} data-tutor-id={tutorId} data-eden-target={"subject-"+(subject.code==="mathematics"?"maths":subject.code.replaceAll(" ","-"))}>
      <div className={styles.illustration} style={{ backgroundColor: illustration?.background }}>
        {illustration ? (
          <Image src={illustration.src} alt="" fill sizes="(max-width: 380px) 156px, (max-width: 690px) 42vw, 170px" />
        ) : <SubjectLineIcon subject={subject.name} size={40} />}
      </div>
      <strong>
        <Link className={styles.subjectLink} href={href}>
          {subject.name}
        </Link>
      </strong>
      {children}
      {practice && (
        <Link className={"subtle-link " + styles.practiceLink} href={practice} aria-label={"Practice " + subject.name}>
          Practice
        </Link>
      )}
    </article>
  );
}
