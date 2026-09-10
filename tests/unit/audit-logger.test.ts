import { describe, it, expect } from 'vitest';
import { sanitizeAuditPayload } from '@/lib/data/audit';

describe('Audit Logging - sanitizeAuditPayload', () => {
  it('redacts sensitive keys', () => {
    const raw = {
      action: 'SUSPEND_USER',
      password: 'SuperSecretPassword123!',
      apiKey: 'sk_live_1234567890abcdef',
      nested: {
        token: 'jwt.token.here',
        service_role: 'secret_role_key',
        safeProperty: 'user_123',
      },
      tags: ['moderation', 'security'],
    };

    const sanitized = sanitizeAuditPayload(raw) as Record<string, unknown>;

    expect(sanitized.action).toBe('SUSPEND_USER');
    expect(sanitized.password).toBe('[REDACTED]');
    expect(sanitized.apiKey).toBe('[REDACTED]');
    expect((sanitized.nested as Record<string, unknown>).token).toBe('[REDACTED]');
    expect((sanitized.nested as Record<string, unknown>).service_role).toBe('[REDACTED]');
    expect((sanitized.nested as Record<string, unknown>).safeProperty).toBe('user_123');
    expect(sanitized.tags).toEqual(['moderation', 'security']);
  });

  it('handles null and undefined gracefully', () => {
    expect(sanitizeAuditPayload(null)).toBeNull();
    expect(sanitizeAuditPayload(undefined)).toBeUndefined();
  });
});
