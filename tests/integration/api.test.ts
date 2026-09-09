import { describe, it, expect } from "vitest";
import { GET as getListing } from "@/app/api/listing/route";
import { GET as getHealth } from "@/app/api/health/route";

describe("Smoke Tests: API Integration Endpoints", () => {
  it("9. Existing listing API responds correctly with live data", async () => {
    const request = new Request("http://localhost:3000/api/listing?id=b0000000-0000-0000-0000-000000000001");
    const response = await getListing(request);
    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.id).toBe("b0000000-0000-0000-0000-000000000001");
    expect(data.title).toContain("Glass House");
    expect(data.propertyType).toBe("Entire villa");
    expect(data.city).toBe("Aspen");
    expect(Array.isArray(data.photos)).toBe(true);
    expect(data.photos.length).toBeGreaterThanOrEqual(5);
    expect(Array.isArray(data.amenities)).toBe(true);
    expect(data.amenities.length).toBeGreaterThanOrEqual(1);
    expect(data.host).toBeDefined();
    expect(data.host.name).toBeDefined();
  });

  it("10. Health endpoint reports healthy database connection", async () => {
    const response = await getHealth();
    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.status).toBe("healthy");
    expect(data.connected).toBe(true);
    expect(data.provider).toBe("Supabase PostgreSQL");
    expect(data.latencyMs).toBeTypeOf("number");
    expect(data.verifiedRecord).toBeDefined();
  });
});
