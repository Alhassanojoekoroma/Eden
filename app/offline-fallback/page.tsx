import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui';

export const metadata: Metadata = { title: 'You are offline' };

/**
 * Served by the service worker when a navigation fails and nothing suitable is
 * cached. Precached at install time, so it is always available.
 */
export default function OfflineFallbackPage() {
  return (
    <div className="shell max-w-xl py-12">
      <p className="text-caption font-bold uppercase tracking-[0.14em] text-ink-subtle">Offline</p>
      <h1 className="mt-3 text-heading">You are not connected</h1>
      <p className="mt-3 text-body leading-relaxed text-ink-muted">
        This page has not been saved to your device, so it needs a connection to load. Anything you
        have already opened, and any study pack you have downloaded, still works.
      </p>

      <ul className="mt-6 space-y-2 text-body leading-relaxed text-ink-muted">
        <li>Your downloaded study packs are available under Offline study</li>
        <li>Quiz answers you save now will be marked when you reconnect</li>
        <li>The AI study assistant needs a connection and will not work yet</li>
      </ul>

      <div className="mt-7 flex flex-wrap gap-3">
        <ButtonLink href="/offline">Offline study</ButtonLink>
        <ButtonLink href="/" variant="outline">
          Try the home page
        </ButtonLink>
      </div>
    </div>
  );
}
