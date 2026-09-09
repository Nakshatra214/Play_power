import { redirect, notFound } from "next/navigation";
import { Metadata } from "next";
import { requireHost, AuthError } from "@/lib/auth/server";
import { getHostListingById, getAvailableAmenities } from "@/lib/data/host-listings";
import { EditListingClient } from "./EditListingClient";

interface EditListingPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: EditListingPageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Edit Listing [${id}] - Host Dashboard`,
    description: "Edit your listing details, photos, amenities, and nightly pricing.",
  };
}

export default async function EditListingPage({ params }: EditListingPageProps) {
  const { id } = await params;

  let profile;
  try {
    profile = await requireHost();
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      if (err.statusCode === 401) {
        redirect(`/login?redirect=/host/listings/${id}/edit`);
      }
      if (err.statusCode === 403) {
        redirect("/become-host");
      }
    }
    redirect(`/login?redirect=/host/listings/${id}/edit`);
  }

  let listing;
  try {
    listing = await getHostListingById(id, profile.id);
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      if (err.statusCode === 404) notFound();
      if (err.statusCode === 403) redirect("/host");
    }
    notFound();
  }

  const amenities = await getAvailableAmenities();

  return (
    <EditListingClient
      initialListing={listing}
      availableAmenities={amenities}
    />
  );
}
