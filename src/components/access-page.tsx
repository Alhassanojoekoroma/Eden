import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "./brand";
import { AccessForm } from "./access-form";
import { googleReady } from "@/auth";
import { localMail } from "@/server/mail";
import { sessionId } from "@/server/session";
import { GoogleButton } from "./session-controls";
export async function AccessPage({
  screen,
  error,
}: {
  screen: "signin" | "signup" | "forgot" | "verify" | "reset" | "resend";
  error?: string;
}) {
  if ((screen === "signin" || screen === "signup") && (await sessionId()))
    redirect("/home");
  return (
    <div className="site">
      <header className="site-header">
        <Brand />
        <Link href="/privacy">Privacy</Link>
      </header>
      <main id="main" className="access-card">
        <h1>
          {
            {
              signin: "Welcome back.",
              signup: "Create your account.",
              forgot: "Reset your password.",
              verify: "Verify your email.",
              reset: "Choose a new password.",
              resend: "Resend email verification.",
            }[screen]
          }
        </h1>
        {error && <p role="alert">Sign-in was interrupted. Try again.</p>}
        <AccessForm screen={screen} local={localMail()} />
        {(screen === "signin" || screen === "signup") && (
          <>
            {googleReady() ? (
              <GoogleButton />
            ) : (
              <small className="muted">
                Google sign-in is unavailable in this local build.
              </small>
            )}
            <p>
              {screen === "signin" ? "New to EDEN? " : "Already registered? "}
              <Link
                className="subtle-link"
                href={screen === "signin" ? "/signup" : "/signin"}
              >
                {screen === "signin" ? "Create an account" : "Sign in"}
              </Link>
            </p>
          </>
        )}
      </main>
    </div>
  );
}
