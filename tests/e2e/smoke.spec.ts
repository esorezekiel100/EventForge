import { expect, test } from "@playwright/test";

test("home redirects to sign-in or dashboard", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/(dashboard|sign-in)/);
});

test("sign-in page exposes authentication form", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("unknown public form returns not found", async ({ page }) => {
  await page.goto("/e/not-a-real-form");
  await expect(page.getByRole("heading", { name: /404|not found/i })).toBeVisible();
});
