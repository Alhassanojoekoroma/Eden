import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';

/**
 * Public shell: the marketing header and footer a guest sees.
 *
 * Signed-in students get components/layout/app-shell.tsx instead — a task
 * surface with side navigation rather than a page that is selling them
 * something.
 */
export function PublicShell({
  aiAvailable,
  children,
}: {
  aiAvailable: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader user={null} aiAvailable={aiAvailable} />
      <main id="main" className="flex-1 pb-16 pt-6 sm:pt-8">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
