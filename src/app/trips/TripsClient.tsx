"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { format } from "date-fns";
import { BookingSummary } from "@/lib/data/bookings";
import { Navbar } from "@/components/listing/Navbar";
import { formatCurrency } from "@/lib/utils";
import {
  Calendar,
  MapPin,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  Compass,
} from "lucide-react";

interface TripsClientProps {
  initialBookings: BookingSummary[];
}

export function TripsClient({ initialBookings }: TripsClientProps) {
  const [filterTab, setFilterTab] = useState<"all" | "upcoming" | "past" | "cancelled">("all");

  const todayStr = new Date().toISOString().split("T")[0];

  const filteredBookings = initialBookings.filter((b) => {
    if (filterTab === "all") return true;
    if (filterTab === "cancelled") return b.status === "cancelled";
    if (filterTab === "upcoming") {
      return b.status === "confirmed" && b.checkOut >= todayStr;
    }
    if (filterTab === "past") {
      return (
        b.status === "completed" ||
        (b.status === "confirmed" && b.checkOut < todayStr)
      );
    }
    return true;
  });

  const upcomingCount = initialBookings.filter(
    (b) => b.status === "confirmed" && b.checkOut >= todayStr
  ).length;
  const pastCount = initialBookings.filter(
    (b) => b.status === "completed" || (b.status === "confirmed" && b.checkOut < todayStr)
  ).length;
  const cancelledCount = initialBookings.filter((b) => b.status === "cancelled").length;

  return (
    <div className="min-h-screen bg-[#F7F7F7] flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10">
        {/* Header Title */}
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold text-[#222222] tracking-tight">Trips</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your stays, view reservation codes, and plan your journey.
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 border-b border-[#EBEBEB] pb-4 mb-8 overflow-x-auto">
          <button
            onClick={() => setFilterTab("all")}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
              filterTab === "all"
                ? "bg-black text-white"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            All stays ({initialBookings.length})
          </button>
          <button
            onClick={() => setFilterTab("upcoming")}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
              filterTab === "upcoming"
                ? "bg-black text-white"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            Upcoming ({upcomingCount})
          </button>
          <button
            onClick={() => setFilterTab("past")}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
              filterTab === "past"
                ? "bg-black text-white"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            Past stays ({pastCount})
          </button>
          <button
            onClick={() => setFilterTab("cancelled")}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
              filterTab === "cancelled"
                ? "bg-black text-white"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            Cancelled ({cancelledCount})
          </button>
        </div>

        {/* Trips Grid / Empty State */}
        {filteredBookings.length === 0 ? (
          <div className="bg-white border border-[#EBEBEB] rounded-2xl p-12 text-center max-w-lg mx-auto shadow-sm my-8">
            <div className="w-16 h-16 bg-rose-50 rounded-full flex items-center justify-center mx-auto mb-4 text-[#FF385C]">
              <Compass className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-[#222222] mb-2">
              You don&apos;t have any trips yet.
            </h2>
            <p className="text-sm text-gray-500 mb-6">
              Time to dust off your bags and start planning your next great adventure.
            </p>
            <Link
              href="/search"
              className="inline-flex items-center gap-2 bg-[#FF385C] hover:bg-[#E00B41] text-white text-sm font-semibold px-6 py-3 rounded-xl transition-colors shadow-sm"
            >
              <span>Explore stays</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBookings.map((booking) => {
              const checkInDate = new Date(booking.checkIn);
              const checkOutDate = new Date(booking.checkOut);

              return (
                <div
                  key={booking.id}
                  className="bg-white border border-[#EBEBEB] rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col"
                >
                  {/* Photo & Status Badge */}
                  <div className="relative h-48 w-full bg-gray-100">
                    {booking.listing.heroPhotoUrl ? (
                      <Image
                        src={booking.listing.heroPhotoUrl}
                        alt={booking.listing.title}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400">
                        <Calendar className="w-12 h-12" />
                      </div>
                    )}
                    <div className="absolute top-3 right-3">
                      {booking.paymentStatus === "refunded" || (booking.status === "cancelled" && booking.refundId) ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-700 text-white shadow-sm">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Refunded</span>
                        </span>
                      ) : booking.status === "confirmed" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-600 text-white shadow-sm">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirmed & Paid</span>
                        </span>
                      ) : booking.status === "cancelled" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-700 text-white shadow-sm">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancelled</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-500 text-white shadow-sm">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Pending Payment</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Content */}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>
                          {booking.listing.city}
                          {booking.listing.state ? `, ${booking.listing.state}` : ""},{" "}
                          {booking.listing.country}
                        </span>
                      </div>

                      <h3 className="font-bold text-base text-[#222222] line-clamp-1 mb-2">
                        {booking.listing.title}
                      </h3>

                      <div className="space-y-1 text-xs text-gray-600 mb-4">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-gray-400" />
                          <span>
                            {format(checkInDate, "MMM d, yyyy")} – {format(checkOutDate, "MMM d, yyyy")}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Users className="w-3.5 h-3.5 text-gray-400" />
                          <span>
                            {booking.guestsCount} guest{booking.guestsCount > 1 ? "s" : ""}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#EBEBEB] flex items-center justify-between">
                      <div>
                        <div className="text-[11px] text-gray-500 uppercase tracking-wider font-medium">
                          Total paid
                        </div>
                        <div className="text-base font-bold text-[#222222]">
                          {formatCurrency(booking.totalPrice, booking.currency)}
                        </div>
                      </div>

                      <Link
                        href={`/trips/${booking.id}`}
                        className="text-xs font-semibold text-black hover:text-[#FF385C] flex items-center gap-1 transition-colors"
                      >
                        <span>Details</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
