import { redirect } from "next/navigation";
import { Metadata } from "next";
import { requireUser, AuthError } from "@/lib/auth/server";
import { getGuestBookings } from "@/lib/data/bookings";
import { TripsClient } from "./TripsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your Trips - Airbnb",
  description: "View and manage your upcoming, past, and cancelled reservations.",
};

export default async function TripsPage() {
  let user;
  try {
    user = await requireUser();
  } catch (err: unknown) {
    if (err instanceof AuthError && err.statusCode === 401) {
      redirect("/login?redirect=/trips");
    }
    redirect("/login?redirect=/trips");
  }

  const initialBookings = await getGuestBookings(user.id, "all");

  return <TripsClient initialBookings={initialBookings} />;
}
