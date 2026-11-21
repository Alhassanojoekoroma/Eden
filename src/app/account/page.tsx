import Link from "next/link";
import { pageUser } from "@/server/session";
import { StudentShell } from "@/components/student-shell";
import { Settings } from "@/components/settings";
import { SignOut } from "@/components/session-controls";
export default async function Account() {
  const { profile } = await pageUser();
  const { audioEnabled, voiceSpeed, voiceName, reducedMotion } = profile!;
  return (
    <StudentShell active="/account">
      <p className="eyebrow">{profile!.trackCode}</p>
      <h1>Account</h1>
      <p>{profile!.user.name}</p>
      <div className="actions">
        <Link className="subtle-link" href="/onboarding">
          Learning preferences
        </Link>
        <Link className="subtle-link" href="/forgot">
          Reset password
        </Link>
        <SignOut />
      </div>
      <h2>Accessibility and voice</h2>
      <Settings
        initial={{ audioEnabled, voiceSpeed, voiceName, reducedMotion }}
      />
    </StudentShell>
  );
}
