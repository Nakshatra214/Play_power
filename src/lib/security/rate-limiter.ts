export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetMs: number;
}

/**
 * Pluggable rate limiter interface.
 * Allows seamless substitution of distributed adapters (e.g., Redis, Upstash)
 * in multi-node production environments without modifying application business logic.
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
 * Used for local development, CI automated testing, and fallback when
 * distributed Redis/Upstash credentials are not configured.
 */
export class MemoryRateLimiter implements RateLimiter {
  private cache = new Map<string, WindowRecord>();
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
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
    const maxWindow = 300_000;
    for (const [key, record] of this.cache.entries()) {
      record.timestamps = record.timestamps.filter((ts) => ts > now - maxWindow);
      if (record.timestamps.length === 0) {
        this.cache.delete(key);
      }
    }
  }

  reset() {
    this.cache.clear();
  }

  clear(key?: string) {
    if (key) {
      this.cache.delete(key);
    } else {
      this.cache.clear();
    }
  }
}

/**
 * Distributed REST-based Upstash Redis rate limiter adapter.
 * Uses atomic Redis pipeline operations to evaluate sliding window counters across distributed nodes.
 */
export class UpstashRedisRateLimiter implements RateLimiter {
  private url: string;
  private token: string;
  private fallback: MemoryRateLimiter;

  constructor(url: string, token: string) {
    this.url = url.replace(/\/$/, "");
    this.token = token;
    this.fallback = new MemoryRateLimiter();
  }

  async check(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
    const now = Date.now();
    const windowStart = now - windowMs;
    const redisKey = `ratelimit:${key}`;

    try {
      // Execute pipeline via Upstash REST:
      // 1. ZREMRANGEBYSCORE key 0 windowStart
      // 2. ZCARD key
      // 3. ZADD key now now
      // 4. PEXPIRE key windowMs
      const response = await fetch(`${this.url}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["ZREMRANGEBYSCORE", redisKey, "0", windowStart.toString()],
          ["ZCARD", redisKey],
          ["ZADD", redisKey, now.toString(), now.toString()],
          ["PEXPIRE", redisKey, windowMs.toString()],
        ]),
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(`Upstash pipeline error: ${response.statusText}`);
      }

      const results = await response.json();
      const currentCount = results[1]?.result ?? 0;

      if (currentCount >= limit) {
        return {
          allowed: false,
          remaining: 0,
          resetMs: windowMs,
        };
      }

      return {
        allowed: true,
        remaining: Math.max(0, limit - currentCount - 1),
        resetMs: windowMs,
      };
    } catch (err) {
      console.warn("Distributed rate limiter error, falling back to in-memory:", err);
      return this.fallback.check(key, limit, windowMs);
    }
  }
}

/**
 * Factory creating production-ready distributed rate limiters when credentials are present,
 * or falling back to in-memory rate limiter for single-instance or test environments.
 */
export function createRateLimiter(): RateLimiter {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    return new UpstashRedisRateLimiter(upstashUrl, upstashToken);
  }

  return new MemoryRateLimiter();
}

// Global Application Rate Limiters
export const authRateLimiter = createRateLimiter();
export const bookingRateLimiter = createRateLimiter();
export const searchRateLimiter = createRateLimiter();
export const hostRateLimiter = createRateLimiter();
export const reportRateLimiter = createRateLimiter();
export const reviewRateLimiter = createRateLimiter();
export const messagingRateLimiter = createRateLimiter();
export const adminRateLimiter = createRateLimiter();
