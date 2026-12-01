import Link from "next/link";
import { StudentShell } from "@/components/student-shell";
import { pageUser } from "@/server/session";
import { examLevelSchema } from "@/lesson/simulation/contracts";
import { voiceRequest } from "@/server/voice-provider";
import { photoReviewReady } from "@/server/photo-review";
import { SimulationPractice } from "@/components/simulation-practice";
export default async function Page(){
  const {profile}=await pageUser("/practice/simulations");
  const level=examLevelSchema.parse(profile!.trackCode);
  return <StudentShell active="/practice">
    <Link className="back-link" href="/practice">‹ Practice bank</Link>
    <p className="eyebrow">{level} · Original interactive exercises</p>
    <h1>Interactive practice</h1>
    <SimulationPractice examLevel={level} buddyMode={profile!.buddyMode} audioEnabled={profile!.audioEnabled} photoReview={photoReviewReady()} remoteVoice={Boolean(voiceRequest())}/>
  </StudentShell>;
}
