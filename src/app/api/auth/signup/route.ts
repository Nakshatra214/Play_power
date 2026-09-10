import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server-client";
import { signupSchema, formatZodError } from "@/lib/validation/schemas";
import { authRateLimiter } from "@/lib/security/rate-limiter";
import { supabaseAdmin } from "@/lib/supabase/server";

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

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email: validated.email,
      password: validated.password,
      options: {
        data: {
          full_name: validated.fullName,
        },
      },
    });

    if (error) {
      if (error.message.toLowerCase().includes("already registered") || error.status === 422) {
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

      // If Supabase free-tier built-in email rate limit is exceeded, fallback to admin creation with auto-confirmation
      if (error.message.toLowerCase().includes("rate limit") || error.status === 429) {
        const { data: adminUser, error: adminErr } = await supabaseAdmin.auth.admin.createUser({
          email: validated.email,
          password: validated.password,
          email_confirm: true,
          user_metadata: {
            full_name: validated.fullName,
          },
        });

        if (!adminErr && adminUser.user) {
          await supabaseAdmin
            .from("profiles")
            .upsert({
              id: adminUser.user.id,
              full_name: validated.fullName,
              role: "guest",
            });

          return NextResponse.json(
            {
              success: true,
              user: {
                id: adminUser.user.id,
                email: adminUser.user.email,
                fullName: validated.fullName,
              },
              message: "Account created successfully.",
            },
            { status: 201 }
          );
        } else if (adminErr?.message.toLowerCase().includes("already registered")) {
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
      }

      return NextResponse.json(
        {
          error: {
            code: "SIGNUP_FAILED",
            message: error.message || "Failed to create account.",
          },
        },
        { status: 400 }
      );
    }

    // Ensure public profile exists for new user
    if (data.user) {
      await supabaseAdmin
        .from("profiles")
        .insert({
          id: data.user.id,
          full_name: validated.fullName,
          role: "guest",
        })
        .select()
        .single();
    }

    return NextResponse.json(
      {
        user: {
          id: data.user?.id,
          email: data.user?.email,
        },
        message: "Account created successfully.",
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
