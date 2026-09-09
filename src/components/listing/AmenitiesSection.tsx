"use client";

import { useState } from "react";
import { Wifi, Utensils, Car, Waves, Bath, Wind, Flame, Laptop, Tv, Shirt, ShieldAlert, Cross } from "lucide-react";
import { Amenity } from "@/lib/types";
import { AmenitiesModal } from "./AmenitiesModal";

interface AmenitiesSectionProps {
  amenities: Amenity[];
}

export function AmenitiesSection({ amenities }: AmenitiesSectionProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const getIcon = (key: string) => {
    switch (key) {
      case "wifi": return Wifi;
      case "utensils":
      case "kitchen": return Utensils;
      case "car":
      case "parking": return Car;
      case "waves":
      case "pool": return Waves;
      case "bath":
      case "hot-tub": return Bath;
      case "wind":
      case "ac": return Wind;
      case "flame":
      case "fireplace": return Flame;
      case "laptop":
      case "workspace": return Laptop;
      case "tv": return Tv;
      case "shirt":
      case "washer": return Shirt;
      case "shield-alert":
      case "smoke-alarm": return ShieldAlert;
      case "cross":
      case "first-aid": return Cross;
      default: return Wifi;
    }
  };

  const previewAmenities = amenities.slice(0, 10);

  return (
    <div className="py-8 border-b border-[#EBEBEB]">
      <h3 className="text-[22px] font-semibold text-[#222222] mb-6">
        What this place offers
      </h3>

      {/* 2-column Grid */}
      <div className="grid grid-cols-2 gap-y-4 gap-x-8 mb-7">
        {previewAmenities.map((amenity) => {
          const Icon = getIcon(amenity.iconKey || amenity.key);
          return (
            <div key={amenity.id} className="flex items-center gap-4">
              <Icon className="w-6 h-6 text-[#222222] stroke-[1.75]" />
              <span className="text-base text-[#222222]">{amenity.label}</span>
            </div>
          );
        })}
      </div>

      {/* Show all amenities button */}
      <button
        onClick={() => setIsModalOpen(true)}
        className="px-6 py-3 border border-[#222222] rounded-lg text-base font-semibold text-[#222222] hover:bg-[#F7F7F7] active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-black"
      >
        Show all {amenities.length} amenities
      </button>

      <AmenitiesModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        amenities={amenities}
      />
    </div>
  );
}
