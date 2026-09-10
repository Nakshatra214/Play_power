import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/auth/server";
import { getAdminReports, ReportError, ReportStatus, ReportTargetType } from "@/lib/data/reports";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);
    const statusParam = searchParams.get("status") as ReportStatus | null;
    const targetTypeParam = searchParams.get("targetType") as ReportTargetType | null;

    const result = await getAdminReports({
      page,
      limit,
      status: statusParam || undefined,
      targetType: targetTypeParam || undefined,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    if (err instanceof ReportError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    console.error("Error loading admin reports:", err);
    return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Failed to load reports." } }, { status: 500 });
  }
}
