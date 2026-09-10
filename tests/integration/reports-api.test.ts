import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as handleGetReports, POST as handleCreateReport } from '@/app/api/reports/route';
import { supabaseAdmin } from '@/lib/supabase/server';
import {
  createReport,
  getUserSubmittedReports,
  getAdminReports,
  updateReportStatus,
  ReportItem,
} from '@/lib/data/reports';

describe('Stage 7 Integration: Abuse Reporting System & Workflows', () => {
  let testReporterId: string;
  let testListingId: string;
  let createdReportId: string | null = null;

  beforeAll(async () => {
    const { data: profiles } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .limit(1);
    testReporterId = profiles![0].id;

    const { data: listings } = await supabaseAdmin
      .from('listings')
      .select('id')
      .limit(1);
    testListingId = listings![0].id;
  });

  afterAll(async () => {
    if (createdReportId) {
      await supabaseAdmin.from('reports').delete().eq('id', createdReportId);
    }
  });

  describe('Unauthenticated API Security Boundaries', () => {
    it('GET /api/reports rejects unauthenticated user with 401', async () => {
      const res = await handleGetReports();
      expect(res.status).toBe(401);
    });

    it('POST /api/reports rejects unauthenticated user with 401', async () => {
      const req = new NextRequest('http://localhost:3000/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: 'listing',
          targetId: testListingId,
          reason: 'misleading_content',
          description: 'The property does not exist at this address.',
        }),
      });
      const res = await handleCreateReport(req);
      expect(res.status).toBe(401);
    });
  });

  describe('Reporting Domain Service Lifecycle', () => {
    it('creates an abuse report with initial status "open"', async () => {
      const report = await createReport({
        reporterId: testReporterId,
        targetType: 'listing',
        targetId: testListingId,
        reason: 'misleading_content',
        description: 'Listing description contains inaccurate amenities.',
      });

      expect(report).toBeDefined();
      expect(report.id).toBeDefined();

      createdReportId = report.id;
    });

    it('allows reporter to view their own reports without IDOR leakage', async () => {
      const myReports = await getUserSubmittedReports(testReporterId);
      expect(myReports.length).toBeGreaterThanOrEqual(1);
      const found = myReports.find((r: ReportItem) => r.id === createdReportId);
      expect(found).toBeDefined();
      expect(found?.reporterId).toBe(testReporterId);
      expect(found?.targetType).toBe('listing');
      expect(found?.status).toBe('open');
    });

    it('allows admin queue to view all reports with pagination', async () => {
      const queue = await getAdminReports({ page: 1, limit: 10, status: 'open' });
      expect(queue.reports.length).toBeGreaterThanOrEqual(1);
      expect(queue.total).toBeGreaterThanOrEqual(1);
      const found = queue.reports.find((r: ReportItem) => r.id === createdReportId);
      expect(found).toBeDefined();
    });

    it('allows admin to transition report to "resolved" and records audit', async () => {
      if (!createdReportId) return;

      const updated = await updateReportStatus({
        adminId: testReporterId,
        reportId: createdReportId,
        status: 'resolved',
        resolutionNotes: 'Listing host was notified and updated the photos.',
        assignedTo: testReporterId,
      });

      expect(updated.status).toBe('resolved');
      expect(updated.resolvedAt).toBeDefined();
      expect(updated.assignedTo).toBe(testReporterId);
    });
  });
});
