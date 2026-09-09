"use client";

import { LayoutGrid } from "lucide-react";
import { Photo } from "@/lib/types";

interface PhotoGridProps {
  photos: Photo[];
  onOpenPhotoTour: () => void;
  onOpenLightbox: (index: number) => void;
}

export function PhotoGrid({ photos, onOpenPhotoTour, onOpenLightbox }: PhotoGridProps) {
  // Ensure we have at least 5 photos for the 5-tile grid
  const heroPhoto = photos[0];
  const sidePhotos = photos.slice(1, 5);

  return (
    <div className="relative w-full rounded-2xl overflow-hidden my-4 select-none">
      {/* 5-tile Grid container */}
      <div className="grid grid-cols-4 grid-rows-2 gap-2 h-[460px]">
        {/* Hero Photo (Left side, takes 2 cols and 2 rows) */}
        {heroPhoto && (
          <div
            onClick={() => onOpenLightbox(0)}
            className="photo-tile col-span-2 row-span-2 relative h-full w-full overflow-hidden cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label={`View photo 1 of ${photos.length}: ${heroPhoto.caption || "Hero photo"}`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onOpenLightbox(0);
              }
            }}
          >
            <img
              src={heroPhoto.storagePath}
              alt={heroPhoto.caption || "Primary view of the property"}
              className="w-full h-full object-cover"
              loading="eager"
            />
          </div>
        )}

        {/* 4 Smaller Tiles (Right side, 2x2 grid) */}
        {sidePhotos.map((photo, index) => {
          const photoIndex = index + 1;
          return (
            <div
              key={photo.id}
              onClick={() => onOpenLightbox(photoIndex)}
              className="photo-tile col-span-1 row-span-1 relative h-full w-full overflow-hidden cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`View photo ${photoIndex + 1} of ${photos.length}: ${photo.caption || photo.roomLabel}`}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenLightbox(photoIndex);
                }
              }}
            >
              <img
                src={photo.storagePath}
                alt={photo.caption || `${photo.roomLabel} photo`}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          );
        })}
      </div>

      {/* Floating "Show all photos" Pill Button */}
      <button
        onClick={onOpenPhotoTour}
        className="absolute bottom-6 right-6 flex items-center gap-2 px-4 py-1.5 bg-white text-[#222222] border border-[#222222] rounded-lg shadow-sm hover:bg-[#F7F7F7] active:scale-95 transition-all text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-black z-10"
        aria-label={`Show all ${photos.length} photos`}
      >
        <LayoutGrid className="w-4 h-4 stroke-[2]" />
        <span>Show all photos</span>
      </button>
    </div>
  );
}
