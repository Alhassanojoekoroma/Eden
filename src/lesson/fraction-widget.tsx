import { z } from "zod";
import type { WidgetBase } from "./widget-base";

const paramsSchema = z.strictObject({
  parts: z.int().min(2).max(8),
  // Exam screens can render the strip without receiving the marking key.
  numerator: z.int().nonnegative().optional(),
}).refine(({ parts, numerator }) => numerator === undefined || numerator <= parts);
type Params = z.infer<typeof paramsSchema>;

function shaded(bits: string) {
  return [...bits].filter((bit) => bit === "1").length;
}

export const fractionWidget: WidgetBase<Params, string> = {
  type: "fraction_shading",
  paramsSchema,
  initialState: () => "",
  targets({ parts }, state) {
    return [
      { id: "answer-input", kind: "answer", label: "Shaded parts", value: shaded(state) },
      { id: "equal-parts", kind: "group", label: "Equal parts", value: parts },
      ...Array.from({ length: parts }, (_, i) => ({
        id: `fraction.part.${i + 1}`, kind: "part", label: `Part ${i + 1}`, value: state[i] === "1",
      })),
    ];
  },
  grade({ parts, numerator }, state) {
    if (numerator === undefined) throw Error("Fraction grading requires a numerator.");
    if (state.length !== parts || /[^01]/.test(state)) return { correct: false };
    const count = shaded(state);
    if (count === numerator) return { correct: true };
    return count === parts - numerator
      ? { correct: false, misconceptionId: "FRACTION_PART_COUNT" }
      : { correct: false };
  },
  describe({ parts }, state) {
    return `${shaded(state)} of ${parts} shaded`;
  },
  render({ params, state, disabled, onChange }) {
    const bits = state || "0".repeat(params.parts);
    const parts = fractionWidget.targets(params, state).filter((target) => target.kind === "part");
    return (
      <div data-scene="answer-input" className="canvas fraction-canvas">
        <div className="fraction-strip" role="group" aria-label="Equal parts" data-scene="equal-parts">
          {parts.map((part, i) => (
            <button
              type="button"
              key={part.id}
              data-scene={part.id}
              disabled={disabled}
              aria-label={`Shade part ${i + 1}`}
              aria-pressed={bits[i] === "1"}
              className={bits[i] === "1" ? "shaded" : ""}
              onClick={() => onChange(bits.slice(0, i) + (bits[i] === "1" ? "0" : "1") + bits.slice(i + 1))}
            >
              {bits[i] === "1" ? "✓" : ""}
            </button>
          ))}
        </div>
        <output>{fractionWidget.describe(params, state)}</output>
      </div>
    );
  },
};
