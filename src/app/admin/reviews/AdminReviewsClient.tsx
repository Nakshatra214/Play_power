"use client";

import React, { useState } from "react";
import { AdminReviewItem } from "@/lib/data/admin";
import {
  Star,
  EyeOff,
  Eye,
  AlertTriangle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";

interface AdminReviewsClientProps {
  initialData: {
    reviews: AdminReviewItem[];
    total: number;
    page: number;
    totalPages: number;
  };
}

export function AdminReviewsClient({ initialData }: AdminReviewsClientProps) {
  const [reviews, setReviews] = useState<AdminReviewItem[]>(initialData.reviews);
  const [total, setTotal] = useState(initialData.total);
  const [page, setPage] = useState(initialData.page);
  const [totalPages, setTotalPages] = useState(initialData.totalPages);

  const [visibilityFilter, setVisibilityFilter] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Moderation modal state
  const [selectedReview, setSelectedReview] = useState<AdminReviewItem | null>(null);
  const [hiddenReason, setHiddenReason] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const loadReviews = async (targetPage: number) => {
    setIsLoading(true);
    setActionError(null);
    try {
      const params = new URLSearchParams({ page: targetPage.toString(), limit: "20" });
      if (visibilityFilter === "hidden") params.set("isHidden", "true");
      if (visibilityFilter === "visible") params.set("isHidden", "false");

      const res = await fetch(`/api/admin/reviews?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setReviews(data.reviews);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
      }
    } catch {
      setActionError("Failed to load reviews.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleHidden = async () => {
    if (!selectedReview) return;
    setIsUpdating(true);
    setActionError(null);

    const targetHidden = !selectedReview.isHidden;

    try {
      const res = await fetch(`/api/admin/reviews/${selectedReview.id}/moderate`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hidden: targetHidden,
          reason: hiddenReason.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || "Failed to update review visibility");

      setReviews((prev) =>
        prev.map((r) =>
          r.id === selectedReview.id
            ? {
                ...r,
                isHidden: targetHidden,
                hiddenAt: targetHidden ? new Date().toISOString() : null,
                hiddenReason: targetHidden ? hiddenReason.trim() : null,
              }
            : r
        )
      );

      setSelectedReview(null);
      setHiddenReason("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Moderation failed");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2.5">
            <Star className="w-6 h-6 text-neutral-700" />
            Review Moderation ({total})
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            Review guest feedback, inspect rating scores, and suppress violating reviews from public rating calculations.
          </p>
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-3 bg-white p-4 rounded-2xl border border-neutral-200 shadow-xs">
        <select
          value={visibilityFilter}
          onChange={(e) => {
            setVisibilityFilter(e.target.value);
          }}
          className="px-3 py-2 bg-neutral-50 border border-neutral-300 rounded-xl text-xs text-neutral-700 focus:outline-none"
        >
          <option value="">All Reviews</option>
          <option value="visible">Visible Only</option>
          <option value="hidden">Hidden Only</option>
        </select>

        <button
          onClick={() => loadReviews(1)}
          disabled={isLoading}
          className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
        >
          {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Apply Filter"}
        </button>
      </div>

      {/* Reviews Table */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-neutral-600">
            <thead className="bg-neutral-50 text-neutral-700 border-b border-neutral-200 uppercase font-semibold tracking-wider text-[10px]">
              <tr>
                <th className="px-5 py-3.5">Listing</th>
                <th className="px-5 py-3.5">Rating & Review</th>
                <th className="px-5 py-3.5">Reviewer</th>
                <th className="px-5 py-3.5">Visibility</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {reviews.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-neutral-400">
                    No reviews found.
                  </td>
                </tr>
              ) : (
                reviews.map((r) => (
                  <tr key={r.id} className="hover:bg-neutral-50/60 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-neutral-900 max-w-[180px] truncate">
                      {r.listingTitle}
                    </td>

                    <td className="px-5 py-3.5 max-w-[320px]">
                      <div className="flex items-center gap-1 text-amber-500 font-bold mb-1">
                        <Star className="w-3.5 h-3.5 fill-amber-500" />
                        <span>{r.rating} / 5</span>
                      </div>
                      <p className="text-neutral-700 text-xs line-clamp-2">
                        {r.comment || <span className="italic text-neutral-400">No comment provided</span>}
                      </p>
                    </td>

                    <td className="px-5 py-3.5 font-medium text-neutral-800">
                      <div>{r.authorName}</div>
                      <div className="text-[10px] text-neutral-400 font-mono">{r.authorId.slice(0, 8)}...</div>
                    </td>

                    <td className="px-5 py-3.5">
                      {r.isHidden ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                          <EyeOff className="w-3 h-3" />
                          Hidden
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          <Eye className="w-3 h-3" />
                          Visible
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => {
                          setSelectedReview(r);
                          setHiddenReason(r.hiddenReason || "");
                        }}
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          r.isHidden
                            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                        }`}
                      >
                        {r.isHidden ? (
                          <>
                            <Eye className="w-3 h-3" />
                            Restore
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" />
                            Hide
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex items-center justify-between px-5 py-3 bg-neutral-50 border-t border-neutral-200 text-xs">
          <span className="text-neutral-500">
            Page {page} of {totalPages} ({total} total reviews)
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadReviews(page - 1)}
              disabled={page <= 1 || isLoading}
              className="p-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => loadReviews(page + 1)}
              disabled={page >= totalPages || isLoading}
              className="p-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Hide Confirmation Modal */}
      {selectedReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white max-w-md w-full rounded-2xl p-6 border border-neutral-200 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl ${selectedReview.isHidden ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"}`}>
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-neutral-900">
                  {selectedReview.isHidden ? "Restore Review" : "Hide Review"}
                </h3>
                <p className="text-xs text-neutral-500">{selectedReview.listingTitle}</p>
              </div>
            </div>

            <p className="text-xs text-neutral-600">
              {selectedReview.isHidden
                ? "Restoring this review will include its rating in the property's public average and display it on the listing page."
                : "Hiding this review suppresses it from public display and removes its rating score from the property average. Historical booking records remain intact."}
            </p>

            {!selectedReview.isHidden && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Reason for Hiding Review
                </label>
                <textarea
                  rows={2}
                  value={hiddenReason}
                  onChange={(e) => setHiddenReason(e.target.value)}
                  placeholder="E.g., Profanity, harassment, personal information..."
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-black resize-none"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                disabled={isUpdating}
                className="px-4 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleToggleHidden}
                disabled={isUpdating}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors disabled:opacity-50 ${
                  selectedReview.isHidden ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {isUpdating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm {selectedReview.isHidden ? "Restoration" : "Hiding"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
