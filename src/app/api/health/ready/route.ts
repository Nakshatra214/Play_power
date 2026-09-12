import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { pingRedis, isRedisConfigured } from "@/lib/redis";

export async function GET() {
  try {
    const { error: dbError } = await supabaseAdmin
      .from("listings")
      .select("id", { count: "exact", head: true });

    if (dbError) {
      return NextResponse.json(
        { status: "not_ready", ready: false, reason: "Database unavailable" },
        { status: 503 }
      );
    }

    let redisStatus: "connected" | "degraded" | "disabled" = "disabled";
    let redisLatencyMs: number | undefined;

    if (isRedisConfigured) {
      const redisHealth = await pingRedis();
      redisStatus = redisHealth.ok ? "connected" : "degraded";
      redisLatencyMs = redisHealth.latencyMs;
    }

    return NextResponse.json({
      status: "ready",
      ready: true,
      database: "connected",
      redis: redisStatus,
      ...(redisLatencyMs !== undefined ? { redisLatencyMs } : {}),
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { status: "not_ready", ready: false, reason: "Readiness evaluation failed" },
      { status: 503 }
    );
  }
}
