const tau = Math.PI / 180;
export function radial(degrees: number, radius: number) {
  const radians = degrees * tau;
  // Subpixel rounding keeps SVG attributes identical in Node and the browser.
  return {
    x: Number((160 + radius * Math.cos(radians)).toFixed(3)),
    y: Number((143 + radius * Math.sin(radians)).toFixed(3)),
  };
}
const colors = ["#d5e1f4", "#d6e9e2", "#f4e2c5", "#ebdbe7", "#e2daf9"];
const letter = ["a", "b", "c", "d", "unknown"];
export function AngleDrawing({
  given,
  value = "",
  interactive = false,
  selected,
  onInspect,
}: {
  given: number[];
  value?: string;
  interactive?: boolean;
  selected?: string;
  onInspect?: (id: string) => void;
}) {
  let start = -90;
  const all = [...given, 360 - given.reduce((a, b) => a + b, 0)];
  return (
    <svg
      className="angle-drawing"
      viewBox="0 0 320 286"
      role={interactive ? "group" : "img"}
      aria-label="Five angles around a point"
    >
      <title>Angles around a point</title>
      <desc>
        Four sectors are {given.join(", ")} degrees. The fifth angle is unknown.
      </desc>
      <circle
        cx="160"
        cy="143"
        r="118"
        fill="none"
        stroke="#c7bfdb"
        strokeDasharray="2 5"
      />
      {all.map((span, i) => {
        const first = radial(start, 101),
          last = radial(start + span, 101),
          label = radial(start + span / 2, 63);
        const outer = radial(start, 115),
          a = radial(start, 27),
          b = radial(start + span, 27);
        start += span;
        const id = "angle-" + letter[i],
          description = i === 4 ? "Unknown angle" : given[i] + " degrees";
        return (
          <g
            key={id}
            data-scene={id}
            role={interactive ? "button" : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={interactive ? "Inspect " + description : undefined}
            aria-pressed={interactive ? selected === id : undefined}
            onClick={interactive ? () => onInspect?.(id) : undefined}
            onKeyDown={
              interactive
                ? (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onInspect?.(id);
                    }
                  }
                : undefined
            }
          >
            <path
              className="sector"
              d={`M160 143 L${first.x} ${first.y} A101 101 0 ${span > 180 ? 1 : 0} 1 ${last.x} ${last.y} Z`}
              fill={colors[i]}
              stroke={selected === id ? "#5b3fd6" : "#595367"}
              strokeWidth={selected === id ? 2.8 : 1.25}
            />
            <path
              d={`M160 143 L${outer.x} ${outer.y} M${a.x} ${a.y} A27 27 0 ${span > 180 ? 1 : 0} 1 ${b.x} ${b.y}`}
              fill="none"
              stroke="#625b6c"
              strokeWidth="1.2"
            />
            <text
              x={label.x}
              y={label.y}
              textAnchor="middle"
              dominantBaseline="central"
              className={i === 4 ? "math-unknown" : "math-label"}
            >
              {i === 4 ? (value ? value + "°" : "x") : span + "°"}
            </text>
          </g>
        );
      })}
      <circle
        data-scene="full-turn-arc"
        cx="160"
        cy="143"
        r="107"
        fill="none"
        stroke="transparent"
        pointerEvents="none"
      />
      <circle cx="160" cy="143" r="3.5" fill="#332c42" />
    </svg>
  );
}
