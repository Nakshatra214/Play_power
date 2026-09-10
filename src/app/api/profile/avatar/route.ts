import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { uploadUserAvatar, removeUserAvatar, ProfileError } from "@/lib/data/profiles";
import { bookingRateLimiter } from "@/lib/security/rate-limiter";

/**
 * POST /api/profile/avatar
 * Securely uploads and sets the avatar for the authenticated user.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required to upload avatar." } },
      { status: 401 }
    );
  }

  const rateLimit = await bookingRateLimiter.check(user.id, 10, 60_000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "Too many avatar uploads. Please wait." } },
      { status: 429 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "No file provided in 'file' form field." } },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = file.type;
    const fileName = (file as { name?: string }).name || "avatar";

    const result = await uploadUserAvatar(user.id, buffer, fileName, mimeType);

    return NextResponse.json({
      success: true,
      avatarUrl: result.avatarUrl,
    });
  } catch (err: unknown) {
    if (err instanceof ProfileError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Unexpected error in POST /api/profile/avatar:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to process avatar upload." } },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/profile/avatar
 * Removes avatar for the authenticated user.
 */
export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required." } },
      { status: 401 }
    );
  }

  try {
    await removeUserAvatar(user.id);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err instanceof ProfileError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Unexpected error in DELETE /api/profile/avatar:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to remove avatar." } },
      { status: 500 }
    );
  }
}
