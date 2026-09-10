"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Share, Heart, Flag } from "lucide-react";
import { cn } from "@/lib/utils";
import { ReportModal } from "./ReportModal";

interface ListingHeaderProps {
  title: string;
  listingId?: string;
  onShareClick: () => void;
}

export function ListingHeader({ title, listingId, onShareClick }: ListingHeaderProps) {
  const router = useRouter();
  const [isSaved, setIsSaved] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);

  // Check initial wishlist state if listingId provided
  useEffect(() => {
    if (!listingId) return;
    let isMounted = true;
    fetch(`/api/wishlist/check?listingId=${listingId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && data && typeof data.isFavorited === "boolean") {
          setIsSaved(data.isFavorited);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [listingId]);

  const handleSaveToggle = async () => {
    if (!listingId) {
      setIsSaved((prev) => !prev);
      return;
    }

    const previousState = isSaved;
    setIsAnimating(true);
    setIsSaved(!previousState);
    setTimeout(() => setIsAnimating(false), 400);

    try {
      if (previousState) {
        const res = await fetch(`/api/wishlist/${listingId}`, { method: "DELETE" });
        if (res.status === 401) {
          setIsSaved(previousState);
          router.push(`/login?returnUrl=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        if (!res.ok) throw new Error();
      } else {
        const res = await fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ listingId }),
        });
        if (res.status === 401) {
          setIsSaved(previousState);
          router.push(`/login?returnUrl=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        if (!res.ok) throw new Error();
      }
    } catch {
      setIsSaved(previousState);
    }
  };

  return (
    <div className="w-full pt-6 pb-4">
      {/* Title */}
      <h1 className="text-[26px] font-semibold tracking-tight text-[#222222] leading-[30px] mb-3">
        {title}
      </h1>

      {/* Header Actions Row */}
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-2 text-[#222222] font-medium">
          <span className="text-xs uppercase tracking-wider bg-gray-100 px-2 py-0.5 rounded font-semibold text-gray-700">
            Guest Favorite
          </span>
          <span className="text-[#717171]">One of the most loved homes on Airbnb</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Share Button */}
          <button
            onClick={onShareClick}
            className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[#F7F7F7] transition-colors text-[#222222] underline font-medium text-sm focus:outline-none focus:ring-2 focus:ring-black"
            aria-label="Share this listing"
          >
            <Share className="w-4 h-4 stroke-[2.2]" />
            <span>Share</span>
          </button>

          {/* Save Button */}
          <button
            onClick={handleSaveToggle}
            className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[#F7F7F7] transition-colors text-[#222222] underline font-medium text-sm focus:outline-none focus:ring-2 focus:ring-black group"
            aria-label={isSaved ? "Saved to wishlist" : "Save to wishlist"}
          >
            <Heart
              className={cn(
                "w-4 h-4 transition-all duration-300 stroke-[2.2]",
                isSaved
                  ? "fill-[#FF385C] stroke-[#FF385C]"
                  : "stroke-[#222222] group-hover:scale-110",
                isAnimating && "scale-125"
              )}
            />
            <span>{isSaved ? "Saved" : "Save"}</span>
          </button>

          {/* Report Button */}
          {listingId && (
            <button
              onClick={() => setIsReportOpen(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[#F7F7F7] transition-colors text-neutral-600 hover:text-neutral-900 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-black"
              aria-label="Report this listing"
            >
              <Flag className="w-4 h-4 stroke-[2.2]" />
              <span>Report</span>
            </button>
          )}
        </div>
      </div>

      {listingId && (
        <ReportModal
          isOpen={isReportOpen}
          onClose={() => setIsReportOpen(false)}
          targetType="listing"
          targetId={listingId}
          targetTitle={title}
        />
      )}
    </div>
  );
}
