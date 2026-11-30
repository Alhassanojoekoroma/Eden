import Link from "next/link";
import { Brand, Icon } from "@/components/brand";
import { StudyArt, SubjectArt } from "@/components/study-art";
import { PublicExercise, type PublicDemo } from "@/components/public-exercise";
import { sampleEnabled } from "@/server/sample";
import { sessionId } from "@/server/session";
import { publicBuddyPreferences } from "@/server/buddy-preferences";
import { catalogue, visibleVersions } from "@/server/catalogue";
import { database } from "@/server/db";
import { angles, rubricSchema } from "@/server/content";
import { lessonSchema } from "@/lesson/contracts";
import { withDestination } from "@/navigation";
import "./landing.css";
export const dynamic = "force-dynamic";
const tracks = [
  [
    "NPSE",
    "National Primary School Examination",
    "Build the foundations for the end of primary school.",
  ],
  [
    "BECE",
    "Basic Education Certificate Examination",
    "Connect concepts across your junior secondary subjects.",
  ],
  [
    "WASSCE",
    "West African Senior School Certificate Examination",
    "Work through multi-step problems for senior secondary study.",
  ],
];
const faqs = [
  [
    "Which exams can I study for?",
    "Choose NPSE, BECE or WASSCE. Each track lists the subjects and original exercises currently available to you.",
  ],
  [
    "Can I study more than one subject?",
    "Yes. Select any number of subjects in your track and use Manage subjects on your dashboard to change them. Your earlier work stays in your account.",
  ],
  [
    "How does the tutor help?",
    "The guide can read a question, point to a diagram and give a progressively clearer hint after a mistake. You can type a follow-up or start a microphone session in a supported browser. Approved lessons can use a configured AI provider.",
  ],
  [
    "Can I use EDEN on a phone or offline?",
    "The exercises have touch and keyboard controls. Sign-in, starting a new lesson and timed mocks need a connection. On supported browsers, an already opened learning exercise can retain work while you reconnect.",
  ],
  [
    "Are these official past papers?",
    "EDEN currently offers original examination-style practice and timed mocks. Official past papers require source verification and permission before publication.",
  ],
  [
    "Who can see my progress?",
    "Your account shows your saved lessons, practice and mock results. The privacy page explains saved data and consent. There is no public student leaderboard.",
  ],
];
async function publicLabs(): Promise<PublicDemo[]> {
  const ids = ["eden-study-bece-circuit-bench-0", "eden-study-atom-water"];
  const rows = await database().lessonVersion.findMany({
    where: { ...visibleVersions(), lessonId: { in: ids } },
    select: {
      lessonId: true,
      definition: true,
      question: { select: { rubric: true } },
    },
    orderBy: { number: "desc" },
  });
  return ids.flatMap((id, i) => {
    const row = rows.find((v) => v.lessonId === id);
    return row
      ? [
          {
            label: i ? "Chemistry" : "Circuit",
            lesson: lessonSchema.parse(row.definition),
            rubric: rubricSchema.parse(row.question.rubric),
          },
        ]
      : [];
  });
}
export default async function Landing() {
  const [user, catalogResult, labsResult] = await Promise.all([
    sessionId(),
    catalogue().then(
      (value) => ({ value, ok: true }),
      () => ({ value: [], ok: false }),
    ),
    publicLabs().catch(() => []),
  ]);
  const available = catalogResult.value,
    demos = sampleEnabled();
  const start = user ? "/home" : "/signup";
  const buddy = await publicBuddyPreferences(user);
  const sections = (
    <>
      <a href="#exams">Exam tracks</a>
      <a href="#science">Science lab</a>
      <a href="#questions">FAQ</a>
    </>
  );
  return (
    <div className="site entrance">
      <header className="site-header public-header">
        <Brand />
        <nav className="wide-sections" aria-label="Explore EDEN">
          {sections}
        </nav>
        <nav aria-label="Main navigation">
          <Link href={user ? "/home" : "/signin"}>
            {user ? "My learning" : "Sign in"}
          </Link>
          {!user && (
            <Link className="button header-start" href="/signup">
              Get started
            </Link>
          )}
          <details className="public-menu">
            <summary>Menu</summary>
            <div>{sections}</div>
          </details>
        </nav>
      </header>
      <main id="main">
        <section className="landing public-hero" id="try">
          <div className="intro">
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
              Move an angle, build a circuit or balance an equation. Work
              through the reasoning with a tutor beside you.
            </p>
            <div className="actions">
              <Link className="button" href={start}>
                {user ? "Continue learning" : "Start learning"}{" "}
                <Icon name="chevron" size={16} />
              </Link>
              {demos && (
                <Link className="subtle-link" href="/sample">
                  Try a sample lesson
                </Link>
              )}
            </div>
          </div>
          {demos ? (
            <PublicExercise
              {...buddy}
              label="Try an interactive lesson"
              demos={[
                {
                  label: "Geometry",
                  lesson: angles.lesson,
                  rubric: angles.rubric,
                },
              ]}
            />
          ) : (
            <StudyArt />
          )}
        </section>
        <section id="exams" className="public-section">
          <p className="eyebrow">Explore subjects</p>
          <h2>Find your exam track.</h2>
          <div className="exam-columns">
            {tracks.map(([code, name, description]) => {
              const track = available.find((t) => t.code === code);
              const subjects = [
                ...new Map(
                  track?.topics.map((t) => [t.subjectCode, t.subject]),
                ).entries(),
              ];
              const onboarding = "/onboarding?track=" + code + "&step=subjects";
              return (
                <article key={code} id={"track-" + code}>
                  <h3>{code}</h3>
                  <strong>{name}</strong>
                  <p>{description}</p>
                  <ul>
                    {subjects.map(([id, title]) => (
                      <li key={id}>{title}</li>
                    ))}
                  </ul>
                  {subjects.length ? (
                    <Link
                      className="subtle-link"
                      href={
                        user
                          ? onboarding
                          : withDestination("/signup", onboarding)
                      }
                    >
                      Explore {code} <span aria-hidden="true">↗</span>
                    </Link>
                  ) : (
                    <small>
                      {catalogResult.ok
                        ? "Courses awaiting publication."
                        : "The subject catalogue is temporarily unavailable."}
                    </small>
                  )}
                </article>
              );
            })}
          </div>
        </section>
        <section id="science" className="public-section science-showcase">
          <div>
            <p className="eyebrow">Interactive science</p>
            <h2>See what changes.</h2>
            <p>
              Close the switch and watch the current. Change one resistance at a
              time to test your prediction. In chemistry, each coefficient
              changes the atom counts on both sides.
            </p>
            <h3>A tutor who can point.</h3>
            <p>
              Check an answer to see the reasoning. When you need another
              attempt, EDEN can point to the part that matters and talk you
              through the next step.
            </p>
            <p className="public-note">
              In account lessons you can type a follow-up, replay a hint or
              start a voice conversation where your browser supports it.
            </p>
          </div>
          {labsResult.length ? (
            <PublicExercise {...buddy} demos={labsResult} label="Experiment bench" />
          ) : (
            <div className="lab-empty">
              <SubjectArt subject="science" size={100} />
              <p>
                Science experiments appear here as lessons become available.
              </p>
            </div>
          )}
        </section>
        <section className="public-section journey" id="roadmap">
          <div>
            <p className="eyebrow">How EDEN works</p>
            <h2>A path you can pick up again.</h2>
            <p>
              Your subject roadmap shows completed lessons, the next available
              step and the exercise you last opened.
            </p>
          </div>
          <ol>
            {[
              [
                "Choose a track and subjects",
                "Study several subjects together. Each one keeps its own roadmap.",
              ],
              [
                "Work through a lesson",
                "Manipulate a diagram, check your answer and ask for a hint when you need one.",
              ],
              [
                "Practise under exam conditions",
                "Use original questions for revision. Timed mocks keep guidance and answers for the review afterwards.",
              ],
              [
                "Return to your progress",
                "Resume the saved exercise or review your results. Each first lesson completion earns 10 XP. Your dashboard also tracks study streaks and links to mistakes worth revisiting.",
              ],
            ].map(([title, body]) => (
              <li key={title}>
                <strong>{title}</strong>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="public-section local-section">
          <div>
            <p className="eyebrow">Built for Sierra Leone</p>
            <h2>Bring the lesson into the classroom.</h2>
            <p>
              Students can rehearse independently or use a shared screen with a
              teacher. A diagram gives the class something to observe, change
              and explain together.
            </p>
          </div>
          <div>
            <h3>Past papers and revision</h3>
            <p>
              The practice bank and timed mocks use original EDEN questions.
              Historical papers are under source and permission review.
            </p>
            <Link
              className="subtle-link"
              href={
                user ? "/practice" : withDestination("/signin", "/practice")
              }
            >
              Open the practice bank
            </Link>
          </div>
        </section>
        <section id="questions" className="public-section faq">
          <h2>Questions about EDEN</h2>
          <div>
            {faqs.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="public-cta">
          <h2>Ready for your first lesson?</h2>
          <Link className="button" href={start}>
            {user ? "Open my learning" : "Choose my subjects"}{" "}
            <Icon name="chevron" size={16} />
          </Link>
        </section>
      </main>
      <footer className="site-footer public-footer">
        <div>
          <Brand label="EDEN start page" />
          <p>Interactive exam preparation for Sierra Leone.</p>
          <small>© {new Date().getUTCFullYear()} EDEN Learning</small>
        </div>
        <nav aria-label="Exam categories">
          {tracks.map(([code]) => (
            <a key={code} href={"#track-" + code}>
              {code}
            </a>
          ))}
        </nav>
        <nav aria-label="Information">
          <a href="#questions">Help and FAQ</a>
          <Link href="/privacy">Privacy &amp; terms</Link>
        </nav>
      </footer>
    </div>
  );
}
