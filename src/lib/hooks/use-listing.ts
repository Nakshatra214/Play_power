"use client";

import { useQuery } from "@tanstack/react-query";
import { Listing } from "../types";
import { mockListing } from "../mock-data";

export function useListing(initialData?: Listing) {
  return useQuery<Listing>({
    queryKey: ["listing", initialData?.id || "default"],
    queryFn: async () => {
      const res = await fetch(`/api/listing?id=${initialData?.id || "b0000000-0000-0000-0000-000000000001"}`);
      if (!res.ok) {
        throw new Error("Failed to fetch listing");
      }
      return res.json();
    },
    initialData: initialData || mockListing,
  });
}
