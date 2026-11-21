import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { GoogleButton } from "@/components/session-controls";
import { googleReady } from "@/auth";
import { sessionId } from "@/server/session";
import { sampleEnabled } from "@/server/sample";
export const dynamic = "force-dynamic";
export default async function Signin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await sessionId()) redirect("/home");
  const { error } = await searchParams;
  return (
    <div className="site">
      <header className="site-header">
        <Brand />
        <Link href="/privacy">Privacy</Link>
      </header>
      <main id="main" className="account-panel">
        <h1>Your learning space.</h1>
        <p>Sign in to choose your exam track and save your progress.</p>
        {error && (
          <p role="alert" className="notice">
            {error === "OAuthAccountNotLinked"
              ? "Use the Google account you first signed in with."
              : "Sign-in was interrupted. You can try again."}
          </p>
        )}
        {googleReady() ? (
          <GoogleButton />
        ) : (
          <p className="notice" role="status">
            Google sign-in is awaiting configuration for this environment.
          </p>
        )}
        {sampleEnabled() && (
          <Link className="subtle-link" href="/sample">
            Try the angle lesson without an account
          </Link>
        )}
      </main>
    </div>
  );
}
