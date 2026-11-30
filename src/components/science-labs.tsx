"use client";
import type { Lesson } from "@/lesson/contracts";
import { reactions, atomTotals } from "@/lesson/science";
type Props = {
  lesson: Lesson;
  value: string;
  disabled: boolean;
  onChange: (answer: string) => void;
};
export function Thermometer({ lesson, value, disabled, onChange }: Props) {
  if (lesson.widgetType !== "thermometer") return null;
  const temp = value === "" ? lesson.start : Number(value);
  return (
    <div className="canvas lab-canvas">
      <svg
        viewBox="0 0 260 186"
        role="img"
        aria-label={`Thermometer at ${temp} degrees Celsius`}
        data-scene="focus-region"
      >
        <path
          d="M100 143V27a8 8 0 0 1 16 0v116a16 16 0 1 1-16 0Z"
          fill="#fff"
          stroke="#433853"
          strokeWidth="2"
        />
        <rect
          x="104"
          y={145 - temp * 2.25}
          width="8"
          height={4 + temp * 2.25}
          rx="3"
          fill="#6652ab"
        />
        <circle cx="108" cy="156" r="11" fill="#6652ab" />
        {Array.from({ length: 11 }, (_, i) => (
          <g key={i} transform={`translate(122 ${145 - i * 11.25})`}>
            <path d={i % 2 ? "M0 0h6" : "M0 0h12"} stroke="#595363" />
            {i % 2 === 0 && (
              <text x="16" y="4" fontSize="12">
                {i * 5} °C
              </text>
            )}
          </g>
        ))}
      </svg>
      <label data-scene="answer-input">
        Temperature <output>{temp} °C</output>
        <input
          type="range"
          aria-label="Temperature in degrees Celsius"
          min="0"
          max="50"
          value={temp}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  );
}
export function CircuitLab({ lesson, value, disabled, onChange }: Props) {
  if (lesson.widgetType !== "circuit_lab") return null;
  const [closed, resistance] = (value || "0,2").split(",").map(Number);
  const current = closed ? lesson.volts / resistance : 0;
  return (
    <div className="canvas lab-canvas">
      <svg
        data-scene="focus-region"
        viewBox="0 0 320 170"
        role="img"
        aria-label={`Ideal circuit. ${closed ? "Closed" : "Open"} switch. Current ${current} amperes.`}
      >
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        >
          <path d="M80 122H46V47h80m40 0h90v75h-58m-53 0H94M80 107v30m13-24v18" />
          <rect x="146" y="113" width="51" height="18" rx="2" fill="#ded7ef" />
          <path d={closed ? "M127 47h38" : "m127 47 34-21"} stroke="#5b3fd6" />
          <circle cx="126" cy="47" r="3" />
          <circle cx="166" cy="47" r="3" />
        </g>
        <text x="85" y="155" textAnchor="middle">
          {lesson.volts} V
        </text>
        <text x="171" y="155" textAnchor="middle">
          {resistance} Ω
        </text>
        <text x="157" y="93" textAnchor="middle" fontSize="22">
          {current} A
        </text>
      </svg>
      <div className="lab-controls" data-scene="answer-input">
        <button
          type="button"
          className="outline-button"
          aria-pressed={!!closed}
          disabled={disabled}
          onClick={() => onChange([1 - closed, resistance].join(","))}
        >
          {closed ? "Open switch" : "Close switch"}
        </button>
        <label>
          Resistance
          <select
            aria-label="Resistance"
            value={resistance}
            disabled={disabled}
            onChange={(e) => onChange([closed, e.target.value].join(","))}
          >
            {[2, 4, 8].map((n) => (
              <option key={n} value={n}>
                {n} Ω
              </option>
            ))}
          </select>
        </label>
      </div>
      <output>Current: {current} A</output>
    </div>
  );
}
export function AtomBalance({ lesson, value, disabled, onChange }: Props) {
  if (lesson.widgetType !== "atom_balance") return null;
  const coefs = (value || "1,1,1").split(",").map(Number);
  const { species } = reactions[lesson.reaction];
  return (
    <div className="canvas lab-canvas">
      <div className="molecule-row" data-scene="answer-input">
        {species.map((formula, i) => (
          <div key={formula}>
            {i > 0 && <span aria-hidden="true">{i === 2 ? "→" : "+"}</span>}
            <label>
              <select
                aria-label={"Coefficient of " + formula}
                value={coefs[i]}
                disabled={disabled}
                onChange={(e) =>
                  onChange(
                    coefs
                      .map((v, j) => (i === j ? Number(e.target.value) : v))
                      .join(","),
                  )
                }
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>{" "}
              {formula}
            </label>
          </div>
        ))}
      </div>
      <table data-scene="focus-region">
        <caption>Atoms on each side</caption>
        <thead>
          <tr>
            <th>Element</th>
            <th>Reactants</th>
            <th>Products</th>
          </tr>
        </thead>
        <tbody>
          {atomTotals(lesson.reaction, coefs).map((row) => (
            <tr key={row.element}>
              <th>{row.element}</th>
              <td>{row.left}</td>
              <td>{row.right}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
