import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server-client";

export async function POST() {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
    return NextResponse.json({ success: true, message: "Logged out successfully." });
  } catch (error) {
    console.error("Logout error:", error);
    return NextResponse.json(
      { error: { code: "LOGOUT_FAILED", message: "Failed to log out." } },
      { status: 500 }
    );
  }
}
