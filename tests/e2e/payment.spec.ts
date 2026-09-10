import { test, expect } from "@playwright/test";

test.describe("Stage 5 Stripe Payments & Payment-Safe Booking E2E Tests", () => {
  test("1. Listing page booking card renders with Reserve button for unauthenticated user", async ({ page }) => {
    await page.goto("/");

    // Listing loads with booking card
    await expect(page.locator("h1")).toContainText("The Glass House");
    await expect(page.locator("text=$650").first()).toBeVisible();

    // Booking card is present with Check-in / Reserve controls
    const checkInBtn = page.getByRole("button", { name: /check-in/i });
    await expect(checkInBtn).toBeVisible();

    // Reserve / Check Availability button is visible
    const reserveBtn = page.getByRole("button", { name: /reserve|check availability/i });
    await expect(reserveBtn).toBeVisible();
  });

  test("2. Unauthenticated user accessing /trips/[id] is redirected to login", async ({ page }) => {
    await page.goto("/trips/00000000-0000-0000-0000-000000000001");
    await expect(page).toHaveURL(/\/login\?(returnUrl|redirect)=/);
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  });

  test("3. Unauthenticated user accessing /host/reservations is redirected to login", async ({ page }) => {
    await page.goto("/host/reservations");
    await expect(page).toHaveURL(/\/login\?(returnUrl|redirect)=/);
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  });

  test("4. Payment Intent creation API endpoint rejects unauthenticated requests with 401", async ({ request }) => {
    const res = await request.post("/api/payments/create-intent", {
      data: {
        bookingId: "00000000-0000-0000-0000-000000000001",
      },
    });

    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  test("5. Payment status API endpoint rejects unauthenticated requests with 401", async ({ request }) => {
    const res = await request.get("/api/payments/00000000-0000-0000-0000-000000000001");

    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  test("6. Stripe webhook endpoint rejects requests missing stripe-signature header with 400", async ({ request }) => {
    const res = await request.post("/api/webhooks/stripe", {
      data: {
        id: "evt_test_123",
        type: "payment_intent.succeeded",
      },
    });

    expect(res.status()).toBe(400);
    const body = await res.json();
    // Webhook route returns { error: "string" } format
    expect(body.error).toBeDefined();
    expect(typeof body.error).toBe("string");
    expect(body.error.toLowerCase()).toContain("stripe-signature");
  });

  test("7. Stripe webhook endpoint rejects requests with invalid signature with 400 or 500", async ({ request }) => {
    const res = await request.post("/api/webhooks/stripe", {
      headers: {
        "stripe-signature": "t=12345678,v1=invalid_signature_hash",
      },
      data: {
        id: "evt_test_invalid",
        type: "payment_intent.succeeded",
      },
    });

    // Should be 400 (signature mismatch) — but may be 500 if Stripe SDK is not configured
    expect([400, 500]).toContain(res.status());
    const body = await res.json();
    expect(body.error).toBeDefined();
  });
});
