import 'server-only';
import { rateLimited } from '@/lib/http/errors';

/**
 * Fixed-window rate limiter.
 *
 * The default store is in-process, which is correct for a single Node instance
 * (development, and a single-container deployment). On a multi-instance or
 * serverless deployment the limits become per-instance, so production must swap
 * in a shared store — see `setRateLimitStore` and docs/DECISIONS.md (D-006).
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export interface RateLimitStore {
  /** Increments the counter for `key` and returns the new count plus window end. */
  hit(key: string, windowMs: number): Promise<{ count: number; resetAt: number }>;
}

interface Bucket {
  count: number;
  resetAt: number;
}

class MemoryRateLimitStore implements RateLimitStore {
  private buckets = new Map<string, Bucket>();
  private lastSweep = Date.now();

  async hit(key: string, windowMs: number): Promise<{ count: number; resetAt: number }> {
    const now = Date.now();
    this.sweep(now);

    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      const bucket: Bucket = { count: 1, resetAt: now + windowMs };
      this.buckets.set(key, bucket);
      return { count: 1, resetAt: bucket.resetAt };
    }

    existing.count += 1;
    return { count: existing.count, resetAt: existing.resetAt };
  }

  /** Drops expired buckets so the map cannot grow without bound. */
  private sweep(now: number) {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }

  /** Test helper. */
  reset() {
    this.buckets.clear();
  }
}

const defaultStore = new MemoryRateLimitStore();
let store: RateLimitStore = defaultStore;

export function setRateLimitStore(next: RateLimitStore) {
  store = next;
}

export function resetRateLimitsForTests() {
  defaultStore.reset();
  store = defaultStore;
}

export async function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): Promise<RateLimitResult> {
  const { count, resetAt } = await store.hit(params.key, params.windowMs);
  const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));

  return {
    allowed: count <= params.limit,
    remaining: Math.max(0, params.limit - count),
    limit: params.limit,
    resetAt,
    retryAfterSeconds,
  };
}

/** Throws a 429 AppError when the limit is exceeded. */
export async function enforceRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  message: string;
}): Promise<RateLimitResult> {
  const result = await checkRateLimit(params);
  if (!result.allowed) {
    throw rateLimited(params.message, result.retryAfterSeconds);
  }
  return result;
}

export const WINDOW = {
  FIFTEEN_MINUTES: 15 * 60 * 1000,
  ONE_HOUR: 60 * 60 * 1000,
  ONE_MINUTE: 60 * 1000,
} as const;
