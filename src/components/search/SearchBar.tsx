"use client";

import { useState, useRef, useEffect } from "react";
import { Search, MapPin, Calendar, Users, X, Plus, Minus } from "lucide-react";

interface SearchBarProps {
  initialDestination?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialAdults?: number;
  initialChildren?: number;
  initialInfants?: number;
  initialPets?: number;
  onSearch: (params: {
    destination: string;
    checkIn: string;
    checkOut: string;
    adults: number;
    children: number;
    infants: number;
    pets: number;
  }) => void;
}

export function SearchBar({
  initialDestination = "",
  initialCheckIn = "",
  initialCheckOut = "",
  initialAdults = 1,
  initialChildren = 0,
  initialInfants = 0,
  initialPets = 0,
  onSearch,
}: SearchBarProps) {
  const [destination, setDestination] = useState(initialDestination);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [adults, setAdults] = useState(initialAdults);
  const [children, setChildren] = useState(initialChildren);
  const [infants, setInfants] = useState(initialInfants);
  const [pets, setPets] = useState(initialPets);

  const [isGuestOpen, setIsGuestOpen] = useState(false);
  const guestDropdownRef = useRef<HTMLDivElement>(null);

  // Close guest dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (guestDropdownRef.current && !guestDropdownRef.current.contains(event.target as Node)) {
        setIsGuestOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const totalGuests = adults + children;
  const guestSummary =
    totalGuests === 0
      ? "Add guests"
      : `${totalGuests} guest${totalGuests > 1 ? "s" : ""}${
          infants > 0 ? `, ${infants} infant${infants > 1 ? "s" : ""}` : ""
        }${pets > 0 ? `, ${pets} pet${pets > 1 ? "s" : ""}` : ""}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsGuestOpen(false);
    onSearch({
      destination: destination.trim(),
      checkIn,
      checkOut,
      adults,
      children,
      infants,
      pets,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-[#DDDDDD] rounded-3xl md:rounded-full shadow-sm hover:shadow-md transition-shadow p-2 max-w-4xl mx-auto flex flex-col md:flex-row items-stretch md:items-center divide-y md:divide-y-0 md:divide-x divide-gray-200"
    >
      {/* Destination Field */}
      <div className="flex-1 px-4 py-2 relative flex flex-col justify-center">
        <label htmlFor="destination-input" className="text-[11px] font-bold tracking-wider text-[#222222] uppercase">
          Where
        </label>
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-gray-400 shrink-0 hidden sm:inline" />
          <input
            id="destination-input"
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Search destinations"
            className="w-full text-sm font-medium text-[#222222] placeholder:text-gray-400 bg-transparent focus:outline-none truncate"
          />
          {destination && (
            <button
              type="button"
              onClick={() => setDestination("")}
              className="p-1 text-gray-400 hover:text-black rounded-full"
              aria-label="Clear destination"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Check In Date */}
      <div className="px-4 py-2 flex flex-col justify-center w-full md:w-auto md:min-w-[130px]">
        <label htmlFor="checkin-input" className="text-[11px] font-bold tracking-wider text-[#222222] uppercase">
          Check in
        </label>
        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0 hidden sm:inline" />
          <input
            id="checkin-input"
            type="date"
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            className="text-sm font-medium text-[#222222] bg-transparent focus:outline-none cursor-pointer"
          />
        </div>
      </div>

      {/* Check Out Date */}
      <div className="px-4 py-2 flex flex-col justify-center w-full md:w-auto md:min-w-[130px]">
        <label htmlFor="checkout-input" className="text-[11px] font-bold tracking-wider text-[#222222] uppercase">
          Check out
        </label>
        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0 hidden sm:inline" />
          <input
            id="checkout-input"
            type="date"
            value={checkOut}
            min={checkIn || undefined}
            onChange={(e) => setCheckOut(e.target.value)}
            className="text-sm font-medium text-[#222222] bg-transparent focus:outline-none cursor-pointer"
          />
        </div>
      </div>

      {/* Guests Selector & Submit Button */}
      <div className="flex-1 px-4 py-2 flex items-center justify-between relative" ref={guestDropdownRef}>
        <div
          className="flex-1 cursor-pointer select-none"
          onClick={() => setIsGuestOpen((prev) => !prev)}
        >
          <span className="block text-[11px] font-bold tracking-wider text-[#222222] uppercase">
            Who
          </span>
          <div className="flex items-center gap-1.5 text-sm font-medium text-[#222222] truncate">
            <Users className="w-3.5 h-3.5 text-gray-400 shrink-0 hidden sm:inline" />
            <span className={totalGuests > 0 ? "text-[#222222]" : "text-gray-400"}>
              {guestSummary}
            </span>
          </div>
        </div>

        {/* Guest Dropdown */}
        {isGuestOpen && (
          <div className="absolute top-full right-0 mt-3 w-80 bg-white rounded-3xl shadow-xl border border-gray-100 p-6 z-50 space-y-4">
            {/* Adults */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[#222222]">Adults</p>
                <p className="text-xs text-[#717171]">Age 13 or above</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={adults <= 1}
                  onClick={() => setAdults((a) => Math.max(1, a - 1))}
                  className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-500 hover:border-black hover:text-black disabled:opacity-30 disabled:hover:border-gray-300 disabled:hover:text-gray-500"
                  aria-label="Decrease adults"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="w-4 text-center text-sm font-semibold">{adults}</span>
                <button
                  type="button"
                  disabled={adults >= 16}
                  onClick={() => setAdults((a) => Math.min(16, a + 1))}
                  className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-500 hover:border-black hover:text-black disabled:opacity-30"
                  aria-label="Increase adults"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Children */}
            <div className="flex items-center justify-between border-t border-gray-100 pt-3">
              <div>
                <p className="text-sm font-semibold text-[#222222]">Children</p>
                <p className="text-xs text-[#717171]">Ages 2–12</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={children <= 0}
                  onClick={() => setChildren((c) => Math.max(0, c - 1))}
                  className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-500 hover:border-black hover:text-black disabled:opacity-30"
                  aria-label="Decrease children"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="w-4 text-center text-sm font-semibold">{children}</span>
                <button
                  type="button"
                  disabled={children >= 10}
                  onClick={() => setChildren((c) => Math.min(10, c + 1))}
                  className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-500 hover:border-black hover:text-black disabled:opacity-30"
                  aria-label="Increase children"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Infants */}
            <div className="flex items-center justify-between border-t border-gray-100 pt-3">
              <div>
                <p className="text-sm font-semibold text-[#222222]">Infants</p>
                <p className="text-xs text-[#717171]">Under 2</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={infants <= 0}
                  onClick={() => setInfants((i) => Math.max(0, i - 1))}
                  className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-500 hover:border-black hover:text-black disabled:opacity-30"
                  aria-label="Decrease infants"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="w-4 text-center text-sm font-semibold">{infants}</span>
                <button
                  type="button"
                  disabled={infants >= 5}
                  onClick={() => setInfants((i) => Math.min(5, i + 1))}
                  className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-500 hover:border-black hover:text-black disabled:opacity-30"
                  aria-label="Increase infants"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Pets */}
            <div className="flex items-center justify-between border-t border-gray-100 pt-3">
              <div>
                <p className="text-sm font-semibold text-[#222222]">Pets</p>
                <p className="text-xs text-[#717171]">Service animals allowed</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={pets <= 0}
                  onClick={() => setPets((p) => Math.max(0, p - 1))}
                  className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-500 hover:border-black hover:text-black disabled:opacity-30"
                  aria-label="Decrease pets"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="w-4 text-center text-sm font-semibold">{pets}</span>
                <button
                  type="button"
                  disabled={pets >= 3}
                  onClick={() => setPets((p) => Math.min(3, p + 1))}
                  className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-500 hover:border-black hover:text-black disabled:opacity-30"
                  aria-label="Increase pets"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Submit Search Button */}
        <button
          type="submit"
          className="bg-[#FF385C] hover:bg-[#E00B41] text-white font-semibold rounded-full px-5 py-3 flex items-center gap-2 transition-colors shrink-0 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#FF385C] focus:ring-offset-2 ml-2"
        >
          <Search className="w-4 h-4 stroke-[2.5]" />
          <span className="text-sm hidden sm:inline">Search</span>
        </button>
      </div>
    </form>
  );
}
