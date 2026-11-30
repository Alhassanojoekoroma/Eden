"use client";
import { useState, type ReactNode } from "react";
import type { Lesson } from "@/lesson/contracts";
import { StageIcon } from "./study-widgets";
type Place = (zone: string, token: string) => void;
type Base = {
  lesson: Lesson;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
};
export function Token({
  token,
  selected,
  disabled,
  place,
  choose,
  children,
  label,
}: {
  token: string;
  selected?: boolean;
  disabled: boolean;
  place: Place;
  choose: () => void;
  children: ReactNode;
  label?: string;
}) {
  return (
    <button
      type="button"
      draggable={!disabled}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={label}
      onClick={choose}
      onDragStart={(e) => {
        e.dataTransfer.setData("application/x-eden-word", token);
        e.dataTransfer.effectAllowed = "move";
      }}
      onTouchEnd={(e) => {
        const p = e.changedTouches[0];
        const zone = document
          .elementFromPoint(p.clientX, p.clientY)
          ?.closest<HTMLElement>("[data-eden-drop]");
        if (zone && e.currentTarget.closest("form,main")?.contains(zone)) {
          e.preventDefault();
          place(zone.dataset.edenDrop!, token);
        }
      }}
    >
      {children}
    </button>
  );
}
export function Drop({
  zone,
  place,
  children,
  className,
  scene,
}: {
  zone: string;
  place: Place;
  children: ReactNode;
  className?: string;
  scene?: string;
}) {
  return (
    <div
      data-eden-drop={zone}
      data-scene={scene}
      className={className}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        place(zone, e.dataTransfer.getData("application/x-eden-word"));
      }}
    >
      {children}
    </div>
  );
}
export function ClozeWords({ lesson, value, onChange, disabled }: Base) {
  if (lesson.widgetType !== "cloze") return null;
  const place: Place = (zone, token) => {
    if (!disabled && zone === "word" && lesson.options.includes(token))
      onChange(token);
  };
  return (
    <>
      <div className="canvas cloze-canvas">
        <div className="sentence">
          {lesson.subjectText
            ? lesson.before.slice(0, -lesson.subjectText.length)
            : ""}
          <span
            className={lesson.subjectText ? "named-subject" : undefined}
            data-scene="subject-word"
          >
            {lesson.subjectText || lesson.before}
          </span>{" "}
          <Drop
            zone="word"
            scene="word-slot"
            className="word-slot drop-word"
            place={place}
          >
            <span aria-label="Word in the gap">{value || "___"}</span>
          </Drop>{" "}
          <span data-scene="time-clue">{lesson.after}</span>
        </div>
      </div>
      <div
        data-scene="answer-input"
        role="group"
        aria-label="Answer choices"
        className="word-choices"
      >
        {lesson.options.map((option) => (
          <Token
            key={option}
            token={option}
            selected={value === option}
            disabled={disabled}
            place={place}
            choose={() => place("word", option)}
          >
            {option}
          </Token>
        ))}
      </div>
    </>
  );
}
export function WordSequence({ lesson, value, onChange, disabled }: Base) {
  if (lesson.widgetType !== "sequence") return null;
  const selected = value ? value.split(",") : [];
  const place: Place = (zone, token) => {
    if (disabled || !/^\d$/.test(token) || !lesson.tokens[Number(token)])
      return;
    const ordered = selected.filter((i) => i !== token);
    const at = zone === "end" ? ordered.length : ordered.indexOf(zone);
    ordered.splice(at < 0 ? ordered.length : at, 0, token);
    onChange(ordered.join(","));
  };
  return (
    <>
      <div className="canvas sequence-canvas" data-scene="focus-region">
        <Drop
          zone="end"
          place={place}
          scene="answer-input"
          className="sentence-strip"
        >
          {selected.length ? (
            selected.map((token, index) => (
              <Drop key={token} zone={token} place={place}>
                <div className="ordered-token">
                  <Token
                    token={token}
                    place={place}
                    disabled={disabled}
                    label={"Remove " + lesson.tokens[Number(token)]}
                    choose={() =>
                      onChange(selected.filter((i) => i !== token).join(","))
                    }
                  >
                    {lesson.tokens[Number(token)]}
                  </Token>
                  {index > 0 && (
                    <button
                      type="button"
                      className="move-token"
                      disabled={disabled}
                      aria-label={
                        "Move " + lesson.tokens[Number(token)] + " earlier"
                      }
                      onClick={() => place(selected[index - 1], token)}
                    >
                      ←
                    </button>
                  )}
                </div>
              </Drop>
            ))
          ) : (
            <span>
              {lesson.cycle ? "Place stages in order" : "Place words here"}
            </span>
          )}
        </Drop>
      </div>
      <div className="word-choices" aria-label="Word bank">
        {lesson.tokens.map((word, i) => (
          <Token
            key={i}
            token={String(i)}
            selected={selected.includes(String(i))}
            disabled={disabled || selected.includes(String(i))}
            place={place}
            choose={() => place("end", String(i))}
          >
            {lesson.cycle ? (
              <span data-scene={word === "egg" ? "cycle-stage" : undefined}>
                <StageIcon stage={word} />
                {word}
              </span>
            ) : (
              word
            )}
          </Token>
        ))}
      </div>
    </>
  );
}
export function ScienceDiagram({
  diagram,
  focus,
}: {
  diagram: "plant" | "water" | "circuit" | "cell";
  focus: number;
}) {
  const marks = {
    cell: [[84,94],[195,71],[146,110]],
    plant: [
      [119, 143],
      [124, 90],
      [95, 68],
    ],
    water: [
      [76, 96],
      [149, 53],
      [207, 99],
    ],
    circuit: [
      [155, 50],
      [80, 124],
      [195, 112],
    ],
  };
  const [cx, cy] = marks[diagram][focus];
  return (
    <svg
      role="img"
      aria-label={
        {
          cell: ["A dotted oval encloses a round purple structure with a smaller dot inside.", "A dotted oval encloses a green oval with stacked inner lines.", "A dotted oval encloses the large central fluid-filled compartment."][focus],
          plant:
            "A plant with leaves and stem above the soil, branching structures below.",
          water:
            "An upward arrow rises from a lake to clouds. Rain falls on the right.",
          circuit:
            "A rectangular circuit with a cell, a switch and a circle containing a cross.",
        }[diagram]
      }
      viewBox="0 0 280 190"
      className="science-diagram"
    >
      <g
        stroke="#494253"
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {diagram === "cell" ? <>
          <rect x="31" y="27" width="218" height="142" rx="32" fill="#cbe1c4"/>
          <rect x="38" y="34" width="204" height="128" rx="27" fill="#ecf2db" strokeWidth="1.5"/>
          <path d="M115 63Q141 46 174 69Q198 92 183 123Q168 151 125 137Q99 124 109 95Z" fill="#c5ddeb"/>
          <circle cx="83" cy="94" r="16" fill="#b7a8d2"/><circle cx="86" cy="92" r="4" fill="#72668c"/>
          <g fill="#8ebb86"><ellipse cx="196" cy="70" rx="16" ry="8"/><ellipse cx="77" cy="54" rx="13" ry="6"/></g>
          <path d="M186 68h18m-17 5h14M69 54h15" strokeWidth="1.5"/>
        </> : diagram === "plant" ? (
          <>
            <path fill="#eddecd" d="M12 120q35-7 72 0t83 0 96 0v56H12Z" />
            <path
              fill="none"
              d="M125 122V54m0 69-13 24-18 11m29-27 15 15 8 18m-21-36-2 32-11 12"
            />
            <path
              fill="#bed8c3"
              d="M124 91Q77 92 70 48q46 0 54 43Zm2-15q43 0 53-41-42 3-53 41Z"
            />
          </>
        ) : diagram === "water" ? (
          <>
            <path fill="#cfdff1" d="M12 140q40-20 85-6t84 0l70 7v32H12z" />
            <path
              fill="#eeeaf4"
              d="M111 65q-7-23 15-24 8-27 30-10 26-9 29 13 17 4 12 21Z"
            />
            <path
              fill="none"
              d="M68 128q-7-40 16-58m-14 3 14-4-1 15m112-7-7 15m23-9-8 16m13 5-7 14"
            />
          </>
        ) : (
          <>
            <path
              fill="none"
              d="M52 125V50h82m42 0h45v75h-36m-21 0H88m-13 0H52"
            />
            <circle cx="155" cy="50" r="20" fill="#f5e6c9" />
            <path
              fill="none"
              d="m142 37 26 26m0-26-26 26M75 110v30m12-24v18m78-9 26-20"
            />
            <circle cx="185" cy="125" r="3" />
          </>
        )}
        <ellipse
          data-scene="focus-region"
          cx={cx}
          cy={cy}
          rx="37"
          ry="25"
          fill="none"
          stroke="#5b3fd6"
          strokeDasharray="4 5"
        />
      </g>
    </svg>
  );
}
export function Selection({ lesson, value, onChange, disabled }: Base) {
  if (lesson.widgetType !== "diagram_label" && lesson.widgetType !== "choice")
    return null;
  const label = lesson.widgetType === "diagram_label";
  const ids = !label && lesson.optionIds ? lesson.optionIds : lesson.options;
  const place: Place = (zone, token) => {
    if (!disabled && zone === "label" && ids.includes(token)) onChange(token);
  };
  return (
    <>
      <div
        className={"canvas choice-canvas " + (label ? "diagram-canvas" : "")}
        data-scene={label ? undefined : "focus-region"}
      >
        {!label && lesson.chain && (
          <div
            className="food-chain"
            aria-label={"Energy flows from " + lesson.chain.join(" to ")}
          >
            <span>{lesson.chain[0]}</span>
            <span data-scene="energy-arrow" aria-hidden="true">
              →
            </span>
            <span>{lesson.chain[1]}</span>
            <span aria-hidden="true">→</span>
            <span>{lesson.chain[2]}</span>
          </div>
        )}
        {label && (
          <ScienceDiagram diagram={lesson.diagram} focus={lesson.focus} />
        )}
        <Drop
          zone="label"
          place={place}
          scene="answer-input"
          className="label-slot"
        >
          {lesson.options[ids.indexOf(value)] ||
            (label ? "Place a label" : "Choose an answer")}
        </Drop>
      </div>
      <div className="word-choices">
        {lesson.options.map((w, i) => (
          <Token
            token={ids[i]}
            key={ids[i]}
            disabled={disabled}
            selected={value === ids[i]}
            place={place}
            choose={() => place("label", ids[i])}
          >
            {w}
          </Token>
        ))}
      </div>
    </>
  );
}
export function Matching({ lesson, value, onChange, disabled }: Base) {
  if (lesson.widgetType !== "match") return null;
  const chosen = value ? value.split(",") : lesson.left.map(() => "_");
  function pick(i: number, t: string) {
    const next = chosen.map((c) => (c === t ? "_" : c));
    next[i] = t;
    onChange(next.join(","));
  }
  return (
    <div data-scene="focus-region" className="canvas match-canvas">
      <div data-scene="answer-input">
        {lesson.left.map((left, i) => (
          <label key={left}>
            {left}
            <select
              disabled={disabled}
              value={chosen[i]}
              onChange={(e) => pick(i, e.target.value)}
            >
              <option value="_">Select match</option>
              {lesson.options.map((v, n) => (
                <option key={v} value={n}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}
export function Graph({ lesson, value, onChange, disabled }: Base) {
  const [slot, setSlot] = useState(0);
  if (lesson.widgetType !== "graph") return null;
  const n = lesson.maximum,
    points = value ? value.split("|").map((p) => p.split(",").map(Number)) : [];
  const current = points[slot] || [0, 0];
  const minY = lesson.quadratic ? -1 : 0;
  const px = (x: number) => 28 + (x * 190) / n,
    py = (y: number) => 218 - ((y - minY) * 190) / (n - minY);
  function mark(x: number, y: number, advance = false) {
    if (disabled) return;
    const next = [...points];
    next[Math.min(slot, next.length)] = [x, y];
    onChange(next.map((p) => p.join(",")).join("|"));
    if (
      advance &&
      lesson.widgetType === "graph" &&
      lesson.points === 2 &&
      slot === 0
    )
      setSlot(1);
  }
  return (
    <>
      <div className="canvas graph-canvas" data-scene="focus-region">
        <svg
          data-scene="graph-frame"
          role="img"
          aria-label={
            "Coordinate grid from zero to " +
            n +
            ". Use the sliders below or tap a grid point."
          }
          viewBox="0 0 246 246"
          onPointerDown={(e) => {
            const matrix = e.currentTarget.getScreenCTM();
            if (!matrix) return;
            const local = new DOMPoint(e.clientX, e.clientY).matrixTransform(
              matrix.inverse(),
            );
            const clamp = (v: number) =>
              Math.max(0, Math.min(n, Math.round(v)));
            mark(
              clamp(((local.x - 28) * n) / 190),
              Math.max(
                minY,
                Math.min(
                  n,
                  Math.round(((218 - local.y) * (n - minY)) / 190 + minY),
                ),
              ),
              true,
            );
          }}
        >
          {Array.from({ length: n + 1 }, (_, i) => (
            <g key={i}>
              <path d={`M${px(i)} 28v190M28 ${py(i)}h190`} stroke="#d9d4e2" />
              <text x={px(i)} y="237" textAnchor="middle">
                {i}
              </text>
              <text x="12" y={py(i) + 4}>
                {i}
              </text>
            </g>
          ))}
          <path
            d="M28 24v194h196"
            fill="none"
            stroke="#484050"
            strokeWidth="2"
          />
          {lesson.quadratic && (
            <>
              <defs>
                <clipPath id="quadratic-window">
                  <rect x="28" y="28" width="190" height="190" />
                </clipPath>
              </defs>
              <path d={`M28 ${py(0)}h190`} stroke="#484050" strokeWidth="2" />
              <polyline
                clipPath="url(#quadratic-window)"
                fill="none"
                stroke="#5b3fd6"
                strokeWidth="2.5"
                points={Array.from({ length: 121 }, (_, i) => {
                  const x = (i * n) / 120,
                    [a, b, c] = lesson.quadratic!;
                  return px(x) + "," + py(a * x * x + b * x + c);
                }).join(" ")}
              />
              <text x="225" y={py(0)}>
                x
              </text>
              <text x="21" y="19">
                y
              </text>
              <text x="8" y="218">
                −1
              </text>
            </>
          )}
          {points.length === 2 && !lesson.quadratic && (
            <line
              x1={px(points[0][0])}
              y1={py(points[0][1])}
              x2={px(points[1][0])}
              y2={py(points[1][1])}
              stroke="#5b3fd6"
              strokeWidth="3"
            />
          )}
          {points.map(([x, y], i) => (
            <circle key={i} cx={px(x)} cy={py(y)} r="6" fill="#5b3fd6" />
          ))}
        </svg>
      </div>
      <div className="graph-controls" data-scene="answer-input">
        {lesson.points === 2 && (
          <label>
            Endpoint
            <select
              value={slot}
              onChange={(e) => setSlot(Number(e.target.value))}
            >
              <option value={0}>First</option>
              <option value={1} disabled={!points.length}>
                Second
              </option>
            </select>
          </label>
        )}
        {["x", "y"].map((axis, i) => (
          <label key={axis}>
            {axis} = {current[i]}
            <input
              type="range"
              aria-label={axis + " coordinate"}
              min={i === 1 ? minY : 0}
              max={n}
              value={current[i]}
              disabled={disabled}
              onChange={(e) =>
                mark(
                  i === 0 ? +e.target.value : current[0],
                  i === 1 ? +e.target.value : current[1],
                )
              }
            />
          </label>
        ))}
        <button
          type="button"
          className="text-button"
          disabled={disabled}
          onClick={() => mark(current[0], current[1], true)}
        >
          Mark point
        </button>
      </div>
    </>
  );
}
