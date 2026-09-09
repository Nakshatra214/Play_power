"use client";

import { useState, useRef, useEffect } from "react";
import { format, differenceInDays } from "date-fns";
import { Star, ChevronDown, CheckCircle2, Loader2 } from "lucide-react";
import { Listing, BookingGuestCounts } from "@/lib/types";
import { formatCurrency, cn } from "@/lib/utils";
import { GuestSelector } from "./GuestSelector";
import { DateRangePicker } from "./DateRangePicker";

interface BookingCardProps {
  listing: Listing;
  checkIn: Date | null;
  checkOut: Date | null;
  onDateChange: (checkIn: Date | null, checkOut: Date | null) => void;
}

export function BookingCard({ listing, checkIn, checkOut, onDateChange }: BookingCardProps) {
  const [guests, setGuests] = useState<BookingGuestCounts>({
    adults: 2,
    children: 0,
    infants: 0,
    pets: 0,
  });
  const [isGuestsOpen, setIsGuestsOpen] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBookingId, setConfirmedBookingId] = useState<string | null>(null);

  const cardRef = useRef<HTMLDivElement>(null);

  // Close popovers on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setIsGuestsOpen(false);
        setIsDatePickerOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const totalNights = checkIn && checkOut ? Math.max(1, differenceInDays(checkOut, checkIn)) : 0;
  const nightlyTotal = totalNights * listing.pricePerNight;
  const cleaningFee = listing.cleaningFee;
  const serviceFee = Math.round(nightlyTotal * 0.14) || listing.serviceFee;
  const totalPrice = nightlyTotal + cleaningFee + serviceFee;

  const totalGuestCount = guests.adults + guests.children;
  const guestSummary = `${totalGuestCount} guest${totalGuestCount > 1 ? "s" : ""}${
    guests.infants > 0 ? `, ${guests.infants} infant${guests.infants > 1 ? "s" : ""}` : ""
  }`;

  const handleReserve = async () => {
    if (!checkIn || !checkOut) {
      setIsDatePickerOpen(true);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: listing.id,
          checkIn: format(checkIn, "yyyy-MM-dd"),
          checkOut: format(checkOut, "yyyy-MM-dd"),
          guests,
          totalPrice,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setConfirmedBookingId(data.id || "bk-confirmed");
      } else {
        alert(data.error || "Failed to create reservation");
      }
    } catch (err) {
      console.error("Booking error:", err);
      alert("Something went wrong with the reservation. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div ref={cardRef} className="sticky top-28 w-full max-w-[370px]">
      <div className="bg-white border border-[#DDDDDD] rounded-2xl p-6 shadow-[0_6px_16px_rgba(0,0,0,0.12)]">
        {/* Price & Rating Header */}
        <div className="flex items-baseline justify-between mb-6">
          <div>
            <span className="text-[22px] font-bold text-[#222222]">
              {formatCurrency(listing.pricePerNight)}
            </span>
            <span className="text-[15px] text-[#717171] ml-1">night</span>
          </div>

          <div className="flex items-center gap-1 text-xs text-[#222222]">
            <Star className="w-3.5 h-3.5 fill-[#222222] stroke-[#222222]" />
            <span className="font-semibold">{listing.rating.toFixed(2)}</span>
            <span className="text-[#717171]">·</span>
            <span className="text-[#717171] underline font-medium">{listing.reviewsCount} reviews</span>
          </div>
        </div>

        {/* Form Inputs Container */}
        <div className="border border-gray-300 rounded-xl overflow-visible mb-4 divide-y divide-gray-300 relative">
          {/* Check-in / Checkout Row */}
          <div className="grid grid-cols-2 divide-x divide-gray-300">
            {/* Check-in button */}
            <button
              type="button"
              onClick={() => {
                setIsDatePickerOpen(!isDatePickerOpen);
                setIsGuestsOpen(false);
              }}
              className="p-3 text-left hover:bg-gray-50 transition-colors rounded-tl-xl focus:outline-none focus:ring-2 focus:ring-black"
            >
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#222222]">
                Check-in
              </div>
              <div className="text-sm font-normal text-[#222222] mt-0.5 truncate">
                {checkIn ? format(checkIn, "M/d/yyyy") : "Add date"}
              </div>
            </button>

            {/* Check-out button */}
            <button
              type="button"
              onClick={() => {
                setIsDatePickerOpen(!isDatePickerOpen);
                setIsGuestsOpen(false);
              }}
              className="p-3 text-left hover:bg-gray-50 transition-colors rounded-tr-xl focus:outline-none focus:ring-2 focus:ring-black"
            >
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#222222]">
                Checkout
              </div>
              <div className="text-sm font-normal text-[#222222] mt-0.5 truncate">
                {checkOut ? format(checkOut, "M/d/yyyy") : "Add date"}
              </div>
            </button>
          </div>

          {/* Date Picker Popover */}
          {isDatePickerOpen && (
            <div className="absolute right-0 top-full mt-2 w-[580px] bg-white border border-gray-200 rounded-2xl shadow-2xl p-6 z-50 animate-scale-up">
              <DateRangePicker
                checkIn={checkIn}
                checkOut={checkOut}
                onChange={(inDate, outDate) => {
                  onDateChange(inDate, outDate);
                  if (inDate && outDate) {
                    setIsDatePickerOpen(false);
                  }
                }}
              />
              <div className="flex justify-end mt-4 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsDatePickerOpen(false)}
                  className="px-4 py-1.5 bg-[#222222] text-white text-xs font-semibold rounded-lg hover:bg-black transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {/* Guests dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsGuestsOpen(!isGuestsOpen);
                setIsDatePickerOpen(false);
              }}
              className="w-full p-3 flex items-center justify-between text-left hover:bg-gray-50 transition-colors rounded-b-xl focus:outline-none focus:ring-2 focus:ring-black"
            >
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#222222]">
                  Guests
                </div>
                <div className="text-sm font-normal text-[#222222] mt-0.5">
                  {guestSummary}
                </div>
              </div>
              <ChevronDown
                className={cn(
                  "w-4 h-4 text-gray-600 transition-transform duration-200",
                  isGuestsOpen && "rotate-180"
                )}
              />
            </button>

            {isGuestsOpen && (
              <GuestSelector
                maxGuests={listing.guests}
                guests={guests}
                onChange={setGuests}
                onClose={() => setIsGuestsOpen(false)}
              />
            )}
          </div>
        </div>

        {/* Reserve Button */}
        <button
          onClick={handleReserve}
          disabled={isSubmitting}
          className="w-full py-3.5 px-4 rounded-xl text-white font-semibold text-base btn-airbnb-gradient active:scale-[0.98] transition-all duration-200 shadow-md flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-[#FF385C]"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Confirming reservation...</span>
            </>
          ) : !checkIn || !checkOut ? (
            <span>Check availability</span>
          ) : (
            <span>Reserve</span>
          )}
        </button>

        <p className="text-center text-xs text-[#717171] mt-3 font-normal">
          You won&apos;t be charged yet
        </p>

        {/* Pricing breakdown (when dates selected) */}
        {totalNights > 0 && (
          <div className="mt-5 pt-5 border-t border-[#EBEBEB] space-y-3 text-[15px] text-[#222222]">
            <div className="flex items-center justify-between">
              <span className="underline">
                {formatCurrency(listing.pricePerNight)} x {totalNights} night{totalNights > 1 ? "s" : ""}
              </span>
              <span>{formatCurrency(nightlyTotal)}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="underline">Cleaning fee</span>
              <span>{formatCurrency(cleaningFee)}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="underline">Airbnb service fee</span>
              <span>{formatCurrency(serviceFee)}</span>
            </div>

            <div className="pt-4 border-t border-[#EBEBEB] flex items-center justify-between font-bold text-base text-[#222222]">
              <span>Total before taxes</span>
              <span>{formatCurrency(totalPrice)}</span>
            </div>
          </div>
        )}

        {/* Confirmed Booking Toast / Banner */}
        {confirmedBookingId && (
          <div className="mt-4 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 animate-scale-up space-y-1">
            <div className="flex items-center gap-2 font-semibold text-sm text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Reservation Confirmed!</span>
            </div>
            <p className="text-xs text-emerald-700">
              Booking code: <span className="font-mono font-bold">{confirmedBookingId}</span>. A confirmation email has been sent.
            </p>
          </div>
        )}
      </div>

      {/* Rare find callout banner */}
      <div className="mt-6 flex items-center gap-4 p-4 border border-[#DDDDDD] rounded-xl text-sm bg-white">
        <div className="w-8 h-8 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
          <Star className="w-4 h-4 fill-[#FF385C] stroke-[#FF385C]" />
        </div>
        <p className="text-xs text-[#222222]">
          <span className="font-semibold">This is a rare find.</span> Nilima &amp; Marc&apos;s place on Airbnb is usually fully booked.
        </p>
      </div>
    </div>
  );
}
