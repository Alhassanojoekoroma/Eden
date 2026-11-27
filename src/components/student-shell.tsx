import Link from "next/link";
import { Brand } from "./brand";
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
  const links = [
    ["/home", "Home"],
    ["/subjects", "Subjects"],
    ["/practice", "Practice"],
    ["/mocks", "Mocks"],
    ["/results", "Results"],
    ["/account", "Account"],
  ];
  const navigation = (
    <nav aria-label="Student navigation">
      {links.map(([href, title]) => (
        <Link
          href={href}
          key={href}
          aria-current={active === href ? "page" : undefined}
        >
          {title}
        </Link>
      ))}
    </nav>
  );
  return (
    <div className="student-shell">
      <header className="student-bar">
        <Brand />
        <div className="desktop-navigation">{navigation}</div>
        <details className="mobile-navigation">
          <summary>Menu</summary>
          {navigation}
        </details>
      </header>
      <main id="main" className="student-main">
        {owner && <SyncStatus owner={owner} refreshOnSave={refreshOnSave} />}
        {children}
      </main>
    </div>
  );
}
