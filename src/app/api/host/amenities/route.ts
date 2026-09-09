import { NextResponse } from "next/server";
import { getAvailableAmenities } from "@/lib/data/host-listings";
import { handleHostApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    const amenities = await getAvailableAmenities();
    return NextResponse.json({ data: { amenities } });
  } catch (err: unknown) {
    return handleHostApiError(err, "Failed to load amenities.");
  }
}
