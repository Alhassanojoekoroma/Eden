"use client";
export function SubjectChoices({
  subjects,
  chosen,
  onChange,
}: {
  subjects: [string, string][];
  chosen: string[];
  onChange: (codes: string[]) => void;
}) {
  return (
    <fieldset className="subject-checks">
      <legend>Subjects</legend>
      <div className="selection-tools">
        <span role="status">{chosen.length} selected</span>
        <button
          type="button"
          className="text-button"
          disabled={chosen.length === subjects.length}
          onClick={() =>
            onChange([
              ...new Set([...chosen, ...subjects.map(([code]) => code)]),
            ])
          }
        >
          Select all
        </button>
        <button
          type="button"
          className="text-button"
          disabled={!chosen.length}
          onClick={() => onChange([])}
        >
          Deselect all
        </button>
      </div>
      {subjects.map(([code, title]) => (
        <label className="checkline subject-option" key={code}>
          <input
            type="checkbox"
            checked={chosen.includes(code)}
            onChange={(e) =>
              onChange(
                e.target.checked
                  ? [...chosen, code]
                  : chosen.filter((s) => s !== code),
              )
            }
          />
          {title}
        </label>
      ))}
    </fieldset>
  );
}
