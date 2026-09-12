import { describe, it, expect, afterAll } from 'vitest';
import {
  isRedisConfigured,
  pingRedis,
  getCached,
  setCached,
  deleteCached,
  deletePattern,
} from '@/lib/redis';

describe('Redis Cache-Aside & Client', () => {
  const testKey = `test:cache:unit:${Date.now()}`;
  const testData = {
    id: 'test-123',
    title: 'Modern Beachfront Villa',
    price: 450,
    tags: ['luxury', 'pool', 'ocean-view'],
  };

  afterAll(async () => {
    if (isRedisConfigured) {
      await deleteCached(testKey);
      await deletePattern('test:cache:unit:*');
    }
  });

  it('reports configuration status accurately', () => {
    expect(typeof isRedisConfigured).toBe('boolean');
  });

  it('performs diagnostic ping against live Upstash Redis when configured', async () => {
    if (!isRedisConfigured) {
      const ping = await pingRedis();
      expect(ping.ok).toBe(false);
      return;
    }

    const ping = await pingRedis();
    expect(ping.ok).toBe(true);
    expect(ping.latencyMs).toBeGreaterThan(0);
    expect(ping.message).toBe('PONG');
  });

  it('writes and reads cached structured JSON objects seamlessly', async () => {
    if (!isRedisConfigured) return;

    const writeSuccess = await setCached(testKey, testData, 60);
    expect(writeSuccess).toBe(true);

    const cached = await getCached<typeof testData>(testKey);
    expect(cached).not.toBeNull();
    expect(cached?.id).toBe(testData.id);
    expect(cached?.title).toBe(testData.title);
    expect(cached?.price).toBe(450);
    expect(cached?.tags).toEqual(['luxury', 'pool', 'ocean-view']);
  });

  it('returns null gracefully for non-existent cache keys', async () => {
    const nonExistentKey = `test:cache:nonexistent:${Date.now()}`;
    const result = await getCached(nonExistentKey);
    expect(result).toBeNull();
  });

  it('deletes specific cached keys on demand', async () => {
    if (!isRedisConfigured) return;

    await setCached(testKey, testData, 60);
    const deleteSuccess = await deleteCached(testKey);
    expect(deleteSuccess).toBe(true);

    const postDelete = await getCached(testKey);
    expect(postDelete).toBeNull();
  });

  it('deletes keys matching a wildcard pattern for cache invalidation', async () => {
    if (!isRedisConfigured) return;

    const patternPrefix = `test:pattern:${Date.now()}`;
    await setCached(`${patternPrefix}:1`, { item: 1 }, 60);
    await setCached(`${patternPrefix}:2`, { item: 2 }, 60);

    const deletedCount = await deletePattern(`${patternPrefix}:*`);
    expect(deletedCount).toBeGreaterThanOrEqual(2);

    const item1 = await getCached(`${patternPrefix}:1`);
    const item2 = await getCached(`${patternPrefix}:2`);
    expect(item1).toBeNull();
    expect(item2).toBeNull();
  });
});
