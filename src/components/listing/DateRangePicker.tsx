"use client";

import { useState } from "react";
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  isBefore,
  isWithinInterval,
  startOfToday,
  getDay,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface DateRangePickerProps {
  checkIn: Date | null;
  checkOut: Date | null;
  onChange: (checkIn: Date | null, checkOut: Date | null) => void;
  unavailableRanges?: { checkIn: string; checkOut: string }[];
}

export function DateRangePicker({
  checkIn,
  checkOut,
  onChange,
  unavailableRanges = [],
}: DateRangePickerProps) {
  const [currentMonth, setCurrentMonth] = useState(startOfToday());
  const today = startOfToday();

  const nextMonth = addMonths(currentMonth, 1);

  const isDateUnavailable = (day: Date) => {
    if (isBefore(day, today)) return true;
    if (!unavailableRanges || unavailableRanges.length === 0) return false;
    const dayStr = format(day, "yyyy-MM-dd");
    return unavailableRanges.some(
      (range) => dayStr >= range.checkIn && dayStr < range.checkOut
    );
  };

  const hasBlockedBetween = (start: Date, end: Date) => {
    const days = eachDayOfInterval({ start, end });
    return days.slice(0, -1).some((d) => isDateUnavailable(d));
  };

  const handleDateClick = (day: Date) => {
    if (isDateUnavailable(day)) return;

    if (!checkIn || (checkIn && checkOut)) {
      onChange(day, null);
    } else if (checkIn && !checkOut) {
      if (isBefore(day, checkIn)) {
        onChange(day, null);
      } else if (isSameDay(day, checkIn)) {
        // Same day clicked, reset
        onChange(null, null);
      } else if (hasBlockedBetween(checkIn, day)) {
        // Range crosses a booked interval, start new range from this day
        onChange(day, null);
      } else {
        onChange(checkIn, day);
      }
    }
  };

  const renderMonth = (monthDate: Date) => {
    const monthStart = startOfMonth(monthDate);
    const monthEnd = endOfMonth(monthDate);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
    const startDayOfWeek = getDay(monthStart); // 0 is Sunday

    return (
      <div className="w-full">
        <div className="text-center font-semibold text-base text-[#222222] mb-4">
          {format(monthDate, "MMMM yyyy")}
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[#717171] mb-2">
          <span>Su</span>
          <span>Mo</span>
          <span>Tu</span>
          <span>We</span>
          <span>Th</span>
          <span>Fr</span>
          <span>Sa</span>
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-1">
          {/* Empty cells before month start */}
          {Array.from({ length: startDayOfWeek }).map((_, i) => (
            <div key={`empty-${i}`} className="h-10" />
          ))}

          {days.map((day) => {
            const isBlocked = isDateUnavailable(day);
            const isSelectedCheckIn = checkIn && isSameDay(day, checkIn);
            const isSelectedCheckOut = checkOut && isSameDay(day, checkOut);
            const isInRange =
              checkIn && checkOut && isWithinInterval(day, { start: checkIn, end: checkOut });

            return (
              <button
                key={day.toISOString()}
                onClick={() => handleDateClick(day)}
                disabled={isBlocked}
                className={cn(
                  "h-10 w-full flex items-center justify-center text-sm font-medium transition-all relative",
                  isBlocked && "text-gray-300 line-through cursor-not-allowed",
                  !isBlocked && "hover:border hover:border-black rounded-full text-[#222222]",
                  isInRange && !isSelectedCheckIn && !isSelectedCheckOut && "bg-[#F7F7F7] rounded-none",
                  (isSelectedCheckIn || isSelectedCheckOut) &&
                    "bg-[#222222] text-white rounded-full font-semibold z-10 hover:bg-black",
                  isSelectedCheckIn && checkOut && "rounded-r-none",
                  isSelectedCheckOut && checkIn && "rounded-l-none"
                )}
                aria-label={format(day, "PPPP")}
              >
                {format(day, "d")}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full">
      {/* Navigation Controls */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          disabled={isBefore(currentMonth, today)}
          className="p-2 rounded-full hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          aria-label="Previous month"
        >
          <ChevronLeft className="w-5 h-5 text-[#222222]" />
        </button>

        <div className="text-xs text-[#717171]">
          {checkIn && checkOut ? (
            <span>
              {format(checkIn, "MMM d, yyyy")} - {format(checkOut, "MMM d, yyyy")}
            </span>
          ) : checkIn ? (
            <span>Select check-out date</span>
          ) : (
            <span>Select check-in date</span>
          )}
        </div>

        <button
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          className="p-2 rounded-full hover:bg-gray-100 transition-colors"
          aria-label="Next month"
        >
          <ChevronRight className="w-5 h-5 text-[#222222]" />
        </button>
      </div>

      {/* 2 Months side by side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {renderMonth(currentMonth)}
        {renderMonth(nextMonth)}
      </div>

      {/* Clear dates button */}
      {(checkIn || checkOut) && (
        <div className="flex justify-end mt-4">
          <button
            onClick={() => onChange(null, null)}
            className="text-xs font-semibold underline text-[#222222] hover:text-black py-1 px-2"
          >
            Clear dates
          </button>
        </div>
      )}
    </div>
  );
}
