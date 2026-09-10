import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as handleGetMetrics } from '@/app/api/admin/metrics/route';
import { GET as handleGetUsers } from '@/app/api/admin/users/route';
import { PATCH as handleSuspendUser } from '@/app/api/admin/users/[id]/suspend/route';
import { PATCH as handleUpdateRole } from '@/app/api/admin/users/[id]/role/route';
import { GET as handleGetListings } from '@/app/api/admin/listings/route';
import { PATCH as handleModerateListing } from '@/app/api/admin/listings/[id]/status/route';
import { GET as handleGetReviews } from '@/app/api/admin/reviews/route';
import { PATCH as handleModerateReview } from '@/app/api/admin/reviews/[id]/moderate/route';
import { GET as handleGetReports } from '@/app/api/admin/reports/route';
import { PATCH as handleUpdateReport } from '@/app/api/admin/reports/[id]/route';
import { GET as handleGetAuditLogs } from '@/app/api/admin/audit-logs/route';
import { supabaseAdmin } from '@/lib/supabase/server';
import {
  getAdminMetrics,
  listAdminUsers,
  suspendUser,
  moderateListingStatus,
  moderateReviewVisibility,
} from '@/lib/data/admin';
import { assertNotSuspended, AuthError } from '@/lib/auth/server';
import { getAuditLogs, AuditLogItem } from '@/lib/data/audit';

describe('Stage 7 Integration: Admin Security Boundaries & Moderation Services', () => {
  const dummyUUID = '00000000-0000-4000-8000-000000000001';
  let testAdminId: string;
  let testUserId: string;
  let testListingId: string;
  let testReviewId: string | null = null;

  beforeAll(async () => {
    // Pick a test profile
    const { data: profiles } = await supabaseAdmin
      .from('profiles')
      .select('id, role')
      .neq('role', 'admin')
      .limit(1);

    if (profiles && profiles.length > 0) {
      testUserId = profiles[0].id;
    } else {
      const { data: anyProfile } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .limit(1);
      testUserId = anyProfile![0].id;
    }

    const { data: adminProfiles } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('role', 'admin')
      .limit(1);

    if (adminProfiles && adminProfiles.length > 0) {
      testAdminId = adminProfiles[0].id;
    } else {
      testAdminId = testUserId;
    }

    // Pick a listing
    const { data: listings } = await supabaseAdmin
      .from('listings')
      .select('id')
      .limit(1);
    testListingId = listings![0].id;

    // Pick a review if available
    const { data: reviews } = await supabaseAdmin
      .from('reviews')
      .select('id')
      .limit(1);
    if (reviews && reviews.length > 0) {
      testReviewId = reviews[0].id;
    }
  });

  afterAll(async () => {
    // Restore user suspension state
    if (testUserId) {
      await supabaseAdmin
        .from('profiles')
        .update({
          is_suspended: false,
          suspended_at: null,
          suspension_reason: null,
        })
        .eq('id', testUserId);
    }
  });

  describe('Unauthenticated Admin API Rejections (HTTP 401)', () => {
    it('GET /api/admin/metrics rejects unauthenticated request', async () => {
      const res = await handleGetMetrics();
      expect(res.status).toBe(401);
    });

    it('GET /api/admin/users rejects unauthenticated request', async () => {
      const req = new NextRequest('http://localhost:3000/api/admin/users');
      const res = await handleGetUsers(req);
      expect(res.status).toBe(401);
    });

    it('PATCH /api/admin/users/[id]/suspend rejects unauthenticated request', async () => {
      const req = new NextRequest(`http://localhost:3000/api/admin/users/${dummyUUID}/suspend`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ suspend: true, reason: 'Spamming listings' }),
      });
      const res = await handleSuspendUser(req, { params: Promise.resolve({ id: dummyUUID }) });
      expect(res.status).toBe(401);
    });

    it('PATCH /api/admin/users/[id]/role rejects unauthenticated request', async () => {
      const req = new NextRequest(`http://localhost:3000/api/admin/users/${dummyUUID}/role`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'host' }),
      });
      const res = await handleUpdateRole(req, { params: Promise.resolve({ id: dummyUUID }) });
      expect(res.status).toBe(401);
    });

    it('GET /api/admin/listings rejects unauthenticated request', async () => {
      const req = new NextRequest('http://localhost:3000/api/admin/listings');
      const res = await handleGetListings(req);
      expect(res.status).toBe(401);
    });

    it('PATCH /api/admin/listings/[id]/status rejects unauthenticated request', async () => {
      const req = new NextRequest(`http://localhost:3000/api/admin/listings/${dummyUUID}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'archived' }),
      });
      const res = await handleModerateListing(req, { params: Promise.resolve({ id: dummyUUID }) });
      expect(res.status).toBe(401);
    });

    it('GET /api/admin/reviews rejects unauthenticated request', async () => {
      const req = new NextRequest('http://localhost:3000/api/admin/reviews');
      const res = await handleGetReviews(req);
      expect(res.status).toBe(401);
    });

    it('PATCH /api/admin/reviews/[id]/moderate rejects unauthenticated request', async () => {
      const req = new NextRequest(`http://localhost:3000/api/admin/reviews/${dummyUUID}/moderate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hide: true, reason: 'Inappropriate content' }),
      });
      const res = await handleModerateReview(req, { params: Promise.resolve({ id: dummyUUID }) });
      expect(res.status).toBe(401);
    });

    it('GET /api/admin/reports rejects unauthenticated request', async () => {
      const req = new NextRequest('http://localhost:3000/api/admin/reports');
      const res = await handleGetReports(req);
      expect(res.status).toBe(401);
    });

    it('PATCH /api/admin/reports/[id] rejects unauthenticated request', async () => {
      const req = new NextRequest(`http://localhost:3000/api/admin/reports/${dummyUUID}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'resolved' }),
      });
      const res = await handleUpdateReport(req, { params: Promise.resolve({ id: dummyUUID }) });
      expect(res.status).toBe(401);
    });

    it('GET /api/admin/audit-logs rejects unauthenticated request', async () => {
      const req = new NextRequest('http://localhost:3000/api/admin/audit-logs');
      const res = await handleGetAuditLogs(req);
      expect(res.status).toBe(401);
    });
  });

  describe('Admin Domain Services & Business Logic', () => {
    it('getAdminMetrics aggregates metrics efficiently without error', async () => {
      const metrics = await getAdminMetrics();
      expect(metrics).toBeDefined();
      expect(metrics.users).toBeDefined();
      expect(metrics.users.total).toBeGreaterThanOrEqual(1);
      expect(metrics.listings).toBeDefined();
      expect(metrics.bookings).toBeDefined();
      expect(metrics.reviews).toBeDefined();
      expect(metrics.reports).toBeDefined();
    });

    it('listAdminUsers returns paginated profiles', async () => {
      const result = await listAdminUsers({ page: 1, limit: 10 });
      expect(result.users).toBeDefined();
      expect(result.users.length).toBeGreaterThanOrEqual(1);
      expect(result.total).toBeGreaterThanOrEqual(1);
      expect(result.page).toBe(1);
    });

    it('suspendUser safely suspends a user and records an audit log', async () => {
      const suspensionReason = 'Violated content safety guidelines in test.';
      const updated = await suspendUser({
        adminId: testAdminId,
        userId: testUserId,
        suspended: true,
        reason: suspensionReason,
      });

      expect(updated.isSuspended).toBe(true);
      expect(updated.suspensionReason).toBe(suspensionReason);
      expect(updated.suspendedAt).toBeDefined();

      // Verify assertNotSuspended throws USER_SUSPENDED
      await expect(assertNotSuspended(testUserId)).rejects.toThrowError(AuthError);

      // Verify audit log exists
      const auditResult = await getAuditLogs({
        tableName: 'profiles',
        limit: 5,
      });
      const suspendLog = auditResult.logs.find(
        (l: AuditLogItem) => l.action === 'ADMIN_USER_SUSPENDED' && l.recordId === testUserId
      );
      expect(suspendLog).toBeDefined();

      // Restore user
      const restored = await suspendUser({
        adminId: testAdminId,
        userId: testUserId,
        suspended: false,
      });
      expect(restored.isSuspended).toBe(false);
      expect(restored.suspendedAt).toBeNull();

      // Now assertNotSuspended should succeed without error
      await expect(assertNotSuspended(testUserId)).resolves.not.toThrow();
    });

    it('moderateListingStatus transitions status and creates audit log', async () => {
      const updated = await moderateListingStatus({
        adminId: testAdminId,
        listingId: testListingId,
        status: 'published',
        reason: 'Verified by moderation',
      });
      expect(updated.status).toBe('published');

      const auditResult = await getAuditLogs({
        tableName: 'listings',
        limit: 5,
      });
      const modLog = auditResult.logs.find(
        (l: AuditLogItem) => l.action.startsWith('ADMIN_LISTING_') && l.recordId === testListingId
      );
      expect(modLog).toBeDefined();
    });

    if (testReviewId) {
      it('moderateReviewVisibility hides and restores a review safely', async () => {
        const hidden = await moderateReviewVisibility({
          adminId: testAdminId,
          reviewId: testReviewId!,
          hidden: true,
          reason: 'Defamatory review content',
        });
        expect(hidden.isHidden).toBe(true);
        expect(hidden.hiddenReason).toBe('Defamatory review content');

        const restored = await moderateReviewVisibility({
          adminId: testAdminId,
          reviewId: testReviewId!,
          hidden: false,
        });
        expect(restored.isHidden).toBe(false);
        expect(restored.hiddenReason).toBeNull();
      });
    }
  });
});
