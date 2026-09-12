import { NextResponse } from "next/server";
import { z } from "zod";
import { signupSchema, formatZodError } from "@/lib/validation/schemas";
import { authRateLimiter } from "@/lib/security/rate-limiter";
import { supabaseAdmin } from "@/lib/supabase/server";
import { sendWelcomeEmail } from "@/lib/email/service";

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "Invalid JSON request body." } },
        { status: 400 }
      );
    }

    const validated = signupSchema.parse(body);

    // Rate limiting (5 signup attempts per minute)
    const rateLimit = await authRateLimiter.check(`signup:${validated.email.toLowerCase()}`, 5, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many signup requests. Please wait a moment.",
            resetMs: rateLimit.resetMs,
          },
        },
        { status: 429 }
      );
    }

    // Create user with auto-confirmed email to avoid email bounce-backs and unverified login issues
    const { data: adminUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: validated.email,
      password: validated.password,
      email_confirm: true,
      user_metadata: {
        full_name: validated.fullName,
      },
    });

    if (createError) {
      if (
        createError.message.toLowerCase().includes("already registered") ||
        createError.message.toLowerCase().includes("unique constraint") ||
        createError.status === 422
      ) {
        return NextResponse.json(
          {
            error: {
              code: "EMAIL_ALREADY_EXISTS",
              message: "An account with this email address already exists. Please log in.",
            },
          },
          { status: 409 }
        );
      }

      console.error("Signup error creating user:", createError);
      return NextResponse.json(
        {
          error: {
            code: "SIGNUP_FAILED",
            message: createError.message || "Failed to create account.",
          },
        },
        { status: 400 }
      );
    }

    if (!adminUser.user) {
      return NextResponse.json(
        { error: { code: "SIGNUP_FAILED", message: "User account could not be created." } },
        { status: 500 }
      );
    }

    // Ensure public profile exists for new user
    await supabaseAdmin
      .from("profiles")
      .upsert({
        id: adminUser.user.id,
        full_name: validated.fullName,
        role: "guest",
      });

    // Send welcome email via Resend (fire-and-forget, fail-safe)
    sendWelcomeEmail({
      to: validated.email,
      fullName: validated.fullName,
    }).catch((err) => {
      console.warn("[Signup] Failed to send welcome email:", err);
    });

    return NextResponse.json(
      {
        user: {
          id: adminUser.user.id,
          email: adminUser.user.email,
          fullName: validated.fullName,
        },
        message: "Account created and verified successfully.",
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: formatZodError(error) }, { status: 422 });
    }

    console.error("Unhandled signup error:", error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred during registration.",
        },
      },
      { status: 500 }
    );
  }
}
