import { Star } from "lucide-react";
import { Review } from "@/lib/types";

interface ReviewsSectionProps {
  rating: number;
  reviewsCount: number;
  reviews: Review[];
}

export function ReviewsSection({ rating, reviewsCount, reviews }: ReviewsSectionProps) {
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
      <div className="flex items-center gap-2 mb-8">
        <Star className="w-6 h-6 fill-[#222222] stroke-[#222222]" />
        <h3 className="text-[22px] font-semibold text-[#222222]">
          {rating.toFixed(2)} · {reviewsCount} reviews
        </h3>
      </div>

      {/* Category breakdown bars (2 columns on desktop) */}
      <div className="grid grid-cols-2 gap-x-16 gap-y-4 mb-10">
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

      {/* Review Cards Grid */}
      <div className="grid grid-cols-2 gap-x-16 gap-y-8">
        {reviews.map((rev) => (
          <div key={rev.id} className="space-y-3">
            {/* Author info */}
            <div className="flex items-center gap-3">
              <img
                src={rev.authorAvatarUrl}
                alt={rev.authorName}
                className="w-12 h-12 rounded-full object-cover border border-gray-100"
              />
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
    </div>
  );
}
