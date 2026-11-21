import { Brand } from "@/components/brand";
import { SignOut } from "@/components/session-controls";
import { Preferences } from "@/components/preferences";
import { pageUser } from "@/server/session";
import { catalogue } from "@/server/catalogue";
import { privacyVersion } from "@/lesson/contracts";
export default async function Onboarding() {
  const { profile } = await pageUser(false);
  return (
    <div className="site">
      <header className="site-header">
        <Brand />
        <SignOut />
      </header>
      <Preferences
        catalogue={await catalogue()}
        saved={
          profile?.consentVersion === privacyVersion
            ? {
                trackCode: profile.trackCode,
                subjectCode: profile.subjectCode,
                topicId: profile.topicId,
                experience: profile.experience,
                subjects: profile.subjects,
                displayName: profile.user.name || "",
              }
            : undefined
        }
      />
    </div>
  );
}
