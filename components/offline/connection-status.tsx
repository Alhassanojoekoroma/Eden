'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { flushQueue, queueSize } from '@/lib/offline/client-queue';

/**
 * Online / offline / syncing banner (Offline spec section 9).
 *
 * Renders nothing while the student is online with an empty queue, so the
 * normal case costs no vertical space. When connectivity returns it flushes the
 * queue once and reports the outcome.
 */

type SyncState = 'idle' | 'syncing' | 'synced' | 'failed';

/**
 * Connectivity read through `useSyncExternalStore`, which is the React API for
 * subscribing to a browser value. The server snapshot is `true` so the banner
 * never renders during SSR and then disappears on hydration.
 */
function subscribeToConnectivity(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

function useIsOnline(): boolean {
  return useSyncExternalStore(
    subscribeToConnectivity,
    () => navigator.onLine,
    () => true,
  );
}

export function ConnectionStatus() {
  const online = useIsOnline();
  const [pending, setPending] = useState(0);
  const [syncState, setSyncState] = useState<SyncState>('idle');

  const sync = useCallback(async () => {
    const size = await queueSize();
    if (size === 0) {
      setPending(0);
      return;
    }

    setSyncState('syncing');
    const result = await flushQueue();

    setPending(result.remaining);
    setSyncState(result.remaining > 0 && result.synced === 0 ? 'failed' : 'synced');
  }, []);

  // Flush whenever connectivity is (re)established.
  useEffect(() => {
    if (!online) return;

    let cancelled = false;
    void (async () => {
      await sync();
      if (cancelled) return;
      // Success is transient: fade back to silence.
      setTimeout(() => {
        if (!cancelled) setSyncState('idle');
      }, 4000);
    })();

    return () => {
      cancelled = true;
    };
  }, [online, sync]);

  // Keep the pending count fresh while offline, so the banner is accurate.
  useEffect(() => {
    if (online) return;

    let cancelled = false;
    void (async () => {
      const size = await queueSize();
      if (!cancelled) setPending(size);
    })();

    return () => {
      cancelled = true;
    };
  }, [online]);

  const state = !online
    ? 'offline'
    : syncState === 'syncing'
      ? 'syncing'
      : syncState === 'synced' && pending === 0
        ? 'synced'
        : syncState === 'failed'
          ? 'sync-failed'
          : pending > 0
            ? 'waiting'
            : 'quiet';

  if (state === 'quiet') return null;

  const config = {
    offline: {
      className: 'bg-ink text-white',
      text:
        pending > 0
          ? `You are offline. ${pending} ${pending === 1 ? 'item is' : 'items are'} saved on this device and will sync when you reconnect.`
          : 'You are offline. Saved papers and downloaded packs still work; AI study needs a connection.',
    },
    syncing: { className: 'bg-lavender text-primary-ink', text: 'Syncing your saved work…' },
    synced: { className: 'bg-success-bg text-success', text: 'Your offline work has been synced.' },
    'sync-failed': {
      className: 'bg-warning-bg text-warning',
      text: `Could not sync ${pending} ${pending === 1 ? 'item' : 'items'} yet. They are still saved on this device.`,
    },
    waiting: {
      className: 'bg-lavender text-primary-ink',
      text: `${pending} ${pending === 1 ? 'item is' : 'items are'} waiting to sync.`,
    },
  }[state];

  return (
    <div role="status" aria-live="polite" className={`${config.className} text-caption`}>
      <p className="shell py-2">{config.text}</p>
    </div>
  );
}
