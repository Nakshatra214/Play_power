import { Metadata } from "next";
import { searchParamsSchema } from "@/lib/validation/schemas";
import { searchListings } from "@/lib/data/search";
import { HomePageClient } from "./HomePageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Airbnb | Vacation rentals, cabins, beach houses & more",
  description:
    "Find vacation rentals, cabins, beach houses, unique homes and experiences around the world — all made possible by hosts on Airbnb.",
};

export default async function HomePage() {
  const searchInput = searchParamsSchema.parse({});
  const { data: allListings } = await searchListings(searchInput);

  // The Glass House listing should NOT appear on the home page feed
  const listings = (allListings || []).filter(
    (l) =>
      l.id !== "b0000000-0000-0000-0000-000000000001" &&
      !l.title.toLowerCase().includes("glass house")
  );

  return <HomePageClient listings={listings} />;
}
