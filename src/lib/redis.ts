import { Redis } from "@upstash/redis";

const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

export const isRedisConfigured = Boolean(upstashUrl && upstashToken);

/**
 * Singleton Upstash Redis client.
 * Configured with automatic HTTP keep-alive and retry strategies.
 */
export const redis = isRedisConfigured
  ? new Redis({
      url: upstashUrl!,
      token: upstashToken!,
    })
  : null;

/**
 * Diagnostic ping to verify Redis connectivity and round-trip latency.
 */
export async function pingRedis(): Promise<{
  ok: boolean;
  latencyMs: number;
  message: string;
}> {
  if (!redis) {
    return { ok: false, latencyMs: 0, message: "Redis credentials not configured" };
  }

  const start = Date.now();
  try {
    const result = await redis.ping();
    const latencyMs = Date.now() - start;
    const ok = result === "PONG" || result === "OK";
    return {
      ok,
      latencyMs,
      message: ok ? "PONG" : `Unexpected response: ${result}`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      message: err instanceof Error ? err.message : "Connection failed",
    };
  }
}

/**
 * Cache-aside retrieval helper.
 * Fails gracefully to null if Redis is offline or encounters an error,
 * ensuring the core database flow is never blocked.
 */
export async function getCached<T>(key: string): Promise<T | null> {
  if (!redis) return null;

  try {
    const cached = await redis.get<T>(key);
    if (cached === null || cached === undefined) {
      return null;
    }
    return cached;
  } catch (error) {
    console.warn(`[Redis Cache-Aside Warning] Failed to read key "${key}":`, error);
    return null;
  }
}

/**
 * Cache-aside write helper with configurable TTL in seconds.
 * Fails gracefully without throwing if Redis write fails.
 */
export async function setCached<T>(
  key: string,
  data: T,
  ttlSeconds: number = 300
): Promise<boolean> {
  if (!redis) return false;

  try {
    if (ttlSeconds > 0) {
      await redis.set(key, data, { ex: ttlSeconds });
    } else {
      await redis.set(key, data);
    }
    return true;
  } catch (error) {
    console.warn(`[Redis Cache-Aside Warning] Failed to write key "${key}":`, error);
    return false;
  }
}

/**
 * Deletes a specific cached key.
 */
export async function deleteCached(key: string): Promise<boolean> {
  if (!redis) return false;

  try {
    await redis.del(key);
    return true;
  } catch (error) {
    console.warn(`[Redis Cache-Aside Warning] Failed to delete key "${key}":`, error);
    return false;
  }
}

/**
 * Deletes all keys matching a given pattern (e.g., "search:*").
 */
export async function deletePattern(pattern: string): Promise<number> {
  if (!redis) return 0;

  try {
    const keys = await redis.keys(pattern);
    if (keys.length === 0) return 0;

    await redis.del(...keys);
    return keys.length;
  } catch (error) {
    console.warn(`[Redis Cache-Aside Warning] Failed to delete pattern "${pattern}":`, error);
    return 0;
  }
}
