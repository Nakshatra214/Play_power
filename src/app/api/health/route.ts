import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";

export async function GET() {
  const startTime = Date.now();

  try {
    if (!isSupabaseConfigured) {
      return NextResponse.json(
        {
          status: "unhealthy",
          connected: false,
          error: "Database configuration missing",
        },
        { status: 503 }
      );
    }

    // Ping the Supabase database with head: true to verify connection without leaking data
    const { error } = await supabase
      .from("listings")
      .select("id", { count: "exact", head: true });

    const latencyMs = Date.now() - startTime;

    if (error) {
      return NextResponse.json(
        {
          status: "unhealthy",
          connected: false,
          latencyMs,
          error: "Database connectivity check failed",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      status: "healthy",
      connected: true,
      provider: "Supabase PostgreSQL",
      latencyMs,
      verifiedRecord: true,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        status: "error",
        connected: false,
        error: "Health check evaluation failed",
      },
      { status: 500 }
    );
  }
}
