import { describe, it, expect } from "vitest";
import { POST as handleBooking } from "@/app/api/bookings/route";
import { POST as handleLogin } from "@/app/api/auth/login/route";
import { POST as handleSignup } from "@/app/api/auth/signup/route";
import { GET as handleMe } from "@/app/api/auth/me/route";

describe("Stage 1 Security: API Authentication & Identity Enforcement", () => {
  it("POST /api/bookings: Rejects unauthenticated reservation request with 401", async () => {
    const payload = {
      listingId: "b0000000-0000-0000-0000-000000000001",
      checkIn: "2026-10-01",
      checkOut: "2026-10-05",
      guests: { adults: 2, children: 0, infants: 0, pets: 0 },
      // Attempt to inject client-controlled fake identities or prices
      guest_id: "fake-client-guest-id",
      totalPrice: 10,
    };

    const request = new Request("http://localhost:3000/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const response = await handleBooking(request);
    expect(response.status).toBe(401);

    const body = await response.json();
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe("UNAUTHORIZED");
    expect(body.error.message).toContain("Authentication required");

    // Verify NO fake booking confirmation is returned
    expect(body.id).toBeUndefined();
    expect(body.status).toBeUndefined();
  });

  it("POST /api/bookings: Rejects malformed payload with 400 Bad Request", async () => {
    const request = new Request("http://localhost:3000/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "not-json-content",
    });

    const response = await handleBooking(request);
    // Unauthenticated check runs first or JSON parse fails
    expect([400, 401]).toContain(response.status);
  });

  it("POST /api/auth/login: Rejects invalid credentials with safe 401 error", async () => {
    const request = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "nonexistent-user-12345@test.com",
        password: "wrongPassword123!",
      }),
    });

    const response = await handleLogin(request);
    expect(response.status).toBe(401);

    const body = await response.json();
    expect(body.error.code).toBe("INVALID_CREDENTIALS");
    expect(body.error.message).toBe("Invalid email or password.");
  });

  it("POST /api/auth/signup: Rejects weak passwords (< 8 chars) with 422", async () => {
    const request = new Request("http://localhost:3000/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Test User",
        email: "valid@test.com",
        password: "short",
      }),
    });

    const response = await handleSignup(request);
    expect(response.status).toBe(422);

    const body = await response.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("GET /api/auth/me: Returns unauthenticated state safely", async () => {
    const response = await handleMe();
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.authenticated).toBe(false);
    expect(body.user).toBeNull();
    expect(body.profile).toBeNull();
  });
});
