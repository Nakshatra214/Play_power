import { Star, Award } from "lucide-react";
import { Listing } from "@/lib/types";

interface ListingSummaryProps {
  listing: Listing;
}

export function ListingSummary({ listing }: ListingSummaryProps) {
  return (
    <div className="py-6 border-b border-[#EBEBEB]">
      <h2 className="text-[22px] font-semibold text-[#222222] leading-7">
        {listing.subtitle}
      </h2>

      <ol className="flex items-center gap-1.5 text-[15px] text-[#222222] mt-1 font-normal list-none p-0">
        <li>{listing.guests} guests</li>
        <li aria-hidden="true">·</li>
        <li>{listing.bedrooms} bedrooms</li>
        <li aria-hidden="true">·</li>
        <li>{listing.beds} beds</li>
        <li aria-hidden="true">·</li>
        <li>{listing.bathrooms} baths</li>
      </ol>

      {/* Rating & Guest Favorite pill */}
      <div className="flex items-center gap-4 mt-4 text-sm font-medium">
        <div className="flex items-center gap-1">
          <Star className="w-4 h-4 fill-[#222222] stroke-[#222222]" />
          <span className="font-semibold text-base">{listing.rating.toFixed(2)}</span>
        </div>
        <span aria-hidden="true" className="text-gray-300">|</span>
        <a href="#reviews" className="underline font-semibold text-sm hover:text-black">
          {listing.reviewsCount} reviews
        </a>
        <span aria-hidden="true" className="text-gray-300">|</span>
        <div className="flex items-center gap-1 text-[#222222]">
          <Award className="w-4 h-4 stroke-[#FF385C]" />
          <span className="font-semibold">Superhost</span>
        </div>
      </div>
    </div>
  );
}
