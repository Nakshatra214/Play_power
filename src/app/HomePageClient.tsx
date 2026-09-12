"use client";

import { useRouter } from "next/navigation";
import { Navbar } from "@/components/listing/Navbar";
import { SearchBar } from "@/components/search/SearchBar";
import { ListingCard } from "@/components/search/ListingCard";
import { ListingFooter } from "@/components/listing/ListingFooter";
import { ListingSearchResult } from "@/lib/types";

interface HomePageClientProps {
  listings: ListingSearchResult[];
}

export function HomePageClient({ listings }: HomePageClientProps) {
  const router = useRouter();

  const handleSearch = (searchData: {
    destination: string;
    checkIn: string;
    checkOut: string;
    adults: number;
    children: number;
    infants: number;
    pets: number;
  }) => {
    const params = new URLSearchParams();
    if (searchData.destination) params.set("destination", searchData.destination);
    if (searchData.checkIn) params.set("checkIn", searchData.checkIn);
    if (searchData.checkOut) params.set("checkOut", searchData.checkOut);
    if (searchData.adults > 1) params.set("adults", String(searchData.adults));
    if (searchData.children > 0) params.set("children", String(searchData.children));
    if (searchData.infants > 0) params.set("infants", String(searchData.infants));
    if (searchData.pets > 0) params.set("pets", String(searchData.pets));
    router.push(`/search?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-white flex flex-col justify-between">
      <div>
        <Navbar />

        {/* Top Search Bar */}
        <div className="border-b border-gray-100 py-6 bg-white">
          <div className="max-w-7xl mx-auto px-6 flex justify-center">
            <SearchBar onSearch={handleSearch} />
          </div>
        </div>

        {/* Featured Listings Feed */}
        <main className="max-w-7xl mx-auto px-6 py-10">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-[#222222]">
                Explore homes around the world
              </h1>
              <p className="text-sm text-[#717171] mt-1">
                Curated stays, architectural retreats, and scenic sanctuaries
              </p>
            </div>
            <span className="text-xs font-semibold text-[#717171]">
              {listings.length} stays
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {listings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        </main>
      </div>

      <ListingFooter />
    </div>
  );
}
