import { expect, test } from "./fixtures";

test("empty popup loads in Chrome", async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.getByRole("heading", { name: "Fumes" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nothing tracked yet" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save and refresh" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("%");
});
