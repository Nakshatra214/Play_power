import { describe, it, expect } from "vitest";
import { searchParamsSchema } from "@/lib/validation/schemas";

describe("Stage 2 Search Validation: searchParamsSchema", () => {
  it("applies sensible defaults when given empty search query", () => {
    const result = searchParamsSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.adults).toBe(1);
      expect(result.data.children).toBe(0);
      expect(result.data.infants).toBe(0);
      expect(result.data.pets).toBe(0);
      expect(result.data.page).toBe(1);
      expect(result.data.limit).toBe(20);
      expect(result.data.sortBy).toBe("recommended");
      expect(result.data.amenities).toEqual([]);
    }
  });

  it("coerces and validates numeric string query parameters", () => {
    const result = searchParamsSchema.safeParse({
      adults: "3",
      children: "2",
      minPrice: "150",
      maxPrice: "850",
      page: "2",
      limit: "15",
      bedrooms: "2",
      beds: "3",
      bathrooms: "2.5",
      rating: "4.8",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.adults).toBe(3);
      expect(result.data.children).toBe(2);
      expect(result.data.minPrice).toBe(150);
      expect(result.data.maxPrice).toBe(850);
      expect(result.data.page).toBe(2);
      expect(result.data.limit).toBe(15);
      expect(result.data.bedrooms).toBe(2);
      expect(result.data.beds).toBe(3);
      expect(result.data.bathrooms).toBe(2.5);
      expect(result.data.rating).toBe(4.8);
    }
  });

  it("normalizes comma-separated amenities into clean lowercase array", () => {
    const result = searchParamsSchema.safeParse({
      amenities: "Wifi, Pool, HOT_TUB ",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.amenities).toEqual(["wifi", "pool", "hot_tub"]);
    }
  });

  it("rejects invalid date sequence where check-out is before check-in", () => {
    const result = searchParamsSchema.safeParse({
      checkIn: "2026-10-15",
      checkOut: "2026-10-10",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.includes("checkOut"));
      expect(issue?.message).toMatch(/after check-in date/i);
    }
  });

  it("rejects maxPrice less than minPrice", () => {
    const result = searchParamsSchema.safeParse({
      minPrice: "500",
      maxPrice: "200",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.includes("maxPrice"));
      expect(issue?.message).toMatch(/less than minimum price/i);
    }
  });

  it("rejects unknown sort option not in allowlist", () => {
    const result = searchParamsSchema.safeParse({
      sortBy: "arbitrary_column_sql_injection; DROP TABLE listings; --",
    });

    expect(result.success).toBe(false);
  });

  it("rejects invalid adults count under 1", () => {
    const result = searchParamsSchema.safeParse({
      adults: "0",
    });

    expect(result.success).toBe(false);
  });

  it("rejects excessive limit beyond 50", () => {
    const result = searchParamsSchema.safeParse({
      limit: "1000",
    });

    expect(result.success).toBe(false);
  });

  it("rejects negative price values", () => {
    const result = searchParamsSchema.safeParse({
      minPrice: "-50",
    });

    expect(result.success).toBe(false);
  });
});
