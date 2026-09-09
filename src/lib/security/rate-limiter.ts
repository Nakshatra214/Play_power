export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetMs: number;
}

/**
 * Pluggable rate limiter interface.
 * Allows seamless substitution of distributed adapters (e.g., Redis, Upstash)
 * in production environments without changing application business logic.
 */
export interface RateLimiter {
  check(key: string, limit: number, windowMs: number): Promise<RateLimitResult>;
}

interface WindowRecord {
  timestamps: number[];
}

/**
 * In-Memory Sliding Window Rate Limiter.
 * 
 * DESIGN & LIMITATION NOTICE:
 * This implementation operates in local process memory. It is suitable for single-instance
 * deployments, local development, and CI automated testing. In horizontally scaled multi-instance
 * production environments, this must be replaced with a distributed Redis or Upstash adapter
 * to prevent split-brain quota evaluation across application nodes.
 */
export class MemoryRateLimiter implements RateLimiter {
  private cache = new Map<string, WindowRecord>();
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Periodically prune stale keys to prevent memory leak
    if (typeof setInterval !== "undefined") {
      this.cleanupInterval = setInterval(() => this.pruneStale(), 60_000);
      if (this.cleanupInterval && typeof this.cleanupInterval.unref === "function") {
        this.cleanupInterval.unref();
      }
    }
  }

  async check(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
    const now = Date.now();
    const windowStart = now - windowMs;

    let record = this.cache.get(key);
    if (!record) {
      record = { timestamps: [] };
      this.cache.set(key, record);
    }

    // Filter out timestamps outside the sliding window
    record.timestamps = record.timestamps.filter((ts) => ts > windowStart);

    if (record.timestamps.length >= limit) {
      const oldestInWindow = record.timestamps[0];
      const resetMs = Math.max(0, oldestInWindow + windowMs - now);
      return {
        allowed: false,
        remaining: 0,
        resetMs,
      };
    }

    record.timestamps.push(now);
    const remaining = limit - record.timestamps.length;
    const resetMs = windowMs;

    return {
      allowed: true,
      remaining,
      resetMs,
    };
  }

  private pruneStale() {
    const now = Date.now();
    const maxWindow = 300_000; // 5 minutes
    for (const [key, record] of this.cache.entries()) {
      record.timestamps = record.timestamps.filter((ts) => ts > now - maxWindow);
      if (record.timestamps.length === 0) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Helper for unit tests to reset all rate limit counters.
   */
  reset() {
    this.cache.clear();
  }
}

// Default application rate limiters
export const authRateLimiter = new MemoryRateLimiter();
export const bookingRateLimiter = new MemoryRateLimiter();
export const searchRateLimiter = new MemoryRateLimiter();
export const hostRateLimiter = new MemoryRateLimiter();


