"use client";

import { useState, useEffect } from "react";
import { X, Check } from "lucide-react";
import { SearchSortOption } from "@/lib/validation/schemas";

export interface FilterState {
  minPrice?: number;
  maxPrice?: number;
  propertyType?: string;
  bedrooms?: number;
  beds?: number;
  bathrooms?: number;
  amenities: string[];
  rating?: number;
  sortBy: SearchSortOption;
}

interface FilterModalProps {
  isOpen: boolean;
  initialFilters: FilterState;
  onClose: () => void;
  onApply: (filters: FilterState) => void;
}

const PROPERTY_TYPES = [
  { label: "All types", value: "" },
  { label: "Entire villa", value: "Entire villa" },
  { label: "House", value: "House" },
  { label: "Apartment", value: "Apartment" },
  { label: "Cabin", value: "Cabin" },
];

const AMENITY_OPTIONS = [
  { key: "wifi", label: "Fast Wifi" },
  { key: "pool", label: "Private heated pool" },
  { key: "hot_tub", label: "Cedar sauna / Hot tub" },
  { key: "kitchen", label: "Gourmet chef kitchen" },
  { key: "air_conditioning", label: "Air conditioning" },
  { key: "dedicated_workspace", label: "Dedicated workspace" },
  { key: "free_parking", label: "Free private parking" },
  { key: "ev_charger", label: "EV charger" },
  { key: "washer", label: "Washer & dryer" },
  { key: "indoor_fireplace", label: "Indoor fireplace" },
  { key: "mountain_view", label: "Panoramic mountain view" },
  { key: "ski_in_ski_out", label: "Ski-in / ski-out access" },
];

export function FilterModal({ isOpen, initialFilters, onClose, onApply }: FilterModalProps) {
  const [minPrice, setMinPrice] = useState<string>(
    initialFilters.minPrice !== undefined ? String(initialFilters.minPrice) : ""
  );
  const [maxPrice, setMaxPrice] = useState<string>(
    initialFilters.maxPrice !== undefined ? String(initialFilters.maxPrice) : ""
  );
  const [propertyType, setPropertyType] = useState<string>(initialFilters.propertyType || "");
  const [bedrooms, setBedrooms] = useState<number | undefined>(initialFilters.bedrooms);
  const [beds, setBeds] = useState<number | undefined>(initialFilters.beds);
  const [bathrooms, setBathrooms] = useState<number | undefined>(initialFilters.bathrooms);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(initialFilters.amenities || []);
  const [rating, setRating] = useState<number | undefined>(initialFilters.rating);
  const [sortBy, setSortBy] = useState<SearchSortOption>(initialFilters.sortBy || "recommended");

  // Handle escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleAmenity = (key: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleClearAll = () => {
    setMinPrice("");
    setMaxPrice("");
    setPropertyType("");
    setBedrooms(undefined);
    setBeds(undefined);
    setBathrooms(undefined);
    setSelectedAmenities([]);
    setRating(undefined);
    setSortBy("recommended");
  };

  const handleApply = () => {
    onApply({
      minPrice: minPrice ? Math.max(0, Number(minPrice)) : undefined,
      maxPrice: maxPrice ? Math.max(0, Number(maxPrice)) : undefined,
      propertyType: propertyType || undefined,
      bedrooms,
      beds,
      bathrooms,
      amenities: selectedAmenities,
      rating,
      sortBy,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div
        className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-modal-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <button
            type="button"
            onClick={onClose}
            className="p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors"
            aria-label="Close filters"
          >
            <X className="w-5 h-5 text-[#222222]" />
          </button>
          <h2 id="filter-modal-title" className="text-base font-bold text-[#222222]">
            Filters
          </h2>
          <div className="w-8" />
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8 divide-y divide-gray-100">
          {/* Sorting */}
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-[#222222]">Sort by</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { label: "Recommended", value: "recommended" },
                { label: "Price: low to high", value: "price_asc" },
                { label: "Price: high to low", value: "price_desc" },
                { label: "Highest rated", value: "rating" },
                { label: "Newest", value: "newest" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setSortBy(option.value as SearchSortOption)}
                  className={`px-4 py-2.5 rounded-full text-xs font-semibold border transition-all text-center ${
                    sortBy === option.value
                      ? "border-black bg-black text-white shadow-sm"
                      : "border-gray-300 text-[#222222] hover:border-black"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* Price Range */}
          <div className="pt-6 space-y-3">
            <h3 className="text-base font-semibold text-[#222222]">Price range</h3>
            <p className="text-xs text-[#717171]">Nightly prices before taxes and fees</p>
            <div className="flex items-center gap-4">
              <div className="flex-1 border border-gray-300 rounded-2xl p-3 focus-within:border-black focus-within:ring-1 focus-within:ring-black">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#717171]">
                  Minimum
                </label>
                <div className="flex items-center">
                  <span className="text-sm font-semibold mr-1">$</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className="w-full text-sm font-semibold focus:outline-none bg-transparent"
                  />
                </div>
              </div>
              <span className="text-gray-400 font-bold">—</span>
              <div className="flex-1 border border-gray-300 rounded-2xl p-3 focus-within:border-black focus-within:ring-1 focus-within:ring-black">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#717171]">
                  Maximum
                </label>
                <div className="flex items-center">
                  <span className="text-sm font-semibold mr-1">$</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="10000"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className="w-full text-sm font-semibold focus:outline-none bg-transparent"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Property Type */}
          <div className="pt-6 space-y-3">
            <h3 className="text-base font-semibold text-[#222222]">Property type</h3>
            <div className="flex flex-wrap gap-2">
              {PROPERTY_TYPES.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => setPropertyType(type.value)}
                  className={`px-4 py-2.5 rounded-full text-xs font-semibold border transition-all ${
                    propertyType === type.value
                      ? "border-black bg-black text-white"
                      : "border-gray-300 text-[#222222] hover:border-black"
                  }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          {/* Rooms and Beds */}
          <div className="pt-6 space-y-4">
            <h3 className="text-base font-semibold text-[#222222]">Rooms and beds</h3>
            {/* Bedrooms */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#222222]">Bedrooms</p>
              <div className="flex flex-wrap gap-2">
                {[undefined, 1, 2, 3, 4, 5].map((val) => (
                  <button
                    key={val ?? "any"}
                    type="button"
                    onClick={() => setBedrooms(val)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold border transition-all ${
                      bedrooms === val
                        ? "border-black bg-black text-white"
                        : "border-gray-300 text-[#222222] hover:border-black"
                    }`}
                  >
                    {val === undefined ? "Any" : `${val}+`}
                  </button>
                ))}
              </div>
            </div>

            {/* Beds */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#222222]">Beds</p>
              <div className="flex flex-wrap gap-2">
                {[undefined, 1, 2, 3, 4, 5].map((val) => (
                  <button
                    key={val ?? "any"}
                    type="button"
                    onClick={() => setBeds(val)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold border transition-all ${
                      beds === val
                        ? "border-black bg-black text-white"
                        : "border-gray-300 text-[#222222] hover:border-black"
                    }`}
                  >
                    {val === undefined ? "Any" : `${val}+`}
                  </button>
                ))}
              </div>
            </div>

            {/* Bathrooms */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#222222]">Bathrooms</p>
              <div className="flex flex-wrap gap-2">
                {[undefined, 1, 2, 3, 4].map((val) => (
                  <button
                    key={val ?? "any"}
                    type="button"
                    onClick={() => setBathrooms(val)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold border transition-all ${
                      bathrooms === val
                        ? "border-black bg-black text-white"
                        : "border-gray-300 text-[#222222] hover:border-black"
                    }`}
                  >
                    {val === undefined ? "Any" : `${val}+`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Rating */}
          <div className="pt-6 space-y-3">
            <h3 className="text-base font-semibold text-[#222222]">Minimum rating</h3>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "Any rating", value: undefined },
                { label: "★ 4.5+", value: 4.5 },
                { label: "★ 4.8+", value: 4.8 },
                { label: "★ 4.9+", value: 4.9 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setRating(opt.value)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold border transition-all ${
                    rating === opt.value
                      ? "border-black bg-black text-white"
                      : "border-gray-300 text-[#222222] hover:border-black"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Amenities Checklist */}
          <div className="pt-6 space-y-3">
            <h3 className="text-base font-semibold text-[#222222]">Amenities</h3>
            <p className="text-xs text-[#717171]">Show listings that contain all selected amenities</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {AMENITY_OPTIONS.map((amenity) => {
                const isChecked = selectedAmenities.includes(amenity.key);
                return (
                  <label
                    key={amenity.key}
                    onClick={() => toggleAmenity(amenity.key)}
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 cursor-pointer select-none transition-colors"
                  >
                    <div
                      className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                        isChecked ? "bg-black border-black text-white" : "border-gray-400 bg-white"
                      }`}
                    >
                      {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                    <span className="text-sm font-medium text-[#222222]">{amenity.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 bg-gray-50">
          <button
            type="button"
            onClick={handleClearAll}
            className="text-sm font-semibold underline text-[#222222] hover:text-black focus:outline-none"
          >
            Clear all
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-6 py-3 bg-[#222222] hover:bg-black text-white text-sm font-semibold rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-black focus:ring-offset-2"
          >
            Show stays
          </button>
        </div>
      </div>
    </div>
  );
}
