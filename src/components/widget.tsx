"use client";
import type { Lesson } from "@/lesson/contracts";
import { AngleDrawing } from "./geometry";
type Props = {
  lesson: Lesson;
  value: string;
  confirmed: boolean;
  selected: string;
  onInspect: (id: string) => void;
  onChange: (value: string) => void;
  disabled: boolean;
};
function Angle({
  lesson,
  value,
  confirmed,
  selected,
  onInspect,
  onChange,
  disabled,
}: Props) {
  if (lesson.widgetType !== "angle_sum") return null;
  return (
    <>
      <div className="canvas grid-canvas">
        <AngleDrawing
          given={lesson.given}
          value={confirmed ? value : ""}
          interactive={!disabled}
          selected={selected}
          onInspect={onInspect}
        />
      </div>
      <div className="answer-zone" data-scene="answer-input">
        <label htmlFor="answer-angle">Missing angle</label>
        <div className="number-field">
          <button
            type="button"
            aria-label="Decrease angle"
            disabled={disabled || !value || Number(value) === 0}
            onClick={() => onChange(String(Math.max(0, Number(value) - 1)))}
          >
            −
          </button>
          <div>
            <input
              id="answer-angle"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={3}
              autoComplete="off"
              value={value}
              placeholder="?"
              disabled={disabled}
              onChange={(e) => {
                if (
                  /^\d{0,3}$/.test(e.target.value) &&
                  Number(e.target.value) <= 360
                )
                  onChange(e.target.value);
              }}
            />
            <span aria-hidden="true">°</span>
          </div>
          <button
            type="button"
            aria-label="Increase angle"
            disabled={disabled || Number(value) >= 360}
            onClick={() => onChange(String(Math.min(360, Number(value) + 1)))}
          >
            +
          </button>
        </div>
      </div>
    </>
  );
}
function Fraction({ lesson, value, onChange, disabled }: Props) {
  if (lesson.widgetType !== "fraction_shading") return null;
  const bits = value || "0".repeat(lesson.parts);
  return (
    <div data-scene="answer-input" className="canvas fraction-canvas">
      <div
        className="fraction-strip"
        role="group"
        aria-label="Equal parts"
        data-scene="equal-parts"
      >
        {Array.from(bits, (bit, i) => (
          <button
            type="button"
            key={i}
            disabled={disabled}
            aria-label={`Shade part ${i + 1}`}
            aria-pressed={bit === "1"}
            className={bit === "1" ? "shaded" : ""}
            onClick={() =>
              onChange(
                bits.slice(0, i) +
                  (bit === "1" ? "0" : "1") +
                  bits.slice(i + 1),
              )
            }
          >
            {bit === "1" ? "✓" : ""}
          </button>
        ))}
      </div>
      <output>
        {bits.split("1").length - 1} of {lesson.parts} shaded
      </output>
    </div>
  );
}
function Cloze({ lesson, value, onChange, disabled }: Props) {
  if (lesson.widgetType !== "cloze") return null;
  return (
    <>
      <div className="canvas cloze-canvas">
        <p>
          <span data-scene="subject-word">{lesson.before}</span>{" "}
          <span className="word-slot">{value || "___"}</span>{" "}
          <span data-scene="time-clue">{lesson.after}</span>
        </p>
      </div>
      <div
        data-scene="answer-input"
        role="group"
        aria-label="Answer choices"
        className="word-choices"
      >
        {lesson.options.map((option) => (
          <button
            type="button"
            key={option}
            disabled={disabled}
            aria-pressed={option === value}
            onClick={() => onChange(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </>
  );
}
const widgets: Record<Lesson["widgetType"], React.ComponentType<Props>> = {
  angle_sum: Angle,
  fraction_shading: Fraction,
  cloze: Cloze,
};
export function Widget(props: Props) {
  const Renderer = widgets[props.lesson.widgetType];
  return <Renderer {...props} />;
}
