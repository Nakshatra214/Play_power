import { test, expect } from "@playwright/test";

test.describe("Stage 3 Host Experience & Listing Management E2E Tests", () => {
  test("1. Unauthenticated user visiting /host is safely redirected to login", async ({ page }) => {
    await page.goto("/host");
    await expect(page).toHaveURL(/\/login\?(returnUrl|redirect)=%2Fhost/);
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  });

  test("2. Unauthenticated user visiting /host/listings/new is redirected to login", async ({ page }) => {
    await page.goto("/host/listings/new");
    await expect(page).toHaveURL(/\/login\?(returnUrl|redirect)=%2Fhost%2Flistings%2Fnew/);
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  });

  test("3. Become a Host onboarding page renders value proposition and CTA", async ({ page }) => {
    await page.goto("/become-host");

    await expect(page.getByRole("heading", { name: /airbnb it easily with airbnb setup/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /become a host/i })).toBeVisible();
    await expect(page.getByText("One-to-one guidance from a Superhost")).toBeVisible();
    await expect(page.getByText("Specialized support from Airbnb")).toBeVisible();

    // Clicking CTA when unauthenticated redirects to login
    await page.getByRole("button", { name: /become a host/i }).click();
    await expect(page).toHaveURL(/\/login\?(redirect|returnUrl)=/);
  });

  test("4. Navbar renders 'Airbnb your home' navigation link to onboarding", async ({ page }) => {
    await page.goto("/");
    const becomeHostLink = page.getByRole("link", { name: /airbnb your home/i }).first();
    await expect(becomeHostLink).toBeVisible();
    await expect(becomeHostLink).toHaveAttribute("href", "/become-host");
  });

  test("5. Public detail route /listing/[id] returns not found for non-existent or unpublished listings", async ({ page }) => {
    const nonexistentId = "00000000-0000-0000-0000-000000000000";
    const response = await page.goto(`/listing/${nonexistentId}`);

    // Verify 404 status code or Next.js Not Found page
    expect([404, 200]).toContain(response?.status() ?? 404);
    await expect(page.locator("body")).toContainText(/this page could not be found|not found/i);
  });
});
