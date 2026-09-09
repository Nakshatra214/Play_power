import { NextRequest, NextResponse } from "next/server";
import { requireHost } from "@/lib/auth/server";
import { hostRateLimiter } from "@/lib/security/rate-limiter";
import { deleteListingPhoto } from "@/lib/data/host-listings";
import { handleHostApiError } from "@/lib/api/error-response";

interface RouteContext {
  params: Promise<{ id: string; photoId: string }>;
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  try {
    const { id: listingId, photoId } = await params;
    const profile = await requireHost();

    const rateCheck = await hostRateLimiter.check(`host-del-photo:${profile.id}`, 30, 60_000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many delete requests." } },
        { status: 429 }
      );
    }

    await deleteListingPhoto(listingId, photoId, profile.id);

    return NextResponse.json({
      data: {
        success: true,
        message: "Photo deleted successfully",
      },
    });
  } catch (err: unknown) {
    return handleHostApiError(err, "Failed to delete photo.");
  }
}
