import Link from "next/link";
import { Brand } from "@/components/brand";
export default function Privacy() {
  return (
    <div className="site">
      <header className="site-header">
        <Brand />
        <Link href="/home">My learning</Link>
      </header>
      <main id="main" className="article">
        <h1>Your privacy</h1>
        <p>
          EDEN uses your Google email and account identifier to sign you in.
          Your exam choices, answers, hints and progress stay in your learning
          account.
        </p>
        <h2>Before you join</h2>
        <p>
          If you need permission to use a learning account, ask a parent,
          guardian or your pilot organiser before you continue. You can try the
          development sample without giving your name or signing in.
        </p>
        <h2>While you learn</h2>
        <p>
          EDEN stores account and lesson records in PostgreSQL on Neon. Other
          learners cannot see them. Hints have captions. Voice is optional and
          uses your device’s speech service. EDEN does not request your
          microphone.
        </p>
        <h2>Your choices</h2>
        <p>
          In learning preferences you can change your track or withdraw consent
          and end your sessions. For an account export, correction or deletion,
          contact the organiser who invited you. Original development exercises
          are awaiting educator review.
        </p>
        <Link className="subtle-link" href="/">
          Back to EDEN
        </Link>
      </main>
    </div>
  );
}
