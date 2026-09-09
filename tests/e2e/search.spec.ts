import { test, expect } from "@playwright/test";

test.describe("Stage 2 Search & Discovery E2E Tests", () => {
  test("1. Search page loads with full controls and listings grid", async ({ page }) => {
    await page.goto("/search");
    await expect(page).toHaveTitle(/Airbnb/i);

    // Verify search bar controls
    await expect(page.locator("#destination-input")).toBeVisible();
    await expect(page.locator("#checkin-input")).toBeVisible();
    await expect(page.locator("#checkout-input")).toBeVisible();
    await expect(page.getByRole("button", { name: /search/i })).toBeVisible();

    // Verify filter and sort controls
    await expect(page.getByRole("button", { name: /filters/i })).toBeVisible();
    await expect(page.locator("select")).toBeVisible();

    // Verify listing card is displayed
    const listingLink = page.locator('a[href^="/listing/"]');
    await expect(listingLink.first()).toBeVisible({ timeout: 10000 });
  });

  test("2. Destination search updates URL and results", async ({ page }) => {
    await page.goto("/search");
    const destInput = page.locator("#destination-input");
    await destInput.fill("Aspen");
    await page.getByRole("button", { name: /search/i }).click();

    // URL must contain destination
    await expect(page).toHaveURL(/destination=Aspen/);

    // Listing card for Aspen should be visible
    await expect(page.getByText(/Aspen/i).first()).toBeVisible();
    await expect(page.getByText(/\$650/i).first()).toBeVisible();
  });

  test("3. Guest selector expands and allows counter adjustments", async ({ page }) => {
    await page.goto("/search");

    // Click on Who selector
    await page.getByText(/who/i).click();

    // Click increase adults
    const increaseAdultsBtn = page.getByRole("button", { name: "Increase adults" });
    await expect(increaseAdultsBtn).toBeVisible();
    await increaseAdultsBtn.click();

    // Submit search
    await page.getByRole("button", { name: /search/i }).click();
    await expect(page).toHaveURL(/adults=2/);
  });

  test("4. Filter modal opens, adjusts filters, and updates URL on apply", async ({ page }) => {
    await page.goto("/search");

    // Open filter modal
    await page.getByRole("button", { name: /filters/i }).click();
    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible();

    // Select property type "Entire villa"
    const villaBtn = dialog.getByRole("button", { name: "Entire villa" });
    await villaBtn.click();

    // Apply filters
    await dialog.getByRole("button", { name: "Show stays" }).click();
    await expect(dialog).not.toBeVisible();

    // URL should reflect propertyType
    await expect(page).toHaveURL(/propertyType=Entire\+villa|propertyType=Entire%20villa/);
  });

  test("5. Browser refresh preserves search state from URL", async ({ page }) => {
    await page.goto("/search?destination=Aspen&adults=2");

    // Verify input populated from URL
    await expect(page.locator("#destination-input")).toHaveValue("Aspen");

    // Reload page
    await page.reload();

    // State preserved after reload
    await expect(page).toHaveURL(/destination=Aspen/);
    await expect(page.locator("#destination-input")).toHaveValue("Aspen");
    await expect(page.getByText(/Aspen/i).first()).toBeVisible();
  });

  test("6. Empty state displays on zero results with functioning clear filters", async ({ page }) => {
    await page.goto("/search?destination=NonExistentMetropolisXYZ");

    // Verify empty state message
    await expect(page.getByText(/No stays match your search/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("button", { name: /clear all filters/i })).toBeVisible();

    // Click clear all filters
    await page.getByRole("button", { name: /clear all filters/i }).click();

    // Should return to clean /search URL and load real listing
    await expect(page).toHaveURL(/\/search$/);
    const listingCard = page.locator('a[href^="/listing/"]');
    await expect(listingCard.first()).toBeVisible({ timeout: 10000 });
  });

  test("7. Listing card click navigates to real /listing/[id] detail page", async ({ page }) => {
    await page.goto("/search");

    const listingLink = page.locator('a[href^="/listing/"]').first();
    await expect(listingLink).toBeVisible({ timeout: 10000 });
    await listingLink.click();

    // URL should be /listing/b0000000-0000-0000-0000-000000000001
    await expect(page).toHaveURL(/\/listing\/[a-f0-9-]+/);

    // Verify listing page content rendered
    await expect(page.getByText(/The Glass House/i).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Aspen, Colorado/i).first()).toBeVisible();
  });

  test("8. Mobile layout renders without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/search");

    await expect(page.locator("#destination-input")).toBeVisible();
    await expect(page.getByRole("button", { name: /filters/i })).toBeVisible();

    // Verify no horizontal overflow
    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);
  });
});
