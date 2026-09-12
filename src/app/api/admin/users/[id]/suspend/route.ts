import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/auth/server";
import { suspendUser, AdminActionError } from "@/lib/data/admin";
import { suspendUserSchema, formatZodError } from "@/lib/validation/schemas";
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
        { error: { code: "BAD_REQUEST", message: "Invalid user ID format." } },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = suspendUserSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 422 });
    }

    const updated = await suspendUser({
      adminId: admin.id,
      userId: id,
      suspended: parsed.data.suspended,
      reason: parsed.data.reason,
    });

    return NextResponse.json({
      success: true,
      user: updated,
      message: parsed.data.suspended ? "User suspended successfully." : "User restored successfully.",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    if (err instanceof AdminActionError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    console.error("Error updating user suspension:", err);
    return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Failed to update suspension status." } }, { status: 500 });
  }
}
