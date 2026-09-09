import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server-client";
import { loginSchema, formatZodError } from "@/lib/validation/schemas";
import { authRateLimiter } from "@/lib/security/rate-limiter";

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

    const validated = loginSchema.parse(body);

    // Rate limiting (5 attempts per minute per email)
    const rateLimit = await authRateLimiter.check(`login:${validated.email.toLowerCase()}`, 5, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many login attempts. Please wait before trying again.",
            resetMs: rateLimit.resetMs,
          },
        },
        { status: 429 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: validated.email,
      password: validated.password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password.",
          },
        },
        { status: 401 }
      );
    }

    return NextResponse.json({
      user: {
        id: data.user.id,
        email: data.user.email,
      },
      message: "Successfully signed in.",
    });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: formatZodError(error) }, { status: 422 });
    }

    console.error("Unhandled login error:", error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "An error occurred while signing in. Please try again later.",
        },
      },
      { status: 500 }
    );
  }
}
