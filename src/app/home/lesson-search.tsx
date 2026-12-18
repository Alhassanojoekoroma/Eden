"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/brand";
import styles from "./home.module.css";

type LessonLink = {
  title: string;
  topic: string;
  subject: string;
  href: string;
};

export function LessonSearch({ lessons }: { lessons: LessonLink[] }) {
  const [query,setQuery] = useState("");
  const [open,setOpen] = useState(false);
  const router = useRouter();
  const words = query.toLowerCase().trim().split(/\s+/);
  const matches = query.trim() ? lessons.filter(item => {
    const text = [item.title, item.topic, item.subject].join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  }).slice(0,5) : [];
  const expanded = open && !!query.trim();
  return (
    <form className={styles.search} role="search"
      onSubmit={event => {
        event.preventDefault();
        if (matches[0]) router.push(matches[0].href);
        else setOpen(true);
      }}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.currentTarget.querySelector("input")?.focus();
          setOpen(false);
        }
      }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>
      </svg>
      <input type="search" aria-label="Find a lesson" placeholder="Find a lesson"
        autoComplete="off" maxLength={80} value={query} onFocus={()=>setOpen(true)}
        onChange={event => {setQuery(event.target.value);setOpen(true);}} />
      <button type="submit" aria-label="Open first result" disabled={!matches.length}>
        <Icon name="chevron" size={18}/>
      </button>
      {expanded && <div className={styles.matches}>
        {matches.length ? matches.map(item =>
          <Link href={item.href} key={item.href} prefetch={false}>
            <strong>{item.title}</strong>
            <small>{item.subject} · {item.topic}</small>
          </Link>
        ) : <p role="status">No lessons match. Try a subject or a shorter topic.</p>}
      </div>}
    </form>
  );
}
