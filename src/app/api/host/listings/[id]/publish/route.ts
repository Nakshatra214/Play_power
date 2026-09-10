import { NextRequest, NextResponse } from "next/server";
import { requireHost, assertNotSuspended } from "@/lib/auth/server";
import { hostRateLimiter } from "@/lib/security/rate-limiter";
import { publishListing } from "@/lib/data/host-listings";
import { handleHostApiError } from "@/lib/api/error-response";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: NextRequest, { params }: RouteContext) {
  try {
    const { id } = await params;
    const profile = await requireHost();
    await assertNotSuspended(profile);

    const rateCheck = await hostRateLimiter.check(`host-publish:${profile.id}`, 20, 60_000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many publish requests." } },
        { status: 429 }
      );
    }

    const published = await publishListing(id, profile.id);
    return NextResponse.json({
      data: {
        listing: published,
        message: "Listing published successfully",
      },
    });
  } catch (err: unknown) {
    return handleHostApiError(err, "Failed to publish listing.");
  }
}
