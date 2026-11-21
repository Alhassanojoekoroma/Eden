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
        <h1>Privacy &amp; terms</h1>
        <h2>Local reviewer access</h2>
        <p>
          Use an invented learner identity. Real student enrolment is awaiting
          the owner’s guardian consent and privacy review. Exercises are
          original previews pending educator review.
        </p>
        <h2>Your learning account</h2>
        <p>
          EDEN keeps a password hash or an optional Google account link, your
          subject choices, consent, submitted answers and progress. Learner
          records are private. In learning preferences you can withdraw consent
          and sign out on all devices.
        </p>
        <h2>Tutor and voice</h2>
        <p>
          Each microphone session requires your action. Your browser’s speech
          service may process sound online. EDEN stores no audio. You can edit a
          transcription before sending. The tutor uses lesson guidance locally.
          Approved exercises may use a configured model for the current
          question. Keep personal details out of tutor questions.
        </p>
        <h2>Review and support</h2>
        <p>
          Contact the organiser who invited you to request export, correction or
          deletion. Terms, retention and the pilot contact must be approved
          before real learners join.
        </p>
        <Link className="subtle-link" href="/">
          Back to EDEN
        </Link>
      </main>
    </div>
  );
}
