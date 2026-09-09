"use client";

import { Minus, Plus } from "lucide-react";
import { BookingGuestCounts } from "@/lib/types";

interface GuestSelectorProps {
  maxGuests: number;
  guests: BookingGuestCounts;
  onChange: (guests: BookingGuestCounts) => void;
  onClose: () => void;
}

export function GuestSelector({ maxGuests, guests, onChange, onClose }: GuestSelectorProps) {
  const totalStandardGuests = guests.adults + guests.children;

  const updateCount = (type: keyof BookingGuestCounts, delta: number) => {
    const current = guests[type];
    const updated = Math.max(0, current + delta);

    if (type === "adults") {
      if (updated < 1) return; // at least 1 adult
      if (updated + guests.children > maxGuests) return;
    }

    if (type === "children") {
      if (guests.adults + updated > maxGuests) return;
    }

    if (type === "infants" && updated > 4) return;
    if (type === "pets" && updated > 2) return;

    onChange({
      ...guests,
      [type]: updated,
    });
  };

  const rows = [
    {
      key: "adults" as const,
      title: "Adults",
      subtitle: "Age 13+",
      count: guests.adults,
      canDecrement: guests.adults > 1,
      canIncrement: totalStandardGuests < maxGuests,
    },
    {
      key: "children" as const,
      title: "Children",
      subtitle: "Ages 2–12",
      count: guests.children,
      canDecrement: guests.children > 0,
      canIncrement: totalStandardGuests < maxGuests,
    },
    {
      key: "infants" as const,
      title: "Infants",
      subtitle: "Under 2",
      count: guests.infants,
      canDecrement: guests.infants > 0,
      canIncrement: guests.infants < 4,
    },
    {
      key: "pets" as const,
      title: "Pets",
      subtitle: "Bringing a service animal?",
      count: guests.pets,
      canDecrement: guests.pets > 0,
      canIncrement: guests.pets < 2,
    },
  ];

  return (
    <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-gray-200 rounded-2xl shadow-xl p-5 z-40 animate-scale-up space-y-5">
      {rows.map((row) => (
        <div key={row.key} className="flex items-center justify-between">
          <div>
            <div className="text-base font-semibold text-[#222222]">{row.title}</div>
            <div className="text-xs text-[#717171]">{row.subtitle}</div>
          </div>

          <div className="flex items-center gap-3">
            {/* Decrement Button */}
            <button
              type="button"
              onClick={() => updateCount(row.key, -1)}
              disabled={!row.canDecrement}
              className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:border-black hover:text-black disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
              aria-label={`Decrease ${row.title}`}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <span className="w-5 text-center font-medium text-sm text-[#222222]">
              {row.count}
            </span>

            {/* Increment Button */}
            <button
              type="button"
              onClick={() => updateCount(row.key, 1)}
              disabled={!row.canIncrement}
              className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:border-black hover:text-black disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
              aria-label={`Increase ${row.title}`}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}

      <div className="pt-2 text-xs text-[#717171] border-t border-gray-100">
        This place has a maximum of {maxGuests} guests, not including infants.
      </div>

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={onClose}
          className="text-sm font-semibold underline text-[#222222] hover:text-black py-1 px-2"
        >
          Close
        </button>
      </div>
    </div>
  );
}
