"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, ChevronLeft, ChevronRight, X, AlertCircle } from "lucide-react";
import { Navbar } from "@/components/listing/Navbar";
import { SearchBar } from "@/components/search/SearchBar";
import { ListingCard } from "@/components/search/ListingCard";
import { EmptyState } from "@/components/search/EmptyState";
import { FilterModal, FilterState } from "@/components/search/FilterModal";
import { ListingSearchResult, SearchResponse } from "@/lib/types";
import { SearchSortOption } from "@/lib/validation/schemas";

function SearchPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Search results state
  const [results, setResults] = useState<ListingSearchResult[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filter modal state
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);

  // Parse current URL params
  const destination = searchParams.get("destination") || "";
  const checkIn = searchParams.get("checkIn") || "";
  const checkOut = searchParams.get("checkOut") || "";
  const adults = Number(searchParams.get("adults")) || 1;
  const children = Number(searchParams.get("children")) || 0;
  const infants = Number(searchParams.get("infants")) || 0;
  const pets = Number(searchParams.get("pets")) || 0;
  const minPrice = searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : undefined;
  const maxPrice = searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined;
  const propertyType = searchParams.get("propertyType") || undefined;
  const bedrooms = searchParams.get("bedrooms") ? Number(searchParams.get("bedrooms")) : undefined;
  const beds = searchParams.get("beds") ? Number(searchParams.get("beds")) : undefined;
  const bathrooms = searchParams.get("bathrooms") ? Number(searchParams.get("bathrooms")) : undefined;
  const rawAmenities = searchParams.get("amenities");
  const amenities = rawAmenities
    ? rawAmenities.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
    : [];
  const rating = searchParams.get("rating") ? Number(searchParams.get("rating")) : undefined;
  const sortBy = (searchParams.get("sortBy") as SearchSortOption) || "recommended";
  // Active filter count for badge
  let activeFilterCount = 0;
  if (minPrice !== undefined || maxPrice !== undefined) activeFilterCount++;
  if (propertyType) activeFilterCount++;
  if (bedrooms !== undefined) activeFilterCount++;
  if (beds !== undefined) activeFilterCount++;
  if (bathrooms !== undefined) activeFilterCount++;
  if (amenities.length > 0) activeFilterCount += amenities.length;
  if (rating !== undefined) activeFilterCount++;
  if (sortBy !== "recommended") activeFilterCount++;

  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Fetch results when searchParams or refreshTrigger change
  useEffect(() => {
    let isMounted = true;

    fetch(`/api/search?${searchParams.toString()}`)
      .then((res) => {
        if (!res.ok) {
          return res.json().catch(() => ({})).then((errorData) => {
            throw new Error(errorData.error?.message || "Failed to load listings");
          });
        }
        return res.json();
      })
      .then((data: SearchResponse) => {
        if (isMounted) {
          setResults(data.data);
          setPagination(data.pagination);
          setIsLoading(false);
          setErrorMessage(null);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          console.error("Search fetch error:", err);
          const msg = err instanceof Error ? err.message : "An unexpected error occurred while searching listings.";
          setErrorMessage(msg);
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [searchParams, refreshTrigger]);

  // Update URL helper
  const updateUrlParams = (updates: Record<string, string | number | undefined | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, val]) => {
      if (val === undefined || val === null || val === "") {
        params.delete(key);
      } else {
        params.set(key, String(val));
      }
    });

    // Reset page to 1 when changing search filters (unless page itself is being changed)
    if (!("page" in updates)) {
      params.delete("page");
    }

    router.push(`/search?${params.toString()}`);
  };

  // Top SearchBar handler
  const handleSearchBarSubmit = (searchData: {
    destination: string;
    checkIn: string;
    checkOut: string;
    adults: number;
    children: number;
    infants: number;
    pets: number;
  }) => {
    updateUrlParams({
      destination: searchData.destination || undefined,
      checkIn: searchData.checkIn || undefined,
      checkOut: searchData.checkOut || undefined,
      adults: searchData.adults > 1 ? searchData.adults : undefined,
      children: searchData.children > 0 ? searchData.children : undefined,
      infants: searchData.infants > 0 ? searchData.infants : undefined,
      pets: searchData.pets > 0 ? searchData.pets : undefined,
    });
  };

  // Modal filters apply handler
  const handleApplyModalFilters = (filters: FilterState) => {
    updateUrlParams({
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      propertyType: filters.propertyType,
      bedrooms: filters.bedrooms,
      beds: filters.beds,
      bathrooms: filters.bathrooms,
      amenities: filters.amenities.length > 0 ? filters.amenities.join(",") : undefined,
      rating: filters.rating,
      sortBy: filters.sortBy !== "recommended" ? filters.sortBy : undefined,
    });
  };

  // Clear all filters
  const handleClearAllFilters = () => {
    router.push("/search");
  };

  // Remove individual filter chip
  const removeFilter = (key: string) => {
    updateUrlParams({ [key]: undefined });
  };

  const removeAmenityFilter = (keyToRemove: string) => {
    const updated = amenities.filter((k) => k !== keyToRemove);
    updateUrlParams({
      amenities: updated.length > 0 ? updated.join(",") : undefined,
    });
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Navbar />

      {/* Top Search Controls Bar */}
      <section className="bg-white border-b border-gray-100 py-4 px-6 sticky top-20 z-20 shadow-xs">
        <SearchBar
          key={`${destination}_${checkIn}_${checkOut}_${adults}_${children}_${infants}_${pets}`}
          initialDestination={destination}
          initialCheckIn={checkIn}
          initialCheckOut={checkOut}
          initialAdults={adults}
          initialChildren={children}
          initialInfants={infants}
          initialPets={pets}
          onSearch={handleSearchBarSubmit}
        />
      </section>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-6 py-8 flex-1 w-full">
        {/* Results Bar & Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100">
          <div>
            <h1 className="text-xl font-bold text-[#222222]">
              {destination ? `Stays in ${destination}` : "Explore all stays"}
            </h1>
            <p className="text-xs text-[#717171] mt-0.5">
              {!isLoading && `${pagination.total} stay${pagination.total === 1 ? "" : "s"} found`}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Quick Sort Dropdown */}
            <div className="relative">
              <select
                aria-label="Sort listings by"
                value={sortBy}
                onChange={(e) => updateUrlParams({ sortBy: e.target.value as SearchSortOption })}
                className="appearance-none bg-white border border-gray-300 rounded-xl px-4 py-2.5 pr-8 text-xs font-semibold text-[#222222] hover:border-black cursor-pointer focus:outline-none focus:ring-1 focus:ring-black"
              >
                <option value="recommended">Recommended</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
                <option value="rating">Highest rated</option>
                <option value="newest">Newest</option>
              </select>
            </div>

            {/* Filter Modal Trigger */}
            <button
              type="button"
              onClick={() => setIsFilterModalOpen(true)}
              className="flex items-center gap-2 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-semibold text-[#222222] hover:border-black transition-colors focus:outline-none focus:ring-2 focus:ring-black"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-black text-white text-[10px] flex items-center justify-center font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-4 pb-2">
            <span className="text-xs text-[#717171] font-medium mr-1">Active filters:</span>
            {destination && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 text-xs font-semibold text-[#222222]">
                Location: {destination}
                <button type="button" onClick={() => removeFilter("destination")} aria-label="Remove destination filter">
                  <X className="w-3 h-3 text-gray-500 hover:text-black" />
                </button>
              </span>
            )}
            {minPrice !== undefined && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 text-xs font-semibold text-[#222222]">
                Min ${minPrice}
                <button type="button" onClick={() => removeFilter("minPrice")} aria-label="Remove minimum price filter">
                  <X className="w-3 h-3 text-gray-500 hover:text-black" />
                </button>
              </span>
            )}
            {maxPrice !== undefined && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 text-xs font-semibold text-[#222222]">
                Max ${maxPrice}
                <button type="button" onClick={() => removeFilter("maxPrice")} aria-label="Remove maximum price filter">
                  <X className="w-3 h-3 text-gray-500 hover:text-black" />
                </button>
              </span>
            )}
            {propertyType && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 text-xs font-semibold text-[#222222]">
                Type: {propertyType}
                <button type="button" onClick={() => removeFilter("propertyType")} aria-label="Remove property type filter">
                  <X className="w-3 h-3 text-gray-500 hover:text-black" />
                </button>
              </span>
            )}
            {bedrooms !== undefined && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 text-xs font-semibold text-[#222222]">
                {bedrooms}+ bedrooms
                <button type="button" onClick={() => removeFilter("bedrooms")} aria-label="Remove bedrooms filter">
                  <X className="w-3 h-3 text-gray-500 hover:text-black" />
                </button>
              </span>
            )}
            {rating !== undefined && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 text-xs font-semibold text-[#222222]">
                ★ {rating}+
                <button type="button" onClick={() => removeFilter("rating")} aria-label="Remove rating filter">
                  <X className="w-3 h-3 text-gray-500 hover:text-black" />
                </button>
              </span>
            )}
            {amenities.map((key) => (
              <span key={key} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 text-xs font-semibold text-[#222222]">
                {key.replace(/_/g, " ")}
                <button type="button" onClick={() => removeAmenityFilter(key)} aria-label={`Remove ${key} filter`}>
                  <X className="w-3 h-3 text-gray-500 hover:text-black" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="text-xs font-semibold text-[#FF385C] hover:underline ml-2"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Results Body */}
        <div className="pt-6">
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 animate-pulse">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="flex flex-col space-y-3">
                  <div className="aspect-square bg-gray-200 rounded-2xl w-full" />
                  <div className="h-4 bg-gray-200 rounded w-2/3" />
                  <div className="h-3 bg-gray-200 rounded w-full" />
                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                </div>
              ))}
            </div>
          ) : errorMessage ? (
            <div className="max-w-md mx-auto my-12 p-6 border border-red-200 bg-red-50 rounded-2xl text-center space-y-4">
              <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
              <h3 className="text-base font-bold text-red-900">Search Error</h3>
              <p className="text-xs text-red-700">{errorMessage}</p>
              <button
                type="button"
                onClick={() => setRefreshTrigger((n) => n + 1)}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold transition-colors"
              >
                Try again
              </button>
            </div>
          ) : results.length === 0 ? (
            <EmptyState onClearFilters={handleClearAllFilters} />
          ) : (
            <>
              {/* Listings Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {results.map((listing) => (
                  <ListingCard key={listing.id} listing={listing} />
                ))}
              </div>

              {/* Bounded Pagination Controls */}
              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-center gap-4 mt-12 pt-6 border-t border-gray-100">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => updateUrlParams({ page: pagination.page - 1 })}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-[#222222] hover:border-black disabled:opacity-40 disabled:hover:border-gray-300"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Previous
                  </button>
                  <span className="text-xs text-[#717171] font-medium">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => updateUrlParams({ page: pagination.page + 1 })}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-[#222222] hover:border-black disabled:opacity-40 disabled:hover:border-gray-300"
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Filter Modal */}
      {isFilterModalOpen && (
        <FilterModal
          isOpen={isFilterModalOpen}
          initialFilters={{
            minPrice,
            maxPrice,
            propertyType,
            bedrooms,
            beds,
            bathrooms,
            amenities,
            rating,
            sortBy,
          }}
          onClose={() => setIsFilterModalOpen(false)}
          onApply={handleApplyModalFilters}
        />
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white">
          <Navbar />
          <div className="max-w-7xl mx-auto px-6 py-12 animate-pulse space-y-6">
            <div className="h-14 bg-gray-100 rounded-full w-2/3 mx-auto" />
            <div className="h-8 bg-gray-100 rounded w-1/4" />
            <div className="grid grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="aspect-square bg-gray-100 rounded-2xl" />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <SearchPageContent />
    </Suspense>
  );
}
