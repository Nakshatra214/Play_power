import { NextRequest, NextResponse } from "next/server";
import { requireHost } from "@/lib/auth/server";
import { hostRateLimiter } from "@/lib/security/rate-limiter";
import { archiveListing } from "@/lib/data/host-listings";
import { handleHostApiError } from "@/lib/api/error-response";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: NextRequest, { params }: RouteContext) {
  try {
    const { id } = await params;
    const profile = await requireHost();

    const rateCheck = await hostRateLimiter.check(`host-archive:${profile.id}`, 20, 60_000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many archive requests." } },
        { status: 429 }
      );
    }

    const archived = await archiveListing(id, profile.id);
    return NextResponse.json({
      data: {
        listing: archived,
        message: "Listing archived successfully",
      },
    });
  } catch (err: unknown) {
    return handleHostApiError(err, "Failed to archive listing.");
  }
}
