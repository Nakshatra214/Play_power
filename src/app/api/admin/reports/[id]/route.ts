import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/auth/server";
import { updateReportStatus, ReportError } from "@/lib/data/reports";
import { updateReportSchema, formatZodError } from "@/lib/validation/schemas";
import { isValidUuid } from "@/lib/validation/sanitizer";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    if (!id || !isValidUuid(id)) {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "Invalid report ID format." } },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = updateReportSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 422 });
    }

    const updated = await updateReportStatus({
      reportId: id,
      adminId: admin.id,
      status: parsed.data.status,
      resolutionNotes: parsed.data.resolutionNotes,
    });

    return NextResponse.json({
      success: true,
      report: updated,
      message: `Report status updated to ${parsed.data.status}.`,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    if (err instanceof ReportError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    console.error("Error updating report status:", err);
    return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Failed to update report." } }, { status: 500 });
  }
}
