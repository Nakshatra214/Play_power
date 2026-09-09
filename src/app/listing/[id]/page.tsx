import { Suspense } from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getListingById } from "@/lib/data/listing";
import { ListingClientView } from "@/components/listing/ListingClientView";

interface ListingDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ListingDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  try {
    const listing = await getListingById(id);
    return {
      title: `${listing.title} - ${listing.propertyType} in ${listing.city}, ${listing.state || listing.country}`,
      description: listing.description.slice(0, 160),
      openGraph: {
        title: listing.title,
        description: listing.description.slice(0, 160),
        images: [listing.photos[0]?.storagePath || ""],
      },
    };
  } catch {
    return {
      title: "Listing Not Found - Airbnb",
    };
  }
}

export default async function ListingDetailPage({ params }: ListingDetailPageProps) {
  const { id } = await params;
  let listing;
  try {
    listing = await getListingById(id);
  } catch {
    notFound();
  }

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
