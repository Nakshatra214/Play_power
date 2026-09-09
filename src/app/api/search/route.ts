import { NextRequest, NextResponse } from "next/server";
import { searchParamsSchema, formatZodError } from "@/lib/validation/schemas";
import { searchListings } from "@/lib/data/search";
import { searchRateLimiter } from "@/lib/security/rate-limiter";

export async function GET(request: NextRequest) {
  try {
    // 1. Rate limiting (60 search requests per minute per IP)
    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "anonymous-searcher";

    const rateLimit = await searchRateLimiter.check(`search:${clientIp}`, 60, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many search requests. Please slow down and try again.",
          },
        },
        {
          status: 429,
          headers: {
            "Retry-After": Math.ceil(rateLimit.resetMs / 1000).toString(),
          },
        }
      );
    }

    // 2. Parse query parameters
    const queryObj: Record<string, string> = {};
    request.nextUrl.searchParams.forEach((val, key) => {
      queryObj[key] = val;
    });

    const parsed = searchParamsSchema.safeParse(queryObj);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: formatZodError(parsed.error),
        },
        { status: 422 }
      );
    }

    // 3. Perform authoritative database search
    const results = await searchListings(parsed.data);

    return NextResponse.json(results, { status: 200 });
  } catch (err) {
    console.error("Search API internal error:", err);
    return NextResponse.json(
      {
        error: {
          code: "SEARCH_FAILED",
          message: "An unexpected error occurred while searching listings.",
        },
      },
      { status: 500 }
    );
  }
}
