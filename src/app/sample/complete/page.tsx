import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { Launch } from "@/components/launch";
import { privacyVersion } from "@/lesson/contracts";
import { withDestination } from "@/navigation";
import { angles } from "@/server/content";
import { profileFor, visibleVersions } from "@/server/catalogue";
import { database } from "@/server/db";
import { openSample, sampleCookie, sampleEnabled } from "@/server/sample";
import { sessionId } from "@/server/session";

// The result is a cookie-backed guest receipt, not a static page.
export const dynamic = "force-dynamic";
export default async function SampleComplete() {
  if (!sampleEnabled()) notFound();
  const token = (await cookies()).get(sampleCookie)?.value;
  if (!token) redirect("/sample");
  const preview = openSample(token);
  if (!preview.state.completed) redirect("/sample");

  const user = await sessionId();
  const profile = user ? await profileFor(user) : null;
  const enrolled = profile?.consentVersion === privacyVersion;
  const version =
    enrolled && profile.trackCode === angles.track
      ? await database().lessonVersion.findFirst({
          where: { lessonId: angles.lesson.id, ...visibleVersions() },
          orderBy: { number: "desc" },
          select: { id: true },
        })
      : null;
  return (
    <div className="site">
      <header className="site-header">
        <Brand />
      </header>
      <main id="main" className="account-panel">
        <h1>Sample complete.</h1>
        <p>You finished Angles around a point.</p>
        {version ? (
          <Launch
            versionId={version.id}
            label="Practise this lesson with the tutor"
          />
        ) : enrolled ? (
          <Link className="button" href="/home">
            My {profile.trackCode} lessons
          </Link>
        ) : (
          <>
            <p>
              Saved progress and tutor questions are available in account
              lessons.
            </p>
            <Link
              className="button"
              href={withDestination(
                user ? "/onboarding" : "/signin",
                "/sample/complete",
              )}
            >
              {user ? "Choose your exam track" : "Sign in for saved practice"}
            </Link>
          </>
        )}
        <form
          action={async () => {
            "use server";
            (await cookies()).delete({ name: sampleCookie, path: "/sample" });
            redirect("/sample");
          }}
        >
          <button className="text-button">Try the sample again</button>
        </form>
      </main>
    </div>
  );
}
