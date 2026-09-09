import { redirect, notFound } from "next/navigation";
import { Metadata } from "next";
import { requireUser, AuthError } from "@/lib/auth/server";
import { getBookingDetail, BookingError } from "@/lib/data/bookings";
import { TripDetailClient } from "./TripDetailClient";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Reservation Details - Airbnb`,
    description: `View details and manage your booking #${id}.`,
  };
}

export default async function TripDetailPage({ params }: PageProps) {
  let user;
  try {
    user = await requireUser();
  } catch (err: unknown) {
    if (err instanceof AuthError && err.statusCode === 401) {
      const { id } = await params;
      redirect(`/login?redirect=/trips/${id}`);
    }
    redirect("/login?redirect=/trips");
  }

  const { id } = await params;

  let booking;
  try {
    booking = await getBookingDetail(id, user.id);
  } catch (err: unknown) {
    if (err instanceof BookingError) {
      if (err.statusCode === 404 || err.statusCode === 403) {
        notFound();
      }
    }
    notFound();
  }

  if (!booking) {
    notFound();
  }

  return <TripDetailClient initialBooking={booking} currentUserId={user.id} />;
}
