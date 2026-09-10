import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";

export interface CreateAuditLogParams {
  actorId?: string | null;
  action: string;
  tableName: string;
  recordId: string;
  oldData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
}

const REDACTED_KEYS = new Set([
  "password",
  "token",
  "secret",
  "stripe_secret",
  "authorization",
  "cookie",
  "card",
  "cvv",
  "service_role",
  "access_token",
  "refresh_token",
  "api_key",
  "apikey",
  "api-key",
]);

/**
 * Recursively sanitizes data payloads before persisting to immutable audit logs.
 * Strips secrets, tokens, payment card details, and credentials.
 */
export function sanitizeAuditPayload(data: unknown): unknown {
  if (!data || typeof data !== "object") return data;

  if (Array.isArray(data)) {
    return data.map((item) => sanitizeAuditPayload(item));
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const lowerKey = key.toLowerCase();
    const isSensitive = Array.from(REDACTED_KEYS).some((needle) => lowerKey.includes(needle));

    if (isSensitive) {
      sanitized[key] = "[REDACTED]";
    } else if (typeof value === "object" && value !== null) {
      sanitized[key] = sanitizeAuditPayload(value);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

/**
 * Records an immutable administrative audit event.
 * Operates append-only from trusted server contexts.
 */
export async function createAuditLog(params: CreateAuditLogParams): Promise<void> {
  try {
    const sanitizedOld = params.oldData ? (sanitizeAuditPayload(params.oldData) as Record<string, unknown>) : null;
    const sanitizedNew = params.newData ? (sanitizeAuditPayload(params.newData) as Record<string, unknown>) : null;

    const { error } = await supabaseAdmin.from("audit_logs").insert({
      actor_id: params.actorId || null,
      action: params.action,
      table_name: params.tableName,
      record_id: params.recordId,
      old_data: sanitizedOld,
      new_data: sanitizedNew,
    });

    if (error) {
      console.error("Failed to persist audit log record:", error.message);
    }
  } catch (err) {
    console.error("Unexpected error creating audit log:", err);
  }
}

export interface AuditLogItem {
  id: string;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  tableName: string;
  recordId: string;
  oldData: Record<string, unknown> | null;
  newData: Record<string, unknown> | null;
  createdAt: string;
}

export interface GetAuditLogsParams {
  page?: number;
  limit?: number;
  action?: string;
  tableName?: string;
}

/**
 * Paginated query for administrative audit log exploration.
 */
export async function getAuditLogs(params: GetAuditLogsParams = {}): Promise<{
  logs: AuditLogItem[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 20));
  const offset = (page - 1) * limit;

  let query = supabaseAdmin
    .from("audit_logs")
    .select(
      `
      id,
      actor_id,
      action,
      table_name,
      record_id,
      old_data,
      new_data,
      created_at,
      actor:actor_id (
        full_name,
        role
      )
    `,
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (params.action) {
    query = query.eq("action", params.action);
  }

  if (params.tableName) {
    query = query.eq("table_name", params.tableName);
  }

  const { data, count, error } = await query;

  if (error) {
    console.error("Error fetching audit logs:", error);
    throw new Error(`Failed to load audit logs: ${error.message}`);
  }

  const total = count || 0;
  const logs: AuditLogItem[] = (data || []).map((row) => {
    const actor = Array.isArray(row.actor) ? row.actor[0] : row.actor;
    return {
      id: row.id,
      actorId: row.actor_id,
      actorName: actor?.full_name || "System",
      actorRole: actor?.role || "system",
      action: row.action,
      tableName: row.table_name,
      recordId: row.record_id,
      oldData: (row.old_data as Record<string, unknown>) || null,
      newData: (row.new_data as Record<string, unknown>) || null,
      createdAt: row.created_at,
    };
  });

  return {
    logs,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
  };
}
