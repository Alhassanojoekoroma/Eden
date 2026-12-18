"use client";

import { useState } from "react";
import { Icon } from "./brand";
import styles from "./leader-list.module.css";

type Leader = { label: string; activities: number; days: number; subjects: number };
const animals = ["Lion", "Owl", "Red panda", "Hippo", "Chick", "Frog", "Bear", "Elephant", "Cat"];

export function LeaderList({ leaders }: { leaders: Leader[] }) {
  const [expanded, setExpanded] = useState(false);
  return <div className={styles.list}>
    <ol>
      {leaders.slice(0, expanded ? leaders.length : 3).map((row, i) => {
        const avatar = i % animals.length;
        return <li key={row.label} data-self={row.label === "You"}>
          <details>
            <summary>
              <span className="sr-only">Rank {i + 1} </span>
              <span className={styles.avatar} aria-hidden="true"
                style={{backgroundPosition: (avatar % 3) * 50 + "% " + Math.floor(avatar / 3) * 50 + "%"}} />
              <strong>{row.label === "You" ? row.label : animals[avatar] + " " + row.label.slice(-4)}</strong>
              <span>{row.activities} {row.activities === 1 ? "activity" : "activities"}</span>
              <Icon name="chevron" size={15}/>
            </summary>
            <div>Rank {i + 1} · {row.subjects} {row.subjects === 1 ? "subject" : "subjects"} · {row.days} active {row.days === 1 ? "day" : "days"}</div>
          </details>
        </li>;
      })}
    </ol>
    {leaders.length > 3 && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? "Show top three" : "Show more leaders"} <Icon name="chevron" size={16}/>
    </button>}
  </div>;
}
