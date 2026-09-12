import { NextRequest, NextResponse } from "next/server";
import { requireHost } from "@/lib/auth/server";
import { hostRateLimiter } from "@/lib/security/rate-limiter";
import { updateListingSchema } from "@/lib/validation/schemas";
import {
  getHostListingById,
  updateHostListing,
  archiveListing,
} from "@/lib/data/host-listings";
import { handleHostApiError } from "@/lib/api/error-response";
import { isValidUuid } from "@/lib/validation/sanitizer";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const { id } = await params;
    if (!id || !isValidUuid(id)) {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "Invalid listing ID format." } },
        { status: 400 }
      );
    }
    const profile = await requireHost();

    const rateCheck = await hostRateLimiter.check(`host-get-listing:${profile.id}`, 60, 60_000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many requests." } },
        { status: 429 }
      );
    }

    const listing = await getHostListingById(id, profile.id);
    return NextResponse.json({ data: { listing } });
  } catch (err: unknown) {
    return handleHostApiError(err, "Failed to load listing.");
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const { id } = await params;
    if (!id || !isValidUuid(id)) {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "Invalid listing ID format." } },
        { status: 400 }
      );
    }
    const profile = await requireHost();

    const rateCheck = await hostRateLimiter.check(`host-update-listing:${profile.id}`, 30, 60_000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many update requests." } },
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

    const parseResult = updateListingSchema.safeParse(body);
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

    const updated = await updateHostListing(id, profile.id, parseResult.data);
    return NextResponse.json({ data: { listing: updated } });
  } catch (err: unknown) {
    return handleHostApiError(err, "Failed to update listing.");
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  try {
    const { id } = await params;
    if (!id || !isValidUuid(id)) {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "Invalid listing ID format." } },
        { status: 400 }
      );
    }
    const profile = await requireHost();

    const rateCheck = await hostRateLimiter.check(`host-archive-listing:${profile.id}`, 20, 60_000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: { code: "RATE_LIMIT_EXCEEDED", message: "Too many archive requests." } },
        { status: 429 }
      );
    }

    // Soft-archive listing to preserve auditability and prevent destructive drops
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
