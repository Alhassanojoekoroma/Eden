import Link from "next/link";
import { notFound } from "next/navigation";
import { PracticalLabs } from "@/components/practical-labs";
import { SimulationPractice } from "@/components/simulation-practice";
import { StudentShell } from "@/components/student-shell";
import styles from "@/components/study-sections.module.css";
import { examLevelSchema } from "@/lesson/simulation/contracts";
import { photoReviewReady } from "@/server/photo-review";
import { pageUser } from "@/server/session";
import { SubjectBadge } from "@/tutor/SubjectBadge";

export default async function SubjectPractice({ params }: { params: Promise<{ subject: string }> }) {
  const { subject } = await params;
  if (subject !== "chemistry" && subject !== "biology" && subject !== "physics") notFound();

  const { id, profile } = await pageUser("/practice/" + subject);
  const isPhysics = subject === "physics";

  return (
    <StudentShell active="/practice">
      <Link className="back-link" href="/practice">Back to practice</Link>
      <p className="eyebrow">Interactive science</p>
      <h1>{isPhysics ? "Physics practicals" : subject === "chemistry" ? "Chemistry practicals" : "Biology practicals"}</h1>
      {isPhysics ? (
        <div className={styles.tools}>
          <nav className={styles.switcher} aria-label="Science practicals">
            <Link className={styles.tabLink} href="/practice/chemistry">Chemistry</Link>
            <Link className={styles.tabLink} href="/practice/biology">Biology</Link>
            <Link className={styles.tabLink} href="/practice/physics" aria-current="page">Physics</Link>
          </nav>
          <section className={styles.panel} aria-label="Physics practical">
            <SubjectBadge subject="Physics" kind="practical" showName />
            <SimulationPractice subjectFilter="Physics" owner={id} examLevel={examLevelSchema.parse(profile!.trackCode)}
              buddyMode={profile!.buddyMode} audioEnabled={profile!.audioEnabled}
              photoReview={photoReviewReady()} remoteVoice={process.env.EDEN_TTS_MODE === "provider"} />
          </section>
        </div>
      ) : (
        <PracticalLabs key={subject} initialLab={subject} subjectPage />
      )}
    </StudentShell>
  );
}
