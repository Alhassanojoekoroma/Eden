"use client";
import { useState } from "react";
import { classModel } from "@/lesson/class-model";
import { quantities } from "@/lesson/entry-model";
export function ClassModel({
  lessonId,
  question,
}: {
  lessonId: string;
  question: string;
}) {
  const kind = classModel(lessonId),
    [position, setPosition] = useState(0);
  if (!kind) return null;
  const [a = 1, b = 1, c = 1, d = 1] = quantities(question),
    ink = "#67448e";
  const text = (x: number, y: number, s: string) => (
    <text x={x} y={y} textAnchor="middle" fontSize="12" fill="#352445">
      {s}
    </text>
  );
  const line = (x: number, y: number, x2: number, y2: number) => (
    <line x1={x} y1={y} x2={x2} y2={y2} stroke={ink} strokeWidth="2" />
  );
  const circles = (n: number, x: number, y: number) => (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <circle
          key={i}
          cx={x + (i % 8) * 18}
          cy={y + Math.floor(i / 8) * 16}
          r="6"
          fill={ink}
        />
      ))}
    </g>
  );
  let scene: React.ReactNode = null;
  if (kind === "rectangle") {
    const square = /square/i.test(question);
    const w = 125,
      h = square ? 85 : Math.min(75, Math.max(15, (w * b) / a));
    scene = (
      <>
        <rect
          x="67"
          y="12"
          width={square ? 85 : w}
          height={h}
          fill="#e9def4"
          stroke={ink}
        />
        {text(120, 112, a + " cm")}
        {text(220, 57, (square ? a : b) + " cm")}
      </>
    );
  }
  if (kind === "motion" || kind === "current") {
    const speed = /steady/i.test(question);
    scene = (
      <>
        {kind === "motion" ? (
          <>
            {line(22, 71, 260, 71)}
            <circle cx={28 + position * 22} cy="62" r="8" fill={ink} />
            {text(150, 28, speed ? a + " m/s" : a + " m")}
          </>
        ) : (
          <>
            {line(24, 68, 258, 68)}
            {circles(3, 42 + ((position * 15) % 140), 58)}
            {line(161, 38, 161, 86)}
            {text(164, 23, "cross section")}
          </>
        )}
        {text(
          143,
          104,
          kind === "current"
            ? (question.includes(" C ") ? a + " C" : a + " A") +
                " · " +
                b +
                " s"
            : b + " s elapsed in the question",
        )}
      </>
    );
  }
  if (kind === "wave") {
    const wave = Array.from(
      { length: 160 },
      (_, i) =>
        (i ? "L" : "M") +
        (22 + i * 1.47) +
        " " +
        (61 - 23 * Math.sin(((i + position * 3) * Math.PI) / 19)),
    ).join(" ");
    scene = (
      <>
        {line(20, 61, 265, 61)}
        <path d={wave} fill="none" stroke={ink} strokeWidth="3" />
        {text(142, 110, "crest → trough → next crest")}
      </>
    );
  }
  if (kind === "vectors") {
    const x = 45,
      y = 77,
      s = 12;
    scene = (
      <>
        {line(12, y, 269, y)}
        {line(x, 10, x, 112)}
        {line(x, y, x + s * a, y - s * b)}
        {line(x + s * a, y - s * b, x + s * (a + c), y - s * (b + d))}
        {text(105, 108, "head to tail")}
      </>
    );
  }
  if (kind === "cell") {
    scene = (
      <>
        <rect
          x="46"
          y="13"
          width="174"
          height="80"
          rx="20"
          fill="#cde3bc"
          stroke="#467345"
          strokeWidth="5"
        />
        <rect
          x="53"
          y="20"
          width="160"
          height="66"
          rx="15"
          fill="#e3f0cb"
          stroke="#62875e"
        />
        <ellipse cx="144" cy="52" rx="42" ry="25" fill="#c2dcec" />
        <circle cx="84" cy="57" r="12" fill={ink} />
        {[68, 109, 170, 190].map((n) => (
          <ellipse key={n} cx={n} cy="32" rx="7" ry="4" fill="#4a844c" />
        ))}
        {text(135, 115, "plant cell")}
      </>
    );
  }
  if (kind === "water")
    scene = (
      <>
        <rect
          x="42"
          y="30"
          width="52"
          height="48"
          rx="4"
          fill="#d0e6fa"
          stroke={ink}
        />
        <ellipse cx="201" cy="73" rx="44" ry="10" fill="#a6d0ed" />
        {line(112, 58, 155, 58)}
        {text(68, 105, "ice")}
        {text(200, 105, "liquid water")}
      </>
    );
  if (kind === "counters")
    scene = (
      <>
        {circles(Math.min(12, a), 30, 50)}
        {text(145, 105, "Count the starting group.")}
      </>
    );
  if (kind === "plant")
    scene = (
      <>
        {line(135, 37, 135, 92)}
        <path
          d="M135 62Q93 53 96 21Q123 25 135 55 M135 45Q167 14 185 24Q172 48 135 50"
          fill="#78a16d"
        />
        <path
          d="M34 80H250M135 80L124 108M132 88L145 106"
          fill="none"
          stroke="#8b654c"
          strokeWidth="3"
        />
      </>
    );
  if (kind === "lungs")
    scene = (
      <>
        <path
          d="M133 12V43L113 58M133 43L158 57"
          stroke={ink}
          fill="none"
          strokeWidth="5"
        />
        <path
          d="M120 38Q73 35 69 97Q94 104 123 79Z M146 38Q188 35 199 96Q164 103 144 79Z"
          fill="#d7c3df"
          stroke={ink}
        />
        {text(138, 116, "air passages and lungs")}
      </>
    );
  if (kind === "inheritance")
    scene = (
      <>
        {line(91, 19, 91, 102)}
        {line(157, 19, 157, 102)}
        {line(40, 44, 217, 44)}
        {line(40, 75, 217, 75)}
        {text(122, 30, "T")}
        {text(184, 30, "t")}
        {text(72, 64, "t")}
        {text(72, 94, "t")}
      </>
    );
  if (kind === "molecule") {
    const formula = question.includes("CO₂")
      ? "CO₂"
      : question.includes("NH₃")
        ? "NH₃"
        : "H₂O";
    const atoms =
      formula === "CO₂"
        ? ["O", "C", "O"]
        : formula === "NH₃"
          ? ["H", "N", "H", "H"]
          : ["H", "O", "H"];
    scene = (
      <>
        {atoms.map((v, i) => (
          <g key={i}>
            <circle
              cx={78 + i * 37}
              cy="59"
              r="18"
              fill={v === "H" ? "#eee6f5" : "#d4c2e8"}
              stroke={ink}
            />
            {text(78 + i * 37, 63, v)}
          </g>
        ))}
        {text(142, 106, formula + " · atom inventory")}
      </>
    );
  }
  if (kind === "fraction") {
    const denominator = Math.min(12, Math.max(2, b));
    scene = (
      <>
        {Array.from({ length: denominator }, (_, i) => (
          <rect
            key={i}
            x={22 + (i * 230) / denominator}
            y="38"
            width={230 / denominator}
            height="42"
            stroke="white"
            fill={i < a ? ink : "#e9e0f3"}
          />
        ))}
        {text(141, 107, "first fraction")}
      </>
    );
  }
  return (
    <div className="board-model">
      <svg
        viewBox="0 0 280 124"
        role="img"
        aria-label={"Question model for " + kind}
        style={{ width: "100%", maxHeight: 155 }}
      >
        {scene}
      </svg>
      {["motion", "current", "wave"].includes(kind) && (
        <label>
          Explore position
          <input
            aria-label="Explore position"
            type="range"
            min="0"
            max="10"
            value={position}
            onChange={(e) => setPosition(+e.target.value)}
          />
        </label>
      )}
    </div>
  );
}
