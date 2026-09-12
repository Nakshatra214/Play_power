"use client";

import { useState } from "react";
import Link from "next/link";
import { Star, ImageOff } from "lucide-react";
import { ListingSearchResult } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";
import { FavoriteButton } from "@/components/listing/FavoriteButton";

interface ListingCardProps {
  listing: ListingSearchResult;
}

export function ListingCard({ listing }: ListingCardProps) {
  const [imageError, setImageError] = useState(false);
  const [currentPhotoIdx, setCurrentPhotoIdx] = useState(0);

  const displayPhotos = listing.photos.length > 0 ? listing.photos : [listing.heroPhotoUrl];
  const activePhoto = displayPhotos[currentPhotoIdx] || listing.heroPhotoUrl;

  return (
    <article className="group flex flex-col cursor-pointer relative">
      {/* Image Container */}
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-gray-100 mb-3">
        {/* Favorite Heart Button */}
        <FavoriteButton
          listingId={listing.id}
          className="absolute top-2 right-2 z-10 text-white drop-shadow-md"
        />

        <Link
          href={`/listing/${listing.id}`}
          className="block w-full h-full focus:outline-none focus:ring-2 focus:ring-black rounded-2xl"
          aria-label={`View details for ${listing.title} in ${listing.city}, ${listing.country}`}
        >
          {!imageError ? (
            <img
              src={activePhoto}
              alt={listing.title}
              loading="lazy"
              onError={() => setImageError(true)}
              className="h-full w-full object-cover object-center group-hover:scale-105 transition-transform duration-300 ease-out"
            />
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center text-gray-400 bg-gray-50">
              <ImageOff className="w-8 h-8 mb-1" />
              <span className="text-xs">Photo unavailable</span>
            </div>
          )}
        </Link>

        {/* Photo Dots for multiple photos (sibling of Link, not nested inside) */}
        {displayPhotos.length > 1 && (
          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-auto">
            {displayPhotos.slice(0, 5).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setCurrentPhotoIdx(idx);
                }}
                className={`w-1.5 h-1.5 rounded-full transition-all ${
                  idx === currentPhotoIdx ? "bg-white scale-125" : "bg-white/60 hover:bg-white"
                }`}
                aria-label={`Show photo ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Content Info Link */}
      <Link
        href={`/listing/${listing.id}`}
        className="block focus:outline-none focus:ring-2 focus:ring-black rounded-lg"
      >
        <div className="flex justify-between items-start text-sm">
          <h3 className="font-semibold text-[#222222] truncate pr-2">
            {listing.city}, {listing.state || listing.country}
          </h3>
          <div className="flex items-center gap-1 font-normal text-sm text-[#222222] shrink-0">
            <Star className="w-3.5 h-3.5 fill-current text-[#222222]" />
            <span>{listing.rating.toFixed(2)}</span>
            {listing.reviewsCount > 0 && (
              <span className="text-[#717171]">({listing.reviewsCount})</span>
            )}
          </div>
        </div>

        <p className="text-sm text-[#717171] truncate">{listing.title}</p>
        <p className="text-sm text-[#717171] truncate">
          {listing.guests} guests · {listing.bedrooms} bed{listing.bedrooms === 1 ? "" : "s"} · {listing.bathrooms} bath{listing.bathrooms === 1 ? "" : "s"}
        </p>

        <div className="mt-2 text-sm text-[#222222]">
          <span className="font-semibold">{formatCurrency(listing.pricePerNight, listing.currency)}</span>{" "}
          <span className="font-normal text-[#717171]">night</span>
        </div>
      </Link>
    </article>
  );
}
