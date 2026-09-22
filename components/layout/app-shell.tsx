'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { logoutAction } from '@/app/actions/auth';
import { Icon, type IconName } from '@/components/ui/icon';
import { cn } from '@/lib/ui/cn';

/**
 * Authenticated application shell.
 *
 * A signed-in student is in a task, not being sold to, so the chrome changes:
 * a persistent side navigation on desktop, a bottom tab bar on phones. The
 * sidebar sits on its own neutral layer (ink, against the light content
 * surface) so the working area reads as the page and the navigation reads as
 * furniture.
 *
 * Guests keep the marketing header — see components/layout/public-shell.tsx.
 */

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  requiresAI?: boolean;
  /**
   * Shown only to a teacher or school administrator. This is presentation, not
   * a permission: /teach re-checks membership server-side, so a student who
   * types the URL still gets the same page as a teacher with no schools.
   */
  requiresTeaching?: boolean;
}

const PRIMARY: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: 'home' },
  { href: '/library', label: 'Exam library', icon: 'library' },
  { href: '/papers', label: 'Find papers', icon: 'search' },
  { href: '/exams', label: 'Examinations', icon: 'clock' },
  { href: '/study', label: 'AI tutor', icon: 'sparkle', requiresAI: true },
  { href: '/practice', label: 'Practice', icon: 'practice' },
  { href: '/guides', label: 'Study guides', icon: 'guide' },
  { href: '/teach', label: 'Teaching', icon: 'library', requiresTeaching: true },
];

const SECONDARY: NavItem[] = [
  { href: '/me/bookmarks', label: 'Saved', icon: 'bookmark' },
  { href: '/me', label: 'Progress', icon: 'progress' },
  { href: '/offline', label: 'Offline study', icon: 'offline' },
];

/** The five destinations that fit a phone tab bar. */
const MOBILE_TABS: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: 'home' },
  { href: '/papers', label: 'Papers', icon: 'search' },
  { href: '/study', label: 'Tutor', icon: 'sparkle', requiresAI: true },
  { href: '/practice', label: 'Practice', icon: 'practice' },
  { href: '/me', label: 'Progress', icon: 'progress' },
];

export function AppShell({
  user,
  aiAvailable,
  canTeach = false,
  children,
}: {
  user: { displayName: string; email: string };
  aiAvailable: boolean;
  canTeach?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();

  const visible = (items: NavItem[]) =>
    items.filter(
      (item) => (!item.requiresAI || aiAvailable) && (!item.requiresTeaching || canTeach),
    );

  // Exact match for index routes, prefix match otherwise, so /me does not stay
  // lit while the student is on /me/bookmarks.
  const isActive = (href: string) => {
    if (href === '/me' || href === '/dashboard') return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const mobileTabs = visible(MOBILE_TABS);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-white/10 bg-ink text-white lg:flex">
        <div className="px-5 py-5">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 text-[1.05rem] font-bold tracking-[-0.03em] text-white"
          >
            <BrandMark />
            <span>
              PastPaper<span className="font-medium text-white/55"> Salone</span>
            </span>
          </Link>
        </div>

        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
          <ul className="space-y-0.5">
            {visible(PRIMARY).map((item) => (
              <li key={item.href}>
                <SidebarLink item={item} active={isActive(item.href)} />
              </li>
            ))}
          </ul>

          <p className="px-3 pb-2 pt-6 text-caption font-semibold uppercase tracking-[0.12em] text-white/55">
            Your work
          </p>
          <ul className="space-y-0.5">
            {visible(SECONDARY).map((item) => (
              <li key={item.href}>
                <SidebarLink item={item} active={isActive(item.href)} />
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-white/10 p-3">
          <Link
            href="/me/settings"
            className={cn(
              'flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors duration-150',
              isActive('/me/settings') ? 'bg-white/12 text-white' : 'text-white/70 hover:bg-white/8 hover:text-white',
            )}
          >
            <Avatar name={user.displayName} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-caption font-semibold text-white">
                {user.displayName}
              </span>
              <span className="block truncate text-caption text-white/60">{user.email}</span>
            </span>
            <Icon name="settings" size={16} className="shrink-0 text-white/60" />
          </Link>

          <form action={logoutAction} className="mt-1 border-t border-white/10 pt-1">
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-caption font-medium text-white/60 transition-colors duration-150 hover:bg-white/8 hover:text-white"
            >
              <Icon name="signout" size={18} />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* Content column */}
      <div className="flex min-w-0 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line-soft bg-surface-raised px-4 lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2 font-bold tracking-[-0.03em] text-ink">
            <BrandMark tone="ink" />
            <span className="text-[0.95rem]">PastPaper</span>
          </Link>

          <Link
            href="/me/settings"
            className="ml-auto flex items-center gap-2 rounded-full p-0.5 pr-2 text-caption font-semibold text-ink-muted"
          >
            <Avatar name={user.displayName} tone="light" />
            <span className="sr-only">Settings for {user.displayName}</span>
          </Link>
        </header>

        <main id="main" className="flex-1 pb-24 pt-6 lg:pb-16 lg:pt-8">
          {children}
        </main>
      </div>

      {/* Mobile tab bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line-soft bg-surface-raised pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${mobileTabs.length}, 1fr)` }}>
          {mobileTabs.map((item) => {
            const active = isActive(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 transition-colors duration-150',
                    active ? 'text-primary' : 'text-ink-subtle',
                  )}
                >
                  <Icon name={active && item.icon === 'bookmark' ? 'bookmark-filled' : item.icon} size={22} />
                  <span className="text-[0.625rem] font-semibold leading-none">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-3 rounded-md px-3 py-2.5 text-[0.8125rem] font-medium transition-colors duration-150',
        active
          ? 'bg-primary text-white'
          : 'text-white/70 hover:bg-white/8 hover:text-white',
      )}
    >
      <Icon name={item.icon} size={18} className="shrink-0" />
      {item.label}
    </Link>
  );
}

function BrandMark({ tone = 'light' }: { tone?: 'light' | 'ink' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative grid h-6 w-6 shrink-0 place-items-center',
        tone === 'ink' ? 'text-primary' : 'text-white',
      )}
    >
      <span className="absolute inset-0 rounded-full border-[2.5px] border-current" />
      <span className="absolute inset-[5px] rounded-full border-2 border-current border-l-transparent" />
    </span>
  );
}

function Avatar({ name, tone = 'dark' }: { name: string; tone?: 'dark' | 'light' }) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || '?';

  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid h-8 w-8 shrink-0 place-items-center rounded-full text-caption font-bold',
        tone === 'dark' ? 'bg-pink text-ink' : 'bg-lavender text-primary-ink',
      )}
    >
      {initials}
    </span>
  );
}
