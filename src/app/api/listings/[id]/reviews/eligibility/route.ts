import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { checkReviewEligibility } from "@/lib/data/reviews";
import { isValidUuid } from "@/lib/validation/sanitizer";

/**
 * GET /api/listings/[id]/reviews/eligibility
 * Checks if the current authenticated user has an unreviewed completed stay for this listing.
 */
export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ eligible: false, isAuthenticated: false });
  }

  const { id: listingId } = await props.params;
  if (!listingId || !isValidUuid(listingId)) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid listing ID format." } },
      { status: 400 }
    );
  }

  try {
    const result = await checkReviewEligibility(user.id, listingId);
    return NextResponse.json({ ...result, isAuthenticated: true });
  } catch (err: unknown) {
    console.error("Error checking review eligibility:", err);
    return NextResponse.json({ eligible: false, isAuthenticated: true });
  }
}
