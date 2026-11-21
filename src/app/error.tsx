"use client";
import Link from "next/link";
export default function ErrorPage({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main id="main" className="account-panel">
      <h1>Couldn’t load this page.</h1>
      <p>Check your connection and try again.</p>
      <div className="actions">
        <button className="button" onClick={reset}>
          Try again
        </button>
        <Link href="/">Back to EDEN</Link>
      </div>
    </main>
  );
}
