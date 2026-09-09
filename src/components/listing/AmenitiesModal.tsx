"use client";

import { useEffect, useRef } from "react";
import { X, Wifi, Utensils, Car, Waves, Bath, Wind, Flame, Laptop, Tv, Shirt, ShieldAlert, Cross } from "lucide-react";
import { Amenity } from "@/lib/types";

interface AmenitiesModalProps {
  isOpen: boolean;
  onClose: () => void;
  amenities: Amenity[];
}

export function AmenitiesModal({ isOpen, onClose, amenities }: AmenitiesModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  // Keyboard navigation & Esc key handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "auto";
    }

    return () => {
      document.body.style.overflow = "auto";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Helper to map iconKey to Lucide icon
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

  // Group by category
  const categories = amenities.reduce((acc, amenity) => {
    const cat = amenity.category || "General";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(amenity);
    return acc;
  }, {} as Record<string, Amenity[]>);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="amenities-modal-title"
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-2xl max-h-[85vh] bg-white rounded-2xl shadow-2xl flex flex-col animate-scale-up overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#EBEBEB] sticky top-0 bg-white z-10">
          <button
            onClick={onClose}
            className="p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-black"
            aria-label="Close amenities dialog"
          >
            <X className="w-5 h-5 stroke-[2]" />
          </button>
          <h3 id="amenities-modal-title" className="text-base font-semibold text-[#222222]">
            What this place offers
          </h3>
          <div className="w-8" />
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto custom-scrollbar space-y-8">
          {Object.entries(categories).map(([category, items]) => (
            <div key={category} className="space-y-4">
              <h4 className="text-lg font-semibold text-[#222222] border-b border-gray-100 pb-2">
                {category}
              </h4>
              <div className="grid grid-cols-1 gap-4">
                {items.map((item) => {
                  const Icon = getIcon(item.iconKey || item.key);
                  return (
                    <div key={item.id} className="flex items-center gap-4 py-1">
                      <Icon className="w-6 h-6 text-[#222222] stroke-[1.75]" />
                      <span className="text-[15px] text-[#222222]">{item.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
