import { redirect } from "next/navigation";
import { Metadata } from "next";
import { requireHost, AuthError } from "@/lib/auth/server";
import { getHostReservations } from "@/lib/data/bookings";
import { HostReservationsClient } from "./HostReservationsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Host Reservations - Airbnb",
  description: "Manage and monitor reservations across your properties.",
};

export default async function HostReservationsPage() {
  let profile;
  try {
    profile = await requireHost();
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      if (err.statusCode === 401) {
        redirect("/login?redirect=/host/reservations");
      }
      if (err.statusCode === 403) {
        redirect("/become-host");
      }
    }
    redirect("/login?redirect=/host/reservations");
  }

  const reservations = await getHostReservations(profile.id);

  return (
    <HostReservationsClient
      initialReservations={reservations}
      hostName={profile.fullName || "Host"}
    />
  );
}
