import Link from "next/link";
import { Brand, Icon } from "@/components/brand";
import { SignOut } from "@/components/session-controls";
import { Launch } from "@/components/launch";
import { pageUser } from "@/server/session";
import { catalogue, progressFor } from "@/server/catalogue";
export default async function Home() {
  const { id, profile } = await pageUser();
  const [tracks, progress] = await Promise.all([catalogue(), progressFor(id)]);
  const track = tracks.find((t) => t.code === profile!.trackCode);
  const topics =
    track?.topics.filter((t) => t.subjectCode === profile!.subjectCode) || [];
  const first =
    topics.find((t) => t.id === profile!.topicId)?.lessons[0] ||
    topics[0]?.lessons[0];
  const active = progress.latest.find(
    (a) =>
      !a.completedAt &&
      topics.some((t) => t.id === a.lessonVersion.lesson.topicId),
  );
  return (
    <div className="site">
      <header className="site-header">
        <Brand />
        <nav>
          <Link href="/onboarding">Preferences</Link>
          <SignOut />
        </nav>
      </header>
      <main id="main" className="dashboard">
        <p className="eyebrow">
          <span className="rule" />
          {track?.code} · {topics[0]?.subject || "Learning"}
        </p>
        <h1>My learning</h1>
        {(first || active) && (
          <section className="continue-panel">
            <div>
              <p className="eyebrow">Continue learning</p>
              <h2>{active?.lessonVersion.title || first.title}</h2>
            </div>
            {active ? (
              <Link className="button" href={"/lesson/" + active.id}>
                Resume lesson
              </Link>
            ) : (
              <Launch versionId={first.id} />
            )}
          </section>
        )}
        <section>
          <h2>Your lessons</h2>
          {topics.length === 0 && (
            <p>
              No lessons are available for this selection.{" "}
              <Link href="/onboarding">Change preferences</Link>
            </p>
          )}
          {topics.map((t) =>
            t.lessons.map((l) => (
              <article className="lesson-row" key={l.id}>
                <span className="lesson-icon">
                  <Icon
                    name={
                      t.subjectCode === "mathematics" ? "compass" : "pencil"
                    }
                  />
                </span>
                <div>
                  <h3>{l.title}</h3>
                  <small>
                    {t.subject}
                    {l.preview ? " · Development sample" : ""}
                  </small>
                </div>
                <Launch versionId={l.id} label="Open" modes />
              </article>
            )),
          )}
        </section>
        {progress.mastery.length > 0 && (
          <section>
            <h2>Saved progress</h2>
            {progress.mastery.map((m) => (
              <div key={m.topicId} className="progress-row">
                <strong>{m.topic.title}</strong>
                <span>
                  {m.completions} completed · {m.independentWins} correct on the
                  first try without hints
                </span>
              </div>
            ))}
          </section>
        )}
        {progress.latest.some((a) => a.completedAt) && (
          <section>
            <h2>Recent work</h2>
            {progress.latest
              .filter((a) => a.completedAt)
              .slice(0, 4)
              .map((a) => (
                <Link
                  key={a.id}
                  href={"/lesson/" + a.id}
                  className="progress-row"
                >
                  <strong>{a.lessonVersion.title}</strong>
                  <span>
                    {a.mode.toLowerCase()} ·{" "}
                    {a.score === 1 ? "Correct" : "Submitted"}
                  </span>
                </Link>
              ))}
          </section>
        )}
      </main>
    </div>
  );
}
