import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/auth/server";
import { moderateListingStatus, AdminActionError } from "@/lib/data/admin";
import { moderateListingSchema, formatZodError } from "@/lib/validation/schemas";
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
        { error: { code: "BAD_REQUEST", message: "Invalid listing ID format." } },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = moderateListingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 422 });
    }

    const updated = await moderateListingStatus({
      adminId: admin.id,
      listingId: id,
      status: parsed.data.status,
      reason: parsed.data.reason,
    });

    return NextResponse.json({
      success: true,
      listing: updated,
      message: `Listing status updated to ${parsed.data.status}.`,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    if (err instanceof AdminActionError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    console.error("Error moderating listing status:", err);
    return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Failed to update listing status." } }, { status: 500 });
  }
}
