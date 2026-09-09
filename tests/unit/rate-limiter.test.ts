import { describe, it, expect } from "vitest";
import { MemoryRateLimiter } from "@/lib/security/rate-limiter";

describe("Stage 1 Security: MemoryRateLimiter", () => {
  it("allows requests under the rate limit quota", async () => {
    const limiter = new MemoryRateLimiter();
    const key = "user-test-1";

    const res1 = await limiter.check(key, 3, 1000);
    expect(res1.allowed).toBe(true);
    expect(res1.remaining).toBe(2);

    const res2 = await limiter.check(key, 3, 1000);
    expect(res2.allowed).toBe(true);
    expect(res2.remaining).toBe(1);

    const res3 = await limiter.check(key, 3, 1000);
    expect(res3.allowed).toBe(true);
    expect(res3.remaining).toBe(0);
  });

  it("blocks requests that exceed the rate limit quota", async () => {
    const limiter = new MemoryRateLimiter();
    const key = "user-test-2";

    await limiter.check(key, 2, 1000);
    await limiter.check(key, 2, 1000);

    const blocked = await limiter.check(key, 2, 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.resetMs).toBeGreaterThan(0);
  });

  it("isolates rate limit quotas across different keys", async () => {
    const limiter = new MemoryRateLimiter();
    const keyA = "user-A";
    const keyB = "user-B";

    // Exhaust keyA
    await limiter.check(keyA, 1, 1000);
    const keyABlocked = await limiter.check(keyA, 1, 1000);
    expect(keyABlocked.allowed).toBe(false);

    // keyB should remain unaffected
    const keyBResult = await limiter.check(keyB, 1, 1000);
    expect(keyBResult.allowed).toBe(true);
  });
});
