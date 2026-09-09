import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth/server";
import { ListingNotReadyError } from "@/lib/data/host-listings";

export function handleHostApiError(err: unknown, fallbackMessage = "An unexpected error occurred.") {
  if (err instanceof ListingNotReadyError) {
    return NextResponse.json(
      {
        error: {
          code: "LISTING_NOT_READY",
          message: err.message,
          fields: err.fields,
          missingFields: err.missingFields,
        },
      },
      { status: 422 }
    );
  }

  if (err instanceof AuthError) {
    return NextResponse.json(
      { error: { code: err.code || "UNAUTHORIZED", message: err.message } },
      { status: err.statusCode }
    );
  }

  console.error("API error:", err);
  const message = err instanceof Error ? err.message : fallbackMessage;
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message } },
    { status: 500 }
  );
}
