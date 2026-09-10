import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryRateLimiter } from '@/lib/security/rate-limiter';

describe('MemoryRateLimiter', () => {
  let limiter: MemoryRateLimiter;

  beforeEach(() => {
    limiter = new MemoryRateLimiter();
  });

  it('allows requests up to the max limit', async () => {
    const limit = 3;
    const windowMs = 1000;

    const r1 = await limiter.check('user_test', limit, windowMs);
    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(2);

    const r2 = await limiter.check('user_test', limit, windowMs);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(1);

    const r3 = await limiter.check('user_test', limit, windowMs);
    expect(r3.allowed).toBe(true);
    expect(r3.remaining).toBe(0);
  });

  it('blocks requests exceeding the max limit', async () => {
    const limit = 3;
    const windowMs = 1000;

    await limiter.check('user_test', limit, windowMs);
    await limiter.check('user_test', limit, windowMs);
    await limiter.check('user_test', limit, windowMs);

    const blocked = await limiter.check('user_test', limit, windowMs);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.resetMs).toBeGreaterThan(0);
  });

  it('maintains independent rate limits for different identifiers', async () => {
    const limit = 3;
    const windowMs = 1000;

    await limiter.check('user_a', limit, windowMs);
    await limiter.check('user_a', limit, windowMs);
    await limiter.check('user_a', limit, windowMs);

    const blockedA = await limiter.check('user_a', limit, windowMs);
    expect(blockedA.allowed).toBe(false);

    const allowedB = await limiter.check('user_b', limit, windowMs);
    expect(allowedB.allowed).toBe(true);
    expect(allowedB.remaining).toBe(2);
  });

  it('resets count after clearing', async () => {
    const limit = 3;
    const windowMs = 1000;

    await limiter.check('user_test', limit, windowMs);
    await limiter.check('user_test', limit, windowMs);
    await limiter.check('user_test', limit, windowMs);

    limiter.clear('user_test');

    const reset = await limiter.check('user_test', limit, windowMs);
    expect(reset.allowed).toBe(true);
    expect(reset.remaining).toBe(2);
  });
});
