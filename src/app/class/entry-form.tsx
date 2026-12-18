"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import type { ClassResult } from "@/tutor/ClassBoard";
import { LEVELS, type Lesson } from "@/tutor/board";
import { chooseFractionTopic, fractionPath } from "@/tutor/fraction-path";
import { findLesson, LESSONS, lessonById } from "@/tutor/lessons";
import { SUBJECTS, subjectOf } from "@/tutor/subjects";
import { saveClassProgress, type BoardAnswer, type ClassRun } from "./progress";
import { classHref, type ClassChoice } from "./selection";
import styles from "@/components/study-sections.module.css";

const ClassBoard = dynamic(() => import("@/tutor/ClassBoard").then((module) => module.ClassBoard), { ssr: false });

const lessonButtons: Record<string, string> = {
  "maths-adding-fractions": "Add fractions",
  "maths-decimal-place-value": "Read decimal places",
  "maths-algebra-intro": "Solve for x",
  "maths-simultaneous": "Solve simultaneous equations",
  "chem-separating-mixtures": "Separate mixtures",
  "english-subject-verb": "Practise verb agreement",
};

function match(choice: ClassChoice) {
  if (subjectOf(choice.subject).id === "math" && chooseFractionTopic(choice.topic)) return null;
  return findLesson(choice.level, choice.subject, choice.topic, { exactClass: true });
}

export function ClassEntry({ initial, autoStart, owner }: { initial: ClassChoice; autoStart: boolean; owner: string }) {
  const [choice, setChoice] = useState(initial);
  const [choosing, setChoosing] = useState(autoStart && subjectOf(initial.subject).id === "math" && chooseFractionTopic(initial.topic));
  const [lesson, setLesson] = useState<Lesson | null>(() => autoStart ? match(initial) : null);
  const [searched, setSearched] = useState(autoStart);
  const [failed, setFailed] = useState(false);
  const current = useRef<ClassRun | null>(null);
  const pending = useRef(new Map<string, ClassRun>());
  const saving = useRef(false);
  const router = useRouter();
  const storageKey = "eden.class.pending.v5." + owner;
  const remember = useCallback(() => {
    try {
      if (pending.current.size) sessionStorage.setItem(storageKey, JSON.stringify([...pending.current.values()]));
      else sessionStorage.removeItem(storageKey);
    } catch { /* Saving to the server also works without browser storage. */ }
  }, [storageKey]);
  const flush = useCallback(async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      for (const [key, snapshot] of pending.current) {
        await saveClassProgress(owner, snapshot);
        if (pending.current.get(key) === snapshot) pending.current.delete(key);
        else { // A newer answer arrived during the save. Put it at the end of the queue.
          const latest = pending.current.get(key)!;
          pending.current.delete(key);
          pending.current.set(key, latest);
        }
        remember();
      }
      setFailed(false);
    } catch { setFailed(true); }
    finally { saving.current = false; }
  }, [owner, remember]);
  useEffect(() => {
    try {
      const held: ClassRun[] = JSON.parse(sessionStorage.getItem(storageKey) || "[]");
      for (const run of held) if (run?.runId) pending.current.set(run.runId, run);
    } catch { /* Storage may be unavailable. */ }
    if (pending.current.size) queueMicrotask(() => void flush());
  }, [storageKey, flush]);

  function queue(run: ClassRun) {
    current.current = run;
    pending.current.set(run.runId, run);
    remember();
    void flush();
  }
  function answer(event: BoardAnswer) {
    const first = lesson?.steps.find((step) => step.do === "ask");
    const run = first?.id === event.askId && event.attempts === 1
      ? { runId: crypto.randomUUID(), lessonId: event.lessonId, answers: [] }
      : current.current;
    if (!run) return;
    queue({ ...run, answers: [...run.answers, event] });
  }
  function finish(result: ClassResult) {
    if (current.current) queue({ ...current.current, finish: result });
  }
  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearched(true);
    current.current = null;
    setChoosing(subjectOf(choice.subject).id === "math" && chooseFractionTopic(choice.topic));
    setLesson(match(choice));
  }
  function open(saved: Lesson) {
    current.current = null;
    if (!choosing) setChoice({ level: saved.level, subject: saved.subject, topic: saved.topic });
    setLesson(saved);
  }
  function exit() {
    setLesson(null);
    setSearched(false);
    if (autoStart && !choosing) router.replace(classHref("/class", choice));
  }

  const available = LESSONS.filter((item) => item.level === choice.level && subjectOf(item.subject).id === subjectOf(choice.subject).id);
  const levelLessons = LESSONS.filter(item => item.level === choice.level);
  const suggestions = available.length ? available : levelLessons;
  const pathwayIndex = fractionPath.findIndex(item => item.id === lesson?.id);
  const following = pathwayIndex >= 0 ? fractionPath[pathwayIndex + 1] : undefined;
  const nextLesson = following && lessonById(following.id);

  return (
    <>
      {failed && <div role="alert">Progress not saved. <button type="button" className="outline-button" onClick={() => void flush()}>Retry</button></div>}
      {lesson ? <ClassBoard key={lesson.id} lesson={lesson} onAnswer={answer} onFinish={finish} onExit={exit}
        nextLesson={nextLesson ? { title: nextLesson.title, open: () => open(nextLesson) } : undefined} /> : choosing ? (
        <section className={styles.topicPicker} aria-labelledby="fraction-choice">
          <button type="button" className="text-button" onClick={() => {
            setChoosing(false); setSearched(false);
            if (autoStart) router.replace(classHref("/class", choice));
          }}>← Change topic</button>
          <h1 id="fraction-choice">What do you want to learn about fractions?</h1>
          <p>Primary 5 foundations · Each lesson includes a worked example and two questions.</p>
          <div>{fractionPath.map(({id, title, detail}) =>
            <button type="button" key={id} onClick={() => open(lessonById(id)!)}>
              <strong>{title}</strong><span>{detail}</span><span aria-hidden="true">→</span>
            </button>)}</div>
        </section>
      ) : (
        <>
          <h1>Class</h1>
          <div className={styles.tools + " " + styles.classEntry}>
            <form className={styles.formCard} onSubmit={start}>
              <div className={styles.formRow}>
                <label className={styles.field}>Level
                  <select name="level" value={choice.level} onChange={(e) => {setSearched(false); setChoice({ ...choice, level: e.target.value });}}>
                    {LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
                  </select>
                </label>
                <label className={styles.field}>Subject
                  <select name="subject" value={choice.subject} onChange={(e) => {setSearched(false); setChoice({ ...choice, subject: e.target.value });}}>
                    {SUBJECTS.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                  </select>
                </label>
              </div>
              <label className={styles.field}>Topic
                <input name="topic" maxLength={120} required value={choice.topic} placeholder="What do you want to learn?"
                  onChange={(e) => {setSearched(false); setChoice({ ...choice, topic: e.target.value });}} />
              </label>
              <button type="submit" className={"button " + styles.start}>Start</button>
            </form>
            <section aria-label="Available lessons" className={styles.panel}>
              <h2>Lessons for {LEVELS.find(l => l.id === choice.level)?.label}</h2>
              {searched && <p role="status">No live lesson matches that topic for {LEVELS.find(l => l.id === choice.level)?.label}. Choose a lesson below or search the exercise library.</p>}
              {searched && choice.topic.trim() && <a className="subtle-link" href={classHref("/class/board", choice)}>Search the exercise library</a>}
              <div className={styles.actions}>
                {subjectOf(choice.subject).id === "math" && <button type="button" className="outline-button" onClick={() => setChoosing(true)}>Fractions<small className={styles.lessonSubject}>Choose a starting point</small></button>}
                {suggestions.filter(item => !fractionPath.some(f => f.id === item.id)).map((item) => <button key={item.id} type="button" className="outline-button" onClick={() => open(item)}>{lessonButtons[item.id] ?? item.title}<small className={styles.lessonSubject}>{item.subject}</small></button>)}
              </div>
            </section>
          </div>
        </>
      )}
    </>
  );
}
