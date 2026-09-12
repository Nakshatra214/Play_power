"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { format, differenceInDays } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Star, ChevronDown, CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { Listing, BookingGuestCounts } from "@/lib/types";
import { formatCurrency, cn } from "@/lib/utils";
import { GuestSelector } from "./GuestSelector";
import { DateRangePicker } from "./DateRangePicker";
import { StripePaymentModal } from "../payments/StripePaymentModal";

interface BookingCardProps {
  listing: Listing;
  checkIn: Date | null;
  checkOut: Date | null;
  onDateChange: (checkIn: Date | null, checkOut: Date | null) => void;
}

interface ServerQuote {
  nights: number;
  pricePerNight: number;
  subtotal: number;
  cleaningFee: number;
  serviceFee: number;
  total: number;
  currency: string;
}

export function BookingCard({ listing, checkIn, checkOut, onDateChange }: BookingCardProps) {
  const router = useRouter();
  const [guests, setGuests] = useState<BookingGuestCounts>({
    adults: 2,
    children: 0,
    infants: 0,
    pets: 0,
  });
  const [isGuestsOpen, setIsGuestsOpen] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [unavailableRanges, setUnavailableRanges] = useState<{ checkIn: string; checkOut: string }[]>([]);
  
  // Authoritative Quote State
  const [rawServerQuote, setRawServerQuote] = useState<ServerQuote | null>(null);
  const [isQuoteLoading, setIsQuoteLoading] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // Real Confirmed Booking Record
  const [confirmedBooking, setConfirmedBooking] = useState<{
    id: string;
    totalPrice: number;
  } | null>(null);

  // Stripe Payment Modal State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [pendingBookingData, setPendingBookingData] = useState<{
    id: string;
    clientSecret: string | null;
    expiresAt: string | null;
    totalPrice: number;
    currency: string;
  } | null>(null);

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

  const refreshAvailability = useCallback(async () => {
    try {
      const res = await fetch(`/api/listings/${listing.id}/availability`);
      if (res.ok) {
        const data = await res.json();
        setUnavailableRanges(data.unavailableRanges || []);
      }
    } catch (err) {
      console.error("Failed to load listing availability:", err);
    }
  }, [listing.id]);

  // Fetch listing unavailable ranges on mount or listing change
  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch(`/api/listings/${listing.id}/availability`);
        if (res.ok) {
          const data = await res.json();
          if (!ignore) {
            setUnavailableRanges(data.unavailableRanges || []);
          }
        }
      } catch (err) {
        console.error("Failed to load listing availability:", err);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [listing.id]);

  // Fetch server-authoritative quote whenever dates change
  useEffect(() => {
    if (!checkIn || !checkOut) {
      return;
    }

    let isMounted = true;
    const fetchQuote = async () => {
      setIsQuoteLoading(true);

      try {
        const res = await fetch("/api/bookings/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            listingId: listing.id,
            checkIn: format(checkIn, "yyyy-MM-dd"),
            checkOut: format(checkOut, "yyyy-MM-dd"),
            guests,
          }),
        });

        const data = await res.json();
        if (!isMounted) return;

        if (res.ok) {
          setRawServerQuote(data.quote);
          setIsAvailable(data.available);
          if (!data.available) {
            setErrorMessage("Those dates are no longer available.");
          } else {
            setErrorMessage(null);
          }
        } else {
          setErrorMessage(data?.error?.message || "Unable to check dates.");
          setIsAvailable(false);
        }
      } catch (err) {
        if (!isMounted) return;
        console.error("Quote fetch error:", err);
      } finally {
        if (isMounted) setIsQuoteLoading(false);
      }
    };

    fetchQuote();

    return () => {
      isMounted = false;
    };
  }, [listing.id, checkIn, checkOut, guests]);

  const serverQuote = checkIn && checkOut ? rawServerQuote : null;

  // Fallback estimates before server response
  const estimatedNights = checkIn && checkOut ? Math.max(1, differenceInDays(checkOut, checkIn)) : 0;
  const nights = serverQuote ? serverQuote.nights : estimatedNights;
  const pricePerNight = serverQuote ? serverQuote.pricePerNight : listing.pricePerNight;
  const subtotal = serverQuote ? serverQuote.subtotal : nights * pricePerNight;
  const cleaningFee = serverQuote ? serverQuote.cleaningFee : listing.cleaningFee;
  const serviceFee = serverQuote ? serverQuote.serviceFee : Math.round(subtotal * 0.14) || listing.serviceFee;
  const totalPrice = serverQuote ? serverQuote.total : subtotal + cleaningFee + serviceFee;

  const totalGuestCount = guests.adults + guests.children;
  const guestSummary = `${totalGuestCount} guest${totalGuestCount > 1 ? "s" : ""}${
    guests.infants > 0 ? `, ${guests.infants} infant${guests.infants > 1 ? "s" : ""}` : ""
  }`;

  const handleReserve = async () => {
    if (!checkIn || !checkOut) {
      setIsDatePickerOpen(true);
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      // Generate unique idempotency key for this reservation attempt
      const idempotencyKey = typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          listingId: listing.id,
          checkIn: format(checkIn, "yyyy-MM-dd"),
          checkOut: format(checkOut, "yyyy-MM-dd"),
          guests,
        }),
      });

      const data = await res.json();

      if (res.status === 401) {
        router.push(`/login?redirect=/listing/${listing.id}`);
        return;
      }

      if (res.ok) {
        setPendingBookingData({
          id: data.id,
          clientSecret: data.clientSecret,
          expiresAt: data.paymentExpiresAt,
          totalPrice: data.totalPrice,
          currency: data.currency || "USD",
        });
        setIsPaymentModalOpen(true);
        refreshAvailability();
      } else {
        if (res.status === 409) {
          setErrorMessage("Those dates are no longer available. Please select different dates.");
          setIsAvailable(false);
          refreshAvailability();
        } else {
          setErrorMessage(data?.error?.message || "Failed to complete reservation. Please try again.");
        }
      }
    } catch (err) {
      console.error("Booking error:", err);
      setErrorMessage("Something went wrong with your reservation. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeCurrency = rawServerQuote?.currency || listing.currency || "INR";

  return (
    <div ref={cardRef} className="sticky top-28 w-full max-w-[370px]">
      <div className="bg-white border border-[#DDDDDD] rounded-2xl p-6 shadow-[0_6px_16px_rgba(0,0,0,0.12)]">
        {/* Price & Rating Header */}
        <div className="flex items-baseline justify-between mb-6">
          <div>
            <span className="text-[22px] font-bold text-[#222222]">
              {formatCurrency(pricePerNight, activeCurrency)}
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

        {/* Error Alert Banner */}
        {errorMessage && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-800 text-xs">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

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
                unavailableRanges={unavailableRanges}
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
          disabled={Boolean(isSubmitting || (checkIn && checkOut && !isAvailable))}
          className="w-full py-3.5 px-4 rounded-xl text-white font-semibold text-base btn-airbnb-gradient active:scale-[0.98] transition-all duration-200 shadow-md flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-[#FF385C] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Confirming reservation...</span>
            </>
          ) : !checkIn || !checkOut ? (
            <span>Check availability</span>
          ) : !isAvailable ? (
            <span>Dates unavailable</span>
          ) : (
            <span>Reserve</span>
          )}
        </button>

        <p className="text-center text-xs text-[#717171] mt-3 font-normal">
          You won&apos;t be charged yet
        </p>

        {/* Authoritative Pricing Breakdown */}
        {nights > 0 && isAvailable && (
          <div className="mt-5 pt-5 border-t border-[#EBEBEB] space-y-3 text-[15px] text-[#222222]">
            {isQuoteLoading ? (
              <div className="flex items-center justify-center py-4 text-xs text-gray-500 gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Calculating authoritative price...</span>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="underline">
                    {formatCurrency(pricePerNight, activeCurrency)} x {nights} night{nights > 1 ? "s" : ""}
                  </span>
                  <span>{formatCurrency(subtotal, activeCurrency)}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="underline">Cleaning fee</span>
                  <span>{formatCurrency(cleaningFee, activeCurrency)}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="underline">Airbnb service fee</span>
                  <span>{formatCurrency(serviceFee, activeCurrency)}</span>
                </div>

                <div className="pt-4 border-t border-[#EBEBEB] flex items-center justify-between font-bold text-base text-[#222222]">
                  <span>Total before taxes</span>
                  <span>{formatCurrency(totalPrice, activeCurrency)}</span>
                </div>
              </>
            )}
          </div>
        )}

        {/* Confirmed Real Booking Toast / Action Banner */}
        {confirmedBooking && (
          <div className="mt-5 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 animate-scale-up space-y-3">
            <div className="flex items-center gap-2 font-semibold text-sm text-emerald-800">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>Booking Confirmed!</span>
            </div>
            <p className="text-xs text-emerald-700">
              Reservation code: <span className="font-mono font-bold">{confirmedBooking.id}</span>.
              Your stay is saved to your account.
            </p>
            <div className="pt-2 flex items-center gap-2">
              <Link
                href="/trips"
                className="w-full text-center py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg transition-colors shadow-sm"
              >
                View in Trips
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Rare find callout banner */}
      <div className="mt-6 flex items-center gap-4 p-4 border border-[#DDDDDD] rounded-xl text-sm bg-white">
        <div className="w-8 h-8 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
          <Star className="w-4 h-4 fill-[#FF385C] stroke-[#FF385C]" />
        </div>
        <p className="text-xs text-[#222222]">
          <span className="font-semibold">This is a rare find.</span> This property is usually fully booked.
        </p>
      </div>

      {/* Stripe Payment Checkout Modal */}
      {pendingBookingData && (
        <StripePaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          bookingId={pendingBookingData.id}
          clientSecret={pendingBookingData.clientSecret}
          totalPrice={pendingBookingData.totalPrice}
          currency={pendingBookingData.currency}
          expiresAt={pendingBookingData.expiresAt}
          onSuccess={(bookingId) => {
            setConfirmedBooking({
              id: bookingId,
              totalPrice: pendingBookingData.totalPrice,
            });
            setIsPaymentModalOpen(false);
            refreshAvailability();
          }}
        />
      )}
    </div>
  );
}
