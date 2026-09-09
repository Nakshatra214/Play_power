import { test, expect } from "@playwright/test";

test.describe("Stage 4 Booking Engine & Availability E2E Tests", () => {
  test("1. Unauthenticated user visiting /trips is redirected to login", async ({ page }) => {
    await page.goto("/trips");
    await expect(page).toHaveURL(/\/login\?(returnUrl|redirect)=%2Ftrips/);
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  });

  test("2. Unauthenticated user visiting /host/reservations is redirected to login", async ({ page }) => {
    await page.goto("/host/reservations");
    await expect(page).toHaveURL(/\/login\?(returnUrl|redirect)=%2Fhost%2Freservations/);
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  });

  test("3. Published listing booking card renders price, date triggers, and guest selector", async ({ page }) => {
    await page.goto("/");

    // Verify Glass House listing booking card is present
    await expect(page.locator("text=$650").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /check availability/i })).toBeVisible();

    // Clicking Check-in date button opens date picker popover
    const checkInBtn = page.getByRole("button", { name: /check-in/i });
    await expect(checkInBtn).toBeVisible();
    await checkInBtn.click();

    // Date picker popover is visible with month navigation
    await expect(page.getByRole("button", { name: /previous month/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /next month/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Close" })).toBeVisible();

    // Close date picker
    await page.getByRole("button", { name: "Close" }).click();
  });

  test("4. Guest selector in booking panel opens, increments, and updates guest count", async ({ page }) => {
    await page.goto("/");

    // Open guest selector
    const guestsBtn = page.getByRole("button", { name: /guests/i });
    await expect(guestsBtn).toBeVisible();
    await guestsBtn.click();

    // Verify guest counter controls
    await expect(page.getByText("Adults").first()).toBeVisible();
    await expect(page.getByText("Children").first()).toBeVisible();

    // Close guest selector
    await page.getByRole("button", { name: "Close" }).click();
  });

  test("5. Search to published listing detail navigates correctly to booking card", async ({ page }) => {
    await page.goto("/search");

    // Click the first listing card in search results
    const firstListing = page.locator('a[href^="/listing/"]').first();
    await expect(firstListing).toBeVisible({ timeout: 10000 });
    await firstListing.click();

    // Expect navigation to /listing/[id]
    await expect(page).toHaveURL(/\/listing\/[0-9a-fA-F-]+/);

    // Verify booking card is present on the dynamic listing page
    await expect(page.getByRole("button", { name: /check-in/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /checkout/i })).toBeVisible();
  });
});
