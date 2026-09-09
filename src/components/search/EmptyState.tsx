"use client";

import { SearchX, RotateCcw } from "lucide-react";

interface EmptyStateProps {
  onClearFilters: () => void;
}

export function EmptyState({ onClearFilters }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center max-w-lg mx-auto">
      <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 mb-6">
        <SearchX className="w-8 h-8 stroke-[1.75]" />
      </div>
      <h2 className="text-2xl font-semibold text-[#222222] mb-2">
        No stays match your search
      </h2>
      <p className="text-sm text-[#717171] mb-8 leading-relaxed">
        Try adjusting your destination, broadening your price range, reducing the requested guest count, or clearing selected filters to find available properties.
      </p>
      <button
        type="button"
        onClick={onClearFilters}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-black font-semibold text-sm hover:bg-black hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-black focus:ring-offset-2"
      >
        <RotateCcw className="w-4 h-4" />
        Clear all filters
      </button>
    </div>
  );
}
