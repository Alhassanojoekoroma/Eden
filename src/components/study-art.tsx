import { useId } from "react";
// An original field-notebook illustration. Each panel depicts a different study activity.
export function StudyArt() {
  const id = useId();
  return (
    <svg
      className="study-art"
      viewBox="0 0 540 430"
      role="img"
      aria-label="An open study notebook with a sentence exercise, a leaf study and a coordinate graph"
    >
      <defs>
        <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r=".85" fill="#b3a9c6" />
        </pattern>
      </defs>
      <rect width="540" height="430" rx="24" fill="#f2eef9" />
      <rect
        x="22"
        y="22"
        width="496"
        height="386"
        rx="16"
        fill={"url(#" + id + ")"}
      />
      <g
        transform="translate(54 57) rotate(-9 130 140)"
        stroke="#312a43"
        strokeLinejoin="round"
      >
        <rect
          x="3"
          y="6"
          width="243"
          height="264"
          rx="12"
          fill="#d6cde9"
          strokeWidth="2"
        />
        <rect width="241" height="257" rx="11" fill="#fffcf8" strokeWidth="2" />
        <path
          d="M24 66h188M24 99h188M24 132h188M24 165h188M24 198h188"
          stroke="#d8d1dd"
        />
        <text
          x="24"
          y="52"
          fill="#352d47"
          stroke="none"
          fontFamily="Georgia,serif"
          fontStyle="italic"
          fontSize="38"
        >
          Aa
        </text>
        <g
          fill="#383044"
          stroke="none"
          fontSize="19"
          fontFamily="Georgia,serif"
        >
          <text x="25" y="95">
            Every sentence
          </text>
          <text x="25" y="128">
            has a rhythm.
          </text>
        </g>
        <path
          d="M26 142q46 7 117-2"
          stroke="#5b3fd6"
          strokeWidth="3"
          fill="none"
        />
        <g fill="none" strokeWidth="2">
          <path d="M46 211h115m-9-7 10 7-10 6" />
          <path d="M38 201v21m30-21v21m30-21v21m30-21v21" stroke="#8e829c" />
        </g>
      </g>
      <g
        transform="translate(292 43) rotate(9 78 93)"
        stroke="#312a43"
        strokeWidth="2"
      >
        <rect width="166" height="193" rx="10" fill="#fdfbf6" />
        <path d="M48 151q-24-73 70-113 11 80-70 113Z" fill="#cfdfd1" />
        <path
          d="M38 165 113 47m-54 84 38-15m-20-16 33-17m-39 26-7-31"
          fill="none"
        />
        <path d="M19 172h34m42 0h49" stroke="#bfb5c6" />
      </g>
      <g
        transform="translate(267 219) rotate(7 90 65)"
        stroke="#342e42"
        strokeWidth="2"
      >
        <rect width="200" height="143" rx="10" fill="#fdfcff" />
        <path d="M29 20v98h149" fill="none" />
        <path
          d="M31 97 73 74l36 7 55-46"
          fill="none"
          stroke="#5b3fd6"
          strokeWidth="4"
        />
        <g fill="#fdfcff" stroke="#5b3fd6">
          {[
            [31, 97],
            [73, 74],
            [109, 81],
            [164, 35],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="4" />
          ))}
        </g>
      </g>
      <g
        transform="translate(88 347) rotate(-12)"
        stroke="#312a43"
        strokeWidth="2"
      >
        <path d="M0 0h140l21 6-21 6H0z" fill="#ddd4f2" />
        <path d="m140 0 1 12m10-9 10 3-10 3" fill="#312a43" />
      </g>
    </svg>
  );
}
export function SubjectArt({
  subject,
  size = 68,
}: {
  subject: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      {subject === "english" ? (
        <>
          <path
            d="M8 17q17-6 32 5 16-11 32-5v46q-17-6-32 4-15-10-32-4Z"
            fill="#f7f4ff"
          />
          <path d="M40 22v44M15 30q9-2 17 4m-17 6q9-2 17 4m16-10q9-5 17-4m-17 14q8-4 17-4" />
        </>
      ) : subject === "mathematics" ? (
        <>
          <path d="m10 64 28-51 30 51z" fill="#eee8fc" />
          <path d="M38 13v51H10m28-10h10v10M14 56l9 5" />
        </>
      ) : (
        <>
          <path d="M20 61Q7 25 63 11q7 42-43 50Z" fill="#f1ebfb" />
          <path d="m14 68 42-49m-31 37 20-8m-7-7 15-7m-19 12-5-12" />
        </>
      )}
    </svg>
  );
}
