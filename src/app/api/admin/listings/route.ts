import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/auth/server";
import { listAdminListings, AdminActionError } from "@/lib/data/admin";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);
    const search = searchParams.get("search") || undefined;
    const statusParam = searchParams.get("status");
    const status = statusParam === "draft" || statusParam === "published" || statusParam === "archived" ? statusParam : undefined;

    const result = await listAdminListings({
      page,
      limit,
      search,
      status,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    if (err instanceof AdminActionError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.statusCode });
    }
    console.error("Error listing admin listings:", err);
    return NextResponse.json({ error: { code: "SERVER_ERROR", message: "Failed to list listings." } }, { status: 500 });
  }
}
