import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/auth/server";
import { listAdminUsers, AdminActionError } from "@/lib/data/admin";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);
    const search = searchParams.get("search") || undefined;
    const roleParam = searchParams.get("role");
    const role = roleParam === "guest" || roleParam === "host" || roleParam === "admin" ? roleParam : undefined;
    const isSuspendedParam = searchParams.get("isSuspended");
    const isSuspended = isSuspendedParam !== null ? isSuspendedParam === "true" : undefined;

    const result = await listAdminUsers({
      page,
      limit,
      search,
      role,
      isSuspended,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    if (err instanceof AdminActionError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    console.error("Error listing admin users:", err);
    return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Failed to list users." } }, { status: 500 });
  }
}
