"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useTutor } from "@/tutor";
import { learningRequest } from "@/tutor/learning-request";
import type { BoardLesson } from "@/lesson/study-board";
import { Icon } from "./brand";
import { StudyBoardVisual } from "./study-board";
import styles from "./study-board.module.css";

function boardPrompt(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

function explainStep(step: BoardLesson["steps"][number]) {
  const visual = step.visual;
  if (visual?.kind === "fraction-strip") {
    if (visual.phase === "whole") return "Point to each equal box once. The bottom number is the count of every box, even when none are shaded.";
    if (visual.phase === "shade") return "First count all the boxes. Then count only the filled boxes. The filled count goes on top; the total goes underneath.";
    return "The shaded part has not changed. The fraction and the decimal are two ways to name that same amount.";
  }
  if (visual?.kind === "full-turn") {
    if (visual.phase === "known") return "Add the labelled wedges first. Leave out the wedge with the question mark because its size is what we are finding.";
    if (visual.phase === "remainder") return "The known wedges cover part of the circle. Subtract what they cover from the full turn to find the space left over.";
    return "Trace the circle once from its starting point. A single trip around the point is a full turn.";
  }
  return step.text;
}

export function ClassStudyBoard({ board }: { board: BoardLesson }) {
  const tutor = useTutor();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const current = board.steps[index];
  const next = board.steps[index + 1];
  const answerGate = next?.title.startsWith("Worked answer") ?? false;

  useEffect(() => {
    if (!playing || !current) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const started = performance.now();
    const readingTime = Math.max(2400, current.text.trim().split(/\s+/).length * 400);
    void tutor.play([{ say: current.text, mood: "speaking", holdMs: 0 }], { caption: false }).then((result) => {
      if (!active) return;
      if (result === "cancelled") { setPlaying(false); return; }
      timer = setTimeout(() => {
        if (!active) return;
        if (!next || answerGate) setPlaying(false);
        else setIndex((position) => position + 1);
      }, Math.max(0, readingTime - (performance.now() - started)) + 450);
    });
    return () => { active = false; clearTimeout(timer); };
  }, [playing, current, next, answerGate, tutor]);
  useEffect(() => () => tutor.stop(), [tutor]);

  function move(destination: number) {
    setIndex(destination);
    setPlaying(true);
  }

  const onBoardQuestion = useEffectEvent(async (question: string, signal?: AbortSignal) => {
    if (signal?.aborted) return;
    const request = boardPrompt(question);
    const intent = learningRequest(question);
    const negated = /\b(?:don t|do not|not now|stop)\b/.test(request);
    const forward = !negated && (intent === "next" || /^(?:please )?(?:next|next step|go to the next step|continue|continue to the next step|go on|move on|move to the next step)(?: please)?$/.test(request));
    const backward = !negated && (intent === "back" || /^(?:please )?(?:back|go back|previous|previous step|go back a step|back a step)(?: please)?$/.test(request));
    const asksForAnswer = /\b(?:show|give|tell|reveal)\b.*\b(?:answer|solution)\b/.test(request);
    const slow = /\b(?:slower|slow down|slowly|more slowly)\b/.test(request);
    const resume = playing;
    let destination = index;
    setPlaying(false);
    let reply: string;
    if (forward && next && !next.title.startsWith("Worked answer")) {
      destination = index + 1;
      setIndex(destination);
      reply = next.text;
    } else if (backward && index > 0) {
      const previous = board.steps[index - 1];
      destination = index - 1;
      setIndex(destination);
      reply = previous.text;
    } else if (next?.title.startsWith("Worked answer") && (forward || asksForAnswer)) {
      reply = "Try the example first. When you're ready, use Show worked answer on the board.";
    } else if (forward && !next) {
      reply = "You're on the last step. You can replay the explanation.";
    } else if (backward) {
      reply = "You're on the first step. " + current.text;
    } else if (asksForAnswer && !current.title.startsWith("Worked answer")) {
      reply = "Let's work through the steps before looking at the answer. " + explainStep(current);
    } else if (intent === "question") {
      reply = board.prompt;
    } else if (intent === "check") {
      reply = "This board teaches the method. To check your own answer, open an exercise in the question bank.";
    } else if (intent === "coach" && /^(?:i.m stuck|i.m confused|i don.t understand|a hint|help me|why)[.!? ]*$/i.test(question.trim())) {
      reply = explainStep(current);
    } else {
      if (!slow && intent !== "repeat") {
        await tutor.guide.discuss(question, { topic: board.prompt.slice(0, 140) }, signal);
        if (resume && !signal?.aborted && next && !next.title.startsWith("Worked answer")) setPlaying(true);
        return;
      }
      reply = current.text;
    }
    if (signal?.aborted) return;
    const sentences = slow ? reply.match(/[^.!?]+(?:[.!?]+|$)/g)?.map((part) => part.trim()).filter(Boolean) ?? [reply] : [reply];
    await tutor.play(sentences.map((say) => ({ say, mood: "speaking", holdMs: slow ? 850 : 350 })), { keepScreen: true });
    if (resume && !signal?.aborted && board.steps[destination + 1] && !board.steps[destination + 1].title.startsWith("Worked answer")) setPlaying(true);
  });
  useEffect(() => tutor.guide.setLearningHandler((question, _context, options) => onBoardQuestion(question, options.signal)), [tutor]);

  return (
    <div>
      <div className={styles.question}>
        <p className={styles.position}>Practice question</p>
        <h2 className={styles.questionHeading}>{board.prompt}</h2>
        {board.passage && <details><summary>Read the passage</summary><p>{board.passage}</p></details>}
      </div>
      {current.visual && <StudyBoardVisual key={current.visual.phase} visual={current.visual} />}
      <ol className={styles.board} aria-label="Class board steps">
        {board.steps.slice(0, index + 1).map((step, i) => (
          <li key={i} data-has-visual={!!step.visual} className={styles.step} data-current={i === index ? "true" : undefined}>
            <span aria-hidden="true" className={styles.stepNumber}>{i + 1}</span>
            <div>
              <h3>{step.title}</h3>
              {i === index && step.writing && <p className={styles.writing}>{step.writing}</p>}
              {i === index && <p>{step.text}</p>}
            </div>
          </li>
        ))}
      </ol>
      <p role="status" className={styles.position}>Step {index + 1} of {board.steps.length}: {current.title}</p>
      <div className={styles.actions}>
        {index > 0 && <button type="button" className="text-button" onClick={() => {
          tutor.stop(); setPlaying(false); setIndex(index - 1);
        }}>Back a step</button>}
        {playing && <button type="button" className="text-button" onClick={() => { setPlaying(false); tutor.stop(); }}>
          <Icon name="pause" />Pause explanation
        </button>}
        {!playing && next && !answerGate && <button type="button" className="button" onClick={() => setIndex(index + 1)}>Next step</button>}
        {!playing && next && !answerGate && <button type="button" className="text-button" onClick={() => setPlaying(true)}>Resume explanation</button>}
        {!playing && answerGate && <button type="button" className="button" onClick={() => move(index + 1)}>Show worked answer</button>}
        {!playing && !next && <button type="button" className="outline-button" onClick={() => move(0)}>Replay explanation</button>}
      </div>
    </div>
  );
}
