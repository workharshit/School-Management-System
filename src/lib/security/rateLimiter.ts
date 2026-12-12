// Edge-compatible sliding-window rate limiter for /admin, /login, and /api routes

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();
const MAX_BUCKETS = 5000;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/** Checks and records a hit against a keyed sliding time window. */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): RateLimitResult {
  const cutoff = now - windowMs;

  if (buckets.size > MAX_BUCKETS) {
    for (const [bKey, bucket] of buckets.entries()) {
      const active = bucket.timestamps.filter((t) => t > cutoff);
      if (active.length === 0) buckets.delete(bKey);
      else bucket.timestamps = active;
    }
  }

  const existing = buckets.get(key) || { timestamps: [] };
  const recent = existing.timestamps.filter((t) => t > cutoff);

  if (recent.length >= limit) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    existing.timestamps = recent;
    buckets.set(key, existing);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  existing.timestamps = recent;
  buckets.set(key, existing);

  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimiterForTests(): void {
  buckets.clear();
}
