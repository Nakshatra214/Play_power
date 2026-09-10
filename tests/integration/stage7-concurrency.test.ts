import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { supabaseAdmin } from '@/lib/supabase/server';
import { createReport } from '@/lib/data/reports';
import { createAuditLog } from '@/lib/data/audit';
import { moderateListingStatus } from '@/lib/data/admin';

describe('Stage 7 Concurrency & Race Condition Safeguards', () => {
  let testUserId: string;
  let testListingId: string;
  const createdReportIds: string[] = [];

  beforeAll(async () => {
    const { data: profiles } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .limit(1);
    testUserId = profiles![0].id;

    const { data: listings } = await supabaseAdmin
      .from('listings')
      .select('id')
      .limit(1);
    testListingId = listings![0].id;
  });

  afterAll(async () => {
    if (createdReportIds.length > 0) {
      await supabaseAdmin.from('reports').delete().in('id', createdReportIds);
    }
  });

  it('handles 10 simultaneous report submissions safely', async () => {
    const promises = Array.from({ length: 10 }).map((_, i) =>
      createReport({
        reporterId: testUserId,
        targetType: 'listing',
        targetId: testListingId,
        reason: 'spam',
        description: `Concurrent report #${i} description here.`,
      })
    );

    const results = await Promise.allSettled(promises);
    const successful = results.filter((r) => r.status === 'fulfilled');
    expect(successful.length).toBe(10);

    for (const res of successful) {
      if (res.status === 'fulfilled') {
        createdReportIds.push(res.value.id);
      }
    }
  });

  it('handles 10 simultaneous audit log writes without contention or deadlock', async () => {
    const auditPromises = Array.from({ length: 10 }).map((_, i) =>
      createAuditLog({
        actorId: testUserId,
        action: 'CONCURRENT_SECURITY_TEST_EVENT',
        tableName: 'test_table',
        recordId: `test-${i}`,
        newData: { iteration: i, timestamp: Date.now() },
      })
    );

    const results = await Promise.allSettled(auditPromises);
    const successful = results.filter((r) => r.status === 'fulfilled');
    expect(successful.length).toBe(10);
  });

  it('handles concurrent listing moderation updates consistently', async () => {
    const statuses: ('draft' | 'published' | 'archived')[] = [
      'published',
      'draft',
      'published',
    ];

    const promises = statuses.map((status, idx) =>
      moderateListingStatus({
        adminId: testUserId,
        listingId: testListingId,
        status,
        reason: `Concurrent moderation round ${idx}`,
      })
    );

    const results = await Promise.allSettled(promises);
    const successful = results.filter((r) => r.status === 'fulfilled');
    expect(successful.length).toBe(statuses.length);

    // Ensure final state is valid
    const { data: finalListing } = await supabaseAdmin
      .from('listings')
      .select('status')
      .eq('id', testListingId)
      .single();

    expect(['draft', 'published', 'archived']).toContain(finalListing?.status);

    // Restore to published
    await supabaseAdmin
      .from('listings')
      .update({ status: 'published' })
      .eq('id', testListingId);
  });
});
