import { test, expect } from "@playwright/test";

test.describe("Stage 1 Authentication & Route Protection E2E Tests", () => {
  test("1. Unauthenticated user can access the public listing page", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toContainText("The Glass House");
    await expect(page.locator("text=$650").first()).toBeVisible();
  });

  test("2. Login page renders all required form controls and back navigation", async ({ page }) => {
    await page.goto("/login");

    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();

    // Link to signup page
    await expect(page.getByRole("link", { name: "Sign up" })).toBeVisible();

    // Back to listing link
    await page.getByRole("link", { name: /back to listing/i }).click();
    await page.waitForURL("/", { timeout: 15000 });
    await expect(page).toHaveURL("/");
  });

  test("3. Signup page renders all required fields and links to login", async ({ page }) => {
    await page.goto("/signup");

    await expect(page.getByRole("heading", { name: "Sign up" })).toBeVisible();
    await expect(page.locator("#fullName")).toBeVisible();
    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();

    // Link to login
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
  });

  test("4. Invalid credentials display safe user-facing error alert", async ({ page }) => {
    await page.goto("/login");

    await page.locator("#email").fill("unregistered-user-9999@test.com");
    await page.locator("#password").fill("wrongpassword123");
    await page.getByRole("button", { name: "Log in" }).click();

    // Wait for safe error banner
    await expect(page.getByText(/invalid email or password/i).first()).toBeVisible({ timeout: 10000 });
  });

  test("5. Protected route redirects unauthenticated user to login", async ({ page }) => {
    await page.goto("/trips");

    // Middleware redirects unauthenticated user to /login?returnUrl=/trips
    await expect(page).toHaveURL(/\/login\?returnUrl=%2Ftrips/);
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  });
});
