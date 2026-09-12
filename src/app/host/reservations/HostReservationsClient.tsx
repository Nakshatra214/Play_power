"use client";

import { useState } from "react";
import Image from "next/image";
import { format } from "date-fns";
import { HostReservationSummary } from "@/lib/data/bookings";
import { HostNavbar } from "@/components/host/HostNavbar";
import { formatCurrency } from "@/lib/utils";
import {
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  Home,
  Search,
} from "lucide-react";

interface HostReservationsClientProps {
  initialReservations: HostReservationSummary[];
  hostName: string;
}

export function HostReservationsClient({
  initialReservations,
  hostName,
}: HostReservationsClientProps) {
  const [reservations] = useState<HostReservationSummary[]>(initialReservations);
  const [filterTab, setFilterTab] = useState<"all" | "confirmed" | "cancelled">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const confirmedCount = reservations.filter((r) => r.status === "confirmed").length;
  const cancelledCount = reservations.filter((r) => r.status === "cancelled").length;
  const totalRevenue = reservations
    .filter((r) => r.status === "confirmed")
    .reduce((sum, r) => sum + r.totalPrice, 0);

  const primaryCurrency = reservations[0]?.currency || "INR";

  const filteredReservations = reservations.filter((r) => {
    if (filterTab !== "all" && r.status !== filterTab) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.listing.title.toLowerCase().includes(q) ||
        r.listing.city.toLowerCase().includes(q) ||
        r.guest.fullName.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F7F7F7] flex flex-col font-sans">
      <HostNavbar currentPath="/host/reservations" userName={hostName} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10">
        {/* Header Title & Metrics */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-[#222222] tracking-tight">
              Reservations
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Track incoming bookings, guest schedules, and property occupancy.
            </p>
          </div>
        </div>

        {/* Metrics Overview Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white border border-[#EBEBEB] rounded-2xl p-5 shadow-sm">
            <div className="text-xs font-semibold uppercase text-gray-500 tracking-wider">
              Total Bookings
            </div>
            <div className="text-2xl font-extrabold text-[#222222] mt-2">
              {reservations.length}
            </div>
          </div>

          <div className="bg-white border border-[#EBEBEB] rounded-2xl p-5 shadow-sm">
            <div className="text-xs font-semibold uppercase text-emerald-600 tracking-wider">
              Confirmed
            </div>
            <div className="text-2xl font-extrabold text-[#222222] mt-2">
              {confirmedCount}
            </div>
          </div>

          <div className="bg-white border border-[#EBEBEB] rounded-2xl p-5 shadow-sm">
            <div className="text-xs font-semibold uppercase text-gray-500 tracking-wider">
              Cancelled
            </div>
            <div className="text-2xl font-extrabold text-[#222222] mt-2">
              {cancelledCount}
            </div>
          </div>

          <div className="bg-white border border-[#EBEBEB] rounded-2xl p-5 shadow-sm">
            <div className="text-xs font-semibold uppercase text-blue-600 tracking-wider">
              Confirmed Volume
            </div>
            <div className="text-2xl font-extrabold text-[#222222] mt-2">
              {formatCurrency(totalRevenue, primaryCurrency)}
            </div>
          </div>
        </div>

        {/* Search & Tabs Controls */}
        <div className="bg-white border border-[#EBEBEB] rounded-2xl p-4 mb-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setFilterTab("all")}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                filterTab === "all"
                  ? "bg-black text-white"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100"
              }`}
            >
              All ({reservations.length})
            </button>
            <button
              onClick={() => setFilterTab("confirmed")}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                filterTab === "confirmed"
                  ? "bg-black text-white"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100"
              }`}
            >
              Confirmed ({confirmedCount})
            </button>
            <button
              onClick={() => setFilterTab("cancelled")}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                filterTab === "cancelled"
                  ? "bg-black text-white"
                  : "bg-gray-50 text-gray-700 hover:bg-gray-100"
              }`}
            >
              Cancelled ({cancelledCount})
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search guest or listing..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>
        </div>

        {/* Reservations Table / Cards */}
        {filteredReservations.length === 0 ? (
          <div className="bg-white border border-[#EBEBEB] rounded-2xl p-12 text-center max-w-md mx-auto shadow-sm my-8">
            <div className="w-14 h-14 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4 text-gray-400">
              <Calendar className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-[#222222] mb-1">No reservations found</h3>
            <p className="text-xs text-gray-500">
              When guests book your published stays, their reservation details will appear here.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#EBEBEB] rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#EBEBEB] bg-gray-50 text-gray-500 uppercase tracking-wider font-semibold">
                    <th className="py-3.5 px-4">Property</th>
                    <th className="py-3.5 px-4">Guest</th>
                    <th className="py-3.5 px-4">Dates</th>
                    <th className="py-3.5 px-4">Guests</th>
                    <th className="py-3.5 px-4">Total</th>
                    <th className="py-3.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBEBEB]">
                  {filteredReservations.map((res) => {
                    const inDate = new Date(res.checkIn);
                    const outDate = new Date(res.checkOut);

                    return (
                      <tr key={res.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-10 rounded-lg overflow-hidden bg-gray-100 relative shrink-0">
                              {res.listing.heroPhotoUrl ? (
                                <Image
                                  src={res.listing.heroPhotoUrl}
                                  alt={res.listing.title}
                                  fill
                                  className="object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-gray-400">
                                  <Home className="w-4 h-4" />
                                </div>
                              )}
                            </div>
                            <div>
                              <div className="font-bold text-gray-900 line-clamp-1 max-w-[200px]">
                                {res.listing.title}
                              </div>
                              <div className="text-[11px] text-gray-500">
                                {res.listing.city}, {res.listing.country}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-gray-200 overflow-hidden relative shrink-0 flex items-center justify-center font-bold text-[10px] text-gray-600">
                              {res.guest.avatarUrl ? (
                                <Image
                                  src={res.guest.avatarUrl}
                                  alt={res.guest.fullName}
                                  fill
                                  className="object-cover"
                                />
                              ) : (
                                res.guest.fullName[0] || "G"
                              )}
                            </div>
                            <span className="font-semibold text-gray-800">
                              {res.guest.fullName}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-medium text-gray-700 whitespace-nowrap">
                          {format(inDate, "MMM d")} – {format(outDate, "MMM d, yyyy")}
                        </td>

                        <td className="py-3.5 px-4 text-gray-600 font-medium">
                          {res.guestsCount}
                        </td>

                        <td className="py-3.5 px-4 font-bold text-gray-900 whitespace-nowrap">
                          {formatCurrency(res.totalPrice, res.currency || primaryCurrency)}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex flex-col gap-1 items-start">
                            {res.status === "confirmed" ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Confirmed</span>
                              </span>
                            ) : res.status === "cancelled" ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
                                <XCircle className="w-3 h-3 text-gray-500" />
                                <span>Cancelled</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                                <Clock className="w-3 h-3 text-amber-500" />
                                <span>Pending Hold</span>
                              </span>
                            )}
                            <span className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">
                              {res.paymentStatus === "succeeded"
                                ? "Paid"
                                : res.paymentStatus === "refunded"
                                ? "Refunded"
                                : "Unpaid"}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
