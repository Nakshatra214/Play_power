import { NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/auth/server";
import { getAdminMetrics, AdminActionError } from "@/lib/data/admin";

export async function GET() {
  try {
    await requireAdmin();
    const metrics = await getAdminMetrics();

    return NextResponse.json({ metrics });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    if (err instanceof AdminActionError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    console.error("Error loading admin metrics:", err);
    return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Failed to load metrics." } }, { status: 500 });
  }
}
