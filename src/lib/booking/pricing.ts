/**
 * Canonical Server-Authoritative Booking Pricing & Date Engine
 * 
 * Master Engineering Rules:
 * - The client is NEVER authoritative for nights, subtotal, fees, or total.
 * - Calendar dates use hotel-style date-only semantics (YYYY-MM-DD).
 * - Date calculation uses UTC calendar days to avoid DST / timezone boundary bugs.
 */

export interface BookingQuoteInput {
  pricePerNight: number;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  cleaningFee?: number | null;
  currency?: string;
}

export interface BookingQuote {
  nights: number;
  pricePerNight: number;
  subtotal: number;
  cleaningFee: number;
  serviceFee: number;
  total: number;
  currency: string;
}

export interface DateValidationResult {
  valid: boolean;
  error?: string;
  nights?: number;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates a hotel-style stay date range.
 * Rules:
 * 1. Must match YYYY-MM-DD
 * 2. Check-in must be valid calendar date
 * 3. Check-out must be valid calendar date
 * 4. Check-in must not be in the past (calendar day comparison against reference date)
 * 5. Check-out must be strictly after check-in (at least 1 night)
 */
export function validateDateRange(
  checkInStr: string,
  checkOutStr: string,
  referenceTodayStr?: string
): DateValidationResult {
  if (!checkInStr || !DATE_REGEX.test(checkInStr)) {
    return { valid: false, error: "Invalid check-in date format. Expected YYYY-MM-DD." };
  }
  if (!checkOutStr || !DATE_REGEX.test(checkOutStr)) {
    return { valid: false, error: "Invalid check-out date format. Expected YYYY-MM-DD." };
  }

  const [y1, m1, d1] = checkInStr.split("-").map(Number);
  const [y2, m2, d2] = checkOutStr.split("-").map(Number);

  const dIn = new Date(Date.UTC(y1, m1 - 1, d1));
  const dOut = new Date(Date.UTC(y2, m2 - 1, d2));

  // Check valid date values (e.g. not February 30)
  if (
    dIn.getUTCFullYear() !== y1 ||
    dIn.getUTCMonth() !== m1 - 1 ||
    dIn.getUTCDate() !== d1
  ) {
    return { valid: false, error: "Check-in date is not a valid calendar date." };
  }

  if (
    dOut.getUTCFullYear() !== y2 ||
    dOut.getUTCMonth() !== m2 - 1 ||
    dOut.getUTCDate() !== d2
  ) {
    return { valid: false, error: "Check-out date is not a valid calendar date." };
  }

  const todayStr = referenceTodayStr || new Date().toISOString().split("T")[0];
  if (checkInStr < todayStr) {
    return { valid: false, error: "Check-in date cannot be in the past." };
  }

  if (checkOutStr <= checkInStr) {
    return { valid: false, error: "Check-out date must be after check-in date." };
  }

  const nights = Math.round((dOut.getTime() - dIn.getTime()) / (1000 * 60 * 60 * 24));
  if (nights < 1) {
    return { valid: false, error: "Reservations must be for at least 1 night." };
  }

  return { valid: true, nights };
}

/**
 * Calculates number of nights between check-in and check-out in UTC calendar days.
 * Throws if invalid or zero/reversed.
 */
export function calculateNights(checkInStr: string, checkOutStr: string): number {
  const result = validateDateRange(checkInStr, checkOutStr, "1970-01-01");
  if (!result.valid || !result.nights) {
    throw new Error(result.error || "Invalid dates for night calculation.");
  }
  return result.nights;
}

/**
 * Calculates canonical server quote.
 * Formula:
 * - subtotal = price_per_night * nights
 * - cleaning_fee = listing cleaning fee or default $100
 * - service_fee = 14% of subtotal rounded to nearest integer
 * - total = subtotal + cleaning_fee + service_fee
 */
export function calculateBookingQuote(input: BookingQuoteInput): BookingQuote {
  const nights = calculateNights(input.checkIn, input.checkOut);
  const pricePerNight = Math.max(0, Math.round(Number(input.pricePerNight) * 100) / 100);
  const subtotal = Math.round(pricePerNight * nights * 100) / 100;

  // Default cleaning fee to $100 if undefined, or use listing's defined fee
  const cleaningFee = input.cleaningFee !== undefined && input.cleaningFee !== null
    ? Math.max(0, Math.round(Number(input.cleaningFee) * 100) / 100)
    : 100;

  // Standard marketplace guest service fee: 14% of subtotal
  const serviceFee = Math.round(subtotal * 0.14 * 100) / 100;
  const total = Math.round((subtotal + cleaningFee + serviceFee) * 100) / 100;

  return {
    nights,
    pricePerNight,
    subtotal,
    cleaningFee,
    serviceFee,
    total,
    currency: input.currency || "USD",
  };
}
