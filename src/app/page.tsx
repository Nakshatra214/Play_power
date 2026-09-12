import { Suspense } from "react";
import { Metadata } from "next";
import { getListingById } from "@/lib/data/listing";
import { ListingClientView } from "@/components/listing/ListingClientView";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const listing = await getListingById("b0000000-0000-0000-0000-000000000001");
  return {
    title: `${listing.title} - Villas for Rent in ${listing.city}, ${listing.state}`,
    description: listing.description.slice(0, 160),
    openGraph: {
      title: listing.title,
      description: listing.description.slice(0, 160),
      images: [listing.photos[0]?.storagePath || ""],
    },
  };
}

export default async function ListingPage() {
  const listing = await getListingById("b0000000-0000-0000-0000-000000000001");

  return (
    <Suspense fallback={<ListingLoadingSkeleton />}>
      <ListingClientView listing={listing} />
    </Suspense>
  );
}

function ListingLoadingSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-6 py-8 animate-pulse space-y-6">
      <div className="h-8 bg-gray-200 rounded w-2/3" />
      <div className="h-4 bg-gray-200 rounded w-1/3" />
      <div className="h-[460px] bg-gray-200 rounded-2xl w-full" />
      <div className="grid grid-cols-3 gap-16">
        <div className="col-span-2 space-y-4">
          <div className="h-6 bg-gray-200 rounded w-1/2" />
          <div className="h-24 bg-gray-200 rounded w-full" />
        </div>
        <div className="col-span-1">
          <div className="h-80 bg-gray-200 rounded-2xl w-full" />
        </div>
      </div>
    </div>
  );
}
