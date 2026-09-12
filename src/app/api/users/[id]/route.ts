import { NextResponse } from "next/server";
import { getPublicProfileById } from "@/lib/data/profiles";
import { isValidUuid } from "@/lib/validation/sanitizer";

/**
 * GET /api/users/[id]
 * Exposes sanitized, public profile information for any user.
 * Never leaks email, phone, role, or internal timestamps.
 */
export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const { id } = await props.params;

  if (!id || typeof id !== "string" || !isValidUuid(id)) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid user ID format." } },
      { status: 400 }
    );
  }

  try {
    const publicProfile = await getPublicProfileById(id);
    if (!publicProfile) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "User profile not found." } },
        { status: 404 }
      );
    }

    return NextResponse.json({ user: publicProfile });
  } catch (err: unknown) {
    console.error(`Unexpected error in GET /api/users/${id}:`, err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to load public profile." } },
      { status: 500 }
    );
  }
}
