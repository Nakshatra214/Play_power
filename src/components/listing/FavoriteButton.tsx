"use client";

import { useState, useEffect } from "react";
import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";

interface FavoriteButtonProps {
  listingId: string;
  initialIsFavorited?: boolean;
  className?: string;
  size?: number;
}

export function FavoriteButton({
  listingId,
  initialIsFavorited = false,
  className = "",
  size = 20,
}: FavoriteButtonProps) {
  const router = useRouter();
  const [isFavorited, setIsFavorited] = useState(initialIsFavorited);
  const [isLoading, setIsLoading] = useState(false);

  // If initialIsFavorited is not provided, fetch status on mount
  useEffect(() => {
    let isMounted = true;
    if (initialIsFavorited === undefined) {
      fetch(`/api/wishlist/check?listingId=${listingId}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (isMounted && data && typeof data.isFavorited === "boolean") {
            setIsFavorited(data.isFavorited);
          }
        })
        .catch(() => {});
    }

    return () => {
      isMounted = false;
    };
  }, [listingId, initialIsFavorited]);

  const toggleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isLoading) return;

    // Optimistic update
    const previousState = isFavorited;
    setIsFavorited(!previousState);
    setIsLoading(true);

    try {
      if (previousState) {
        // DELETE
        const res = await fetch(`/api/wishlist/${listingId}`, {
          method: "DELETE",
        });

        if (res.status === 401) {
          setIsFavorited(previousState);
          router.push(`/login?returnUrl=${encodeURIComponent(window.location.pathname)}`);
          return;
        }

        if (!res.ok) {
          throw new Error("Failed to remove from wishlist");
        }
      } else {
        // POST
        const res = await fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ listingId }),
        });

        if (res.status === 401) {
          setIsFavorited(previousState);
          router.push(`/login?returnUrl=${encodeURIComponent(window.location.pathname)}`);
          return;
        }

        if (!res.ok) {
          throw new Error("Failed to add to wishlist");
        }
      }
    } catch (err) {
      console.error("Error toggling favorite:", err);
      // Rollback on failure
      setIsFavorited(previousState);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggleFavorite}
      disabled={isLoading}
      aria-label={isFavorited ? "Remove listing from wishlist" : "Save listing to wishlist"}
      className={`p-2 rounded-full transition-transform active:scale-90 hover:scale-105 cursor-pointer ${className}`}
    >
      <Heart
        size={size}
        className={`transition-colors duration-200 ${
          isFavorited
            ? "fill-[#FF385C] text-[#FF385C]"
            : "fill-black/30 text-white stroke-[2]"
        }`}
      />
    </button>
  );
}
