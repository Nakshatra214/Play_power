import { NextResponse } from "next/server";
import { getListingById } from "@/lib/data/listing";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") || "b0000000-0000-0000-0000-000000000001";
  
  try {
    const listing = await getListingById(id);
    return NextResponse.json(listing);
  } catch (error) {
    console.error("Error fetching listing:", error);
    return NextResponse.json({ error: "Failed to fetch listing" }, { status: 500 });
  }
}
