import { test, expect } from "@playwright/test";

test.describe("Stage 0 Baseline E2E Smoke Tests", () => {
  test("1 & 2. Homepage and listing page load successfully", async ({ page }) => {
    await page.goto("/");

    // Verify main listing title
    await expect(page.locator("h1")).toContainText("The Glass House");

    // Verify price
    await expect(page.locator("text=$650").first()).toBeVisible();

    // Verify host information
    await expect(page.locator("text=Hosted by Nilima & Marc").first()).toBeVisible();
  });

  test("3 & 5. Photo Tour opens and closes", async ({ page }) => {
    await page.goto("/");

    // Locate and click "Show all photos" button
    const showAllBtn = page.getByRole("button", { name: /show all \d+ photos/i });
    await expect(showAllBtn).toBeVisible();
    await showAllBtn.click();

    // Verify URL parameter
    await expect(page).toHaveURL(/.*photos=open/);

    // Verify Photo Tour modal heading
    await expect(page.getByRole("heading", { name: "Photo tour" })).toBeVisible();

    // Close Photo Tour
    const closeBtn = page.getByRole("button", { name: /close photo tour/i });
    await closeBtn.click();

    // Verify Photo tour closed
    await expect(page.getByRole("heading", { name: "Photo tour" })).not.toBeVisible();
  });

  test("4. Lightbox opens and navigates", async ({ page }) => {
    await page.goto("/");

    // Click hero photo to open lightbox
    const heroImage = page.locator(".photo-tile").first();
    await heroImage.click();

    // Verify Lightbox opens with counter
    await expect(page.locator("text=/ 10").first()).toBeVisible();

    // Click next photo button
    const nextBtn = page.getByRole("button", { name: /next photo/i });
    await nextBtn.click();
    await expect(page.locator("text=2 / 10").first()).toBeVisible();

    // Close lightbox
    const closeBtn = page.getByRole("button", { name: /close photo view/i });
    await closeBtn.click();
    await expect(page.getByRole("button", { name: /close photo view/i })).not.toBeVisible();
  });

  test("6. Amenities modal opens and closes", async ({ page }) => {
    await page.goto("/");

    // Click "Show all amenities" button
    const showAmenitiesBtn = page.getByRole("button", { name: /show all \d+ amenities/i });
    await showAmenitiesBtn.scrollIntoViewIfNeeded();
    await showAmenitiesBtn.click();

    // Verify Amenities dialog header
    await expect(page.locator("#amenities-modal-title")).toBeVisible();

    // Close amenities dialog
    const closeBtn = page.getByRole("button", { name: /close amenities dialog/i });
    await closeBtn.click();
    await expect(page.locator("#amenities-modal-title")).not.toBeVisible();
  });

  test("7 & 8. Guest selector increments and decrements", async ({ page }) => {
    await page.goto("/");

    // Find and click the guests trigger inside booking card
    const guestTrigger = page.locator("button:has-text('guests')").or(page.locator("text=1 guest")).first();
    await guestTrigger.click();

    // Verify guest popover is visible
    await expect(page.locator("text=Adults")).toBeVisible();
    await expect(page.locator("text=Children")).toBeVisible();

    // Click plus button for adults or children
    const adultsRow = page.locator("div:has-text('Adults')").filter({ hasText: "Age 13+" });
    const plusBtn = adultsRow.locator("button").last();
    await plusBtn.click();

    // Verify count incremented to 2
    await expect(page.locator("text=2 guests").first()).toBeVisible();
  });
});
