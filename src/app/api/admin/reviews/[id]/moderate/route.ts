import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/auth/server";
import { moderateReviewVisibility, AdminActionError } from "@/lib/data/admin";
import { moderateReviewSchema, formatZodError } from "@/lib/validation/schemas";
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
        { error: { code: "BAD_REQUEST", message: "Invalid review ID format." } },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = moderateReviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 422 });
    }

    const updated = await moderateReviewVisibility({
      adminId: admin.id,
      reviewId: id,
      hidden: parsed.data.hidden,
      reason: parsed.data.reason,
    });

    return NextResponse.json({
      success: true,
      review: updated,
      message: parsed.data.hidden ? "Review hidden from public listings." : "Review restored to public listings.",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    if (err instanceof AdminActionError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    console.error("Error moderating review visibility:", err);
    return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Failed to update review visibility." } }, { status: 500 });
  }
}
