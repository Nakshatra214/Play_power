import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { getAuthenticatedProfile, updateAuthenticatedProfile, ProfileError } from "@/lib/data/profiles";
import { updateProfileSchema, formatZodError } from "@/lib/validation/schemas";
import { bookingRateLimiter } from "@/lib/security/rate-limiter";
import { z } from "zod";

/**
 * GET /api/profile
 * Returns the current authenticated user's profile.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required to view profile.",
        },
      },
      { status: 401 }
    );
  }

  try {
    const profile = await getAuthenticatedProfile(user.id);
    return NextResponse.json({ profile });
  } catch (err: unknown) {
    if (err instanceof ProfileError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Unexpected error in GET /api/profile:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to load profile." } },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/profile
 * Updates mutable profile fields for the authenticated user.
 * Strictly ignores/blocks role escalation.
 */
export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required to update profile.",
        },
      },
      { status: 401 }
    );
  }

  // Rate limiting
  const rateLimit = await bookingRateLimiter.check(user.id, 20, 60_000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Too many profile updates. Please try again later.",
        },
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid JSON in request body." } },
      { status: 400 }
    );
  }

  try {
    const validatedInput = updateProfileSchema.parse(body);
    const updatedProfile = await updateAuthenticatedProfile(user.id, validatedInput);
    return NextResponse.json({ profile: updatedProfile });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: formatZodError(err) }, { status: 422 });
    }
    if (err instanceof ProfileError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Unexpected error in PATCH /api/profile:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to update profile." } },
      { status: 500 }
    );
  }
}
