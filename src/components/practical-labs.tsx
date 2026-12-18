"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChemLab } from "@/tutor/ChemLab";
import { LAB_TASKS } from "@/tutor/chem";
import { buildPartQuestion, SpecimenViewer } from "@/tutor/Specimen";
import { partTutorId, SPECIMENS } from "@/tutor/specimens";
import { SubjectBadge } from "@/tutor/SubjectBadge";
import { subjectOf } from "@/tutor/subjects";
import { useTutor } from "@/tutor/TutorProvider";
import styles from "./study-sections.module.css";

type Lab = "chemistry" | "biology";
const labs: Lab[] = ["chemistry", "biology"];

function Chemistry({ index, select }: { index: number; select: (index: number) => void }) {
  const tutor = useTutor();
  const task = LAB_TASKS[index];
  const [solved, setSolved] = useState(false);
  useEffect(() => () => tutor.stop(), [tutor]);
  return (
    <>
      <div className={styles.panelHeading}>
        <h2>Chemistry lab</h2>
        <SubjectBadge subject="Chemistry" kind="practical" showName />
      </div>
      <label className={styles.labSelect}>
        Experiment
        <select aria-label="Experiment" value={index} onChange={(e) => select(Number(e.target.value))}>
          {LAB_TASKS.map((item, i) => <option value={i} key={item.id}>{i + 1}. {item.prompt}</option>)}
        </select>
      </label>
      <p data-tutor-id="lab.task" data-testid="lab-prompt">{task.prompt}</p>
      <div className={styles.labWidget}>
        <ChemLab task={task}
          onAdd={(id) => {
            if (!solved) void tutor.play([{ say: "You added " + id + ". Watch the beaker.", actions: [{ a: "point", target: "lab.beaker" }] }]);
          }}
          onGoal={(goal) => {
            setSolved(true);
            void tutor.play([
              { say: goal.success, mood: "celebrating", actions: [{ a: "sparkle", target: "lab.beaker" }] },
              { say: goal.explain },
            ]);
          }}
        />
      </div>
      {solved && (
        <div className={styles.feedback} role="status">
          <strong>{task.success}</strong>
          <p>{task.explain}</p>
        </div>
      )}
      <div className={styles.actions}>
        <button type="button" className="outline-button" onClick={() => void tutor.play([
          { say: task.hint, actions: [{ a: "point", target: "lab.shelf" }] },
        ])}>Hint from Eden</button>
        {solved && index + 1 < LAB_TASKS.length && (
          <button type="button" className="button" onClick={() => select(index + 1)}>Next experiment</button>
        )}
      </div>
    </>
  );
}

function Biology() {
  const tutor = useTutor();
  const [specimenId, setSpecimenId] = useState(SPECIMENS[0].id);
  const [mode, setMode] = useState<"explore" | "quiz">("explore");
  const [partIndex, setPartIndex] = useState(0);
  const specimen = SPECIMENS.find((item) => item.id === specimenId)!;
  const target = specimen.parts[partIndex % specimen.parts.length].id;
  const question = useMemo(() => buildPartQuestion(specimenId, target), [specimenId, target]);
  useEffect(() => {
    if (mode === "quiz") void tutor.startQuestion(question);
    return () => tutor.stop();
  }, [mode, question, tutor]);

  return (
    <>
      <div className={styles.panelHeading}>
        <h2>Biology microscope</h2>
        <SubjectBadge subject="Biology" kind="practical" showName />
      </div>
      <div className={styles.switcher} role="group" aria-label="Microscope mode">
        <button type="button" aria-pressed={mode === "explore"} onClick={() => setMode("explore")}>Explore</button>
        <button type="button" aria-pressed={mode === "quiz"} onClick={() => { setPartIndex(0); setMode("quiz"); }}>Quiz me</button>
      </div>
      {mode === "quiz" && <p aria-live="polite">{question.speak}</p>}
      <div className={styles.labWidget}>
        <SpecimenViewer specimenId={specimenId} mode={mode}
          onSpecimenChange={(id) => { setSpecimenId(id); setPartIndex(0); }}
          onPick={(id) => {
            if (mode === "quiz") void tutor.submitResult(question, {
              correct: id === target, optionId: id, targetId: partTutorId(specimenId, id),
            });
          }}
        />
      </div>
      {mode === "quiz" && <div className={styles.actions}>
        <button type="button" className="outline-button" onClick={() => setPartIndex((n) => n + 1)}>Next part</button>
      </div>}
    </>
  );
}

export function PracticalLabs({ initialLab, subjectPage = false }: { initialLab: Lab; subjectPage?: boolean }) {
  const [active, setActive] = useState(initialLab);
  const [index, select] = useState(0);
  function openLab(lab: Lab) {
    setActive(lab);
    const url = new URL(window.location.href);
    url.searchParams.set("lab", lab);
    window.history.replaceState(null, "", url);
  }
  if (subjectPage) return (
    <div className={styles.tools}>
      <nav className={styles.switcher} aria-label="Science practicals">
        {([...labs, "physics"] as const).map((lab) => (
          <Link key={lab} className={styles.tabLink} href={"/practice/" + lab}
            aria-current={initialLab === lab ? "page" : undefined}>
            {subjectOf(lab).name}
          </Link>
        ))}
      </nav>
      <section className={styles.panel} aria-label={subjectOf(initialLab).name + " practical"}>
        {initialLab === "chemistry" ? <Chemistry key={index} index={index} select={select} /> : <Biology />}
      </section>
    </div>
  );
  return (
    <div className={styles.tools}>
      <div className={styles.switcher} role="tablist" aria-label="Science practicals"
        onKeyDown={(event) => {
          let next: Lab;
          if (event.key === "Home") next = "chemistry";
          else if (event.key === "End") next = "biology";
          else if (event.key === "ArrowLeft" || event.key === "ArrowRight") next = active === "biology" ? "chemistry" : "biology";
          else return;
          event.preventDefault();
          openLab(next);
          event.currentTarget.querySelector<HTMLButtonElement>("#tab-" + next)?.focus();
        }}>
        {labs.map((lab) => (
          <button key={lab} id={"tab-" + lab} type="button" role="tab"
            aria-selected={active === lab} aria-controls={"panel-" + lab}
            tabIndex={active === lab ? 0 : -1} onClick={() => openLab(lab)}>
            {subjectOf(lab).name}
          </button>
        ))}
      </div>
      {labs.map((lab) => (
        <section key={lab} id={"panel-" + lab} role="tabpanel" aria-labelledby={"tab-" + lab}
          className={active === lab ? styles.panel : undefined} hidden={active !== lab}>
          {active === lab && (lab === "chemistry" ? <Chemistry key={index} index={index} select={select} /> : <Biology />)}
        </section>
      ))}
    </div>
  );
}
