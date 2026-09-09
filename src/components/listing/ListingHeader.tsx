"use client";

import { useState } from "react";
import { Share, Heart } from "lucide-react";
import { cn } from "@/lib/utils";

interface ListingHeaderProps {
  title: string;
  onShareClick: () => void;
}

export function ListingHeader({ title, onShareClick }: ListingHeaderProps) {
  const [isSaved, setIsSaved] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  const handleSaveToggle = () => {
    setIsAnimating(true);
    setIsSaved(!isSaved);
    setTimeout(() => setIsAnimating(false), 400);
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
        </div>
      </div>
    </div>
  );
}
