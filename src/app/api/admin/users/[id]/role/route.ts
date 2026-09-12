import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/auth/server";
import { updateUserRole, AdminActionError } from "@/lib/data/admin";
import { updateUserRoleSchema, formatZodError } from "@/lib/validation/schemas";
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
    const parsed = updateUserRoleSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 422 });
    }

    const updated = await updateUserRole({
      adminId: admin.id,
      userId: id,
      role: parsed.data.role,
    });

    return NextResponse.json({
      success: true,
      user: updated,
      message: `User role updated to ${parsed.data.role}.`,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    if (err instanceof AdminActionError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    console.error("Error updating user role:", err);
    return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Failed to update user role." } }, { status: 500 });
  }
}
