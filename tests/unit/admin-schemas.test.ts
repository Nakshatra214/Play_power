import { describe, it, expect } from 'vitest';
import {
  createReportSchema,
  updateReportSchema,
  suspendUserSchema,
  updateUserRoleSchema,
  moderateListingSchema,
  moderateReviewSchema,
} from '@/lib/validation/schemas';

describe('Stage 7 Validation Schemas', () => {
  describe('createReportSchema', () => {
    it('validates a correct report payload', () => {
      const valid = {
        targetType: 'listing',
        targetId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        reason: 'misleading_content',
        description: 'The photos do not match the real property.',
      };
      const result = createReportSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it('rejects invalid targetType', () => {
      const invalid = {
        targetType: 'hotel',
        targetId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        reason: 'spam',
      };
      const result = createReportSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('rejects short reason/description', () => {
      const invalid = {
        targetType: 'listing',
        targetId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        reason: 'hi', // min 3
      };
      const result = createReportSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe('updateReportSchema', () => {
    it('validates status transitions', () => {
      const validStatuses = ['open', 'investigating', 'resolved', 'dismissed'];
      for (const status of validStatuses) {
        const result = updateReportSchema.safeParse({ status, resolutionNotes: 'Reviewed' });
        expect(result.success).toBe(true);
      }
    });

    it('rejects invalid status', () => {
      const result = updateReportSchema.safeParse({ status: 'deleted' });
      expect(result.success).toBe(false);
    });
  });

  describe('suspendUserSchema', () => {
    it('accepts valid suspension with reason', () => {
      const valid = {
        suspended: true,
        reason: 'Violated marketplace terms of service regarding spam.',
      };
      const result = suspendUserSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it('accepts lifting suspension', () => {
      const valid = {
        suspended: false,
      };
      const result = suspendUserSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });
  });

  describe('updateUserRoleSchema', () => {
    it('accepts guest, host, admin', () => {
      expect(updateUserRoleSchema.safeParse({ role: 'guest' }).success).toBe(true);
      expect(updateUserRoleSchema.safeParse({ role: 'host' }).success).toBe(true);
      expect(updateUserRoleSchema.safeParse({ role: 'admin' }).success).toBe(true);
    });

    it('rejects superadmin or arbitrary roles', () => {
      expect(updateUserRoleSchema.safeParse({ role: 'superadmin' }).success).toBe(false);
      expect(updateUserRoleSchema.safeParse({ role: 'root' }).success).toBe(false);
    });
  });

  describe('moderateListingSchema', () => {
    it('accepts draft, published, archived', () => {
      expect(moderateListingSchema.safeParse({ status: 'draft' }).success).toBe(true);
      expect(moderateListingSchema.safeParse({ status: 'published' }).success).toBe(true);
      expect(moderateListingSchema.safeParse({ status: 'archived', reason: 'Flagged by moderation' }).success).toBe(true);
    });

    it('rejects arbitrary statuses', () => {
      expect(moderateListingSchema.safeParse({ status: 'deleted' }).success).toBe(false);
      expect(moderateListingSchema.safeParse({ status: 'pending_approval' }).success).toBe(false);
    });
  });

  describe('moderateReviewSchema', () => {
    it('accepts hide with reason', () => {
      const valid = {
        hidden: true,
        reason: 'Inappropriate language and personal attacks.',
      };
      expect(moderateReviewSchema.safeParse(valid).success).toBe(true);
    });

    it('accepts unhide', () => {
      const valid = {
        hidden: false,
      };
      expect(moderateReviewSchema.safeParse(valid).success).toBe(true);
    });
  });
});
