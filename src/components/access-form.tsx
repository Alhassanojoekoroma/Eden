"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { send } from "./api";
type Screen = "signin" | "signup" | "forgot" | "reset" | "verify" | "resend";
export function AccessForm({
  screen,
  local,
}: {
  screen: Screen;
  local: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  const wantsEmail = ["signup", "signin", "forgot", "resend"].includes(screen);
  const wantsPassword = ["signup", "signin", "reset"].includes(screen);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") || "").trim(),
      password = String(data.get("password") || "");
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
        router.replace("/home");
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
            router.replace("/onboarding");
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
    <form className="form-stack access-fields" onSubmit={submit}>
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
      {wantsPassword && (
        <label>
          {screen === "reset" ? "New password" : "Password"}
          <input
            type="password"
            name="password"
            minLength={screen === "signin" ? 1 : 12}
            maxLength={128}
            autoComplete={
              screen === "signin" ? "current-password" : "new-password"
            }
            required
          />
          {screen !== "signin" && <small>Use at least 12 characters.</small>}
        </label>
      )}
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
          {notice} <Link href="/signin">Sign in</Link>
        </p>
      )}
      <button className="button" disabled={busy}>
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
