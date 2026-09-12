"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { format } from "date-fns";
import { BookingDetail } from "@/lib/data/bookings";
import { Navbar } from "@/components/listing/Navbar";
import { formatCurrency } from "@/lib/utils";
import {
  ArrowLeft,
  MapPin,
  CheckCircle2,
  XCircle,
  Clock,
  Shield,
  Loader2,
  AlertTriangle,
} from "lucide-react";

interface TripDetailClientProps {
  initialBooking: BookingDetail;
  currentUserId: string;
}

export function TripDetailClient({ initialBooking }: TripDetailClientProps) {
  const [booking, setBooking] = useState<BookingDetail>(initialBooking);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const checkInDate = new Date(booking.checkIn);
  const checkOutDate = new Date(booking.checkOut);

  const handleConfirmCancel = async () => {
    setIsCancelling(true);
    setCancelError(null);

    try {
      const res = await fetch(`/api/bookings/${booking.id}/cancel`, {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || "Failed to cancel reservation.");
      }

      setBooking((prev) => ({
        ...prev,
        status: "cancelled",
      }));
      setIsCancelModalOpen(false);
    } catch (err: unknown) {
      console.error("Cancellation error:", err);
      const msg = err instanceof Error ? err.message : "Failed to cancel reservation.";
      setCancelError(msg);
    } finally {
      setIsCancelling(false);
    }
  };

  const isCancellable = booking.status === "confirmed" || booking.status === "pending";

  return (
    <div className="min-h-screen bg-[#F7F7F7] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10">
        {/* Top Back Navigation */}
        <div className="mb-6">
          <Link
            href="/trips"
            className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-black transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to all trips</span>
          </Link>
        </div>

        {/* Status Alert Banner */}
        <div className="mb-8 flex items-center justify-between flex-wrap gap-4 bg-white border border-[#EBEBEB] p-6 rounded-2xl shadow-sm">
          <div className="flex items-center gap-3">
            {booking.status === "confirmed" ? (
              <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            ) : booking.status === "cancelled" ? (
              <div className="w-10 h-10 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center">
                <XCircle className="w-6 h-6" />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
                <Clock className="w-6 h-6" />
              </div>
            )}

            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-[#222222] capitalize">
                  {booking.status === "confirmed"
                    ? "Reservation Confirmed"
                    : booking.status === "cancelled"
                    ? "Reservation Cancelled"
                    : `${booking.status} Reservation`}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Confirmation code: <span className="font-mono font-semibold text-gray-700">{booking.id}</span>
              </p>
            </div>
          </div>

          {/* Cancellation Action */}
          {isCancellable && (
            <button
              onClick={() => setIsCancelModalOpen(true)}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-rose-200 px-4 py-2 rounded-xl transition-colors"
            >
              Cancel reservation
            </button>
          )}
        </div>

        {/* 2-Column Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left 2 Columns: Stay Details */}
          <div className="lg:col-span-2 space-y-8">
            {/* Property Summary Card */}
            <div className="bg-white border border-[#EBEBEB] rounded-2xl p-6 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs uppercase tracking-wider font-bold text-gray-500">
                    {booking.listing.propertyType}
                  </span>
                  <h2 className="text-xl font-bold text-[#222222] mt-1">
                    {booking.listing.title}
                  </h2>
                  <p className="text-sm text-gray-600 mt-1 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-gray-400" />
                    <span>
                      {booking.listing.addressLine}, {booking.listing.city}
                      {booking.listing.state ? `, ${booking.listing.state}` : ""},{" "}
                      {booking.listing.country}
                    </span>
                  </p>
                </div>

                {booking.listing.heroPhotoUrl && (
                  <div className="relative w-28 h-20 rounded-xl overflow-hidden shrink-0 bg-gray-100">
                    <Image
                      src={booking.listing.heroPhotoUrl}
                      alt={booking.listing.title}
                      fill
                      className="object-cover"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-[#EBEBEB] text-center">
                <div className="p-3 bg-gray-50 rounded-xl">
                  <div className="text-[11px] text-gray-500 font-medium uppercase">Check-in</div>
                  <div className="text-sm font-bold text-[#222222] mt-1">
                    {format(checkInDate, "MMM d, yyyy")}
                  </div>
                </div>

                <div className="p-3 bg-gray-50 rounded-xl">
                  <div className="text-[11px] text-gray-500 font-medium uppercase">Checkout</div>
                  <div className="text-sm font-bold text-[#222222] mt-1">
                    {format(checkOutDate, "MMM d, yyyy")}
                  </div>
                </div>

                <div className="p-3 bg-gray-50 rounded-xl">
                  <div className="text-[11px] text-gray-500 font-medium uppercase">Duration</div>
                  <div className="text-sm font-bold text-[#222222] mt-1">
                    {booking.nights} night{booking.nights > 1 ? "s" : ""}
                  </div>
                </div>

                <div className="p-3 bg-gray-50 rounded-xl">
                  <div className="text-[11px] text-gray-500 font-medium uppercase">Guests</div>
                  <div className="text-sm font-bold text-[#222222] mt-1">
                    {booking.guestsCount} guest{booking.guestsCount > 1 ? "s" : ""}
                  </div>
                </div>
              </div>
            </div>

            {/* Hosted By Information */}
            <div className="bg-white border border-[#EBEBEB] rounded-2xl p-6 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-gray-200 overflow-hidden relative shrink-0">
                  {booking.listing.host.avatarUrl ? (
                    <Image
                      src={booking.listing.host.avatarUrl}
                      alt={booking.listing.host.fullName}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-bold text-gray-500">
                      {booking.listing.host.fullName[0] || "H"}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-base text-[#222222]">
                    Hosted by {booking.listing.host.fullName}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Property ID: {booking.listing.id}
                  </p>
                </div>
              </div>

              <Link
                href={`/listing/${booking.listing.id}`}
                className="text-xs font-semibold text-black hover:underline py-2 px-3 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                View listing
              </Link>
            </div>
          </div>

          {/* Right Column: Price Details & Payment Note */}
          <div className="space-y-6">
            <div className="bg-white border border-[#EBEBEB] rounded-2xl p-6 shadow-sm">
              <h3 className="text-base font-bold text-[#222222] mb-4">Price details</h3>

              <div className="space-y-3 text-sm text-gray-700">
                <div className="flex justify-between items-center">
                  <span>
                    {formatCurrency(booking.listing.pricePerNight, booking.currency)} x {booking.nights} night
                    {booking.nights > 1 ? "s" : ""}
                  </span>
                  <span className="font-medium text-[#222222]">
                    {formatCurrency(booking.subtotal, booking.currency)}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span>Cleaning fee</span>
                  <span className="font-medium text-[#222222]">
                    {formatCurrency(booking.cleaningFee, booking.currency)}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span>Airbnb service fee</span>
                  <span className="font-medium text-[#222222]">
                    {formatCurrency(booking.serviceFee, booking.currency)}
                  </span>
                </div>

                <div className="pt-4 border-t border-[#EBEBEB] flex justify-between items-center text-base font-bold text-[#222222]">
                  <span>Total paid</span>
                  <span>{formatCurrency(booking.totalPrice, booking.currency)}</span>
                </div>
              </div>

              {/* Payment Details & Security Card */}
              <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-2 text-xs text-gray-700">
                <div className="flex items-center gap-2 font-semibold text-gray-900 pb-2 border-b border-gray-200">
                  <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Stripe Payment Receipt</span>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <span className="text-gray-500">Payment Status:</span>
                  <span className="font-semibold uppercase tracking-wider text-[11px] px-2 py-0.5 rounded bg-white border border-gray-200">
                    {booking.paymentStatus === "succeeded"
                      ? "Paid"
                      : booking.paymentStatus === "refunded"
                      ? "Refunded"
                      : booking.paymentStatus || "Pending"}
                  </span>
                </div>
                {booking.paymentIntentId && (
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">Stripe Reference:</span>
                    <span className="font-mono text-[11px] text-gray-700 truncate max-w-[180px]">
                      {booking.paymentIntentId}
                    </span>
                  </div>
                )}
                {booking.paidAt && (
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">Paid At:</span>
                    <span>{format(new Date(booking.paidAt), "MMM d, yyyy h:mm a")}</span>
                  </div>
                )}
                {booking.refundId && (
                  <div className="flex justify-between items-center text-purple-700 font-medium">
                    <span>Refund ID:</span>
                    <span className="font-mono text-[11px]">{booking.refundId}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Cancellation Confirmation Modal */}
        {isCancelModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-3 text-rose-600">
                <AlertTriangle className="w-6 h-6" />
                <h3 className="text-lg font-bold text-[#222222]">Cancel this reservation?</h3>
              </div>

              <p className="text-sm text-gray-600 leading-relaxed">
                Are you sure you want to cancel your stay at{" "}
                <strong>{booking.listing.title}</strong> from{" "}
                {format(checkInDate, "MMM d, yyyy")} to {format(checkOutDate, "MMM d, yyyy")}?
                Once cancelled, the reserved dates will be returned to the property calendar.
              </p>

              {cancelError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs">
                  {cancelError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(false)}
                  disabled={isCancelling}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  Keep reservation
                </button>

                <button
                  type="button"
                  onClick={handleConfirmCancel}
                  disabled={isCancelling}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors flex items-center gap-2 shadow-sm"
                >
                  {isCancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Yes, cancel stay</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
