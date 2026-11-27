"use client";
import { useEffect, useId, useRef, useState } from "react";
import {
  passwordMin,
  passwordMax,
  passwordStrength,
  strengthNames,
} from "@/lesson/password-policy";
import { Icon } from "./brand";

export function PasswordField({
  label,
  name,
  creating = false,
  value,
  onChange,
  describedBy,
}: {
  label: string;
  name: string;
  creating?: boolean;
  value?: string;
  onChange?: (value: string) => void;
  describedBy?: string;
}) {
  const [visible, setVisible] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const id = useId();
  return (
    <div className="password-control">
      <label htmlFor={id}>{label}</label>
      <div className="password-entry">
        <input
          ref={field}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          required
          minLength={creating ? passwordMin : 1}
          maxLength={passwordMax}
          autoComplete={creating ? "new-password" : "current-password"}
          aria-describedby={describedBy}
        />
        <button
          type="button"
          className="icon-button"
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          aria-pressed={visible}
          aria-controls={id}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const input = field.current;
            const range =
              input && document.activeElement === input
                ? [input.selectionStart, input.selectionEnd]
                : undefined;
            setVisible(!visible);
            if (range)
              requestAnimationFrame(() =>
                input?.setSelectionRange(range[0], range[1]),
              );
          }}
        >
          <Icon name={visible ? "eye-off" : "eye"} />
        </button>
      </div>
    </div>
  );
}

export function NewPasswordFields({ label = "Password" }: { label?: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [estimate, setEstimate] = useState<{ value: string; level: number }>();
  const meter = useId(),
    match = useId();
  const level = estimate?.value === password ? estimate.level : undefined;
  useEffect(() => {
    let active = true;
    if (password)
      void passwordStrength(password).then((result) => {
        if (active) setEstimate({ value: password, level: result });
      });
    return () => {
      active = false;
    };
  }, [password]);
  return (
    <>
      <PasswordField
        label={label}
        name="password"
        creating
        value={password}
        onChange={setPassword}
        describedBy={meter}
      />
      <div id={meter} className="password-meter">
        <div className="strength-bars" aria-hidden="true">
          {strengthNames.map((name, i) => (
            <i key={name} data-on={level !== undefined && i <= level} />
          ))}
        </div>
        <small role="status">
          {password && level !== undefined
            ? strengthNames[level] + " password"
            : "Password strength"}
        </small>
        <ul>
          <li data-met={password.length >= passwordMin}>
            {password.length >= passwordMin ? "✓ " : ""}12–128 characters
          </li>
          <li data-met={level !== undefined && level >= 1}>
            {level !== undefined && level >= 1 ? "✓ " : ""}Avoid common words on
            their own, sequences and repeated characters.
          </li>
        </ul>
      </div>
      <PasswordField
        label="Confirm password"
        name="confirmation"
        creating
        value={confirmation}
        onChange={setConfirmation}
        describedBy={match}
      />
      <small id={match} aria-live="polite">
        {confirmation &&
          (confirmation === password
            ? "Passwords match."
            : "Passwords do not match yet.")}
      </small>
    </>
  );
}
