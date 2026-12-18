"use client";

import Link from "next/link";
import { useRef } from "react";
import { Icon } from "./brand";

const destinations = [
  ["/home", "Home"], ["/subjects", "Learning"], ["/practice", "Practice"],
  ["/mocks", "Exams"], ["/results", "Results"], ["/account", "Account"],
] as const;

export function StudentNavigation({ active }: { active?: string }) {
  const section = active === "/class" ? "/subjects" : active;
  const menu = useRef<HTMLDetailsElement>(null);
  const link = ([href, title]: typeof destinations[number], className?: string) => (
    <Link key={href} data-eden-target={"nav-"+href.slice(1)} data-tutor-id={"nav."+href.slice(1)} href={href} className={className} aria-current={section === href ? "page" : undefined}
      onClick={() => { if (menu.current) menu.current.open = false; }}>
      {title}
    </Link>
  );
  return (
    <nav className="student-navigation" aria-label="Student navigation">
      <div className="student-primary">{destinations.slice(0, 3).map(d => link(d))}</div>
      <details ref={menu} className="student-menu"
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
        onKeyDown={event => {
          if (event.key === "Escape" && event.currentTarget.open) {
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }
        }}>
        <summary><span className="student-more-label">More</span><span className="student-menu-label">Menu</span><Icon name="chevron" size={15} /></summary>
        <div className="student-menu-links">
          {destinations.map((d, index) => link(d, index < 3 ? "student-menu-primary" : undefined))}
        </div>
      </details>
    </nav>
  );
}
