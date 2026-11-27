"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { RoadNode } from "@/server/roadmap";
import { SubjectArt } from "./study-art";
import { Icon } from "./brand";
import { Launch } from "./launch";
export function Roadmap({
  track,
  subject,
  nodes,
  requested,
  after,
}: {
  track: string;
  subject: { name: string; code: string };
  nodes: RoadNode[];
  requested?: string;
  after?: string;
}) {
  const finished = nodes.find((n) => n.id === after);
  const nextInTopic =
    finished &&
    nodes.find(
      (n) =>
        n.topicId === finished.topicId &&
        n.id !== after &&
        !n.locked &&
        n.state !== "completed",
    );
  const first =
    nodes.find(
      (n) => n.id === requested || n.id.replace(/-v\d+$/, "") === requested,
    ) ||
    nextInTopic ||
    (after &&
      nodes.find(
        (n) => n.id !== after && !n.locked && n.state !== "completed",
      )) ||
    nodes.find((n) => n.activeId) ||
    nodes.find((n) => n.state === "current") ||
    nodes[0];
  const lessonCount = nodes.filter((n) => n.id.startsWith("course-")).length;
  const [picked, select] = useState<string>();
  const selected = picked ?? first?.id;
  const active = nodes.find((n) => n.id === selected);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    const i = nodes.findIndex((n) => n.id === first?.id);
    if (i > 1 || (i >= 0 && (requested || after)))
      refs.current[i]?.scrollIntoView({
        block: "nearest",
        behavior: "instant",
      });
  }, [nodes, first?.id, requested, after]);
  return (
    <>
      <Link href="/subjects" className="back-link">
        ‹ Subjects
      </Link>
      <div className="path-layout">
        <aside className="subject-summary">
          <SubjectArt subject={subject.code} size={105} />
          <p className="eyebrow">{track}</p>
          <h1>{subject.name}</h1>
          <p>
            {lessonCount} {lessonCount === 1 ? "lesson" : "lessons"} ·{" "}
            {nodes.length - lessonCount} short activities ·{" "}
            {nodes.filter((n) => n.state === "completed").length} completed
          </p>
          <progress
            aria-label="Subject progress"
            max={nodes.length || 1}
            value={nodes.filter((n) => n.state === "completed").length}
          />
          <small>Original preview pathway</small>
        </aside>
        <section className="path-column" aria-label="Learning roadmap">
          {nodes.map((n, i) => (
            <div className="path-row" key={n.id}>
              <button
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                aria-pressed={n.id === selected}
                className={"path-node " + n.state}
                data-state={n.state}
                onClick={() => select(n.id)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault();
                    const next = Math.min(
                      nodes.length - 1,
                      Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)),
                    );
                    refs.current[next]?.focus();
                    select(nodes[next].id);
                  }
                }}
              >
                <span className="node-mark">
                  {n.state === "completed" ? <Icon name="check" /> : i + 1}
                </span>
                <span>
                  <small>
                    {n.state === "completed"
                      ? "Completed"
                      : n.activeId
                        ? "In progress"
                        : n.state === "current"
                          ? "Current step"
                          : n.locked
                            ? "Locked"
                            : "Upcoming · available"}
                  </small>
                  <strong>{n.title}</strong>
                  {n.module && <small>{n.module}</small>}
                </span>
              </button>
              {active?.id === n.id && (
                <div className="node-preview">
                  <p>{n.prompt}</p>
                  {n.locked ? (
                    <small>
                      Finish the preceding lesson in this topic, or return to
                      this exam track in preferences.
                    </small>
                  ) : n.activeId ? (
                    <Link className="button" href={"/lesson/" + n.activeId}>
                      Continue
                    </Link>
                  ) : (
                    <Launch
                      key={n.id}
                      versionId={n.id}
                      label={
                        n.state === "completed" ? "Practise again" : "Start"
                      }
                    />
                  )}{" "}
                  {n.completedId && (
                    <Link
                      className="subtle-link"
                      href={"/lesson/" + n.completedId}
                    >
                      Review result
                    </Link>
                  )}
                </div>
              )}
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
