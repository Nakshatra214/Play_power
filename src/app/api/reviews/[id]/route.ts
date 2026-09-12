import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { deleteReview, ReviewError } from "@/lib/data/reviews";
import { isValidUuid } from "@/lib/validation/sanitizer";

/**
 * DELETE /api/reviews/[id]
 * Deletes a review. Only the verified author can delete their review.
 */
export async function DELETE(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required." } },
      { status: 401 }
    );
  }

  const { id: reviewId } = await props.params;
  if (!reviewId || !isValidUuid(reviewId)) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid review ID format." } },
      { status: 400 }
    );
  }

  try {
    await deleteReview(user.id, reviewId);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err instanceof ReviewError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Error in DELETE /api/reviews/[id]:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to delete review." } },
      { status: 500 }
    );
  }
}
