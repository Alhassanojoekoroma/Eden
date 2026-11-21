import Link from "next/link";
import { Brand } from "./brand";
export function StudentShell({
  children,
  active,
}: {
  children: React.ReactNode;
  active?: string;
}) {
  const links = [
    ["/home", "Home"],
    ["/subjects", "Subjects"],
    ["/practice", "Practice"],
    ["/mocks", "Mocks"],
    ["/results", "Results"],
    ["/account", "Account"],
  ];
  return (
    <div className="student-shell">
      <header className="student-bar">
        <Brand />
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
      </header>
      <main id="main" className="student-main">
        {children}
      </main>
    </div>
  );
}
