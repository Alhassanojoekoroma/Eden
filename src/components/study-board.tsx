"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useTutor, useTutorState } from "@/tutor";
import type { BoardLesson, BoardVisual } from "@/lesson/study-board";
import { Icon } from "./brand";
import styles from "./study-board.module.css";

const center = { x: 118, y: 93 };
const radius = 68;

function pointAt(angle: number, distance: number) {
  const radians = (angle * Math.PI) / 180;
  return { x: center.x + Math.cos(radians) * distance, y: center.y + Math.sin(radians) * distance };
}

// Geometry stays in the same SVG coordinate space as the example, even after rotation.
function ExamplePointer({ path }: { path: string }) {
  return <g aria-hidden="true" className={styles.examplePointer}>
    <path d="M0 0 3 18 8 12 16 10Z" fill="#5b3fd6" stroke="white" strokeWidth="1.6" strokeLinejoin="round"/>
    <animateMotion path={path} dur="1.8s" repeatCount="1" fill="freeze"/>
  </g>;
}

export function StudyBoardVisual({ visual }: { visual: BoardVisual }) {
  const titleId = useId();
  const { phase } = visual;
  if (visual.kind === "fraction-strip") {
    const cellWidth = 25;
    const stripWidth = visual.parts * cellWidth;
    const x = (284 - stripWidth) / 2;
    const shaded = visual.shaded;
    const title = phase === "whole" ? `One whole divided into ${visual.parts} equal parts.` :
      `${shaded} of ${visual.parts} equal parts shaded${visual.notation ? ", the same as " + visual.notation : ""}.`;
    return (
      <figure className={styles.visual} data-testid="study-board-visual" data-phase={phase} data-figure="fraction-strip">
        <svg viewBox="0 0 284 114" role="img" aria-labelledby={titleId}>
          <title id={titleId}>{title}</title>
          {Array.from({ length: visual.parts }, (_, i) => (
            <rect key={i} className={styles.fractionPart} data-part={i < shaded ? "shaded" : "empty"}
              x={x + i * cellWidth + 1} y="23" width={cellWidth - 2} height="34" rx="4" />
          ))}
          <path className={styles.fractionBracket} d={`M ${x} 64 v8 h ${stripWidth} v -8`} />
          <text className={styles.fractionLabel} x="142" y="96" textAnchor="middle">
            {phase === "whole" ? `${visual.parts} equal parts` : visual.notation ? `${shaded}/${visual.parts} = ${visual.notation}` : `${shaded} of ${visual.parts} shaded`}
          </text>
          <ExamplePointer path={phase === "equivalent" ? `M${x + shaded * cellWidth} 48 Q230 50 195 84`
            : `M${x} 46 L${x + (shaded || visual.parts)*cellWidth - 10} 46`} />
        </svg>
      </figure>
    );
  }

  const angles = "angles" in visual ? visual.angles : undefined;
  const target = angles && pointAt(270 - angles[3]/2, radius*.87);
  const sweep = angles && pointAt(270 - angles[3], radius);
  const path = phase === "remainder" && target ? `M210 146 Q135 77 ${target.x} ${target.y}`
    : phase === "known" && sweep ? `M118 25 A68 68 0 1 1 ${sweep.x} ${sweep.y}`
    : "M118 25 A68 68 0 1 1 117.99 25";
  const title = phase === "rule" ? "One full turn around a point equals 360 degrees." :
    phase === "apply" ? "Use the same 360-degree rule on your own diagram." :
    angles && (phase === "known"
      ? "Worked example: " + angles.slice(0, 3).join(", ") + " degrees. The remaining angle is unknown."
      : "Worked example: the remaining angle is " + angles[3] + " degrees.");
  return (
    <figure className={styles.visual} data-testid="study-board-visual" data-phase={phase} data-figure="full-turn">
      <svg viewBox="0 0 236 186" role="img" aria-labelledby={titleId}>
        <title id={titleId}>{title}</title>
        {!angles ? (
          <g className={styles.fullTurn}>
            <circle className={styles.turnOutline} cx={center.x} cy={center.y} r={radius} pathLength="100" transform="rotate(-90 118 93)" />
            <text className={styles.turnLabel} x={center.x} y={center.y} textAnchor="middle" dominantBaseline="middle">360°</text>
            {phase === "rule" && <circle className={styles.turnStart} cx={center.x} cy={center.y - radius} r="5" />}
          </g>
        ) : (
          <>
            {angles.map((angle, index) => {
              const start = angles.slice(0, index).reduce((sum, part) => sum + part, -90);
              const from = pointAt(start, radius), to = pointAt(start + angle, radius);
              const label = pointAt(start + angle / 2, radius * 0.68);
              const last = index === angles.length - 1;
              const state = last ? (phase === "remainder" ? "revealed" : "unknown") : (phase === "known" ? "known" : "context");
              return (
                <g key={index} data-angle-state={state}>
                  <path className={styles.wedge} d={`M ${center.x} ${center.y} L ${from.x} ${from.y} A ${radius} ${radius} 0 ${angle > 180 ? 1 : 0} 1 ${to.x} ${to.y} Z`} />
                  <text className={styles.angleLabel} x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle">
                    {state === "unknown" ? "?" : angle + "°"}
                  </text>
                </g>
              );
            })}
            <circle className={styles.vertex} cx={center.x} cy={center.y} r="3" />
          </>
        )}
        <ExamplePointer path={path}/>
      </svg>
    </figure>
  );
}

export function StudyBoard({ board, subject, close }: { board: BoardLesson; subject: string; close: () => void }) {
  const tutor = useTutor();
  const { voiceEnabled, paused } = useTutorState();
  const currentStep = useRef<HTMLLIElement>(null);
  const diagram = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const playbackState = useRef({ generation: 0, paused: false });
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [readIndex, setReadIndex] = useState(-1);
  const end = board.steps.length - 1;
  const active = board.steps[index];
  const visualLesson = board.steps.some((step) => step.visual);
  useEffect(() => {
    const node = dialog.current;
    const playback = playbackState.current;
    node?.showModal();
    return () => {
      playback.generation++;
      node?.close();
      tutor.stop();
      if (playback.paused) tutor.voice.resume();
      playback.paused = false;
    };
  }, [tutor]);

  useEffect(() => { (active.visual ? diagram.current : currentStep.current)?.scrollIntoView({ block: "nearest" }); }, [active]);

  function stop() {
    playbackState.current.generation++;
    setPlaying(false);
    tutor.stop();
    if (playbackState.current.paused) tutor.voice.resume();
    playbackState.current.paused = false;
  }
  function move(next: number) {
    stop();
    setIndex(next);
  }
  async function readStep() {
    const playback = playbackState.current;
    if (playing) {
      if (playback.paused) tutor.voice.resume();
      else tutor.voice.pause();
      playback.paused = !playback.paused;
      return;
    }
    if (paused) tutor.voice.resume();
    const run = ++playback.generation;
    setPlaying(true);
    await tutor.play([{ say: active.text, mood: "speaking" }], { keepScreen: true });
    if (run !== playback.generation) return;
    if (playback.paused) tutor.voice.resume();
    playback.paused = false;
    setPlaying(false);
    setReadIndex(index);
  }
  return (
    <dialog className={styles.dialog} ref={dialog} aria-labelledby="study-board-title" onCancel={(event) => { event.preventDefault(); close(); }}>
      <div className={styles.header}>
        <div><p className="eyebrow">{subject}</p><h2 id="study-board-title">Study Board</h2></div>
        <button type="button" className="text-button" aria-label="Close Study Board" onClick={close}><Icon name="close" /></button>
      </div>
      <p className={styles.source}>{board.label}</p>
      <div className={styles.question}>
        <strong>Your question</strong><p>{board.prompt}</p>
        {board.passage && <details><summary>Read the lesson passage</summary><p>{board.passage}</p></details>}
      </div>
      {active.visual && <div ref={diagram}><StudyBoardVisual key={active.visual.phase} visual={active.visual} /></div>}
      <ol className={styles.board} aria-label="Steps on the study board">
        {board.steps.slice(0, index + 1).map((step, i) =>
          <li key={i} data-has-visual={!!step.visual} ref={index === i ? currentStep : undefined} className={styles.step} data-current={index === i ? "true" : undefined}>
            <div className={styles.stepNumber} aria-hidden="true">{i + 1}</div>
            <div>
              <h3>{step.title}</h3>
              <div hidden={visualLesson && index !== i}>
                {step.writing && <p className={styles.writing}>{step.writing}</p>}
                <p>{step.text}</p>
              </div>
            </div>
          </li>,
        )}
      </ol>
      <p role="status" className={styles.position}>Step {index + 1} of {end + 1}: {active.title}</p>
      <div className={styles.actions}>
        <button type="button" className="text-button" onClick={() => move(index - 1)} disabled={index === 0}>Back a step</button>
        {voiceEnabled && <button type="button" className="text-button" onClick={() => void readStep()} aria-pressed={playing && !paused}><Icon name={playing && !paused ? "pause" : "sound"} />{playing ? (paused ? "Resume reading" : "Pause reading") : readIndex === index ? "Replay this step" : "Read this step"}</button>}
        {index < end
          ? <button type="button" className="button" onClick={() => move(index + 1)}>Next step</button>
          : <button type="button" className="button" onClick={close}>Back to the question</button>}
      </div>
    </dialog>
  );
}
