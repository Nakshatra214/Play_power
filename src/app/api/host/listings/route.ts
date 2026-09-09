import { NextRequest, NextResponse } from "next/server";
import { requireHost } from "@/lib/auth/server";
import { hostRateLimiter } from "@/lib/security/rate-limiter";
import { createListingDraftSchema } from "@/lib/validation/schemas";
import { getHostListings, createHostListingDraft } from "@/lib/data/host-listings";
import { handleHostApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    const profile = await requireHost();

    const rateCheck = await hostRateLimiter.check(`host-get-listings:${profile.id}`, 60, 60_000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many requests." } },
        { status: 429 }
      );
    }

    const listings = await getHostListings(profile.id);
    return NextResponse.json({ data: { listings } });
  } catch (err: unknown) {
    return handleHostApiError(err, "Failed to load host listings.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const profile = await requireHost();

    const rateCheck = await hostRateLimiter.check(`host-create-listing:${profile.id}`, 20, 60_000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many listing creation requests." } },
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

    const parseResult = createListingDraftSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "Validation failed",
            details: parseResult.error.flatten(),
          },
        },
        { status: 400 }
      );
    }

    // Never trust client-provided host_id or status. Derived from server auth.
    const listing = await createHostListingDraft(profile.id, parseResult.data);

    return NextResponse.json({ data: { listing } }, { status: 201 });
  } catch (err: unknown) {
    return handleHostApiError(err, "Failed to create listing.");
  }
}
