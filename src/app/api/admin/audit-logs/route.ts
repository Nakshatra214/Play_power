import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/auth/server";
import { getAuditLogs } from "@/lib/data/audit";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);
    const action = searchParams.get("action") || undefined;
    const tableName = searchParams.get("tableName") || undefined;

    const result = await getAuditLogs({
      page,
      limit,
      action,
      tableName,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    console.error("Error loading audit logs:", err);
    return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Failed to load audit logs." } }, { status: 500 });
  }
}
