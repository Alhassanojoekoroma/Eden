import Link from "next/link";
import { Brand, Icon } from "@/components/brand";
import { AngleDrawing } from "@/components/geometry";
import { sampleEnabled } from "@/server/sample";
import { angles } from "@/server/content";

export const dynamic = "force-dynamic";
export default function Landing() {
  const sample = sampleEnabled();
  return (
    <div className="site">
      <header className="site-header">
        <Brand />
        <nav aria-label="Main navigation">
          <Link href="/privacy">Privacy</Link>
          <Link className="outline-button" href="/home">
            My learning
          </Link>
        </nav>
      </header>
      <main id="main" className="landing">
        <section className="intro">
          <p className="eyebrow">
            <span className="rule" /> Exam practice for Sierra Leone
          </p>
          <h1>
            Learn by
            <br />
            <em>working it out.</em>
          </h1>
          <p className="lead">
            Explore a diagram, try an answer, and follow a visual hint when you
            need one.
          </p>
          <div className="actions">
            <Link className="button" href="/home">
              Start learning
            </Link>
            {sample && (
              <Link className="subtle-link" href="/sample">
                Try a sample lesson
              </Link>
            )}
          </div>
        </section>
        <section className="feature" aria-label="Featured mathematics lesson">
          <div className="feature-head">
            <span>
              <Icon name="compass" size={17} />
              Geometry
            </span>
            <span>BECE · Mathematics</span>
          </div>
          <div className="feature-diagram">
            <AngleDrawing
              given={
                angles.lesson.widgetType === "angle_sum"
                  ? angles.lesson.given
                  : []
              }
            />
          </div>
          <Link className="feature-foot" href={sample ? "/sample" : "/home"}>
            <span>
              <small>Interactive lesson</small>
              <strong>Angles around a point</strong>
            </span>
            <span className="round-icon">
              <Icon name="book" />
            </span>
          </Link>
        </section>
      </main>
      <footer className="site-footer">
        <span>EDEN Learning</span>
        <span>Original exam-style exercises</span>
      </footer>
    </div>
  );
}
