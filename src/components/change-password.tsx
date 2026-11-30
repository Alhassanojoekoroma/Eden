"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { NewPasswordFields, PasswordField } from "./password-fields";
import { send } from "./api";
import { clearStudyAccess } from "./study-cache";
export function ChangePassword() {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const router = useRouter();
  return (
    <details
      className="account-password"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>Change password</summary>
      {open && (
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const data = new FormData(e.currentTarget);
            if (data.get("password") !== data.get("confirmation")) {
              setError("Enter the same password in both fields.");
              return;
            }
            setBusy(true);
            setError("");
            try {
              await send(
                "/api/v1/me/password",
                {
                  current: data.get("current"),
                  password: data.get("password"),
                },
                "PUT",
              );
              clearStudyAccess();
              router.replace("/signin?next=%2Faccount");
              router.refresh();
            } catch (err) {
              setError((err as Error).message);
              setBusy(false);
            }
          }}
        >
          <PasswordField label="Current password" name="current" />
          <NewPasswordFields label="New password" />
          <p>You’ll sign in again on each device.</p>
          <button className="button" disabled={busy}>
            Save new password
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </details>
  );
}
