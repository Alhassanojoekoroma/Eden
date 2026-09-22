'use client';

/**
 * Browser-side offline queue (Offline spec sections 6-7).
 *
 * IndexedDB, not localStorage: the spec rules localStorage out for structured
 * records, and IndexedDB gives us a real transaction per write so a queued quiz
 * submission cannot be half-written when the tab closes.
 *
 * Every queued item carries a `clientEventId` generated here. The server treats
 * that id as an idempotency key, so replaying the queue is always safe.
 */

const DB_NAME = 'pastpaper-salone';
const DB_VERSION = 1;
const QUEUE_STORE = 'sync-queue';
const PACK_STORE = 'offline-packs';

export type QueuedEventType =
  | 'QUIZ_ATTEMPT_SUBMITTED'
  | 'PAPER_VIEWED'
  | 'BOOKMARK_ADDED'
  | 'BOOKMARK_REMOVED';

export interface QueuedEvent {
  clientEventId: string;
  eventType: QueuedEventType;
  payload: unknown;
  clientCreatedAt: string;
  attempts: number;
  lastError?: string;
}

export interface StoredPack {
  packId: string;
  slug: string;
  title: string;
  version: number;
  storedAt: string;
  manifest: unknown;
}

function isSupported(): boolean {
  return typeof indexedDB !== 'undefined';
}

export function newClientEventId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        db.createObjectStore(QUEUE_STORE, { keyPath: 'clientEventId' });
      }
      if (!db.objectStoreNames.contains(PACK_STORE)) {
        db.createObjectStore(PACK_STORE, { keyPath: 'packId' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB unavailable'));
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = fn(transaction.objectStore(storeName));

    // Settle on the transaction, not the request: a write request succeeds
    // before the transaction commits, so resolving there would report a queued
    // attempt as saved even when the commit is later rolled back on a quota
    // failure or a closing tab — the exact loss this queue exists to prevent.
    transaction.oncomplete = () => {
      db.close();
      resolve(request.result);
    };

    const abort = () => {
      db.close();
      reject(transaction.error ?? request.error ?? new Error('IndexedDB operation failed'));
    };
    transaction.onabort = abort;
    transaction.onerror = abort;
  });
}

export async function enqueue(
  eventType: QueuedEventType,
  payload: unknown,
): Promise<string | null> {
  if (!isSupported()) return null;

  const event: QueuedEvent = {
    clientEventId: newClientEventId(),
    eventType,
    payload,
    clientCreatedAt: new Date().toISOString(),
    attempts: 0,
  };

  try {
    await withStore(QUEUE_STORE, 'readwrite', (store) => store.put(event));
    return event.clientEventId;
  } catch {
    // Storage quota or private-mode restriction: the caller falls back to a
    // direct network attempt rather than silently losing the action.
    return null;
  }
}

export async function listQueue(): Promise<QueuedEvent[]> {
  if (!isSupported()) return [];
  try {
    const all = await withStore<QueuedEvent[]>(QUEUE_STORE, 'readonly', (store) =>
      store.getAll() as IDBRequest<QueuedEvent[]>,
    );
    return all.sort((a, b) => a.clientCreatedAt.localeCompare(b.clientCreatedAt));
  } catch {
    return [];
  }
}

export async function removeFromQueue(clientEventId: string): Promise<void> {
  if (!isSupported()) return;
  try {
    await withStore(QUEUE_STORE, 'readwrite', (store) => store.delete(clientEventId));
  } catch {
    // Nothing to do — the item stays queued and will be retried.
  }
}

export async function markAttemptFailed(event: QueuedEvent, error: string): Promise<void> {
  if (!isSupported()) return;
  try {
    await withStore(QUEUE_STORE, 'readwrite', (store) =>
      store.put({ ...event, attempts: event.attempts + 1, lastError: error }),
    );
  } catch {
    // Ignore: the queue entry is still present with its previous state.
  }
}

export async function queueSize(): Promise<number> {
  if (!isSupported()) return 0;
  try {
    return await withStore<number>(QUEUE_STORE, 'readonly', (store) => store.count());
  } catch {
    return 0;
  }
}

/**
 * Uploads the queue. Returns how many events the server accepted.
 *
 * Items are dropped locally once the server reports SYNCED or CONFLICT: a
 * conflict means the server already holds a result for that action, so retrying
 * would never succeed. FAILED items stay queued, up to a retry ceiling.
 */
const MAX_ATTEMPTS = 5;

export async function flushQueue(): Promise<{ synced: number; remaining: number }> {
  const queue = await listQueue();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  const sendable = queue.filter((event) => event.attempts < MAX_ATTEMPTS).slice(0, 50);
  if (sendable.length === 0) return { synced: 0, remaining: queue.length };

  let response: Response;
  try {
    response = await fetch('/api/sync/events', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        events: sendable.map((event) => ({
          clientEventId: event.clientEventId,
          eventType: event.eventType,
          payload: event.payload,
          clientCreatedAt: event.clientCreatedAt,
        })),
      }),
    });
  } catch {
    return { synced: 0, remaining: queue.length };
  }

  if (!response.ok) {
    // 401 means the session ended; keep the queue for the next sign-in.
    return { synced: 0, remaining: queue.length };
  }

  const body = (await response.json()) as {
    data?: { results?: Array<{ clientEventId: string; status: string; message?: string }> };
  };

  const results = body.data?.results ?? [];
  let synced = 0;

  for (const result of results) {
    const event = sendable.find((item) => item.clientEventId === result.clientEventId);
    if (!event) continue;

    if (result.status === 'SYNCED' || result.status === 'CONFLICT') {
      await removeFromQueue(result.clientEventId);
      if (result.status === 'SYNCED') synced += 1;
    } else {
      await markAttemptFailed(event, result.message ?? 'Sync failed');
    }
  }

  return { synced, remaining: await queueSize() };
}

// --- Offline packs -----------------------------------------------------------

export async function storePack(pack: StoredPack): Promise<boolean> {
  if (!isSupported()) return false;
  try {
    await withStore(PACK_STORE, 'readwrite', (store) => store.put(pack));
    return true;
  } catch {
    return false;
  }
}

export async function listStoredPacks(): Promise<StoredPack[]> {
  if (!isSupported()) return [];
  try {
    return await withStore<StoredPack[]>(PACK_STORE, 'readonly', (store) =>
      store.getAll() as IDBRequest<StoredPack[]>,
    );
  } catch {
    return [];
  }
}

export async function removePack(packId: string): Promise<void> {
  if (!isSupported()) return;
  try {
    await withStore(PACK_STORE, 'readwrite', (store) => store.delete(packId));
  } catch {
    // Ignore.
  }
}

/** Storage headroom, so the UI can warn before a download fails. */
export async function estimateStorage(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const estimate = await navigator.storage.estimate();
    return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
  } catch {
    return null;
  }
}
