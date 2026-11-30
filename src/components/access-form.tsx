"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { clearStudyAccess } from "./study-cache";
import { NewPasswordFields, PasswordField } from "./password-fields";
import { send } from "./api";
import { withDestination } from "@/navigation";
const subscribeHydration = () => () => {};
type Screen = "signin" | "signup" | "forgot" | "reset" | "verify" | "resend";
export function AccessForm({
  screen,
  local,
  next,
}: {
  screen: Screen;
  local: boolean;
  next: string;
}) {
  const router = useRouter();
  const ready = useSyncExternalStore(subscribeHydration, () => true, () => false);
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  const wantsEmail = ["signup", "signin", "forgot", "resend"].includes(screen);
  const wantsPassword = ["signup", "signin", "reset"].includes(screen);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !ready) return;
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") || "").trim(),
      password = String(data.get("password") || "");
    if ((screen === "signup" || screen === "reset") && password !== data.get("confirmation")) {
      setError("Enter the same password in both fields."); return;
    }
    const token =
      new URLSearchParams(window.location.hash.slice(1)).get("token") || "";
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const operation = {
        signin: "login",
        signup: "register",
        forgot: "forgot",
        reset: "reset",
        verify: "verify",
        resend: "resend",
      }[screen];
      await send("/api/v1/access", {
        operation,
        ...(wantsEmail ? { email } : {}),
        ...(wantsPassword ? { password } : {}),
        ...(!wantsEmail ? { token } : {}),
      });
      if (screen === "signin") {
        clearStudyAccess();
        router.replace(next);
        router.refresh();
        return;
      }
      if (screen === "signup") {
        if (local) {
          try {
            await send("/api/v1/access", {
              operation: "login",
              email,
              password,
            });
            clearStudyAccess();
            router.replace(
              next.startsWith("/onboarding")
                ? next
                : withDestination("/onboarding", next),
            );
            router.refresh();
            return;
          } catch {
            /* Same message for previously registered addresses. */
          }
        }
        setNotice("Check your inbox, then sign in with your password.");
      } else if (screen === "resend")
        setNotice("If verification is pending, a new link is on its way.");
      else if (screen === "forgot")
        setNotice(
          "If this email has a password account, a reset link is on its way.",
        );
      else {
        history.replaceState(null, "", location.pathname);
        setNotice(
          screen === "verify"
            ? "Email verified. You can sign in."
            : "Password updated. Sign in again.",
        );
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="form-stack access-fields" onSubmit={submit} inert={!ready}>
      {wantsEmail && (
        <label>
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            maxLength={254}
            required
            placeholder={local ? "learner@eden.test" : "you@example.com"}
          />
        </label>
      )}
      {wantsPassword && (screen === "signin"
        ? <PasswordField label="Password" name="password"/>
        : <NewPasswordFields label={screen === "reset" ? "New password" : "Password"}/>)}
      {local && screen === "signup" && (
        <small>
          Local practice uses an invented address ending in @eden.test.
        </small>
      )}
      {screen === "signin" && (
        <div className="access-links">
          <Link className="subtle-link" href="/forgot">
            Forgot password?
          </Link>
          <Link className="subtle-link" href="/resend">
            Resend verification
          </Link>
        </div>
      )}
      {error && (
        <p role="alert" className="error-line">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice} <Link href={withDestination("/signin", next)}>Sign in</Link>
        </p>
      )}
      <button className="button" disabled={busy || !ready}>
        {busy
          ? "Please wait…"
          : {
              signin: "Sign in",
              signup: "Create account",
              forgot: "Send reset link",
              reset: "Save password",
              verify: "Verify email",
              resend: "Resend verification link",
            }[screen]}
      </button>
    </form>
  );
}
