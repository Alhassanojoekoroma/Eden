import { profileFor } from "@/server/catalogue";
import { Brand } from "./brand";
import { StudentNavigation } from "./student-navigation";
import { sessionId } from "@/server/session";
import { SyncStatus } from "./sync-status";
export async function StudentShell({
  children,
  active,
  refreshOnSave = false,
}: {
  children: React.ReactNode;
  active?: string;
  refreshOnSave?: boolean;
}) {
  const owner = await sessionId();
  const profile = owner ? await profileFor(owner) : null;
  return (
    <div className="student-shell" data-eden-owner={owner ?? undefined} data-eden-reduced={profile?.reducedMotion} data-eden-sound={profile?.celebrationSound} data-eden-haptics={profile?.hapticsEnabled} data-eden-muted={profile?.buddyMode==="OFF"}>
      <header className="student-bar">
        <Brand />
        <StudentNavigation active={active} />
      </header>
      <main id="main" className="student-main">
        {owner && <SyncStatus owner={owner} refreshOnSave={refreshOnSave} />}
        {children}
      </main>
    </div>
  );
}
