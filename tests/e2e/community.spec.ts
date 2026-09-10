import { test, expect } from "@playwright/test";

test.describe("Stage 6 E2E Tests: Profiles, Wishlist, Reviews, Messaging & Notifications", () => {
  test("1. Unauthenticated user accessing /profile is redirected to login", async ({ page }) => {
    await page.goto("/profile");
    await expect(page).toHaveURL(/\/login\?(returnUrl|redirect)=/);
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  });

  test("2. Unauthenticated user accessing /wishlist is redirected to login", async ({ page }) => {
    await page.goto("/wishlist");
    await expect(page).toHaveURL(/\/login\?(returnUrl|redirect)=/);
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  });

  test("3. Unauthenticated user accessing /messages is redirected to login", async ({ page }) => {
    await page.goto("/messages");
    await expect(page).toHaveURL(/\/login\?(returnUrl|redirect)=/);
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  });

  test("4. Listing detail page displays favorite button and reviews section", async ({ page }) => {
    await page.goto("/");

    // Click on Save/Wishlist button in header if present
    const saveBtn = page.getByRole("button", { name: /save/i }).first();
    await expect(saveBtn).toBeVisible();

    // Reviews section should be visible with rating score
    const reviewsHeading = page.locator("#reviews");
    await expect(reviewsHeading).toBeVisible();

    // Contact host button in host section
    const contactHostBtn = page.getByRole("button", { name: /contact host/i });
    await expect(contactHostBtn).toBeVisible();
  });

  test("5. Public Reviews API returns 200 with aggregate metrics", async ({ request }) => {
    // Get listings to find a valid listing id
    const listingsRes = await request.get("/api/search");
    expect(listingsRes.ok()).toBe(true);
    const searchData = await listingsRes.json();
    const listings = searchData.data || searchData.listings || [];
    expect(listings.length).toBeGreaterThan(0);

    const testListingId = listings[0].id;

    // Fetch reviews
    const reviewsRes = await request.get(`/api/listings/${testListingId}/reviews`);
    expect(reviewsRes.status()).toBe(200);
    const data = await reviewsRes.json();
    expect(Array.isArray(data.reviews)).toBe(true);
    expect(typeof data.averageRating).toBe("number");
    expect(typeof data.totalCount).toBe("number");
  });

  test("6. Stage 6 mutation APIs reject unauthenticated requests with 401", async ({ request }) => {
    const dummyUUID = "00000000-0000-4000-8000-000000000001";

    // Wishlist
    const wishRes = await request.post("/api/wishlist", {
      data: { listingId: dummyUUID },
    });
    expect(wishRes.status()).toBe(401);

    // Profile
    const profRes = await request.patch("/api/profile", {
      data: { displayName: "Hacker" },
    });
    expect(profRes.status()).toBe(401);

    // Conversation
    const convRes = await request.post("/api/conversations", {
      data: { listingId: dummyUUID, initialMessage: "Hi" },
    });
    expect(convRes.status()).toBe(401);

    // Notifications
    const notifRes = await request.get("/api/notifications");
    expect(notifRes.status()).toBe(401);
  });
});
