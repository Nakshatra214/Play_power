import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { CreateReviewInput } from "@/lib/validation/schemas";
import { createNotification } from "@/lib/data/notifications";

export class ReviewError extends Error {
  code: string;
  statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = "ReviewError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface ReviewItem {
  id: string;
  bookingId: string;
  listingId: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface ListingReviewsSummary {
  averageRating: number;
  totalReviews: number;
  reviews: ReviewItem[];
}

/**
 * Computes authoritative rating statistics and loads recent reviews for a listing.
 */
export async function getListingReviews(listingId: string): Promise<ListingReviewsSummary> {
  const { data: revs, error } = await supabaseAdmin
    .from("reviews")
    .select(
      `
      id,
      booking_id,
      listing_id,
      author_id,
      rating,
      comment,
      created_at,
      author:author_id (
        full_name,
        avatar_url
      )
    `
    )
    .eq("listing_id", listingId)
    .eq("is_hidden", false)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching listing reviews:", error);
    throw new ReviewError("DATABASE_ERROR", "Failed to retrieve reviews.", 500);
  }

  if (!revs || revs.length === 0) {
    return {
      averageRating: 5.0,
      totalReviews: 0,
      reviews: [],
    };
  }

  const totalReviews = revs.length;
  const ratingSum = revs.reduce((acc, r) => acc + Number(r.rating), 0);
  const averageRating = Number((ratingSum / totalReviews).toFixed(2));

  const items: ReviewItem[] = revs.map((r) => {
    const author = Array.isArray(r.author) ? r.author[0] : r.author;
    return {
      id: r.id,
      bookingId: r.booking_id,
      listingId: r.listing_id,
      authorId: r.author_id,
      authorName: author?.full_name || "Guest",
      authorAvatarUrl: author?.avatar_url || null,
      rating: Number(r.rating),
      comment: r.comment,
      createdAt: r.created_at,
    };
  });

  return {
    averageRating,
    totalReviews,
    reviews: items,
  };
}

/**
 * Evaluates whether an authenticated guest has an eligible completed booking
 * that has not yet been reviewed for a specific listing.
 */
export async function checkReviewEligibility(
  guestId: string,
  listingId: string
): Promise<{ eligible: boolean; eligibleBookingId?: string }> {
  const today = new Date().toISOString().split("T")[0];

  // Eligible bookings:
  // - guest_id = guestId
  // - listing_id = listingId
  // - status = 'completed' OR (status = 'confirmed' AND check_out <= today)
  // - payment_status in ('succeeded', 'legacy_confirmed')
  const { data: bookings, error } = await supabaseAdmin
    .from("bookings")
    .select("id, status, check_out, payment_status")
    .eq("guest_id", guestId)
    .eq("listing_id", listingId)
    .in("payment_status", ["succeeded", "legacy_confirmed"])
    .order("check_out", { ascending: false });

  if (error || !bookings || bookings.length === 0) {
    return { eligible: false };
  }

  for (const b of bookings) {
    const isCompleted = b.status === "completed" || (b.status === "confirmed" && b.check_out <= today);
    if (!isCompleted) continue;

    // Check if review already exists for this booking
    const { data: existingReview } = await supabaseAdmin
      .from("reviews")
      .select("id")
      .eq("booking_id", b.id)
      .maybeSingle();

    if (!existingReview) {
      return { eligible: true, eligibleBookingId: b.id };
    }
  }

  return { eligible: false };
}

/**
 * Submits a verified stay review.
 * Strictly verifies guest identity, booking completion, payment confirmation, and one-review rule.
 */
export async function createVerifiedReview(
  guestId: string,
  listingId: string,
  input: CreateReviewInput
): Promise<ReviewItem> {
  const { bookingId, rating, comment } = input;

  // 1. Verify integer rating between 1 and 5
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ReviewError(
      "INVALID_RATING",
      "Rating must be an integer between 1 and 5.",
      422
    );
  }

  // 2. Fetch authoritative booking
  const { data: booking, error: bookingErr } = await supabaseAdmin
    .from("bookings")
    .select(
      `
      id,
      guest_id,
      listing_id,
      status,
      check_out,
      payment_status,
      listings:listing_id (
        id,
        host_id,
        title
      )
    `
    )
    .eq("id", bookingId)
    .single();

  if (bookingErr || !booking) {
    throw new ReviewError("BOOKING_NOT_FOUND", "The specified booking does not exist.", 404);
  }

  // 3. Verify guest ownership
  if (booking.guest_id !== guestId) {
    throw new ReviewError("UNAUTHORIZED", "You can only review stays you personally completed.", 403);
  }

  // 4. Verify listing matching
  if (booking.listing_id !== listingId) {
    throw new ReviewError("MISMATCH", "Booking does not belong to this listing.", 400);
  }

  // 5. Verify payment status
  const validPayment = booking.payment_status === "succeeded" || booking.payment_status === "legacy_confirmed";
  if (!validPayment) {
    throw new ReviewError(
      "PAYMENT_NOT_VERIFIED",
      "Only stays with verified successful payments can be reviewed.",
      400
    );
  }

  // 6. Verify stay completion
  const today = new Date().toISOString().split("T")[0];
  const isCompleted = booking.status === "completed" || (booking.status === "confirmed" && booking.check_out <= today);
  if (!isCompleted) {
    throw new ReviewError(
      "STAY_NOT_COMPLETED",
      "You cannot review a listing until your reservation check-out date has passed.",
      400
    );
  }

  // 7. Verify no existing review for this booking (UNIQUE constraint enforcement)
  const { data: existingReview } = await supabaseAdmin
    .from("reviews")
    .select("id")
    .eq("booking_id", bookingId)
    .maybeSingle();

  if (existingReview) {
    throw new ReviewError(
      "DUPLICATE_REVIEW",
      "You have already submitted a review for this completed stay.",
      409
    );
  }

  // 8. Sanitize comment
  const cleanComment = comment ? comment.trim().slice(0, 2000) : "";

  // 9. Insert review
  const { data: newReview, error: insertError } = await supabaseAdmin
    .from("reviews")
    .insert({
      booking_id: bookingId,
      listing_id: listingId,
      author_id: guestId,
      rating,
      comment: cleanComment || null,
    })
    .select(
      `
      id,
      booking_id,
      listing_id,
      author_id,
      rating,
      comment,
      created_at,
      author:author_id (
        full_name,
        avatar_url
      )
    `
    )
    .single();

  if (insertError || !newReview) {
    console.error("Error creating review in database:", insertError);
    throw new ReviewError("DATABASE_ERROR", "Failed to submit review.", 500);
  }

  // 10. Automatically mark booking status as completed if it was confirmed
  if (booking.status === "confirmed") {
    await supabaseAdmin
      .from("bookings")
      .update({ status: "completed", updated_at: new Date().toISOString() })
      .eq("id", booking.id);
  }

  // 11. Dispatch in-app notification to the listing host
  const rawListing = Array.isArray(booking.listings) ? booking.listings[0] : booking.listings;
  if (rawListing && rawListing.host_id && rawListing.host_id !== guestId) {
    await createNotification({
      userId: rawListing.host_id,
      type: "new_review",
      title: "New Review Received",
      body: `A guest left a ${rating}-star review on "${rawListing.title}".`,
      href: `/listing/${listingId}`,
      idempotencyKey: `review_notif_${newReview.id}`,
      metadata: { reviewId: newReview.id, listingId, rating },
    }).catch((err) => console.warn("Could not dispatch review notification:", err));
  }

  const author = Array.isArray(newReview.author) ? newReview.author[0] : newReview.author;

  return {
    id: newReview.id,
    bookingId: newReview.booking_id,
    listingId: newReview.listing_id,
    authorId: newReview.author_id,
    authorName: author?.full_name || "Guest",
    authorAvatarUrl: author?.avatar_url || null,
    rating: Number(newReview.rating),
    comment: newReview.comment,
    createdAt: newReview.created_at,
  };
}

/**
 * Deletes a review. Only the verified author can delete their own review.
 */
export async function deleteReview(authorId: string, reviewId: string): Promise<void> {
  const { data: review, error } = await supabaseAdmin
    .from("reviews")
    .select("id, author_id")
    .eq("id", reviewId)
    .maybeSingle();

  if (error || !review) {
    throw new ReviewError("REVIEW_NOT_FOUND", "Review not found.", 404);
  }

  if (review.author_id !== authorId) {
    throw new ReviewError("UNAUTHORIZED", "You can only delete your own reviews.", 403);
  }

  const { error: delError } = await supabaseAdmin
    .from("reviews")
    .delete()
    .eq("id", reviewId);

  if (delError) {
    console.error("Error deleting review:", delError);
    throw new ReviewError("DATABASE_ERROR", "Failed to delete review.", 500);
  }
}
