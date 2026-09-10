"use client";

import { useState, useEffect } from "react";
import { Star, MessageSquarePlus, X, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Review } from "@/lib/types";

interface ReviewsSectionProps {
  listingId?: string;
  rating: number;
  reviewsCount: number;
  reviews: Review[];
}

export function ReviewsSection({
  listingId,
  rating: initialRating,
  reviewsCount: initialCount,
  reviews: initialReviews,
}: ReviewsSectionProps) {
  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [reviewsCount, setReviewsCount] = useState<number>(initialCount);
  const [rating, setRating] = useState<number>(initialRating);

  // Review eligibility state
  const [isEligible, setIsEligible] = useState(false);
  const [eligibleBookingId, setEligibleBookingId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Modal form state
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [comment, setComment] = useState("");
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalSuccess, setModalSuccess] = useState(false);

  useEffect(() => {
    if (!listingId) return;
    let isMounted = true;

    fetch(`/api/listings/${listingId}/reviews/eligibility`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && data?.eligible && data.eligibleBookingId) {
          setIsEligible(true);
          setEligibleBookingId(data.eligibleBookingId);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [listingId]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listingId || !eligibleBookingId) return;

    setIsSubmitting(true);
    setModalError(null);

    try {
      const res = await fetch(`/api/listings/${listingId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: eligibleBookingId,
          rating: selectedRating,
          comment: comment.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to submit review.");
      }

      const newRev: Review = {
        id: data.review.id,
        authorName: data.review.authorName,
        authorAvatarUrl: data.review.authorAvatarUrl || "/images/placeholder-avatar.jpg",
        rating: data.review.rating,
        date: "Just now",
        comment: data.review.comment || "",
      };

      const nextReviews = [newRev, ...reviews];
      const nextCount = reviewsCount + 1;
      const nextSum = reviews.reduce((acc, r) => acc + r.rating, 0) + selectedRating;
      const nextRating = Number((nextSum / nextCount).toFixed(2));

      setReviews(nextReviews);
      setReviewsCount(nextCount);
      setRating(nextRating);
      setIsEligible(false);
      setModalSuccess(true);

      setTimeout(() => {
        setIsModalOpen(false);
        setModalSuccess(false);
        setComment("");
      }, 1500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error submitting review.";
      setModalError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const categories = [
    { label: "Cleanliness", score: "5.0", percentage: 100 },
    { label: "Accuracy", score: "4.9", percentage: 98 },
    { label: "Communication", score: "5.0", percentage: 100 },
    { label: "Location", score: "5.0", percentage: 100 },
    { label: "Check-in", score: "5.0", percentage: 100 },
    { label: "Value", score: "4.9", percentage: 98 },
  ];

  return (
    <div id="reviews" className="py-8 border-b border-[#EBEBEB]">
      {/* Overall Score Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-2">
          <Star className="w-6 h-6 fill-[#222222] stroke-[#222222]" />
          <h3 className="text-[22px] font-semibold text-[#222222]">
            {reviewsCount > 0 ? `${rating.toFixed(2)} · ${reviewsCount} reviews` : "No reviews yet"}
          </h3>
        </div>

        {/* Verified Stay Review Button */}
        {isEligible && (
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#222222] hover:bg-black text-white text-xs font-semibold rounded-xl transition-colors shadow-sm"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>Write a review</span>
          </button>
        )}
      </div>

      {/* Category breakdown bars (2 columns on desktop) */}
      {reviewsCount > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-16 gap-y-4 mb-10">
          {categories.map((cat) => (
            <div key={cat.label} className="flex items-center justify-between text-sm">
              <span className="text-[#222222] font-normal">{cat.label}</span>
              <div className="flex items-center gap-3">
                <div className="w-32 h-1 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#222222] rounded-full"
                    style={{ width: `${cat.percentage}%` }}
                  />
                </div>
                <span className="font-semibold text-xs text-[#222222] w-6 text-right">
                  {cat.score}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Review Cards Grid */}
      {reviews.length === 0 ? (
        <div className="py-8 text-center text-sm text-gray-500 bg-gray-50 rounded-2xl p-6">
          <p className="font-medium text-gray-700">No reviews have been written for this property yet.</p>
          <p className="text-xs text-gray-500 mt-1">
            Guests who complete a verified stay will be able to share their experience.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-16 gap-y-8">
          {reviews.map((rev) => (
            <div key={rev.id} className="space-y-3">
              {/* Author info */}
              <div className="flex items-center gap-3">
                {rev.authorAvatarUrl ? (
                  <img
                    src={rev.authorAvatarUrl}
                    alt={rev.authorName}
                    className="w-12 h-12 rounded-full object-cover border border-gray-100"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center font-bold text-gray-600">
                    {rev.authorName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <h4 className="text-base font-semibold text-[#222222] leading-5">
                    {rev.authorName}
                  </h4>
                  <div className="text-xs text-[#717171] mt-0.5">
                    {rev.authorLocation ? `${rev.authorLocation} · ` : ""}
                    {rev.date}
                  </div>
                </div>
              </div>

              {/* Stars row */}
              <div className="flex items-center gap-0.5">
                {Array.from({ length: rev.rating }).map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-[#222222] stroke-[#222222]" />
                ))}
              </div>

              {/* Comment */}
              <p className="text-[15px] leading-6 text-[#222222] font-normal">
                {rev.comment}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Write Review Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold text-gray-900 mb-2">Write a Review</h3>
            <p className="text-xs text-gray-500 mb-6">
              Share your verified experience with future guests.
            </p>

            {modalSuccess ? (
              <div className="py-8 text-center flex flex-col items-center">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 mb-2" />
                <p className="font-bold text-gray-900">Thank you for your feedback!</p>
                <p className="text-xs text-gray-500">Your review has been published.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-5">
                {modalError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs font-semibold text-red-700">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{modalError}</span>
                  </div>
                )}

                {/* Interactive Star Rating */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                    Overall Rating
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setSelectedRating(star)}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(null)}
                        className="p-1 focus:outline-none transition-transform active:scale-95"
                      >
                        <Star
                          className={`w-8 h-8 cursor-pointer transition-colors ${
                            star <= (hoverRating ?? selectedRating)
                              ? "fill-amber-400 text-amber-400"
                              : "text-gray-300"
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-3 text-sm font-bold text-gray-900">
                      {hoverRating ?? selectedRating} / 5
                    </span>
                  </div>
                </div>

                {/* Comment Textarea */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                    Your Review
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="What did you love about your stay? How was the host and amenities?"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-black text-sm text-gray-900 resize-none"
                  />
                  <div className="text-right text-[11px] text-gray-400 mt-1">
                    {comment.length} / 2000 characters
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-2 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !comment.trim()}
                    className="px-6 py-2 bg-black hover:bg-gray-800 disabled:bg-gray-400 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-2"
                  >
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isSubmitting ? "Submitting..." : "Submit Review"}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
