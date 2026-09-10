import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function GET() {
  try {
    const { error } = await supabaseAdmin
      .from("listings")
      .select("id", { count: "exact", head: true });

    if (error) {
      return NextResponse.json(
        { status: "not_ready", ready: false, reason: "Database unavailable" },
        { status: 503 }
      );
    }

    return NextResponse.json({
      status: "ready",
      ready: true,
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { status: "not_ready", ready: false, reason: "Readiness evaluation failed" },
      { status: 503 }
    );
  }
}
