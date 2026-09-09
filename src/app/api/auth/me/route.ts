import { NextResponse } from "next/server";
import { getCurrentUser, getCurrentProfile } from "@/lib/auth/server";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({
        authenticated: false,
        user: null,
        profile: null,
      });
    }

    const profile = await getCurrentProfile(user.id);

    return NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
      },
      profile: profile
        ? {
            id: profile.id,
            fullName: profile.fullName,
            avatarUrl: profile.avatarUrl,
            role: profile.role,
            isSuperhost: profile.isSuperhost,
          }
        : null,
    });
  } catch (error) {
    console.error("Error resolving /api/auth/me session:", error);
    return NextResponse.json(
      {
        authenticated: false,
        user: null,
        profile: null,
      },
      { status: 200 }
    );
  }
}
