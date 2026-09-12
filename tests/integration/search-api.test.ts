import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { GET as searchRoute } from "@/app/api/search/route";

describe("Stage 2 Search API: GET /api/search Integration Tests", () => {
  it("returns 200 with standard SearchResponse schema and pagination metadata", async () => {
    const req = new NextRequest("http://localhost:3000/api/search?page=1&limit=10");
    const res = await searchRoute(req);

    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body).toHaveProperty("data");
    expect(body).toHaveProperty("pagination");
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.pagination).toMatchObject({
      page: 1,
      limit: 10,
    });
    expect(typeof body.pagination.total).toBe("number");
    expect(typeof body.pagination.totalPages).toBe("number");
  });

  it("filters listings by destination matching real database records", async () => {
    // 1. Existing seeded Aspen listing
    const matchReq = new NextRequest("http://localhost:3000/api/search?destination=Aspen");
    const matchRes = await searchRoute(matchReq);
    expect(matchRes.status).toBe(200);
    const matchBody = await matchRes.json();
    expect(matchBody.data.length).toBeGreaterThan(0);
    expect(matchBody.data[0].city).toBe("Aspen");

    // 2. Non-existent destination
    const noMatchReq = new NextRequest("http://localhost:3000/api/search?destination=NonExistentDestination999");
    const noMatchRes = await searchRoute(noMatchReq);
    expect(noMatchRes.status).toBe(200);
    const noMatchBody = await noMatchRes.json();
    expect(noMatchBody.data.length).toBe(0);
    expect(noMatchBody.pagination.total).toBe(0);
  });

  it("filters listings by price range (minPrice and maxPrice)", async () => {
    // Aspen listing is $650 / night
    // Query $500 - $700 should include it
    const insideReq = new NextRequest("http://localhost:3000/api/search?minPrice=500&maxPrice=700");
    const insideRes = await searchRoute(insideReq);
    const insideBody = await insideRes.json();
    expect(insideBody.data.length).toBeGreaterThan(0);
    expect(insideBody.data[0].pricePerNight).toBe(650);

    // Query Aspen with minPrice $800 should exclude it
    const outsideReq = new NextRequest("http://localhost:3000/api/search?destination=Aspen&minPrice=800");
    const outsideRes = await searchRoute(outsideReq);
    const outsideBody = await outsideRes.json();
    expect(outsideBody.data.length).toBe(0);
  });

  it("filters listings by guest capacity (adults + children)", async () => {
    // Aspen listing capacity is 8 guests
    // Query 4 adults should include it
    const validReq = new NextRequest("http://localhost:3000/api/search?destination=Aspen&adults=4&children=2");
    const validRes = await searchRoute(validReq);
    const validBody = await validRes.json();
    expect(validBody.data.length).toBeGreaterThan(0);

    // Query 12 guests should exclude it
    const excessiveReq = new NextRequest("http://localhost:3000/api/search?adults=10&children=4");
    const excessiveRes = await searchRoute(excessiveReq);
    const excessiveBody = await excessiveRes.json();
    expect(excessiveBody.data.length).toBe(0);
  });

  it("filters listings by property type", async () => {
    // "Entire villa" in DB
    const matchReq = new NextRequest("http://localhost:3000/api/search?propertyType=villa");
    const matchRes = await searchRoute(matchReq);
    const matchBody = await matchRes.json();
    expect(matchBody.data.length).toBeGreaterThan(0);

    // "Treehouse" not in DB
    const noMatchReq = new NextRequest("http://localhost:3000/api/search?propertyType=Treehouse");
    const noMatchRes = await searchRoute(noMatchReq);
    const noMatchBody = await noMatchRes.json();
    expect(noMatchBody.data.length).toBe(0);
  });

  it("enforces AND semantics for multi-amenities filtering", async () => {
    // Both wifi and pool exist on Aspen listing
    const bothReq = new NextRequest("http://localhost:3000/api/search?amenities=wifi,pool");
    const bothRes = await searchRoute(bothReq);
    const bothBody = await bothRes.json();
    expect(bothBody.data.length).toBeGreaterThan(0);

    // Including an amenity not attached to the listing must return 0
    const missingReq = new NextRequest("http://localhost:3000/api/search?amenities=wifi,pool,nonexistent_amenity_xyz");
    const missingRes = await searchRoute(missingReq);
    const missingBody = await missingRes.json();
    expect(missingBody.data.length).toBe(0);
  });

  it("rejects malicious or unsupported sorting parameters with 422", async () => {
    const maliciousReq = new NextRequest(
      "http://localhost:3000/api/search?sortBy=users.password%20DESC;--"
    );
    const res = await searchRoute(maliciousReq);
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects contradictory price bounds (maxPrice < minPrice) with 422", async () => {
    const invalidReq = new NextRequest("http://localhost:3000/api/search?minPrice=1000&maxPrice=200");
    const res = await searchRoute(invalidReq);
    expect(res.status).toBe(422);
  });

  it("rejects excessive pagination limits exceeding 50 with 422", async () => {
    const excessiveLimitReq = new NextRequest("http://localhost:3000/api/search?limit=250");
    const res = await searchRoute(excessiveLimitReq);
    expect(res.status).toBe(422);
  });

  it("never exposes sensitive internal database or host credentials in search cards", async () => {
    const req = new NextRequest("http://localhost:3000/api/search");
    const res = await searchRoute(req);
    const body = await res.json();

    if (body.data.length > 0) {
      const card = body.data[0];
      expect(card).not.toHaveProperty("host_id");
      expect(card).not.toHaveProperty("service_role");
      expect(card).not.toHaveProperty("phone");
      expect(card).not.toHaveProperty("email");
      expect(card).not.toHaveProperty("audit_logs");
      expect(card).not.toHaveProperty("payments");
      expect(card).toHaveProperty("id");
      expect(card).toHaveProperty("title");
      expect(card).toHaveProperty("pricePerNight");
      expect(card).toHaveProperty("city");
      expect(card).toHaveProperty("rating");
    }
  });
});
