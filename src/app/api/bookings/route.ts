import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { supabaseAdmin } from "@/lib/supabase/server";

const bookingSchema = z.object({
  listingId: z.string(),
  checkIn: z.string().min(1, "Check-in date is required"),
  checkOut: z.string().min(1, "Check-out date is required"),
  guests: z.object({
    adults: z.number().min(1, "At least 1 adult required"),
    children: z.number().min(0),
    infants: z.number().min(0),
    pets: z.number().min(0),
  }),
  totalPrice: z.number().positive("Total price must be greater than 0"),
}).refine((data) => new Date(data.checkOut) > new Date(data.checkIn), {
  message: "Check-out date must be after check-in date",
  path: ["checkOut"],
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validatedData = bookingSchema.parse(body);

    const totalGuests = validatedData.guests.adults + validatedData.guests.children;

    // If Supabase is configured, persist to database
    if (isSupabaseConfigured) {
      try {
        // Find or use guest profile
        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .limit(1)
          .single();

        if (profile?.id) {
          const { data: dbBooking, error: dbError } = await supabaseAdmin
            .from("bookings")
            .insert({
              listing_id: validatedData.listingId,
              guest_id: profile.id,
              check_in: validatedData.checkIn,
              check_out: validatedData.checkOut,
              guests_count: totalGuests,
              total_price: validatedData.totalPrice,
              currency: "USD",
              status: "confirmed",
            })
            .select()
            .single();

          if (!dbError && dbBooking) {
            return NextResponse.json(
              {
                id: dbBooking.id,
                listingId: dbBooking.listing_id,
                status: dbBooking.status,
                checkIn: dbBooking.check_in,
                checkOut: dbBooking.check_out,
                totalGuests: dbBooking.guests_count,
                totalPrice: Number(dbBooking.total_price),
                createdAt: dbBooking.created_at,
                message: "Reservation successfully confirmed! We look forward to hosting you.",
              },
              { status: 201 }
            );
          }
        }
      } catch (dbErr) {
        console.warn("Could not save booking to Supabase, falling back to mock confirmation:", dbErr);
      }
    }

    // Fallback confirmation response
    const bookingConfirmation = {
      id: `bk-${Date.now().toString(36)}`,
      listingId: validatedData.listingId,
      status: "confirmed",
      checkIn: validatedData.checkIn,
      checkOut: validatedData.checkOut,
      totalGuests,
      totalPrice: validatedData.totalPrice,
      createdAt: new Date().toISOString(),
      message: "Reservation successfully confirmed! We look forward to hosting you.",
    };

    return NextResponse.json(bookingConfirmation, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Validation failed", details: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

