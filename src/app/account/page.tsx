import Link from "next/link";
import { pageUser } from "@/server/session";
import { StudentShell } from "@/components/student-shell";
import { Settings } from "@/components/settings";
import { ChangePassword } from "@/components/change-password";
import { database } from "@/server/db";
import { SignOut } from "@/components/session-controls";
export default async function Account() {
  const { id, profile } = await pageUser("/account");
  const credential = await database().passwordCredential.findUnique({where:{userId:id},select:{userId:true}});
  const { audioEnabled, voiceSpeed, voiceName, reducedMotion, celebrationSound, hapticsEnabled } = profile!;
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
      {credential && <ChangePassword/>}
      <h2>Accessibility and voice</h2>
      <Settings
        initial={{ audioEnabled, voiceSpeed, voiceName, reducedMotion, celebrationSound, hapticsEnabled }}
      />
    </StudentShell>
  );
}
