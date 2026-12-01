import { Brand } from "@/components/brand";
import { SignOut } from "@/components/session-controls";
import { Preferences } from "@/components/preferences";
import { pageUser } from "@/server/session";
import { catalogue } from "@/server/catalogue";
import { privacyVersion } from "@/lesson/contracts";
import { learningDestination, onboardingDestination } from "@/navigation";
export default async function Onboarding({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams))
    if (typeof value === "string") query.set(key, value);
  const draft = onboardingDestination(query);
  const { profile } = await pageUser(draft, false);
  const initialSearch = draft.split("?")[1] ?? "";
  const next = learningDestination(
    new URLSearchParams(initialSearch).get("next"),
  );
  return (
    <div className="site">
      <header className="site-header">
        <Brand />
        <SignOut />
      </header>
      <Preferences
        next={next}
        initialSearch={initialSearch}
        catalogue={await catalogue()}
        saved={
          profile?.consentVersion === privacyVersion
            ? {
                trackCode: profile.trackCode,
                subjectCode: profile.subjectCode,
                topicId: profile.topicId,
                experience: profile.experience,
                audioEnabled: profile.audioEnabled,
                subjects: profile.subjects,
                displayName: profile.user.name || "",
              }
            : undefined
        }
      />
    </div>
  );
}
