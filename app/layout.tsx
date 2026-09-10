import type { Metadata, Viewport } from 'next';
import { DM_Sans, Inter } from 'next/font/google';
import { contactLabel, getCurrentUser } from '@/lib/auth/session';
import { isAIConfigured } from '@/lib/env';
import { AppShell } from '@/components/layout/app-shell';
import { PublicShell } from '@/components/layout/public-shell';
import { ConnectionStatus } from '@/components/offline/connection-status';
import { ServiceWorkerRegistrar } from '@/components/offline/service-worker-registrar';
import './globals.css';

/**
 * Fonts are self-hosted by next/font at build time (Inter and DM Sans, per the
 * PRD token table). Nothing is fetched from a third-party CDN at runtime, which
 * keeps the CSP tight and removes a round trip on a slow connection.
 */
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
  weight: ['400', '500', '600', '700'],
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-dm-sans',
  weight: ['500', '600', '700'],
});

export const metadata: Metadata = {
  title: {
    default: 'PastPaper Salone — Examination preparation for Sierra Leone',
    template: '%s · PastPaper Salone',
  },
  description:
    'Find past examination papers for NPSE, BECE, WASSCE and Private WASSCE, study with an AI tutor, generate practice quizzes and track your revision.',
  applicationName: 'PastPaper Salone',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'PastPaper Salone', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#5B43FF',
  colorScheme: 'light',
};

/**
 * The chrome switches on identity, not on route: a guest is being introduced to
 * the product, a signed-in student is working inside it.
 */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const aiAvailable = isAIConfigured();

  return (
    // Browser extensions commonly add attributes to <html> and <body> before
    // React hydrates (ColorZilla writes cz-shortcut-listen, for example).
    // suppressHydrationWarning applies to this element's own attributes only —
    // one level deep — so real mismatches inside the app are still reported.
    <html
      lang="en"
      className={`${inter.variable} ${dmSans.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-surface" suppressHydrationWarning>
        <a href="#main" className="skip-link">
          Skip to main content
        </a>

        <ConnectionStatus />

        {user ? (
          <AppShell
            user={{ displayName: user.displayName, email: contactLabel(user) }}
            aiAvailable={aiAvailable}
            canTeach={user.role === 'TEACHER' || user.role === 'SCHOOL_ADMIN'}
          >
            {children}
          </AppShell>
        ) : (
          <PublicShell aiAvailable={aiAvailable}>{children}</PublicShell>
        )}

        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
