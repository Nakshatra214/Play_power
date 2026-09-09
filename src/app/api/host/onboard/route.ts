import { NextResponse } from "next/server";
import { requireUser, getCurrentProfile } from "@/lib/auth/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { hostRateLimiter } from "@/lib/security/rate-limiter";
import { handleHostApiError } from "@/lib/api/error-response";

export async function POST() {
  try {
    const user = await requireUser();

    // 1. Rate limiting
    const isLimited = await hostRateLimiter.check(`host-onboard:${user.id}`, 10, 60_000);
    if (!isLimited.allowed) {
      return NextResponse.json(
        { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many onboarding requests." } },
        { status: 429 }
      );
    }

    // 2. Resolve profile
    const profile = await getCurrentProfile(user.id);
    if (!profile) {
      return NextResponse.json(
        { error: { code: "PROFILE_NOT_FOUND", message: "User profile not found." } },
        { status: 404 }
      );
    }

    // If already host or admin, return existing capability safely
    if (profile.role === "host" || profile.role === "admin") {
      return NextResponse.json({
        data: {
          role: profile.role,
          message: "User already possesses host capabilities.",
        },
      });
    }

    // 3. Server-authorized elevation: strictly guest -> host only!
    // NEVER accept 'role' from client input!
    const { error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({
        role: "host",
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (updateError) {
      console.error("Failed to update profile role to host:", updateError);
      return NextResponse.json(
        { error: { code: "ROLE_UPDATE_FAILED", message: "Failed to enable host capabilities." } },
        { status: 500 }
      );
    }

    return NextResponse.json({
      data: {
        role: "host",
        message: "Successfully onboarded as host!",
      },
    });
  } catch (err: unknown) {
    return handleHostApiError(err, "Failed to complete host onboarding.");
  }
}
