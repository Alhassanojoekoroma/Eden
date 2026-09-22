'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Spinner } from '@/components/ui';
import {
  estimateStorage,
  listStoredPacks,
  removePack,
  storePack,
  type StoredPack,
} from '@/lib/offline/client-queue';

/**
 * Offline study packs (Offline spec section 5).
 *
 * Downloading a pack fetches its manifest — rebuilt server-side with the rights
 * gate applied — and stores it in IndexedDB. The UI states plainly which parts
 * of the pack are usable offline, because claiming more than the implementation
 * delivers is exactly what the spec warns against.
 */

export interface PackSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  version: number;
  itemCount: number;
  estimatedSizeBytes: number;
  exam: { name: string } | null;
  subject: { name: string } | null;
}

interface ManifestResponse {
  data?: {
    manifest?: {
      packId: string;
      slug: string;
      title: string;
      version: number;
      items: Array<{ id: string; itemType: string; label: string }>;
      totalSizeBytes: number;
      excludedCount: number;
    };
  };
  error?: { message?: string };
}

export function PackManager({ packs }: { packs: PackSummary[] }) {
  const [stored, setStored] = useState<StoredPack[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const [packsOnDevice, storageEstimate] = await Promise.all([
      listStoredPacks(),
      estimateStorage(),
    ]);
    setStored(packsOnDevice);
    setStorage(storageEstimate);
    setReady(true);
  }, []);

  // IndexedDB is a browser-only store, so it can only be read after mount.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [packsOnDevice, storageEstimate] = await Promise.all([
        listStoredPacks(),
        estimateStorage(),
      ]);
      if (cancelled) return;
      setStored(packsOnDevice);
      setStorage(storageEstimate);
      setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const download = async (pack: PackSummary) => {
    if (busyId) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setMessage({ tone: 'error', text: 'You need a connection to download a study pack.' });
      return;
    }

    setBusyId(pack.id);
    setMessage(null);

    try {
      const response = await fetch(`/api/offline/packs/${pack.id}/manifest`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      });

      const body = (await response.json()) as ManifestResponse;

      if (!response.ok || !body.data?.manifest) {
        setMessage({
          tone: 'error',
          text: body.error?.message ?? 'That pack could not be downloaded.',
        });
        return;
      }

      const manifest = body.data.manifest;
      const savedOk = await storePack({
        packId: manifest.packId,
        slug: manifest.slug,
        title: manifest.title,
        version: manifest.version,
        storedAt: new Date().toISOString(),
        manifest,
      });

      if (!savedOk) {
        setMessage({
          tone: 'error',
          text: 'This device would not let us store the pack. Check your storage space and try again.',
        });
        return;
      }

      setMessage({
        tone: 'success',
        text:
          manifest.excludedCount > 0
            ? `Saved “${manifest.title}”. ${manifest.excludedCount} item${
                manifest.excludedCount === 1 ? '' : 's'
              } could not be included because we are not permitted to distribute them.`
            : `Saved “${manifest.title}” to this device.`,
      });

      await refresh();
    } catch {
      setMessage({ tone: 'error', text: 'Could not download the pack. Please try again.' });
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (packId: string) => {
    await removePack(packId);
    setMessage({ tone: 'success', text: 'Pack removed from this device.' });
    await refresh();
  };

  const storedIds = new Set(stored.map((pack) => pack.packId));

  return (
    <div>
      {message ? (
        <Alert tone={message.tone === 'success' ? 'success' : 'error'} className="mb-5">
          {message.text}
        </Alert>
      ) : null}

      {ready && storage && storage.quota > 0 ? (
        <p className="mb-5 text-caption text-ink-subtle">
          Using {formatBytes(storage.usage)} of about {formatBytes(storage.quota)} available on this
          device.
        </p>
      ) : null}

      <ul className="grid gap-4 sm:grid-cols-2">
        {packs.map((pack) => {
          const isStored = storedIds.has(pack.id);
          const storedVersion = stored.find((item) => item.packId === pack.id)?.version;
          const needsUpdate = isStored && storedVersion !== undefined && storedVersion < pack.version;

          return (
            <li key={pack.id}>
              <article className="flex h-full flex-col rounded-lg border border-line-soft bg-surface-raised p-4">
                <div className="flex flex-wrap items-center gap-2">
                  {isStored ? (
                    <Badge tone="success">On this device</Badge>
                  ) : (
                    <Badge tone="neutral">Not downloaded</Badge>
                  )}
                  {needsUpdate ? <Badge tone="warning">Update available</Badge> : null}
                </div>

                <h3 className="mt-3 text-[0.95rem] font-semibold text-ink">{pack.title}</h3>
                <p className="mt-1.5 flex-1 text-caption leading-relaxed text-ink-muted">
                  {pack.description}
                </p>

                <p className="mt-3 text-caption text-ink-subtle">
                  {pack.itemCount} items · about {formatBytes(pack.estimatedSizeBytes)}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => download(pack)}
                    disabled={busyId === pack.id}
                    className="min-h-[40px] rounded-sm bg-primary px-4 text-caption font-semibold text-white transition hover:bg-primary-hover disabled:opacity-55"
                  >
                    {busyId === pack.id
                      ? 'Downloading…'
                      : needsUpdate
                        ? 'Update pack'
                        : isStored
                          ? 'Download again'
                          : 'Download'}
                  </button>

                  {isStored ? (
                    <button
                      type="button"
                      onClick={() => remove(pack.id)}
                      className="min-h-[40px] rounded-sm border border-line-strong px-4 text-caption font-semibold text-ink transition hover:bg-surface"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      {!ready ? (
        <div className="mt-4">
          <Spinner label="Checking what is stored on this device…" />
        </div>
      ) : null}
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
