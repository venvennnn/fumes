import { expect, test } from "./fixtures";

test("popup loads without key fields or sample numbers", async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.getByRole("heading", { name: "Fumes" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nothing tracked yet" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save and refresh" })).toHaveCount(0);
  await expect(page.getByLabel("API key")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("%");
});

test("providers page shows the signed-in copy and no key section", async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/dashboard.html#providers`);
  await expect(page.getByRole("heading", { name: "Choose your tools" })).toBeVisible();
  await expect(
    page.getByText("Sign in to your tools as usual. Fumes reads only your usage numbers, and they stay in this browser."),
  ).toBeVisible();
  await expect(page.getByText("Read-only keys")).toHaveCount(0);
  await expect(page.getByText("Claude")).toHaveCount(0);
});

test("settings capture page is available", async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/dashboard.html#settings`);
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Turn on Claude" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save" })).toHaveCount(0);
});

test("popup settings button opens the capture page", async ({ page, extensionId, context }) => {
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  const popupPromise = context.waitForEvent("page");
  await page.getByRole("button", { name: "Settings" }).click();
  const dashboard = await popupPromise;
  await dashboard.waitForLoadState();
  await expect(dashboard.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(dashboard.getByRole("button", { name: "Turn on Claude" })).toBeVisible();
});
