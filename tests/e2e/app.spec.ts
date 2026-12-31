import { expect, test } from "@playwright/test";

test("landing page loads and links to the grill", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "BrainStorm" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Start Building" })).toBeVisible();
  await expect(page.getByRole("link", { name: "My Brains" })).toBeVisible();
});

test("grill collects a title and constraints", async ({ page }) => {
  await page.goto("/grill");

  await expect(page.getByRole("heading", { name: "What are you thinking about?" })).toBeVisible();
  await page.getByPlaceholder("e.g. Building a new ecommerce site").fill("Test product");
  await page.getByPlaceholder("e.g. No subscriptions, must work offline").fill("Must work offline");
  await expect(page.getByRole("button", { name: "Continue" })).toBeEnabled();
});

test("health endpoint reports application configuration", async ({ request }) => {
  const response = await request.get("/api/health");
  expect([200, 503]).toContain(response.status());
  expect(await response.json()).toHaveProperty("service", "brainstorm-next");
});

test("unsaved canvas disables collaboration until saved", async ({ page }) => {
  await page.goto("/brain/new");
  await expect(page.getByRole("button", { name: "Collaborate" })).toBeDisabled();
});

test("grill offers reusable product templates", async ({ page }) => {
  await page.goto("/grill");
  await expect(page.getByRole("button", { name: "SaaS template" })).toBeVisible();
  await page.getByRole("button", { name: "Community template" }).click();
  await expect(page.getByPlaceholder("e.g. Building a new ecommerce site")).toHaveValue("New community");
});
