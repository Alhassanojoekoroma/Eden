'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId } from 'react';
import { cn } from '@/lib/ui/cn';

/**
 * Application header.
 *
 * Mobile keeps only the high-priority destinations behind a disclosure
 * (UI/UX spec section 10). The disclosure is a native `<details>` element, so it
 * opens and closes before any JavaScript has loaded — which matters on the
 * low-end phones and slow connections this product targets. The only reason
 * this is a Client Component at all is the active-route highlight.
 */

interface NavItem {
  href: string;
  label: string;
  requiresAI?: boolean;
}

const NAV: NavItem[] = [
  { href: '/library', label: 'Exam library' },
  { href: '/papers', label: 'Search papers' },
  { href: '/study', label: 'AI tutor', requiresAI: true },
  { href: '/practice', label: 'Practice' },
  { href: '/me', label: 'My learning' },
];

export function SiteHeader({
  user,
  aiAvailable,
}: {
  user: { displayName: string } | null;
  aiAvailable: boolean;
}) {
  const pathname = usePathname();
  const menuId = useId();

  const items = NAV.filter((item) => !item.requiresAI || aiAvailable);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-line-soft bg-primary text-white">
      <div className="shell flex h-14 items-center gap-4 sm:h-16">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 text-[1.05rem] font-bold tracking-[-0.03em] text-white sm:text-title"
        >
          <span aria-hidden="true" className="relative grid h-6 w-6 place-items-center">
            <span className="absolute inset-0 rounded-full border-[2.5px] border-white" />
            <span className="absolute inset-[5px] rounded-full border-2 border-white border-l-transparent" />
          </span>
          <span>
            PastPaper<span className="font-medium text-lavender"> Salone</span>
          </span>
        </Link>

        <nav aria-label="Main" className="ml-auto hidden lg:block">
          <ul className="flex items-center gap-1">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  className={cn(
                    'rounded-sm px-3 py-2 text-caption font-semibold transition',
                    isActive(item.href)
                      ? 'bg-white/10 text-white'
                      : 'text-lavender hover:bg-white/10 hover:text-white',
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          {user ? (
            <Link
              href="/me/settings"
              className="hidden items-center gap-2 rounded-full py-1 pl-1 pr-3 text-caption font-semibold text-white transition hover:bg-white/10 sm:flex"
            >
              <span
                aria-hidden="true"
                className="grid h-7 w-7 place-items-center rounded-full bg-pink text-caption font-bold text-ink"
              >
                {initialsOf(user.displayName)}
              </span>
              <span className="max-w-[10ch] truncate">{user.displayName}</span>
            </Link>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/login"
                className="rounded-sm px-3 py-2 text-caption font-semibold text-lavender transition hover:text-white"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-sm bg-white px-3.5 py-2 text-caption font-semibold text-primary transition hover:bg-lavender"
              >
                Create account
              </Link>
            </div>
          )}
        </div>
      </div>

      {/*
        Mobile disclosure. Keying on the pathname remounts it after navigation,
        which closes the menu without an effect that reacts to the route.
      */}
      <details key={pathname} id={menuId} className="group border-t border-white/15 lg:hidden">
        <summary className="shell flex min-h-[44px] cursor-pointer list-none items-center justify-between py-3 text-caption font-semibold text-lavender [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Open menu</span>
          <span className="hidden group-open:inline">Close menu</span>
          <span aria-hidden="true" className="flex flex-col gap-[3px]">
            <span className="h-0.5 w-5 bg-white transition group-open:translate-y-[5px] group-open:rotate-45" />
            <span className="h-0.5 w-5 bg-white transition group-open:opacity-0" />
            <span className="h-0.5 w-5 bg-white transition group-open:-translate-y-[5px] group-open:-rotate-45" />
          </span>
        </summary>

        <nav aria-label="Main (mobile)" className="shell pb-2">
          <ul className="flex flex-col">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  className={cn(
                    'block rounded-sm px-3 py-3 text-body font-semibold',
                    isActive(item.href) ? 'bg-white/10 text-white' : 'text-lavender',
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li className="mt-2 border-t border-white/15 pt-2">
              {user ? (
                <Link
                  href="/me/settings"
                  className="block px-3 py-3 text-body font-semibold text-white"
                >
                  {user.displayName} · Settings
                </Link>
              ) : (
                <div className="flex gap-2 px-3 py-2">
                  <Link
                    href="/login"
                    className="flex-1 rounded-sm border border-white/40 px-3 py-2.5 text-center text-caption font-semibold text-white"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    className="flex-1 rounded-sm bg-white px-3 py-2.5 text-center text-caption font-semibold text-primary"
                  >
                    Create account
                  </Link>
                </div>
              )}
            </li>
          </ul>
        </nav>
      </details>
    </header>
  );
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part.charAt(0).toUpperCase()).join('') || '?';
}
