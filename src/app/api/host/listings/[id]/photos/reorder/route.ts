import { NextRequest, NextResponse } from "next/server";
import { requireHost } from "@/lib/auth/server";
import { hostRateLimiter } from "@/lib/security/rate-limiter";
import { reorderPhotosSchema } from "@/lib/validation/schemas";
import { reorderListingPhotos } from "@/lib/data/host-listings";
import { handleHostApiError } from "@/lib/api/error-response";
import { isValidUuid } from "@/lib/validation/sanitizer";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const { id: listingId } = await params;
    if (!listingId || !isValidUuid(listingId)) {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "Invalid listing ID format." } },
        { status: 400 }
      );
    }
    const profile = await requireHost();

    const rateCheck = await hostRateLimiter.check(`host-reorder-photo:${profile.id}`, 30, 60_000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many reorder requests." } },
        { status: 429 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "Invalid JSON payload" } },
        { status: 400 }
      );
    }

    const parseResult = reorderPhotosSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid photo reorder payload",
            details: parseResult.error.flatten(),
          },
        },
        { status: 400 }
      );
    }

    const updatedPhotos = await reorderListingPhotos(
      listingId,
      profile.id,
      parseResult.data.photos
    );

    return NextResponse.json({
      data: {
        photos: updatedPhotos,
        message: "Photos updated successfully",
      },
    });
  } catch (err: unknown) {
    return handleHostApiError(err, "Failed to reorder photos.");
  }
}
