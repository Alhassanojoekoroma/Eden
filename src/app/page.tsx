import Link from "next/link";
import { Brand, Icon } from "@/components/brand";
import { StudyArt } from "@/components/study-art";
import { sampleEnabled } from "@/server/sample";
import { sessionId } from "@/server/session";
export const dynamic = "force-dynamic";
export default async function Landing() {
  const signedIn = Boolean(await sessionId());
  return (
    <div className="site entrance">
      <header className="site-header">
        <Brand />
        <nav aria-label="Main navigation">
          <Link href={signedIn ? "/home" : "/signin"}>
            {signedIn ? "My learning" : "Sign in"}
          </Link>
        </nav>
      </header>
      <main id="main" className="landing">
        <section className="intro">
          <p className="eyebrow">
            <span className="rule" />
            NPSE · BECE · WASSCE
          </p>
          <h1>
            Exam preparation
            <br />
            <em>for Sierra Leone.</em>
          </h1>
          <p className="lead">
            Work through English, mathematics and science with interactive
            lessons and practice exams.
          </p>
          <div className="actions">
            <Link className="button" href={signedIn ? "/home" : "/signup"}>
              {signedIn ? "Continue learning" : "Get started"}{" "}
              <Icon name="chevron" size={16} />
            </Link>
            {sampleEnabled() && (
              <Link className="subtle-link" href="/sample">
                Try a sample lesson
              </Link>
            )}
          </div>
        </section>
        <StudyArt />
      </main>
      <footer className="site-footer">
        <span>EDEN Learning</span>
        <Link href="/privacy">Privacy &amp; terms</Link>
      </footer>
    </div>
  );
}
