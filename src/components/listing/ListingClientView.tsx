"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Listing } from "@/lib/types";
import { Navbar } from "./Navbar";
import { ListingHeader } from "./ListingHeader";
import { PhotoGrid } from "./PhotoGrid";
import { ListingSummary } from "./ListingSummary";
import { HostBadge } from "./HostBadge";
import { HighlightsRow } from "./HighlightsRow";
import { Description } from "./Description";
import { AmenitiesSection } from "./AmenitiesSection";
import { BookingCard } from "./BookingCard";
import { LocationMap } from "./LocationMap";
import { ReviewsSection } from "./ReviewsSection";
import { ListingFooter } from "./ListingFooter";
import { ShareModal } from "./ShareModal";
import { PhotoTour } from "../overlays/PhotoTour";
import { Lightbox } from "../overlays/Lightbox";

interface ListingClientViewProps {
  listing: Listing;
}

export function ListingClientView({ listing }: ListingClientViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Booking Card Date state
  const [checkIn, setCheckIn] = useState<Date | null>(null);
  const [checkOut, setCheckOut] = useState<Date | null>(null);

  // Share Modal state
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // Overlay state derived from URL search parameters
  const photosParam = searchParams.get("photos");
  const photoParam = searchParams.get("photo");

  const isPhotoTourOpen = photosParam === "open";
  const isLightboxOpen = photoParam !== null;
  const activePhotoIndex = photoParam ? parseInt(photoParam, 10) || 0 : 0;

  // Open Photo Tour: sets ?photos=open
  const handleOpenPhotoTour = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("photos", "open");
    params.delete("photo");
    router.push(`?${params.toString()}`, { scroll: false });
  };

  // Close Photo Tour: removes ?photos and ?photo
  const handleClosePhotoTour = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("photos");
    params.delete("photo");
    const query = params.toString();
    router.push(query ? `?${query}` : window.location.pathname, { scroll: false });
  };

  // Open Lightbox at index
  const handleOpenLightbox = (index: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("photo", index.toString());
    router.push(`?${params.toString()}`, { scroll: false });
  };

  // Navigate Lightbox to next/prev
  const handleNavigateLightbox = (newIndex: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("photo", newIndex.toString());
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  // Close Lightbox: if photos=open was also set, return to Photo Tour; otherwise return to page
  const handleCloseLightbox = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("photo");
    const query = params.toString();
    router.push(query ? `?${query}` : window.location.pathname, { scroll: false });
  };

  return (
    <div className="min-h-screen bg-white text-[#222222] flex flex-col selection:bg-[#FF385C]/20 selection:text-[#FF385C]">
      {/* Global Navbar */}
      <Navbar />

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 w-full flex-1">
        {/* Listing Title & Share/Save Header */}
        <ListingHeader
          title={listing.title}
          listingId={listing.id}
          onShareClick={() => setIsShareModalOpen(true)}
        />

        {/* 5-tile Photo Grid */}
        <PhotoGrid
          photos={listing.photos}
          onOpenPhotoTour={handleOpenPhotoTour}
          onOpenLightbox={(idx) => handleOpenLightbox(idx)}
        />

        {/* 2-column Main Content & Sticky Booking Card */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-16 mt-8">
          {/* Left 2 columns: Listing Details */}
          <div className="lg:col-span-2">
            <ListingSummary listing={listing} />
            <HostBadge
              host={listing.host}
              listingId={listing.id}
              listingTitle={listing.title}
            />
            <HighlightsRow />
            <Description description={listing.description} />
            <AmenitiesSection amenities={listing.amenities} />
            <ReviewsSection
              listingId={listing.id}
              rating={listing.rating}
              reviewsCount={listing.reviewsCount}
              reviews={listing.reviews}
            />
            <LocationMap
              title={listing.title}
              city={listing.city}
              state={listing.state}
              country={listing.country}
              latitude={listing.latitude}
              longitude={listing.longitude}
            />
          </div>

          {/* Right column: Sticky Booking Sidebar */}
          <div className="lg:col-span-1">
            <BookingCard
              listing={listing}
              checkIn={checkIn}
              checkOut={checkOut}
              onDateChange={(inDate, outDate) => {
                setCheckIn(inDate);
                setCheckOut(outDate);
              }}
            />
          </div>
        </div>
      </main>

      {/* Desktop Footer */}
      <ListingFooter />

      {/* Overlays */}
      <PhotoTour
        isOpen={isPhotoTourOpen}
        onClose={handleClosePhotoTour}
        onSelectPhoto={(idx) => handleOpenLightbox(idx)}
        photos={listing.photos}
        onShareClick={() => setIsShareModalOpen(true)}
      />

      <Lightbox
        isOpen={isLightboxOpen}
        activePhotoIndex={activePhotoIndex}
        photos={listing.photos}
        onClose={handleCloseLightbox}
        onNavigate={handleNavigateLightbox}
        onShareClick={() => setIsShareModalOpen(true)}
      />

      <ShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        listing={listing}
      />
    </div>
  );
}
