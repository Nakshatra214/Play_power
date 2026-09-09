import { redirect } from "next/navigation";
import { Metadata } from "next";
import { requireHost, AuthError } from "@/lib/auth/server";
import { getHostListings } from "@/lib/data/host-listings";
import { HostDashboardClient } from "./HostDashboardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Host Dashboard - Airbnb",
  description: "Manage your Airbnb listings, drafts, photos, and published properties.",
};

export default async function HostDashboardPage() {
  let profile;
  try {
    profile = await requireHost();
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      if (err.statusCode === 401) {
        redirect("/login?redirect=/host");
      }
      if (err.statusCode === 403) {
        redirect("/become-host");
      }
    }
    redirect("/login?redirect=/host");
  }

  const listings = await getHostListings(profile.id);

  return (
    <HostDashboardClient
      initialListings={listings}
      hostName={profile.fullName || "Host"}
    />
  );
}
