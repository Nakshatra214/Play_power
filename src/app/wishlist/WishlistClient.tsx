"use client";

import { useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/listing/Navbar";
import { WishlistListingItem } from "@/lib/data/wishlist";
import { Star, Heart, Trash2, Compass } from "lucide-react";

interface WishlistClientProps {
  initialItems: WishlistListingItem[];
}

export function WishlistClient({ initialItems }: WishlistClientProps) {
  const [items, setItems] = useState<WishlistListingItem[]>(initialItems);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const handleRemove = async (listingId: string) => {
    setRemovingId(listingId);
    try {
      const res = await fetch(`/api/wishlist/${listingId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setItems((prev) => prev.filter((item) => item.listingId !== listingId));
      }
    } catch (err) {
      console.error("Failed to remove item from wishlist:", err);
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans">
      <Navbar />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 flex-1">
        {/* Page Title */}
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Wishlists</h1>
          <p className="text-sm text-gray-500 mt-1">
            {items.length === 1 ? "1 saved stay" : `${items.length} saved stays`}
          </p>
        </div>

        {items.length === 0 ? (
          /* Empty State */
          <div className="py-20 text-center max-w-md mx-auto flex flex-col items-center">
            <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center text-rose-500 mb-4">
              <Heart className="w-8 h-8 fill-rose-500 text-rose-500" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Your wishlist is empty</h2>
            <p className="text-sm text-gray-500 mb-6">
              As you search, tap the heart icon on any stay to save your favorite places and revisit them anytime.
            </p>
            <Link
              href="/search"
              className="inline-flex items-center gap-2 px-6 py-3 bg-black hover:bg-gray-800 text-white font-semibold rounded-xl text-sm transition-colors"
            >
              <Compass className="w-4 h-4" />
              <span>Explore stays</span>
            </Link>
          </div>
        ) : (
          /* Listings Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {items.map((item) => (
              <div key={item.id} className="group relative flex flex-col">
                {/* Photo Container */}
                <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-gray-100 mb-3">
                  <Link href={`/listing/${item.listingId}`} className="block w-full h-full">
                    <img
                      src={item.heroPhotoUrl}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ease-out"
                    />
                  </Link>

                  {/* Remove Button */}
                  <button
                    type="button"
                    onClick={() => handleRemove(item.listingId)}
                    disabled={removingId === item.listingId}
                    aria-label={`Remove ${item.title} from wishlist`}
                    className="absolute top-3 right-3 p-2 bg-white/90 hover:bg-white text-rose-600 rounded-full shadow-md transition-all active:scale-90 hover:scale-110 cursor-pointer disabled:opacity-50"
                  >
                    <Heart className="w-4 h-4 fill-rose-600 text-rose-600" />
                  </button>
                </div>

                {/* Listing Details */}
                <div className="flex flex-col flex-1 text-sm">
                  <div className="flex items-center justify-between font-bold text-gray-900 mb-1">
                    <h2 className="truncate text-base font-semibold">
                      {item.city}, {item.country}
                    </h2>
                    {item.reviewCount > 0 && (
                      <div className="flex items-center gap-1 flex-shrink-0 text-xs">
                        <Star className="w-3.5 h-3.5 fill-black text-black" />
                        <span>{item.rating.toFixed(2)}</span>
                      </div>
                    )}
                  </div>

                  <p className="text-gray-500 text-xs truncate mb-2">{item.title}</p>

                  <div className="mt-auto flex items-center justify-between pt-1">
                    <p className="text-gray-900 font-semibold">
                      ${item.pricePerNight}{" "}
                      <span className="text-gray-500 font-normal text-xs">night</span>
                    </p>

                    <button
                      type="button"
                      onClick={() => handleRemove(item.listingId)}
                      className="text-xs text-gray-400 hover:text-red-600 flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
