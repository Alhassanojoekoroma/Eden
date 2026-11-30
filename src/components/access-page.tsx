import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "./brand";
import { AccessForm } from "./access-form";
import { googleReady } from "@/auth";
import { localMail, mailReady } from "@/server/mail";
import { sessionId } from "@/server/session";
import { GoogleButton } from "./session-controls";
import { headers } from "next/headers";
import { learningDestination, withDestination } from "@/navigation";
import { requestOrigin, matchesAuthOrigin } from "@/server/origin";
export async function AccessPage({
  screen,
  error,
  destination,
}: {
  screen: "signin" | "signup" | "forgot" | "verify" | "reset" | "resend";
  error?: string;
  destination?: string;
}) {
  const next = learningDestination(destination);
  const onAuthOrigin = matchesAuthOrigin(requestOrigin(await headers()));
  if ((screen === "signin" || screen === "signup") && (await sessionId()))
    redirect(next);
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
        {(screen === "signup" || screen === "forgot" || screen === "resend") && !mailReady()
          ? <p className="notice" role="status">Email delivery is awaiting configuration. Existing reviewers can <Link href={withDestination("/signin",next)}>sign in</Link>{screen === "signup" && <> or <Link href="/">try a demonstration</Link></>}.</p>
          : <AccessForm screen={screen} local={localMail()} next={next} />}
        {(screen === "signin" || screen === "signup") && (
          <>
            {googleReady() && onAuthOrigin ? (
              <GoogleButton next={next} />
            ) : (
              <small className="muted">
                {googleReady()
                  ? "Use email to sign in on this address. Google sign-in uses EDEN’s configured address."
                  : "Google sign-in is unavailable in this build."}
              </small>
            )}
            <p>
              {screen === "signin" ? "New to EDEN? " : "Already registered? "}
              <Link
                className="subtle-link"
                href={withDestination(
                  screen === "signin" ? "/signup" : "/signin",
                  next,
                )}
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
