import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { createAuditLog } from "./audit";

export class ReportError extends Error {
  code: string;
  statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = "ReportError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export type ReportTargetType = "listing" | "review" | "user" | "message";
export type ReportStatus = "open" | "investigating" | "resolved" | "dismissed";

export interface CreateReportParams {
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  description?: string;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel?: string;
  reason: string;
  description: string | null;
  status: ReportStatus;
  assignedTo: string | null;
  assignedToName?: string | null;
  resolutionNotes: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Creates an abuse report for a marketplace entity.
 * Reporter identity is strictly derived from the authenticated session.
 */
export async function createReport(params: CreateReportParams): Promise<{ id: string }> {
  // Validate target exists based on type
  if (params.targetType === "listing") {
    const { data: l } = await supabaseAdmin.from("listings").select("id").eq("id", params.targetId).single();
    if (!l) throw new ReportError("TARGET_NOT_FOUND", "The reported listing does not exist.", 404);
  } else if (params.targetType === "review") {
    const { data: r } = await supabaseAdmin.from("reviews").select("id").eq("id", params.targetId).single();
    if (!r) throw new ReportError("TARGET_NOT_FOUND", "The reported review does not exist.", 404);
  } else if (params.targetType === "user") {
    const { data: u } = await supabaseAdmin.from("profiles").select("id").eq("id", params.targetId).single();
    if (!u) throw new ReportError("TARGET_NOT_FOUND", "The reported user does not exist.", 404);
  } else if (params.targetType === "message") {
    const { data: m } = await supabaseAdmin.from("messages").select("id").eq("id", params.targetId).single();
    if (!m) throw new ReportError("TARGET_NOT_FOUND", "The reported message does not exist.", 404);
  }

  const { data, error } = await supabaseAdmin
    .from("reports")
    .insert({
      reporter_id: params.reporterId,
      target_type: params.targetType,
      target_id: params.targetId,
      reason: params.reason.trim(),
      description: params.description?.trim() || null,
      status: "open",
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("Error creating report:", error);
    throw new ReportError("DATABASE_ERROR", "Failed to submit report.", 500);
  }

  return { id: data.id };
}

/**
 * Retrieves reports submitted by the authenticated user.
 */
export async function getUserSubmittedReports(userId: string): Promise<ReportItem[]> {
  const { data, error } = await supabaseAdmin
    .from("reports")
    .select(
      `
      id,
      reporter_id,
      target_type,
      target_id,
      reason,
      description,
      status,
      assigned_to,
      resolution_notes,
      resolved_at,
      created_at,
      updated_at
    `
    )
    .eq("reporter_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching user reports:", error);
    throw new ReportError("DATABASE_ERROR", "Failed to load reports.", 500);
  }

  return (data || []).map((row) => ({
    id: row.id,
    reporterId: row.reporter_id,
    reporterName: "You",
    targetType: row.target_type as ReportTargetType,
    targetId: row.target_id,
    reason: row.reason,
    description: row.description,
    status: row.status as ReportStatus,
    assignedTo: row.assigned_to,
    resolutionNotes: row.resolution_notes,
    resolvedAt: row.resolved_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export interface GetAdminReportsParams {
  page?: number;
  limit?: number;
  status?: ReportStatus;
  targetType?: ReportTargetType;
}

/**
 * Admin query to retrieve paginated abuse reports.
 */
export async function getAdminReports(params: GetAdminReportsParams = {}): Promise<{
  reports: ReportItem[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 20));
  const offset = (page - 1) * limit;

  let query = supabaseAdmin
    .from("reports")
    .select(
      `
      id,
      reporter_id,
      target_type,
      target_id,
      reason,
      description,
      status,
      assigned_to,
      resolution_notes,
      resolved_at,
      created_at,
      updated_at,
      reporter:reporter_id (
        full_name
      ),
      assignee:assigned_to (
        full_name
      )
    `,
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (params.status) {
    query = query.eq("status", params.status);
  }

  if (params.targetType) {
    query = query.eq("target_type", params.targetType);
  }

  const { data, count, error } = await query;

  if (error) {
    console.error("Error fetching admin reports:", error);
    throw new ReportError("DATABASE_ERROR", "Failed to retrieve reports.", 500);
  }

  const total = count || 0;
  const reports: ReportItem[] = (data || []).map((row) => {
    const reporter = Array.isArray(row.reporter) ? row.reporter[0] : row.reporter;
    const assignee = Array.isArray(row.assignee) ? row.assignee[0] : row.assignee;
    return {
      id: row.id,
      reporterId: row.reporter_id,
      reporterName: reporter?.full_name || "Unknown User",
      targetType: row.target_type as ReportTargetType,
      targetId: row.target_id,
      reason: row.reason,
      description: row.description,
      status: row.status as ReportStatus,
      assignedTo: row.assigned_to,
      assignedToName: assignee?.full_name || null,
      resolutionNotes: row.resolution_notes,
      resolvedAt: row.resolved_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });

  return {
    reports,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

export interface UpdateReportStatusParams {
  reportId: string;
  adminId: string;
  status: ReportStatus;
  resolutionNotes?: string;
  assignedTo?: string | null;
}

/**
 * Updates report moderation state and logs audit record.
 */
export async function updateReportStatus(params: UpdateReportStatusParams): Promise<ReportItem> {
  const { data: existing, error: findError } = await supabaseAdmin
    .from("reports")
    .select("*")
    .eq("id", params.reportId)
    .single();

  if (findError || !existing) {
    throw new ReportError("NOT_FOUND", "Report not found.", 404);
  }

  const isResolvedOrDismissed = params.status === "resolved" || params.status === "dismissed";
  const resolvedAt = isResolvedOrDismissed ? new Date().toISOString() : null;

  const updates: Record<string, unknown> = {
    status: params.status,
    resolution_notes: params.resolutionNotes ?? existing.resolution_notes,
    resolved_at: resolvedAt ?? existing.resolved_at,
    updated_at: new Date().toISOString(),
  };

  if (params.assignedTo !== undefined) {
    updates.assigned_to = params.assignedTo;
  }

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("reports")
    .update(updates)
    .eq("id", params.reportId)
    .select(
      `
      id,
      reporter_id,
      target_type,
      target_id,
      reason,
      description,
      status,
      assigned_to,
      resolution_notes,
      resolved_at,
      created_at,
      updated_at
    `
    )
    .single();

  if (updateError || !updated) {
    console.error("Error updating report:", updateError);
    throw new ReportError("DATABASE_ERROR", "Failed to update report.", 500);
  }

  await createAuditLog({
    actorId: params.adminId,
    action: `ADMIN_REPORT_${params.status.toUpperCase()}`,
    tableName: "reports",
    recordId: params.reportId,
    oldData: existing,
    newData: updated,
  });

  return {
    id: updated.id,
    reporterId: updated.reporter_id,
    reporterName: "User",
    targetType: updated.target_type as ReportTargetType,
    targetId: updated.target_id,
    reason: updated.reason,
    description: updated.description,
    status: updated.status as ReportStatus,
    assignedTo: updated.assigned_to,
    resolutionNotes: updated.resolution_notes,
    resolvedAt: updated.resolved_at,
    createdAt: updated.created_at,
    updatedAt: updated.updated_at,
  };
}
