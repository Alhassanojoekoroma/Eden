import type { Metadata } from 'next';
import { getCurrentUser } from '@/lib/auth/session';
import { getSyncStatus } from '@/lib/offline/sync';
import { listOfflinePacks } from '@/lib/offline/packs';
import { Alert, Badge, Card, EmptyState, PageHeader } from '@/components/ui';
import { PackManager } from '@/components/offline/pack-manager';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Offline study',
  description: 'Download study packs to use without a connection, and see what syncs when you reconnect.',
};

/**
 * Offline study (Offline spec section 9).
 *
 * The two lists below are the honest answer to "what works offline?". They are
 * kept side by side deliberately: the spec forbids implying that AI study works
 * without a connection, and the clearest way to avoid that is to say so.
 */
export default async function OfflinePage() {
  const user = await getCurrentUser();
  const [packs, syncStatus] = await Promise.all([
    listOfflinePacks(),
    user ? getSyncStatus(user.id) : Promise.resolve(null),
  ]);

  return (
    <div className="shell">
      <PageHeader
        title="Offline study"
        description="Download what you need while you have a connection, then keep studying when you do not."
      />

      {/* What works offline, and what does not */}
      <section aria-labelledby="offline-capabilities" className="mb-8 grid gap-4 lg:grid-cols-2">
        <h2 id="offline-capabilities" className="sr-only">
          What works offline
        </h2>

        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Badge tone="success">Works offline</Badge>
          </div>
          <ul className="space-y-2 text-caption leading-relaxed text-ink-muted">
            <li>Pages you have already opened, including the app itself</li>
            <li>Paper details from any study pack you have downloaded</li>
            <li>Downloadable paper documents included in a pack</li>
            <li>Topic notes in a downloaded pack</li>
            <li>Answering a quiz you already opened — answers are stored and marked on reconnect</li>
            <li>Saving and unsaving papers — queued and synced later</li>
          </ul>
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Badge tone="warning">Needs a connection</Badge>
          </div>
          <ul className="space-y-2 text-caption leading-relaxed text-ink-muted">
            <li>The AI study assistant — it runs on our servers, not on your phone</li>
            <li>Generating a new practice quiz or study guide</li>
            <li>Searching for papers you have not already loaded</li>
            <li>Opening a paper that is not in a downloaded pack</li>
            <li>Signing in or creating an account</li>
          </ul>
        </Card>
      </section>

      {syncStatus && (syncStatus.queued > 0 || syncStatus.failed > 0 || syncStatus.conflicts > 0) ? (
        <Alert
          tone={syncStatus.failed > 0 ? 'warning' : 'info'}
          title="Sync status"
          className="mb-6"
        >
          {syncStatus.queued > 0 ? <p>{syncStatus.queued} waiting to be processed.</p> : null}
          {syncStatus.failed > 0 ? (
            <p>
              {syncStatus.failed} could not be synced. They are still stored and will be retried.
            </p>
          ) : null}
          {syncStatus.conflicts > 0 ? (
            <p>
              {syncStatus.conflicts} were already recorded on the server, so the stored copy was
              discarded.
            </p>
          ) : null}
        </Alert>
      ) : null}

      <section aria-labelledby="study-packs">
        <h2 id="study-packs" className="mb-1 text-title">
          Study packs
        </h2>
        <p className="mb-5 max-w-prose text-caption leading-relaxed text-ink-muted">
          A pack holds paper details, any documents we are permitted to distribute, and topic notes.
          Anything we do not have permission to share is left out of the pack automatically.
        </p>

        {packs.length === 0 ? (
          <EmptyState
            icon="offline"
            title="No study packs are available yet"
            description="Packs appear here once they have been prepared for an examination or subject."
          />
        ) : (
          <PackManager
            packs={packs.map((pack) => ({
              id: pack.id,
              slug: pack.slug,
              title: pack.title,
              description: pack.description,
              version: pack.version,
              itemCount: pack.itemCount,
              estimatedSizeBytes: pack.estimatedSizeBytes,
              exam: pack.exam,
              subject: pack.subject,
            }))}
          />
        )}
      </section>

      <section className="mt-10 rounded-lg bg-surface-sunken p-5" aria-labelledby="install">
        <h2 id="install" className="text-title">
          Install PastPaper Salone on your phone
        </h2>
        <p className="mt-2 max-w-prose text-caption leading-relaxed text-ink-muted">
          Adding this site to your home screen makes it open like an app and keeps the pages you have
          visited available without a connection. In Chrome, open the browser menu and choose
          <strong className="text-ink"> Add to Home screen</strong>. On iPhone, use the Share button
          and choose <strong className="text-ink">Add to Home Screen</strong>.
        </p>
      </section>
    </div>
  );
}
