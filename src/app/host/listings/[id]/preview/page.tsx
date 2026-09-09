import { Suspense } from "react";
import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireHost, assertListingOwnership, AuthError } from "@/lib/auth/server";
import { getListingById } from "@/lib/data/listing";
import { getHostListingById } from "@/lib/data/host-listings";
import { ListingClientView } from "@/components/listing/ListingClientView";
import { HostPreviewBanner } from "./HostPreviewBanner";

interface ListingPreviewPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ListingPreviewPageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `[Preview] Listing ${id} - Host View`,
    description: "Private preview for listing owner.",
  };
}

export default async function ListingPreviewPage({ params }: ListingPreviewPageProps) {
  const { id } = await params;

  let profile;
  try {
    profile = await requireHost();
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      if (err.statusCode === 401) {
        redirect(`/login?redirect=/host/listings/${id}/preview`);
      }
      if (err.statusCode === 403) {
        redirect("/become-host");
      }
    }
    redirect(`/login?redirect=/host/listings/${id}/preview`);
  }

  // Enforce listing ownership: ONLY the owner can preview their draft/listing!
  try {
    await assertListingOwnership(id, profile.id);
  } catch {
    notFound();
  }

  let listing;
  let hostListing;
  try {
    hostListing = await getHostListingById(id, profile.id);
    listing = await getListingById(id, { allowDrafts: true });
  } catch {
    notFound();
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <HostPreviewBanner listingId={id} status={hostListing.status} />
      <Suspense fallback={<div className="p-12 text-center text-sm text-gray-500">Loading preview...</div>}>
        <ListingClientView listing={listing} />
      </Suspense>
    </div>
  );
}
