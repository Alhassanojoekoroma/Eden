"use client";
import { useState } from "react";
import type { Lesson } from "@/lesson/contracts";
import { geometryVisual } from "@/lesson/geometry-visual";

type Props = {
  lesson: Lesson;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
};
const places = [
  "Millions",
  "Hundred-thousands",
  "Ten-thousands",
  "Thousands",
  "Hundreds",
  "Tens",
  "Ones",
];
const short = ["M", "HTh", "TTh", "Th", "H", "T", "O"];
export function Abacus({ lesson, value, onChange, disabled }: Props) {
  if (lesson.widgetType !== "abacus") return null;
  const digits = value || lesson.start;
  const expanded = [...digits].flatMap((digit, i) =>
    digit === "0"
      ? []
      : [(Number(digit) * 10 ** (6 - i)).toLocaleString("en-GB")],
  );
  return (
    <div className="canvas place-board" data-scene="answer-input">
      <div className="place-columns">
        {[...digits].map((d, i) => (
          <label
            key={i}
            data-scene={i === lesson.focus ? "focus-region" : undefined}
          >
            <span aria-hidden="true">{short[i]}</span>
            <span className="bead-rod" aria-hidden="true">
              {Array.from({ length: Number(d) }, (_, j) => (
                <i key={j} />
              ))}
            </span>
            <select
              aria-label={places[i]}
              value={d}
              disabled={disabled}
              onChange={(e) =>
                onChange(
                  digits.slice(0, i) + e.target.value + digits.slice(i + 1),
                )
              }
            >
              {Array.from({ length: 10 }, (_, j) => (
                <option key={j}>{j}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <output>{Number(digits).toLocaleString("en-GB")}</output>
      <small>{expanded.join(" + ") || "0"}</small>
      <button
        type="button"
        className="text-button"
        disabled={disabled}
        onClick={() => onChange("0000000")}
      >
        Clear columns
      </button>
    </div>
  );
}
export function AnswerEntry({ lesson, value, onChange, disabled }: Props) {
  const [inspected, setInspected] = useState("");
  if (lesson.widgetType !== "entry") return null;
  const visual = geometryVisual(lesson);
  const tip = visual?.kind === "straight" ? inspected === "known" ? "This angle is given." : inspected === "partner" ? "Find the angle beside it." : "" :
    inspected === "known" ? "This is the length." : inspected === "partner" ? "This is the width." : "";
  const inspect = (id: string) => setInspected(id);
  const ray = visual?.kind === "straight" ? visual.known * Math.PI / 180 : 0;
  const point = (r: number, angle: number) => [160 + r * Math.cos(angle), 136 - r * Math.sin(angle)];
  const arc = (a: number, b: number, r: number) => `M${point(r,a).join(" ")} A${r} ${r} 0 0 0 ${point(r,b).join(" ")}`;
  return (
    <div className="canvas entry-canvas" data-scene={visual ? undefined : "focus-region"}>
      {visual && <div className="entry-geometry" data-scene="focus-region">
        {visual.kind === "straight" ? <svg viewBox="0 0 320 160" role="img" aria-label="Two adjacent angles on a straight line. One angle is given.">
          <path d="M25 136H295" stroke="currentColor" strokeWidth="2.5"/>
          <path d={`M160 136 L${point(110,ray).join(" ")}`} stroke="currentColor" strokeWidth="2.5"/>
          <g data-scene="geometry.known"><path d={arc(0,ray,38)} fill="none" stroke="var(--accent)" strokeWidth="3"/><text x={point(64,ray/2)[0]} y={point(64,ray/2)[1]} fill="currentColor" textAnchor="middle">{visual.known}°</text></g>
          <g data-scene="geometry.partner"><path d={arc(ray,Math.PI,38)} fill="none" stroke="var(--accent)" strokeDasharray="5 4" strokeWidth="2.5"/><text x={point(65,(ray+Math.PI)/2)[0]} y={point(65,(ray+Math.PI)/2)[1]} fill="currentColor" textAnchor="middle">?</text></g>
        </svg> : <svg viewBox="0 0 320 160" role="img" aria-label="Rectangle with its length and width marked.">
          <rect x="70" y="35" width="175" height="95" rx="2" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2"/>
          <g data-scene="geometry.known"><path d="M70 25H245" stroke="currentColor"/><text x="157" y="17" fill="currentColor" textAnchor="middle">{visual.length} m</text></g>
          <g data-scene="geometry.partner"><path d="M255 35V130" stroke="currentColor"/><text x="280" y="86" fill="currentColor" textAnchor="middle">{visual.width} m</text></g>
        </svg>}
        <div className="word-choices"><button type="button" className="text-button" disabled={disabled} onClick={()=>inspect("known")}>{visual.kind === "straight" ? "Inspect given angle" : "Inspect length"}</button><button type="button" className="text-button" disabled={disabled} onClick={()=>inspect("partner")}>{visual.kind === "straight" ? "Inspect other angle" : "Inspect width"}</button></div>
        {tip && <small role="status">{tip}</small>}
      </div>}
      <label data-scene="answer-input">
        {lesson.label}
        <input
          autoComplete="off"
          maxLength={80}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {lesson.unit && <small>{lesson.unit}</small>}
      </label>
    </div>
  );
}
export function EquationBalance({ lesson, value, onChange, disabled }: Props) {
  const [tip, setTip] = useState("");
  if (lesson.widgetType !== "balance") return null;
  const { coefficient, offset, right } = lesson;
  const divided = value === "subtract,divide";
  return (
    <div className="canvas balance-canvas" data-scene="focus-region">
      <div className="balance-pans" aria-label="Both sides of the equation">
        <strong>
          {divided ? "x" : coefficient + "x" + (value ? "" : " + " + offset)}
        </strong>
        <span>=</span>
        <strong>
          {divided
            ? (right - offset) / coefficient
            : value
              ? right - offset
              : right}
        </strong>
      </div>
      <div className="word-choices" data-scene="answer-input">
        <button
          type="button"
          disabled={disabled || divided}
          onClick={() => {
            setTip("");
            onChange(value ? "subtract,divide" : "subtract");
          }}
        >
          {value
            ? "Divide both sides by " + coefficient
            : "Subtract " + offset + " from both sides"}
        </button>
        {!divided && (
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              setTip(
                "Changing only the left side breaks equality. Apply the same operation to both sides.",
              )
            }
          >
            Change the left side only
          </button>
        )}
        {value && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setTip("");
              onChange("");
            }}
          >
            Reset balance
          </button>
        )}
      </div>
      {tip && <p role="status">{tip}</p>}
    </div>
  );
}
export function StageIcon({ stage }: { stage: string }) {
  const shapes: Record<string, React.ReactNode> = {
    egg: (
      <>
        <path d="M6 24Q12 7 31 12Q25 27 6 24Z" fill="#bed8c3" />
        <ellipse cx="20" cy="12" rx="4" ry="6" />
      </>
    ),
    larva: (
      <>
        {[7, 13, 19, 25].map((x, i) => (
          <circle key={x} cx={x} cy={17 - (i % 2) * 3} r="5" fill="#bed8c3" />
        ))}
      </>
    ),
    pupa: (
      <>
        <path d="M4 6h26M18 6v4" />
        <path d="M16 10q-9 8 1 20q10-9 4-20Z" fill="#d9cca9" />
      </>
    ),
    adult: (
      <>
        <path
          d="M18 16Q0 -2 4 17q0 5 9 4q-7 8-1 8q5 0 6-8q2 8 7 8q5-1-1-8q10 1 9-6q2-15-15 1Z"
          fill="#dfcde5"
        />
        <path d="M18 12v13" />
      </>
    ),
  };
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 36 34"
      fill="white"
      stroke="#494253"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      {shapes[stage]}
    </svg>
  );
}
